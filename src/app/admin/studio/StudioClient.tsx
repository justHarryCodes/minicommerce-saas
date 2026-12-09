"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Download, Film, Image as ImageIcon, Loader2, Pause, Play, Plus, Save, Sparkles, Trash2, Upload, X } from "lucide-react";
import toast from "react-hot-toast";
import { canvasMeasure, ensureFonts, loadAssets } from "@/lib/studio/assets";
import { AUDIENCES, GOALS, type Audience, type Goal } from "@/lib/studio/copy";
import { download, exportPng, exportVideo } from "@/lib/studio/export";
import { approxMeasure } from "@/lib/studio/layout";
import { FORMATS, PALETTES, PHOTOS, formatById, paletteById, type Content } from "@/lib/studio/presets";
import { drawFrame, sceneAt, type Assets } from "@/lib/studio/render";
import { TEMPLATES, buildDesign, sampleContent, templateById, type Field } from "@/lib/studio/templates";
import { MAX_SECONDS, totalDuration, type Easing } from "@/lib/studio/types";

// Duka Studio: pick a template, format and colours, write (or AI-write) the
// copy, preview it live, then export a PNG poster, a carousel or an MP4.

const card = { background: "var(--bg)", borderColor: "var(--border)" };
const input = { background: "var(--bg)", borderColor: "var(--border)", color: "var(--text-primary)" };
const DRAFTS = "duka-studio-drafts";

interface StudioState {
  templateId: string;
  formatId: string;
  paletteId: string;
  animated: boolean;
  pace: number;
  easing: Easing;
  content: Content;
}

interface Draft {
  id: string;
  name: string;
  savedAt: number;
  state: StudioState;
}

const initial = (): StudioState => ({ templateId: "spotlight", formatId: "square", paletteId: "night", animated: false, pace: 1, easing: "smooth", content: sampleContent(TEMPLATES[0]) });

function readDrafts(): Draft[] {
  try {
    return JSON.parse(localStorage.getItem(DRAFTS) ?? "[]");
  } catch {
    return [];
  }
}

/** Shrinks an uploaded photo to at most 1600px and returns it as a data URL (it stays usable in saved drafts). */
async function shrinkPhoto(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("That file isn't an image we can read."));
      i.src = url;
    });
    const s = Math.min(1, 1600 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * s);
    c.height = Math.round(img.height * s);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.86);
  } finally {
    URL.revokeObjectURL(url);
  }
}

const Label = ({ children }: { children: React.ReactNode }) => (
  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide" style={{ color: "var(--text-muted)" }}>
    {children}
  </p>
);

function Chip({ on, onClick, children, title }: { on: boolean; onClick: () => void; children: React.ReactNode; title?: string }) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      aria-pressed={on}
      className={`rounded-lg border px-3 py-2 text-left text-[13px] font-semibold transition-colors ${on ? "border-amber-500 bg-amber-50 text-zinc-900 dark:bg-amber-500/15 dark:text-white" : "hover:border-zinc-400"}`}
      style={on ? undefined : { borderColor: "var(--border)", color: "var(--text-primary)" }}
    >
      {children}
    </button>
  );
}

export default function StudioClient() {
  const [s, setS] = useState<StudioState>(initial);
  const [uploads, setUploads] = useState<{ src: string; label: string }[]>([]);
  const [fontsReady, setFontsReady] = useState(false);
  const [assets, setAssets] = useState<Assets | null>(null);
  const [t, setT] = useState(0);
  const [scene, setScene] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [busy, setBusy] = useState<null | "png" | "carousel" | "video">(null);
  const [progress, setProgress] = useState(0);
  const [brief, setBrief] = useState("");
  const [audience, setAudience] = useState<Audience>("vendors");
  const [goal, setGoal] = useState<Goal>("signups");
  const [writing, setWriting] = useState(false);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const template = templateById(s.templateId);
  const format = formatById(s.formatId);
  const palette = paletteById(s.paletteId);
  const set = (patch: Partial<StudioState>) => setS((prev) => ({ ...prev, ...patch }));
  const setContent = (patch: Partial<Content>) => setS((prev) => ({ ...prev, content: { ...prev.content, ...patch } }));

  useEffect(() => {
    ensureFonts().then(() => setFontsReady(true));
    setDrafts(readDrafts());
  }, []);

  // Text is measured with the real fonts once they've loaded
  const measure = useMemo(() => (fontsReady ? canvasMeasure() : approxMeasure), [fontsReady]);
  const design = useMemo(
    () => buildDesign(s.templateId, { format, palette, content: s.content, animated: s.animated, pace: s.pace, easing: s.easing, measure }),
    [s, format, palette, measure],
  );
  const total = totalDuration(design);

  useEffect(() => {
    let live = true;
    loadAssets(design).then((a) => live && setAssets(new Map(a)));
    return () => {
      live = false;
    };
  }, [design]);

  // Keep the scene index and the playhead inside the design
  useEffect(() => {
    if (scene >= design.scenes.length) setScene(0);
    if (t > total) setT(0);
  }, [design, scene, t, total]);

  const draw = useCallback(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx || !assets) return;
    drawFrame(ctx, design, assets, t, s.animated ? {} : { still: true, scene });
  }, [assets, design, t, scene, s.animated]);
  useEffect(draw, [draw]);

  // Playback
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setT((x) => (x + dt >= total ? 0 : x + dt));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, total]);

  const pickTemplate = (id: string) => {
    const next = templateById(id);
    setS((prev) => ({ ...prev, templateId: id, content: { ...sampleContent(next), link: prev.content.link || "dukanigeria.com" }, animated: next.kind === "story" ? true : prev.animated }));
    setT(0);
    setScene(0);
  };

  const currentScene = s.animated ? sceneAt(design, t).index : scene;
  const fileBase = `duka-${template.id}-${format.id}`;

  const savePng = async () => {
    setBusy("png");
    try {
      download(await exportPng(design, currentScene), `${fileBase}${design.scenes.length > 1 ? `-${currentScene + 1}` : ""}.png`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Export failed");
    } finally {
      setBusy(null);
    }
  };

  const saveCarousel = async () => {
    setBusy("carousel");
    try {
      for (let i = 0; i < design.scenes.length; i++) {
        download(await exportPng(design, i), `${fileBase}-${i + 1}.png`);
        await new Promise((r) => setTimeout(r, 350)); // browsers block rapid-fire downloads
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Export failed");
    } finally {
      setBusy(null);
    }
  };

  const saveVideo = async () => {
    setPlaying(false);
    setBusy("video");
    setProgress(0);
    const ac = new AbortController();
    abortRef.current = ac;
    try {
      const { blob, ext } = await exportVideo(design, setProgress, ac.signal);
      download(blob, `${fileBase}.${ext}`);
      toast.success(ext === "mp4" ? "Video saved" : "Saved as WebM (this browser can't make MP4)");
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) toast.error(e instanceof Error ? e.message : "Video export failed");
    } finally {
      setBusy(null);
      abortRef.current = null;
    }
  };

  const write = async () => {
    setWriting(true);
    try {
      const res = await fetch("/api/admin/studio/write", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ templateId: s.templateId, brief, audience, goal }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "The AI couldn't write this.");
      setContent(data.content);
      toast.success("Copy written. Edit anything you like.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "The AI couldn't write this.");
    } finally {
      setWriting(false);
    }
  };

  const saveDraft = () => {
    const name = prompt("Name this design", (s.content.headline || template.name).replace(/\*/g, "").slice(0, 40));
    if (!name) return;
    const next = [{ id: crypto.randomUUID(), name, savedAt: Date.now(), state: s }, ...readDrafts()].slice(0, 30);
    try {
      localStorage.setItem(DRAFTS, JSON.stringify(next));
      setDrafts(next);
      toast.success("Saved on this browser");
    } catch {
      toast.error("Not enough space to save. Delete an old design or use smaller photos.");
    }
  };

  const removeDraft = (id: string) => {
    const next = readDrafts().filter((d) => d.id !== id);
    localStorage.setItem(DRAFTS, JSON.stringify(next));
    setDrafts(next);
  };

  const onUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const src = await shrinkPhoto(file);
      setUploads((u) => [{ src, label: file.name }, ...u]);
      setContent({ photo: src });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed");
    }
  };

  const photos = [...uploads, ...PHOTOS];
  // Fit the preview: tall formats are limited by height
  const previewW = format.height > format.width ? `min(100%, calc(70vh * ${format.width / format.height}))` : "100%";

  return (
    <div className="grid gap-5 xl:grid-cols-[260px_minmax(0,1fr)_360px]">
      {/* ───────── Left: template, format, colours, motion ───────── */}
      <aside className="space-y-5">
        <section className="rounded-xl border p-4" style={card}>
          <Label>Template</Label>
          <div className="grid gap-1.5">
            {TEMPLATES.map((tp) => (
              <Chip key={tp.id} on={tp.id === s.templateId} onClick={() => pickTemplate(tp.id)} title={tp.description}>
                <span className="flex items-center justify-between gap-2">
                  {tp.name}
                  {tp.kind === "story" && <span className="rounded bg-zinc-900 px-1.5 py-0.5 text-[10px] font-bold uppercase text-white dark:bg-white dark:text-zinc-900">Story</span>}
                </span>
              </Chip>
            ))}
          </div>
          <p className="mt-2 text-[12px]" style={{ color: "var(--text-secondary)" }}>{template.description}</p>
        </section>

        <section className="rounded-xl border p-4" style={card}>
          <Label>Size</Label>
          <div className="grid gap-1.5">
            {FORMATS.map((f) => (
              <Chip key={f.id} on={f.id === s.formatId} onClick={() => set({ formatId: f.id })}>
                {f.name} <span className="block text-[11px] font-normal opacity-60">{f.hint} · {f.width}×{f.height}</span>
              </Chip>
            ))}
          </div>
        </section>

        <section className="rounded-xl border p-4" style={card}>
          <Label>Colours</Label>
          <div className="flex flex-wrap gap-2">
            {PALETTES.map((p) => (
              <button key={p.id} type="button" title={p.name} aria-label={p.name} aria-pressed={p.id === s.paletteId} onClick={() => set({ paletteId: p.id })} className={`h-10 w-10 overflow-hidden rounded-full ring-offset-2 ${p.id === s.paletteId ? "ring-2 ring-amber-500" : "ring-1 ring-black/10"}`} style={{ background: `linear-gradient(135deg, ${p.bg} 55%, ${p.accent} 55%)` }} />
            ))}
          </div>
          <p className="mt-2 text-[12px]" style={{ color: "var(--text-secondary)" }}>{palette.name}</p>
        </section>

        <section className="space-y-3 rounded-xl border p-4" style={card}>
          <Label>Output</Label>
          <div className="grid grid-cols-2 gap-1.5">
            <Chip on={!s.animated} onClick={() => { set({ animated: false }); setPlaying(false); }}>
              <ImageIcon className="mb-1 h-4 w-4" /> Poster
            </Chip>
            <Chip on={s.animated} onClick={() => set({ animated: true })}>
              <Film className="mb-1 h-4 w-4" /> Animation
            </Chip>
          </div>
          {s.animated && (
            <>
              <div>
                <Label>Pace</Label>
                <input type="range" min={0.75} max={1.5} step={0.05} value={s.pace} onChange={(e) => set({ pace: Number(e.target.value) })} className="w-full accent-amber-500" aria-label="Pace" />
                <div className="flex justify-between text-[11px]" style={{ color: "var(--text-muted)" }}>
                  <span>Quick</span>
                  <span>{total.toFixed(1)}s of {MAX_SECONDS}s max</span>
                  <span>Relaxed</span>
                </div>
              </div>
              <div>
                <Label>Motion style</Label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(["smooth", "bouncy", "snappy"] as Easing[]).map((e) => (
                    <Chip key={e} on={s.easing === e} onClick={() => set({ easing: e })}>
                      <span className="capitalize">{e}</span>
                    </Chip>
                  ))}
                </div>
              </div>
            </>
          )}
        </section>
      </aside>

      {/* ───────── Centre: live preview and exports ───────── */}
      <main className="space-y-3 xl:sticky xl:top-20 xl:self-start">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {s.animated && (
              <button type="button" onClick={() => setPlaying((p) => !p)} className="grid h-10 w-10 place-items-center rounded-full bg-amber-500 text-black" aria-label={playing ? "Pause" : "Play"}>
                {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              </button>
            )}
            <span className="text-sm font-semibold tabular-nums" style={{ color: "var(--text-secondary)" }}>
              {s.animated ? `${t.toFixed(1)}s / ${total.toFixed(1)}s` : `${format.width}×${format.height}`}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={saveDraft} className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold" style={{ borderColor: "var(--border)", color: "var(--text-primary)" }}>
              <Save className="h-4 w-4" /> Save
            </button>
            <button type="button" disabled={Boolean(busy)} onClick={savePng} className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold disabled:opacity-50" style={{ borderColor: "var(--border)", color: "var(--text-primary)" }}>
              {busy === "png" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} PNG
            </button>
            {design.scenes.length > 1 && (
              <button type="button" disabled={Boolean(busy)} onClick={saveCarousel} className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold disabled:opacity-50" style={{ borderColor: "var(--border)", color: "var(--text-primary)" }}>
                {busy === "carousel" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Carousel ({design.scenes.length})
              </button>
            )}
            {s.animated && (
              <button type="button" disabled={Boolean(busy)} onClick={saveVideo} className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-sm font-bold text-black disabled:opacity-50">
                <Film className="h-4 w-4" /> Export video
              </button>
            )}
          </div>
        </div>

        <div className="grid place-items-center rounded-xl border p-3" style={{ ...card, backgroundImage: "repeating-conic-gradient(rgba(127,127,127,.08) 0% 25%, transparent 0% 50%)", backgroundSize: "24px 24px" }}>
          <canvas ref={canvasRef} width={design.width} height={design.height} className="h-auto rounded-md shadow-xl" style={{ width: previewW }} />
        </div>

        {s.animated && (
          <input type="range" min={0} max={total} step={0.01} value={t} onChange={(e) => { setPlaying(false); setT(Number(e.target.value)); }} className="w-full accent-amber-500" aria-label="Playhead" />
        )}
        {design.scenes.length > 1 && (
          <div className="flex flex-wrap gap-1.5">
            {design.scenes.map((sc, i) => {
              const start = design.scenes.slice(0, i).reduce((a, x) => a + x.duration, 0);
              return (
                <Chip key={i} on={currentScene === i} onClick={() => (s.animated ? (setPlaying(false), setT(start + 0.01)) : setScene(i))}>
                  Scene {i + 1} {s.animated && <span className="font-normal opacity-60">· {sc.duration.toFixed(1)}s</span>}
                </Chip>
              );
            })}
          </div>
        )}

        {busy === "video" && (
          <div className="flex items-center gap-3 rounded-xl border p-3" style={card}>
            <Loader2 className="h-4 w-4 animate-spin text-amber-500" />
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
              <div className="h-full bg-amber-500 transition-[width]" style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>
            <span className="text-sm tabular-nums" style={{ color: "var(--text-secondary)" }}>{Math.round(progress * 100)}%</span>
            <button type="button" onClick={() => abortRef.current?.abort()} className="rounded p-1 hover:bg-zinc-100 dark:hover:bg-zinc-800" aria-label="Cancel export">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {drafts.length > 0 && (
          <section className="rounded-xl border p-4" style={card}>
            <Label>Saved on this browser</Label>
            <ul className="divide-y" style={{ borderColor: "var(--border)" }}>
              {drafts.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                  <button type="button" className="min-w-0 flex-1 truncate text-left font-semibold hover:underline" style={{ color: "var(--text-primary)" }} onClick={() => { setS({ ...initial(), ...d.state }); setT(0); setScene(0); }}>
                    {d.name} <span className="font-normal opacity-60">· {templateById(d.state.templateId).name}, {formatById(d.state.formatId).name}</span>
                  </button>
                  <button type="button" aria-label={`Delete ${d.name}`} onClick={() => removeDraft(d.id)} className="rounded p-1 text-zinc-400 hover:text-red-500">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>

      {/* ───────── Right: AI writer and the copy ───────── */}
      <aside className="space-y-5">
        <section className="space-y-3 rounded-xl border p-4" style={card}>
          <p className="flex items-center gap-1.5 font-bold" style={{ color: "var(--text-primary)" }}>
            <Sparkles className="h-4 w-4 text-amber-500" /> Write it for me
          </p>
          <textarea value={brief} onChange={(e) => setBrief(e.target.value.slice(0, 600))} rows={3} placeholder="e.g. Fashion sellers on Instagram who lose orders in DMs. Push the free store link." className="w-full rounded-lg border px-3 py-2 text-sm" style={input} />
          <div className="grid grid-cols-2 gap-2">
            <select value={audience} onChange={(e) => setAudience(e.target.value as Audience)} className="rounded-lg border px-2 py-2 text-sm" style={input} aria-label="Audience">
              <option value="vendors">For vendors</option>
              <option value="shoppers">For shoppers</option>
              <option value="general">General public</option>
            </select>
            <select value={goal} onChange={(e) => setGoal(e.target.value as Goal)} className="rounded-lg border px-2 py-2 text-sm" style={input} aria-label="Goal">
              {Object.keys(GOALS).map((g) => (
                <option key={g} value={g}>{{ awareness: "Awareness", signups: "Get sign-ups", education: "Educate", promo: "Promote" }[g as Goal]}</option>
              ))}
            </select>
          </div>
          <button type="button" onClick={write} disabled={writing} className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-2.5 text-sm font-bold text-white disabled:opacity-60 dark:bg-white dark:text-zinc-900">
            {writing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} {writing ? "Writing…" : "Write the copy"}
          </button>
          <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
            Writes for {AUDIENCES[audience].split(",")[0].toLowerCase()}. It only uses true facts about Duka. Always read it before posting.
          </p>
        </section>

        <section className="space-y-4 rounded-xl border p-4" style={card}>
          <Label>Words & photo</Label>
          {template.fields.map((f) => (
            <FieldEditor key={f.key} field={f} content={s.content} onChange={setContent} photos={photos} onUpload={onUpload} />
          ))}
        </section>
      </aside>
    </div>
  );
}

function FieldEditor({ field, content, onChange, photos, onUpload }: { field: Field; content: Content; onChange: (p: Partial<Content>) => void; photos: { src: string; label: string }[]; onUpload: (f: File | undefined) => void }) {
  const id = `studio-${field.key}`;
  const head = (
    <label htmlFor={id} className="mb-1 block text-[13px] font-semibold" style={{ color: "var(--text-primary)" }}>
      {field.label}
      {field.hint && <span className="block text-[11px] font-normal" style={{ color: "var(--text-muted)" }}>{field.hint}</span>}
    </label>
  );
  const value = content[field.key];

  if (field.kind === "photo") {
    return (
      <div>
        {head}
        <div className="grid grid-cols-4 gap-1.5">
          <button type="button" onClick={() => onChange({ photo: null })} className={`grid aspect-square place-items-center rounded-md border text-[11px] font-semibold ${content.photo === null ? "ring-2 ring-amber-500" : ""}`} style={{ borderColor: "var(--border)", color: "var(--text-secondary)" }}>
            None
          </button>
          <label className="grid aspect-square cursor-pointer place-items-center rounded-md border border-dashed text-[11px] font-semibold" style={{ borderColor: "var(--border)", color: "var(--text-secondary)" }}>
            <span className="flex flex-col items-center gap-1"><Upload className="h-4 w-4" /> Upload</span>
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => { onUpload(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
          {photos.map((p) => (
            // eslint-disable-next-line @next/next/no-img-element
            <button key={p.src} type="button" title={p.label} onClick={() => onChange({ photo: p.src })} className={`overflow-hidden rounded-md ${content.photo === p.src ? "ring-2 ring-amber-500" : ""}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.src} alt={p.label} className="aspect-square w-full object-cover" loading="lazy" />
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (field.kind === "list") {
    const list = (value as string[]) ?? [];
    return (
      <div>
        {head}
        <textarea id={id} rows={4} value={list.join("\n")} onChange={(e) => onChange({ [field.key]: e.target.value.split("\n").slice(0, 4) } as Partial<Content>)} className="w-full rounded-lg border px-3 py-2 text-sm" style={input} />
      </div>
    );
  }

  if (field.kind === "steps") {
    const steps = content.steps;
    const put = (i: number, patch: Partial<Content["steps"][number]>) => onChange({ steps: steps.map((st, j) => (j === i ? { ...st, ...patch } : st)) });
    return (
      <div>
        {head}
        <div className="space-y-2">
          {steps.map((st, i) => (
            <div key={i} className="rounded-lg border p-2" style={{ borderColor: "var(--border)" }}>
              <div className="mb-1 flex items-center justify-between text-[11px] font-bold" style={{ color: "var(--text-muted)" }}>
                Step {i + 1}
                <button type="button" aria-label={`Remove step ${i + 1}`} onClick={() => onChange({ steps: steps.filter((_, j) => j !== i) })} className="text-zinc-400 hover:text-red-500">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <input value={st.title} onChange={(e) => put(i, { title: e.target.value.slice(0, 40) })} placeholder="Title" className="mb-1.5 w-full rounded-md border px-2 py-1.5 text-sm font-semibold" style={input} />
              <textarea value={st.text} rows={2} onChange={(e) => put(i, { text: e.target.value.slice(0, 120) })} placeholder="One short sentence" className="w-full rounded-md border px-2 py-1.5 text-sm" style={input} />
            </div>
          ))}
          {steps.length < 8 && (
            <button type="button" onClick={() => onChange({ steps: [...steps, { title: "", text: "" }] })} className="inline-flex items-center gap-1 text-sm font-semibold text-amber-600">
              <Plus className="h-4 w-4" /> Add a step
            </button>
          )}
        </div>
      </div>
    );
  }

  const text = (value as string) ?? "";
  const over = field.max && text.length > field.max;
  return (
    <div>
      {head}
      {field.kind === "textarea" ? (
        <textarea id={id} rows={2} value={text} onChange={(e) => onChange({ [field.key]: e.target.value } as Partial<Content>)} className="w-full rounded-lg border px-3 py-2 text-sm" style={input} />
      ) : (
        <input id={id} value={text} onChange={(e) => onChange({ [field.key]: e.target.value } as Partial<Content>)} className="w-full rounded-lg border px-3 py-2 text-sm" style={input} />
      )}
      {over && <p className="mt-1 text-[11px] text-amber-600">{text.length}/{field.max}: shorter reads better and fits the design.</p>}
    </div>
  );
}
