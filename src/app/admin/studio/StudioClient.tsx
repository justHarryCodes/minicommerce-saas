"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Captions, Check, Copy, Download, FileText, Film, Image as ImageIcon, Lightbulb, Loader2, Mic, Pause, Play, Plus, Save, Share2, Sparkles, Trash2, Upload, Wand2, X } from "lucide-react";
import toast from "react-hot-toast";
import { canvasMeasure, ensureFonts, loadAssets } from "@/lib/studio/assets";
import { AUDIENCES, GOALS, type Audience, type Goal } from "@/lib/studio/copy";
import { decodeAudio, download, exportPng, exportVideo } from "@/lib/studio/export";
import { ICON_NAMES } from "@/lib/studio/icons";
import { IDEAS, IDEA_GROUPS, ideaById } from "@/lib/studio/ideas";
import { approxMeasure } from "@/lib/studio/layout";
import { FORMATS, PALETTES, PHOTOS, STICKERS, formatById, paletteById, type Content } from "@/lib/studio/presets";
import { drawFrame, sceneAt, type Assets } from "@/lib/studio/render";
import { PLATFORMS, socialPost, type Platform } from "@/lib/studio/social";
import { GROUPS, TEMPLATES, buildDesign, sampleContent, templateById, type Field } from "@/lib/studio/templates";
import { MAX_SECONDS, totalDuration, type Easing } from "@/lib/studio/types";
import { VOICE_TIPS, durationsFromAlignment, elevenLabsScript, srt, teamScript, voLines, type Alignment } from "@/lib/studio/voice";

// Duka Studio: pick a template (or a ready-made idea), format and colours,
// write (or AI-write) the copy, preview it live, then export a PNG poster, a
// carousel or an MP4. Animations carry a voice-over script for ElevenLabs;
// the generated or uploaded voice is synced to the scenes and mixed into the
// MP4, with optional burned-in captions.

const card = { background: "var(--bg)", borderColor: "var(--border)" };
const input = { background: "var(--bg)", borderColor: "var(--border)", color: "var(--text-primary)" };
const DRAFTS = "duka-studio-drafts";
const VOICE_ID = "duka-studio-voice-id";

interface StudioState {
  templateId: string;
  formatId: string;
  paletteId: string;
  animated: boolean;
  pace: number;
  easing: Easing;
  content: Content;
  voiceFit: boolean;
  captions: boolean;
}

interface Draft {
  id: string;
  name: string;
  savedAt: number;
  state: StudioState;
}

interface Voice {
  buffer: AudioBuffer;
  url: string;
  name: string;
  seconds: number;
}

const initial = (): StudioState => ({ templateId: "spotlight", formatId: "square", paletteId: "ink", animated: false, pace: 1, easing: "smooth", content: sampleContent(TEMPLATES[0]), voiceFit: true, captions: false });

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

async function copyText(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${what} copied`);
  } catch {
    toast.error("Couldn't copy. Select the text and copy it by hand.");
  }
}

const textFile = (text: string, name: string, type = "text/plain") => download(new Blob([text], { type: `${type};charset=utf-8` }), name);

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

function Toggle({ on, onChange, label, hint }: { on: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5 text-[13px]" style={{ color: "var(--text-primary)" }}>
      <input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-4 w-4 accent-amber-500" />
      <span>
        <span className="font-semibold">{label}</span>
        {hint && <span className="block text-[11px]" style={{ color: "var(--text-muted)" }}>{hint}</span>}
      </span>
    </label>
  );
}

const btn = "inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold disabled:opacity-50";
const btnStyle = { borderColor: "var(--border)", color: "var(--text-primary)" };

export default function StudioClient() {
  const [s, setS] = useState<StudioState>(initial);
  const [uploads, setUploads] = useState<{ src: string; label: string }[]>([]);
  const [fontsReady, setFontsReady] = useState(false);
  const [assets, setAssets] = useState<Assets | null>(null);
  const [t, setT] = useState(0);
  const [scene, setScene] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [busy, setBusy] = useState<null | "png" | "carousel" | "video" | "voice">(null);
  const [progress, setProgress] = useState(0);
  const [brief, setBrief] = useState("");
  const [audience, setAudience] = useState<Audience>("vendors");
  const [goal, setGoal] = useState<Goal>("signups");
  const [writing, setWriting] = useState(false);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [voice, setVoice] = useState<Voice | null>(null);
  /** Scene lengths from a generated voice track (exact sync) */
  const [timing, setTiming] = useState<number[] | null>(null);
  const [voiceApi, setVoiceApi] = useState<{ enabled: boolean; voiceId: string | null } | null>(null);
  const [voiceId, setVoiceId] = useState("");
  const [platform, setPlatform] = useState<Platform>("instagram");
  const [ideaId, setIdeaId] = useState("");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const template = templateById(s.templateId);
  const format = formatById(s.formatId);
  const palette = paletteById(s.paletteId);
  const set = (patch: Partial<StudioState>) => setS((prev) => ({ ...prev, ...patch }));
  const setContent = (patch: Partial<Content>) => setS((prev) => ({ ...prev, content: { ...prev.content, ...patch } }));

  useEffect(() => {
    ensureFonts().then(() => setFontsReady(true));
    setDrafts(readDrafts());
    setVoiceId(localStorage.getItem(VOICE_ID) ?? "");
    fetch("/api/admin/studio/voice")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setVoiceApi(d ? { enabled: Boolean(d.enabled), voiceId: d.voiceId ?? null } : { enabled: false, voiceId: null }))
      .catch(() => setVoiceApi({ enabled: false, voiceId: null }));
  }, []);

  // Text is measured with the real fonts once they've loaded
  const measure = useMemo(() => (fontsReady ? canvasMeasure() : approxMeasure), [fontsReady]);
  const baseInput = useMemo(
    () => ({ format, palette, content: s.content, animated: s.animated, pace: s.pace, easing: s.easing, measure, voiceFit: s.voiceFit, captions: s.captions }),
    [format, palette, s.content, s.animated, s.pace, s.easing, measure, s.voiceFit, s.captions],
  );
  const design = useMemo(() => {
    const d = buildDesign(s.templateId, { ...baseInput, durations: timing });
    // An uploaded voice (no word timings): stretch the scenes to its length
    if (voice && !timing && s.animated) {
      const total = totalDuration(d);
      const target = Math.min(MAX_SECONDS, voice.seconds + 0.8);
      if (Math.abs(total - target) > 0.2) return buildDesign(s.templateId, { ...baseInput, durations: d.scenes.map((x) => (x.duration * target) / total) });
    }
    return d;
  }, [s.templateId, baseInput, timing, voice, s.animated]);
  /** The voice-over lines written for you (shown when a line is left empty) */
  const autoVo = useMemo(() => buildDesign(s.templateId, { ...baseInput, content: { ...s.content, voiceover: [] } }).scenes.map((x) => x.vo ?? ""), [s.templateId, baseInput, s.content]);
  const lines = useMemo(() => voLines(design), [design]);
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

  // Exact timings only fit the scenes they were made for
  useEffect(() => {
    if (timing && timing.length !== design.scenes.length) setTiming(null);
  }, [timing, design.scenes.length]);

  const draw = useCallback(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx || !assets) return;
    drawFrame(ctx, design, assets, t, s.animated ? {} : { still: true, scene });
  }, [assets, design, t, scene, s.animated]);
  useEffect(draw, [draw]);

  // Playback, with the voice track kept in step
  useEffect(() => {
    const a = audioRef.current;
    if (!playing) {
      a?.pause();
      return;
    }
    if (a && voice) {
      a.currentTime = Math.min(t, voice.seconds);
      if (t < voice.seconds) void a.play().catch(() => undefined);
    }
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setT((x) => {
        if (x + dt >= total) {
          if (a && voice) {
            a.currentTime = 0;
            void a.play().catch(() => undefined);
          }
          return 0;
        }
        return x + dt;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, total, voice]);

  const resetTimeline = () => {
    setT(0);
    setScene(0);
    setPlaying(false);
    setTiming(null);
  };

  const pickTemplate = (id: string) => {
    const next = templateById(id);
    setS((prev) => ({ ...prev, templateId: id, content: { ...sampleContent(next), link: prev.content.link || "dukanigeria.com" }, animated: next.kind === "story" ? true : prev.animated }));
    setIdeaId("");
    resetTimeline();
  };

  const applyIdea = (id: string) => {
    const idea = ideaById(id);
    setIdeaId(id);
    if (!idea) return;
    const tp = templateById(idea.template);
    setS((prev) => ({
      ...prev,
      templateId: tp.id,
      paletteId: idea.palette ?? prev.paletteId,
      formatId: idea.format ?? prev.formatId,
      animated: idea.animated ?? tp.kind === "story",
      content: { ...sampleContent(tp), ...idea.content },
    }));
    resetTimeline();
    toast.success(`Loaded “${idea.name}”. Make it yours.`);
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
      const { blob, ext } = await exportVideo(design, setProgress, ac.signal, voice?.buffer);
      download(blob, `${fileBase}.${ext}`);
      toast.success(
        ext === "mp4"
          ? `Video saved${voice ? " with the voice-over" : ""}`
          : `Saved as WebM${voice ? " with the voice-over" : ""}. This browser can't make MP4${voice ? " with sound" : ""}; export from Chrome or Edge on Windows/Mac for an MP4.`,
      );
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
      setContent({ ...data.content, voiceover: [] });
      setTiming(null);
      toast.success("Copy written. Edit anything you like.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "The AI couldn't write this.");
    } finally {
      setWriting(false);
    }
  };

  const saveDraft = () => {
    const name = prompt("Name this design", (s.content.headline || s.content.lines[0] || template.name).replace(/\*/g, "").slice(0, 40));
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

  /* ───────── voice-over ───────── */

  const attachVoice = (buffer: AudioBuffer, blob: Blob, name: string) => {
    if (voice) URL.revokeObjectURL(voice.url);
    setVoice({ buffer, url: URL.createObjectURL(blob), name, seconds: buffer.duration });
    if (buffer.duration > MAX_SECONDS) toast(`The voice is ${buffer.duration.toFixed(0)}s; videos stop at ${MAX_SECONDS}s.`);
  };

  const onVoiceFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const buffer = await decodeAudio(await file.arrayBuffer());
      setTiming(null);
      attachVoice(buffer, file, file.name);
      toast.success("Voice added. The scenes now stretch to fit it.");
    } catch {
      toast.error("That audio file couldn't be read. Use an MP3 or WAV.");
    }
  };

  const removeVoice = () => {
    if (voice) URL.revokeObjectURL(voice.url);
    setVoice(null);
    setTiming(null);
  };

  const generateVoice = async () => {
    const id = voiceId.trim() || voiceApi?.voiceId || "";
    if (!id) return toast.error("Paste an ElevenLabs voice ID first.");
    localStorage.setItem(VOICE_ID, voiceId.trim());
    setPlaying(false);
    setBusy("voice");
    try {
      // Time the read against the scenes without any earlier exact timing
      const plain = buildDesign(s.templateId, { ...baseInput, durations: null });
      const res = await fetch("/api/admin/studio/voice", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: elevenLabsScript(plain), voiceId: id }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "ElevenLabs couldn't make the audio.");
      const bytes = Uint8Array.from(atob(data.audio), (ch) => ch.charCodeAt(0));
      const buffer = await decodeAudio(bytes.buffer.slice(0));
      const fit = data.alignment ? durationsFromAlignment(voLines(plain).map((l) => l.speak), data.alignment as Alignment, buffer.duration, plain.scenes.map((x) => x.duration)) : null;
      setTiming(fit);
      attachVoice(buffer, new Blob([bytes], { type: "audio/mpeg" }), "ElevenLabs voice.mp3");
      setT(0);
      toast.success(fit ? "Voice ready. Each scene now starts on its line." : "Voice ready. The scenes stretch to fit it.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "ElevenLabs couldn't make the audio.");
    } finally {
      setBusy(null);
    }
  };

  const setVoLine = (i: number, text: string) => {
    const vo = [...s.content.voiceover];
    while (vo.length <= i) vo.push("");
    vo[i] = text;
    setContent({ voiceover: vo });
  };

  const photos = [...uploads, ...PHOTOS];
  const post = socialPost(s.content, platform);
  const postLimit = PLATFORMS.find((p) => p.id === platform)?.limit;
  // Fit the preview: tall formats are limited by height
  const previewW = format.height > format.width ? `min(100%, calc(70vh * ${format.width / format.height}))` : "100%";

  return (
    <div className="grid gap-5 xl:grid-cols-[270px_minmax(0,1fr)_380px]">
      {/* ───────── Left: ideas, template, format, colours, motion ───────── */}
      <aside className="space-y-5">
        <section className="rounded-xl border p-4" style={card}>
          <Label>
            <span className="inline-flex items-center gap-1"><Lightbulb className="h-3.5 w-3.5" /> Campaign ideas ({IDEAS.length})</span>
          </Label>
          <select value={ideaId} onChange={(e) => applyIdea(e.target.value)} className="w-full rounded-lg border px-2 py-2 text-sm" style={input} aria-label="Campaign idea">
            <option value="">Pick a ready-made idea…</option>
            {IDEA_GROUPS.map((g) => (
              <optgroup key={g} label={g}>
                {IDEAS.filter((i) => i.group === g).map((i) => (
                  <option key={i.id} value={i.id}>{i.name}</option>
                ))}
              </optgroup>
            ))}
          </select>
          <p className="mt-2 text-[12px]" style={{ color: "var(--text-secondary)" }}>Loads the template, colours, size and words in one go.</p>
        </section>

        <section className="rounded-xl border p-4" style={card}>
          <Label>Template</Label>
          <div className="space-y-3">
            {GROUPS.map((g) => (
              <div key={g}>
                <p className="mb-1 text-[11px] font-bold" style={{ color: "var(--text-secondary)" }}>{g}</p>
                <div className="grid gap-1.5">
                  {TEMPLATES.filter((tp) => tp.group === g).map((tp) => (
                    <Chip key={tp.id} on={tp.id === s.templateId} onClick={() => pickTemplate(tp.id)} title={tp.description}>
                      <span className="flex items-center justify-between gap-2">
                        {tp.name}
                        {tp.kind === "story" && <span className="rounded bg-zinc-900 px-1.5 py-0.5 text-[10px] font-bold uppercase text-white dark:bg-white dark:text-zinc-900">Story</span>}
                      </span>
                    </Chip>
                  ))}
                </div>
              </div>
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
                <input type="range" min={0.75} max={1.5} step={0.05} value={s.pace} onChange={(e) => set({ pace: Number(e.target.value) })} className="w-full accent-amber-500" aria-label="Pace" disabled={Boolean(voice)} />
                <div className="flex justify-between text-[11px]" style={{ color: "var(--text-muted)" }}>
                  <span>Quick</span>
                  <span>{total.toFixed(1)}s of {MAX_SECONDS}s max</span>
                  <span>Relaxed</span>
                </div>
                {voice && <p className="mt-1 text-[11px] text-amber-600">The voice sets the pace while it&apos;s added.</p>}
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
              <Toggle on={s.captions} onChange={(v) => set({ captions: v })} label="Burn in captions" hint="The voice-over, a few words at a time. Most people watch with the sound off." />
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
            {s.animated && voice && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-600">
                <Mic className="h-3 w-3" /> Voice on
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={saveDraft} className={btn} style={btnStyle}>
              <Save className="h-4 w-4" /> Save
            </button>
            <button type="button" disabled={Boolean(busy)} onClick={savePng} className={btn} style={btnStyle}>
              {busy === "png" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} PNG
            </button>
            {design.scenes.length > 1 && (
              <button type="button" disabled={Boolean(busy)} onClick={saveCarousel} className={btn} style={btnStyle}>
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
        {voice && <audio ref={audioRef} src={voice.url} preload="auto" className="hidden" />}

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

        {/* Post copy for each platform */}
        <section className="space-y-2 rounded-xl border p-4" style={card}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 font-bold" style={{ color: "var(--text-primary)" }}>
              <Share2 className="h-4 w-4 text-amber-500" /> Post caption
            </p>
            <div className="flex flex-wrap gap-1">
              {PLATFORMS.map((p) => (
                <Chip key={p.id} on={platform === p.id} onClick={() => setPlatform(p.id)}>{p.name}</Chip>
              ))}
            </div>
          </div>
          <textarea readOnly value={post} rows={7} className="w-full rounded-lg border px-3 py-2 font-mono text-[12px]" style={input} aria-label={`${platform} caption`} />
          <div className="flex items-center justify-between text-[11px]" style={{ color: "var(--text-muted)" }}>
            <span className={postLimit && post.length > postLimit ? "font-bold text-red-500" : ""}>{post.length}{postLimit ? ` / ${postLimit}` : ""} characters</span>
            <button type="button" onClick={() => copyText(post, "Caption")} className="inline-flex items-center gap-1 font-semibold text-amber-600">
              <Copy className="h-3.5 w-3.5" /> Copy
            </button>
          </div>
        </section>

        {drafts.length > 0 && (
          <section className="rounded-xl border p-4" style={card}>
            <Label>Saved on this browser</Label>
            <ul className="divide-y" style={{ borderColor: "var(--border)" }}>
              {drafts.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                  <button type="button" className="min-w-0 flex-1 truncate text-left font-semibold hover:underline" style={{ color: "var(--text-primary)" }} onClick={() => { const base = initial(); setS({ ...base, ...d.state, content: { ...sampleContent(templateById(d.state.templateId)), ...d.state.content } }); resetTimeline(); }}>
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

      {/* ───────── Right: AI writer, the copy and the voice-over ───────── */}
      <aside className="space-y-5">
        <section className="space-y-3 rounded-xl border p-4" style={card}>
          <p className="flex items-center gap-1.5 font-bold" style={{ color: "var(--text-primary)" }}>
            <Sparkles className="h-4 w-4 text-amber-500" /> Write it for me
          </p>
          <textarea value={brief} onChange={(e) => setBrief(e.target.value.slice(0, 600))} rows={3} placeholder="e.g. Fashion sellers in Aba who lose orders in DMs. Push the free store link. Detty December angle." className="w-full rounded-lg border px-3 py-2 text-sm" style={input} />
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

        {s.animated && (
          <section className="space-y-3 rounded-xl border p-4" style={card}>
            <p className="flex items-center gap-1.5 font-bold" style={{ color: "var(--text-primary)" }}>
              <Mic className="h-4 w-4 text-amber-500" /> Voice-over
            </p>
            <Toggle on={s.voiceFit} onChange={(v) => set({ voiceFit: v })} label="Fit scenes to the voice" hint="Lengthens a scene when its line needs more time." />
            <div className="space-y-2">
              {lines.map((l, i) => (
                <div key={i}>
                  <div className="mb-0.5 flex items-center justify-between text-[11px] font-bold" style={{ color: "var(--text-muted)" }}>
                    <span>Scene {i + 1} · {l.start.toFixed(1)}s</span>
                    <span className={l.text && !l.fits ? "text-amber-600" : ""}>{l.words} words · ~{l.seconds.toFixed(1)}s{l.text && !l.fits ? " (long)" : ""}</span>
                  </div>
                  <textarea rows={2} value={s.content.voiceover[i] ?? ""} placeholder={autoVo[i] || "No voice in this scene"} onChange={(e) => setVoLine(i, e.target.value)} className="w-full rounded-lg border px-2.5 py-1.5 text-[13px]" style={input} aria-label={`Voice-over for scene ${i + 1}`} />
                </div>
              ))}
              <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>Leave a line empty to use the one written from your copy (shown faintly).</p>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button type="button" onClick={() => copyText(elevenLabsScript(design), "ElevenLabs script")} className={btn} style={btnStyle}>
                <Copy className="h-4 w-4" /> ElevenLabs script
              </button>
              <button type="button" onClick={() => textFile(teamScript(design, template.name), `${fileBase}-script.txt`)} className={btn} style={btnStyle}>
                <FileText className="h-4 w-4" /> Full script
              </button>
              <button type="button" onClick={() => textFile(srt(design), `${fileBase}.srt`, "application/x-subrip")} className={btn} style={btnStyle}>
                <Captions className="h-4 w-4" /> Captions (.srt)
              </button>
              <label className={`${btn} cursor-pointer`} style={btnStyle}>
                <Upload className="h-4 w-4" /> Add audio
                <input type="file" accept="audio/*" className="sr-only" onChange={(e) => { void onVoiceFile(e.target.files?.[0]); e.target.value = ""; }} />
              </label>
            </div>

            {voiceApi?.enabled && (
              <div className="space-y-2 rounded-lg border p-3" style={{ borderColor: "var(--border)" }}>
                <p className="text-[12px] font-bold" style={{ color: "var(--text-primary)" }}>Generate with ElevenLabs</p>
                <input value={voiceId} onChange={(e) => setVoiceId(e.target.value)} placeholder={voiceApi.voiceId ? `Voice ID (default ${voiceApi.voiceId.slice(0, 6)}…)` : "Paste a voice ID"} className="w-full rounded-md border px-2 py-1.5 text-sm" style={input} aria-label="ElevenLabs voice ID" />
                <button type="button" disabled={Boolean(busy)} onClick={generateVoice} className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-2 text-sm font-bold text-white disabled:opacity-60 dark:bg-white dark:text-zinc-900">
                  {busy === "voice" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />} {busy === "voice" ? "Making the voice…" : "Generate voice & sync scenes"}
                </button>
              </div>
            )}

            {voice && (
              <div className="flex items-center justify-between gap-2 rounded-lg bg-emerald-500/10 px-3 py-2 text-[12px]">
                <span className="flex min-w-0 items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                  <Check className="h-4 w-4 shrink-0" /> <span className="truncate">{voice.name} · {voice.seconds.toFixed(1)}s · {timing ? "synced per scene" : "scenes stretched"}</span>
                </span>
                <button type="button" onClick={removeVoice} className="rounded p-1 text-zinc-500 hover:text-red-500" aria-label="Remove the voice">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            )}

            <details className="text-[11px]" style={{ color: "var(--text-secondary)" }}>
              <summary className="cursor-pointer font-semibold">How to make the voice in ElevenLabs</summary>
              <ol className="mt-1.5 list-decimal space-y-1 pl-4">
                <li>Click “ElevenLabs script” and paste it into ElevenLabs Text to Speech.</li>
                {VOICE_TIPS.map((tip) => (
                  <li key={tip}>{tip}</li>
                ))}
              </ol>
            </details>
          </section>
        )}

        <section className="space-y-4 rounded-xl border p-4" style={card}>
          <Label>Words & visuals</Label>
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
            <button key={p.src} type="button" title={p.label} onClick={() => onChange({ photo: p.src })} className={`overflow-hidden rounded-md ${content.photo === p.src ? "ring-2 ring-amber-500" : ""}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.src} alt={p.label} className="aspect-square w-full object-cover" loading="lazy" />
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (field.kind === "sticker") {
    return (
      <div>
        {head}
        <div className="grid grid-cols-5 gap-1.5">
          <button type="button" onClick={() => onChange({ sticker: null })} className={`grid aspect-square place-items-center rounded-md border text-[11px] font-semibold ${content.sticker === null ? "ring-2 ring-amber-500" : ""}`} style={{ borderColor: "var(--border)", color: "var(--text-secondary)" }}>
            None
          </button>
          {STICKERS.map((p) => (
            <button key={p.src} type="button" title={p.label} onClick={() => onChange({ sticker: p.src })} className={`rounded-md p-0.5 ${content.sticker === p.src ? "ring-2 ring-amber-500" : ""}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.src} alt={p.label} className="aspect-square w-full object-contain" loading="lazy" />
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (field.kind === "select" || field.kind === "icon") {
    return (
      <div>
        {head}
        <select id={id} value={String(value ?? "")} onChange={(e) => onChange({ [field.key]: e.target.value } as Partial<Content>)} className="w-full rounded-lg border px-2 py-2 text-sm" style={input}>
          {(field.options ?? []).map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </div>
    );
  }

  if (field.kind === "list") {
    const list = (value as string[]) ?? [];
    const max = field.items ?? 4;
    return (
      <div>
        {head}
        <textarea id={id} rows={Math.min(Math.max(4, list.length + 1), 10)} value={list.join("\n")} onChange={(e) => onChange({ [field.key]: e.target.value.split("\n").slice(0, max) } as Partial<Content>)} className="w-full rounded-lg border px-3 py-2 text-sm" style={input} />
        <p className="mt-0.5 text-[11px]" style={{ color: "var(--text-muted)" }}>One per line, up to {max}.</p>
      </div>
    );
  }

  if (field.kind === "chat") {
    const chat = content.chat;
    const put = (i: number, patch: Partial<Content["chat"][number]>) => onChange({ chat: chat.map((m, j) => (j === i ? { ...m, ...patch } : m)) });
    return (
      <div>
        {head}
        <div className="space-y-1.5">
          {chat.map((m, i) => (
            <div key={i} className="flex gap-1.5">
              <select value={m.from} onChange={(e) => put(i, { from: e.target.value as "customer" | "vendor" })} className="w-24 shrink-0 rounded-md border px-1.5 py-1.5 text-[12px]" style={input} aria-label={`Message ${i + 1} sender`}>
                <option value="customer">Customer</option>
                <option value="vendor">Vendor</option>
              </select>
              <input value={m.text} onChange={(e) => put(i, { text: e.target.value.slice(0, 90) })} className="min-w-0 flex-1 rounded-md border px-2 py-1.5 text-sm" style={input} aria-label={`Message ${i + 1}`} />
              <button type="button" aria-label={`Remove message ${i + 1}`} onClick={() => onChange({ chat: chat.filter((_, j) => j !== i) })} className="text-zinc-400 hover:text-red-500">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
          {chat.length < 8 && (
            <button type="button" onClick={() => onChange({ chat: [...chat, { from: "customer", text: "" }] })} className="inline-flex items-center gap-1 text-sm font-semibold text-amber-600">
              <Plus className="h-4 w-4" /> Add a message
            </button>
          )}
        </div>
      </div>
    );
  }

  if (field.kind === "steps") {
    const steps = content.steps;
    const max = field.items ?? 8;
    const put = (i: number, patch: Partial<Content["steps"][number]>) => onChange({ steps: steps.map((st, j) => (j === i ? { ...st, ...patch } : st)) });
    return (
      <div>
        {head}
        <div className="space-y-2">
          {steps.slice(0, max).map((st, i) => (
            <div key={i} className="rounded-lg border p-2" style={{ borderColor: "var(--border)" }}>
              <div className="mb-1 flex items-center justify-between text-[11px] font-bold" style={{ color: "var(--text-muted)" }}>
                Item {i + 1}
                <button type="button" aria-label={`Remove item ${i + 1}`} onClick={() => onChange({ steps: steps.filter((_, j) => j !== i) })} className="text-zinc-400 hover:text-red-500">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="mb-1.5 flex gap-1.5">
                <input value={st.title} onChange={(e) => put(i, { title: e.target.value.slice(0, 60) })} placeholder="Title" className="min-w-0 flex-1 rounded-md border px-2 py-1.5 text-sm font-semibold" style={input} />
                {field.icons && (
                  <select value={st.icon ?? "sparkles"} onChange={(e) => put(i, { icon: e.target.value })} className="w-28 shrink-0 rounded-md border px-1.5 py-1.5 text-[12px]" style={input} aria-label={`Icon for item ${i + 1}`}>
                    {ICON_NAMES.map((n) => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                  </select>
                )}
              </div>
              <textarea value={st.text} rows={2} onChange={(e) => put(i, { text: e.target.value.slice(0, 120) })} placeholder="One short sentence" className="w-full rounded-md border px-2 py-1.5 text-sm" style={input} />
            </div>
          ))}
          {steps.length < max && (
            <button type="button" onClick={() => onChange({ steps: [...steps, { title: "", text: "", ...(field.icons ? { icon: "sparkles" } : {}) }] })} className="inline-flex items-center gap-1 text-sm font-semibold text-amber-600">
              <Plus className="h-4 w-4" /> Add an item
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
