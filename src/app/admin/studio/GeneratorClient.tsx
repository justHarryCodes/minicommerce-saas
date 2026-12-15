"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, Copy, Download, Film, Loader2, Palette as PaletteIcon, Pause, Play, RefreshCw, Shapes, Shuffle, Sparkles, Type, Wand2, X } from "lucide-react";
import toast from "react-hot-toast";
import { canvasMeasure, ensureFonts, loadAssets } from "@/lib/studio/assets";
import { CLIPS, drawClip } from "@/lib/studio/clipart";
import { download, exportPng, exportVideo } from "@/lib/studio/export";
import { LAYOUTS, SHAPE_TEMPLATE, fromContent, generateBatch, layoutsFor, newSeed, posterVariety, renderChoice, reroll, type GenChoice, type Reroll } from "@/lib/studio/generator";
import { approxMeasure } from "@/lib/studio/layout";
import { CATEGORIES, categoryById, type CategoryId, type Shape } from "@/lib/studio/posts";
import { EMPTY_CONTENT, FORMATS, PALETTES, formatById, type Content } from "@/lib/studio/presets";
import { drawFrame } from "@/lib/studio/render";
import { PLATFORMS, socialPost, type Platform } from "@/lib/studio/social";
import { totalDuration, type Design } from "@/lib/studio/types";
import { zipFiles } from "@/lib/studio/zip";

// The poster generator: pick a category and get endless Duka posters built
// from clip art, shapes and words. Click one to tweak it: shuffle its
// layout, colours, art or copy, edit the words, then download a PNG, a short
// MP4, or the whole batch as a ZIP.

const card = { background: "var(--bg)", borderColor: "var(--border)" };
const input = { background: "var(--bg)", borderColor: "var(--border)", color: "var(--text-primary)" };
const btn = "inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold disabled:opacity-50";
const btnStyle = { borderColor: "var(--border)", color: "var(--text-primary)" };
const BATCH = 12;

type Cat = CategoryId | "all";

const Label = ({ children }: { children: React.ReactNode }) => (
  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide" style={{ color: "var(--text-muted)" }}>
    {children}
  </p>
);

let scratch: HTMLCanvasElement | null = null;

/** Draws a poster small: full size off-screen, then scaled down (sharper text) */
async function paintThumb(target: HTMLCanvasElement, design: Design, cssW: number) {
  const assets = await loadAssets(design);
  scratch ??= document.createElement("canvas");
  scratch.width = design.width;
  scratch.height = design.height;
  drawFrame(scratch.getContext("2d")!, design, assets, 0, { still: true });
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  target.width = Math.round(cssW * dpr);
  target.height = Math.round((cssW * dpr * design.height) / design.width);
  const ctx = target.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(scratch, 0, 0, target.width, target.height);
}

function Thumb({ design, on, onClick, label }: { design: Design; on: boolean; onClick: () => void; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) void paintThumb(ref.current, design, 260);
  }, [design]);
  return (
    <button type="button" onClick={onClick} aria-label={label} aria-pressed={on} className={`group relative overflow-hidden rounded-xl border-2 transition ${on ? "border-amber-500 shadow-lg" : "border-transparent hover:border-zinc-400"}`}>
      <canvas ref={ref} className="block h-auto w-full" style={{ aspectRatio: `${design.width} / ${design.height}` }} />
    </button>
  );
}

function ClipSwatch({ name, on, onClick, label }: { name: string; on: boolean; onClick: () => void; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    c.width = c.height = 112;
    const ctx = c.getContext("2d")!;
    ctx.clearRect(0, 0, 112, 112);
    drawClip(ctx, name, 8, 8, 96);
  }, [name]);
  return (
    <button type="button" title={label} onClick={onClick} aria-pressed={on} className={`rounded-lg border p-1 ${on ? "border-amber-500 bg-amber-50 dark:bg-amber-500/15" : "hover:border-zinc-400"}`} style={on ? undefined : { borderColor: "var(--border)" }}>
      <canvas ref={ref} className="h-12 w-12" />
    </button>
  );
}

async function copyText(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${what} copied`);
  } catch {
    toast.error("Couldn't copy. Select the text and copy it by hand.");
  }
}

export default function GeneratorClient() {
  const [cat, setCat] = useState<Cat>("marketing");
  const [formatId, setFormatId] = useState("square");
  const [paletteLock, setPaletteLock] = useState<string>("mix");
  const [items, setItems] = useState<GenChoice[]>([]);
  const [selKey, setSelKey] = useState<string | null>(null);
  const [fontsReady, setFontsReady] = useState(false);
  const [busy, setBusy] = useState<null | "png" | "zip" | "video" | "ai">(null);
  const [progress, setProgress] = useState(0);
  const [platform, setPlatform] = useState<Platform>("instagram");
  const [brief, setBrief] = useState("");
  const [motion, setMotion] = useState(false);
  const [t, setT] = useState(0);
  const [showArt, setShowArt] = useState(false);
  const bigRef = useRef<HTMLCanvasElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const format = formatById(formatId);
  const measure = useMemo(() => (fontsReady ? canvasMeasure() : approxMeasure), [fontsReady]);
  const lockPalette = useCallback((xs: GenChoice[]) => (paletteLock === "mix" ? xs : xs.map((x) => ({ ...x, paletteId: paletteLock }))), [paletteLock]);

  useEffect(() => {
    ensureFonts().then(() => setFontsReady(true));
  }, []);

  const generate = useCallback(
    (append = false) => {
      const next = lockPalette(generateBatch(cat, newSeed(), BATCH));
      setItems((prev) => (append ? [...prev, ...next] : next));
      if (!append) setSelKey(null);
    },
    [cat, lockPalette],
  );

  // A fresh batch whenever the category changes
  useEffect(() => {
    generate(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cat]);

  // Locking a palette repaints what's on screen
  useEffect(() => {
    if (paletteLock !== "mix") setItems((prev) => prev.map((x) => ({ ...x, paletteId: paletteLock })));
  }, [paletteLock]);

  const designs = useMemo(() => new Map(items.map((g) => [g.key, renderChoice(g, { format, measure })])), [items, format, measure]);
  const sel = items.find((x) => x.key === selKey) ?? null;
  const selDesign = useMemo(() => (sel ? renderChoice(sel, { format, measure, animated: motion }) : null), [sel, format, measure, motion]);
  const selTotal = selDesign ? totalDuration(selDesign) : 0;

  // Draw the big preview (still, or playing when "motion" is on)
  useEffect(() => {
    let live = true;
    const c = bigRef.current;
    if (!c || !selDesign) return;
    loadAssets(selDesign).then((assets) => {
      if (!live) return;
      drawFrame(c.getContext("2d")!, selDesign, assets, motion ? t : 0, motion ? {} : { still: true });
    });
    return () => {
      live = false;
    };
  }, [selDesign, t, motion]);

  useEffect(() => {
    if (!motion || !selTotal) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setT((x) => (x + dt >= selTotal ? 0 : x + dt));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [motion, selTotal]);

  const replace = (next: GenChoice) => {
    setItems((prev) => prev.map((x) => (x.key === selKey ? next : x)));
    setSelKey(next.key);
  };
  const shuffle = (what: Reroll) => sel && replace(reroll(sel, what));
  const edit = (patch: Partial<Content>) => sel && setItems((prev) => prev.map((x) => (x.key === selKey ? { ...x, content: { ...x.content, ...patch } } : x)));
  const patchSel = (patch: Partial<GenChoice>) => sel && setItems((prev) => prev.map((x) => (x.key === selKey ? { ...x, ...patch } : x)));

  const fileName = (g: GenChoice, i?: number) => `duka-${g.cat}-${g.layout}-${format.id}${i !== undefined ? `-${String(i + 1).padStart(2, "0")}` : ""}`;

  const savePng = async () => {
    if (!sel || !selDesign) return;
    setBusy("png");
    try {
      download(await exportPng(renderChoice(sel, { format, measure })), `${fileName(sel)}.png`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Export failed");
    } finally {
      setBusy(null);
    }
  };

  const saveZip = async () => {
    setBusy("zip");
    setProgress(0);
    try {
      const files = [];
      for (const [i, g] of items.entries()) {
        const blob = await exportPng(renderChoice(g, { format, measure }));
        files.push({ name: `${fileName(g, i)}.png`, data: new Uint8Array(await blob.arrayBuffer()) });
        setProgress((i + 1) / items.length);
      }
      download(zipFiles(files), `duka-posters-${cat}-${format.id}.zip`);
      toast.success(`${files.length} posters saved`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Export failed");
    } finally {
      setBusy(null);
    }
  };

  const saveVideo = async () => {
    if (!sel) return;
    setBusy("video");
    setProgress(0);
    const ac = new AbortController();
    abortRef.current = ac;
    try {
      const { blob, ext } = await exportVideo(renderChoice(sel, { format, measure, animated: true }), setProgress, ac.signal);
      download(blob, `${fileName(sel)}.${ext}`);
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) toast.error(e instanceof Error ? e.message : "Video export failed");
    } finally {
      setBusy(null);
      abortRef.current = null;
    }
  };

  /** AI writes a brand-new post for the category; it lands first in the grid */
  const writeWithAi = async () => {
    const category = categoryById(cat === "all" ? CATEGORIES[Math.floor(Math.random() * CATEGORIES.length)].id : cat);
    const shape: Shape = category.shapes[Math.floor(Math.random() * category.shapes.length)];
    setBusy("ai");
    try {
      const res = await fetch("/api/admin/studio/write", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ templateId: SHAPE_TEMPLATE[shape], brief: [category.brief, brief.trim()].filter(Boolean).join(" ").slice(0, 600), audience: "vendors", goal: category.goal }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "The AI couldn't write this right now.");
      const content: Content = { ...EMPTY_CONTENT, ...data.content, link: "dukanigeria.com" };
      if (shape === "question") content.cta = "";
      let g = fromContent(category.id, shape === "question" && !content.headline.includes("?") ? "hero" : shape, content);
      if (paletteLock !== "mix") g = { ...g, paletteId: paletteLock };
      setItems((prev) => [g, ...prev]);
      setSelKey(g.key);
      toast.success("New post written. Check the words before you post it.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "AI writing failed");
    } finally {
      setBusy(null);
    }
  };

  const caption = sel ? socialPost(sel.content, platform) : "";
  const layouts = sel ? layoutsFor(sel.shape, sel.content) : [];
  const c = sel?.content;

  return (
    <div className="grid gap-5 xl:grid-cols-[260px_minmax(0,1fr)]">
      {/* ───────── Left: what to make ───────── */}
      <aside className="space-y-5 xl:sticky xl:top-20 xl:self-start">
        <section className="space-y-2 rounded-xl border p-4" style={card}>
          <Label>Category</Label>
          <div className="grid gap-1.5">
            {[{ id: "all" as const, name: "Everything", blurb: "A mix of every category" }, ...CATEGORIES].map((x) => (
              <button
                key={x.id}
                type="button"
                onClick={() => setCat(x.id)}
                aria-pressed={cat === x.id}
                className={`rounded-lg border px-3 py-2 text-left transition-colors ${cat === x.id ? "border-amber-500 bg-amber-50 dark:bg-amber-500/15" : "hover:border-zinc-400"}`}
                style={cat === x.id ? undefined : { borderColor: "var(--border)" }}
              >
                <span className="block text-[13px] font-bold" style={{ color: "var(--text-primary)" }}>{x.name}</span>
                <span className="block text-[11px]" style={{ color: "var(--text-muted)" }}>{x.blurb}</span>
                <span className="block text-[10px] font-semibold tabular-nums" style={{ color: "var(--text-muted)" }}>{posterVariety(x.id).toLocaleString("en-NG")} designs per size</span>
              </button>
            ))}
          </div>
        </section>

        <section className="space-y-3 rounded-xl border p-4" style={card}>
          <div>
            <Label>Size</Label>
            <select value={formatId} onChange={(e) => setFormatId(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm" style={input}>
              {FORMATS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} · {f.hint}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label>Colours</Label>
            <select value={paletteLock} onChange={(e) => setPaletteLock(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm" style={input}>
              <option value="mix">Mix them up</option>
              {PALETTES.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </section>

        <section className="space-y-2 rounded-xl border p-4" style={card}>
          <Label>Write new posts with AI</Label>
          <textarea value={brief} onChange={(e) => setBrief(e.target.value)} rows={2} maxLength={300} placeholder="Optional: what about? e.g. pay on delivery, Lagos fashion sellers" className="w-full resize-none rounded-lg border px-3 py-2 text-sm" style={input} />
          <button type="button" disabled={Boolean(busy)} onClick={writeWithAi} className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-2 text-sm font-bold text-white disabled:opacity-60 dark:bg-white dark:text-zinc-900">
            {busy === "ai" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />} Write a new post
          </button>
          <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
            Fresh words every time, kept to what Duka really does. Read them before posting.
          </p>
        </section>
      </aside>

      {/* ───────── Right: the selected poster and the grid ───────── */}
      <main className="min-w-0 space-y-5">
        {sel && selDesign && c && (
          <section className="grid gap-4 rounded-xl border p-4 lg:grid-cols-[minmax(0,1fr)_340px]" style={card}>
            <div className="space-y-3">
              <div className="grid place-items-center rounded-lg p-2" style={{ backgroundImage: "repeating-conic-gradient(rgba(127,127,127,.08) 0% 25%, transparent 0% 50%)", backgroundSize: "24px 24px" }}>
                <canvas ref={bigRef} width={selDesign.width} height={selDesign.height} className="h-auto max-h-[70vh] w-auto max-w-full rounded-md shadow-xl" />
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => shuffle("layout")} className={btn} style={btnStyle} title="Same words, new layout">
                  <Shapes className="h-4 w-4" /> Layout
                </button>
                <button type="button" onClick={() => shuffle("palette")} className={btn} style={btnStyle} title="New colours">
                  <PaletteIcon className="h-4 w-4" /> Colours
                </button>
                <button type="button" onClick={() => shuffle("art")} className={btn} style={btnStyle} title="Different clip art">
                  <Sparkles className="h-4 w-4" /> Art
                </button>
                <button type="button" onClick={() => shuffle("details")} className={btn} style={btnStyle} title="New pattern and decorations">
                  <RefreshCw className="h-4 w-4" /> Details
                </button>
                <button type="button" onClick={() => shuffle("copy")} className={btn} style={btnStyle} title="Another post from this category">
                  <Type className="h-4 w-4" /> Words
                </button>
                <button type="button" onClick={() => shuffle("all")} className={btn} style={btnStyle}>
                  <Shuffle className="h-4 w-4" /> Everything
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" disabled={Boolean(busy)} onClick={savePng} className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-sm font-bold text-black disabled:opacity-50">
                  {busy === "png" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Download PNG
                </button>
                <button type="button" disabled={Boolean(busy)} onClick={saveVideo} className={btn} style={btnStyle} title="A 6-second animated version">
                  {busy === "video" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Film className="h-4 w-4" />} Animated video
                </button>
                <button type="button" onClick={() => { setT(0); setMotion((m) => !m); }} className={btn} style={btnStyle}>
                  {motion ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />} {motion ? "Stop" : "Preview motion"}
                </button>
                <button type="button" onClick={() => setSelKey(null)} className="ml-auto rounded p-2 hover:bg-zinc-100 dark:hover:bg-zinc-800" aria-label="Close">
                  <X className="h-4 w-4" style={{ color: "var(--text-muted)" }} />
                </button>
              </div>
              {busy === "video" && (
                <div className="flex items-center gap-3">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                    <div className="h-full bg-amber-500" style={{ width: `${Math.round(progress * 100)}%` }} />
                  </div>
                  <button type="button" onClick={() => abortRef.current?.abort()} className="text-xs font-semibold" style={{ color: "var(--text-muted)" }}>
                    Cancel
                  </button>
                </div>
              )}
            </div>

            {/* Edit */}
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label>Layout</Label>
                  <select value={sel.layout} onChange={(e) => patchSel({ layout: e.target.value as GenChoice["layout"] })} className="w-full rounded-lg border px-2 py-1.5 text-sm" style={input}>
                    {LAYOUTS.filter((l) => layouts.includes(l.id)).map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label>Colours</Label>
                  <select value={sel.paletteId} onChange={(e) => patchSel({ paletteId: e.target.value })} className="w-full rounded-lg border px-2 py-1.5 text-sm" style={input}>
                    {PALETTES.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <Label>Clip art</Label>
                  <button type="button" onClick={() => setShowArt((v) => !v)} className="mb-1.5 text-[11px] font-semibold text-amber-600">
                    {showArt ? "Show matches" : `All ${CLIPS.length}`}
                  </button>
                </div>
                <div className="flex max-h-44 flex-wrap gap-1.5 overflow-y-auto">
                  {(showArt ? CLIPS.map((x) => x.name) : sel.clips.slice(0, 12)).map((n) => (
                    <ClipSwatch key={n} name={n} label={CLIPS.find((x) => x.name === n)?.label ?? n} on={sel.clip === n} onClick={() => patchSel({ clip: n, clips: sel.clips.includes(n) ? sel.clips : [n, ...sel.clips] })} />
                  ))}
                </div>
              </div>

              {sel.shape !== "steps" && sel.shape !== "versus" && (
                <Field label="Small label" value={c.eyebrow} onChange={(v) => edit({ eyebrow: v })} max={40} />
              )}
              {sel.shape === "stat" && (
                <div className="grid grid-cols-[100px_1fr] gap-2">
                  <Field label="Number" value={c.stat} onChange={(v) => edit({ stat: v })} max={10} />
                  <Field label="Meaning" value={c.statLabel} onChange={(v) => edit({ statLabel: v })} max={50} />
                </div>
              )}
              {sel.shape !== "stat" && <Field label="Headline (*stars* colour a word)" value={c.headline} onChange={(v) => edit({ headline: v })} area max={90} />}
              {sel.shape === "promo" && (
                <div className="grid grid-cols-[100px_1fr] gap-2">
                  <Field label="Sticker" value={c.badge} onChange={(v) => edit({ badge: v })} max={8} />
                  <Field label="Sticker small text" value={c.statLabel} onChange={(v) => edit({ statLabel: v })} max={14} />
                </div>
              )}
              {sel.content.titleA || sel.shape === "versus" ? (
                <div className="grid grid-cols-2 gap-2">
                  <Field label="Option A" value={c.titleA} onChange={(v) => edit({ titleA: v })} max={30} />
                  <Field label="Option B" value={c.titleB} onChange={(v) => edit({ titleB: v })} max={30} />
                </div>
              ) : null}
              {(sel.shape === "list" || sel.shape === "promo" || sel.shape === "versus") && (
                <Field label="Ticks (one per line)" value={c.points.join("\n")} onChange={(v) => edit({ points: v.split("\n").slice(0, 5) })} area />
              )}
              {sel.shape === "versus" && c.cons.length > 0 && <Field label="The old way (one per line)" value={c.cons.join("\n")} onChange={(v) => edit({ cons: v.split("\n").slice(0, 4) })} area />}
              {sel.shape === "steps" && (
                <Field
                  label="Steps (Title | detail, one per line)"
                  value={c.steps.map((s) => `${s.title} | ${s.text}`).join("\n")}
                  onChange={(v) =>
                    edit({
                      steps: v
                        .split("\n")
                        .slice(0, 4)
                        .map((line, i) => {
                          const [title, ...rest] = line.split("|");
                          return { title: title.trim(), text: rest.join("|").trim(), icon: c.steps[i]?.icon };
                        }),
                    })
                  }
                  area
                />
              )}
              {sel.shape !== "list" && sel.shape !== "steps" && <Field label="Supporting text" value={c.body} onChange={(v) => edit({ body: v })} area max={180} />}
              <div className="grid grid-cols-2 gap-2">
                <Field label="Button" value={c.cta} onChange={(v) => edit({ cta: v })} max={28} />
                <Field label="Link" value={c.link} onChange={(v) => edit({ link: v })} max={40} />
              </div>

              <div className="space-y-1.5 border-t pt-3" style={{ borderColor: "var(--border)" }}>
                <div className="flex flex-wrap gap-1">
                  {PLATFORMS.map((p) => (
                    <button key={p.id} type="button" onClick={() => setPlatform(p.id)} className={`rounded-md px-2 py-1 text-[11px] font-bold ${platform === p.id ? "bg-amber-500 text-black" : ""}`} style={platform === p.id ? undefined : { color: "var(--text-secondary)" }}>
                      {p.name}
                    </button>
                  ))}
                </div>
                <textarea readOnly value={caption} rows={5} className="w-full resize-none rounded-lg border px-3 py-2 text-xs" style={input} />
                <button type="button" onClick={() => copyText(caption, "Caption")} className={btn} style={btnStyle}>
                  <Copy className="h-4 w-4" /> Copy caption
                </button>
              </div>
            </div>
          </section>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
            {items.length} posters · {format.width}×{format.height} · click one to edit
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={Boolean(busy) || !items.length} onClick={saveZip} className={btn} style={btnStyle}>
              {busy === "zip" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} {busy === "zip" ? `${Math.round(progress * 100)}%` : `Download all (${items.length})`}
            </button>
            <button type="button" onClick={() => generate(false)} className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-sm font-bold text-black">
              <Shuffle className="h-4 w-4" /> New batch
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-4">
          {items.map((g) => {
            const d = designs.get(g.key);
            return d ? <Thumb key={g.key} design={d} on={g.key === selKey} label={`${categoryById(g.cat).name}: ${(g.content.headline || g.content.stat).replace(/\*/g, "")}`} onClick={() => { setMotion(false); setSelKey(g.key); window.scrollTo({ top: 0, behavior: "smooth" }); }} /> : null;
          })}
        </div>
        <div className="flex justify-center">
          <button type="button" onClick={() => generate(true)} className={btn} style={btnStyle}>
            <Check className="h-4 w-4" /> Load {BATCH} more
          </button>
        </div>
        <p className="text-center text-[11px]" style={{ color: "var(--text-muted)" }}>
          Every poster is made from Duka&apos;s own copy bank, clip art and brand colours, in your browser. Mix, shuffle and download as many as you like.
        </p>
      </main>
    </div>
  );
}

function Field({ label, value, onChange, area, max }: { label: string; value: string; onChange: (v: string) => void; area?: boolean; max?: number }) {
  return (
    <label className="block">
      <Label>{label}</Label>
      {area ? (
        <textarea value={value} onChange={(e) => onChange(e.target.value)} rows={3} maxLength={max ? max * 3 : undefined} className="w-full resize-y rounded-lg border px-3 py-2 text-sm" style={input} />
      ) : (
        <input value={value} onChange={(e) => onChange(e.target.value)} maxLength={max} className="w-full rounded-lg border px-3 py-2 text-sm" style={input} />
      )}
    </label>
  );
}
