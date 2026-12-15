"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Captions, Copy, Download, FileText, Film, Loader2, Mic, Music, Palette as PaletteIcon, Pause, Play, RefreshCw, Shuffle, Sparkles, Trash2, X } from "lucide-react";
import toast from "react-hot-toast";
import { canvasMeasure, ensureFonts, loadAssets } from "@/lib/studio/assets";
import { decodeAudio, download, exportVideo } from "@/lib/studio/export";
import { approxMeasure } from "@/lib/studio/layout";
import { categoryById, type CategoryId } from "@/lib/studio/posts";
import { EMPTY_CONTENT, formatById } from "@/lib/studio/presets";
import { drawFrame, sceneAt, type Assets } from "@/lib/studio/render";
import { socialPost, type Platform } from "@/lib/studio/social";
import { MAX_SECONDS, totalDuration, type Design, type MusicMood } from "@/lib/studio/types";
import { type Alignment, captionWordTimes, spokenWordStarts, srt, teamScript, voLines } from "@/lib/studio/voice";
import { generateVideos, recipesFor, renderVideo, rerollVideo, scriptFor, videoCats, videoVariety, type VideoChoice, type VideoReroll } from "@/lib/studio/video/generator";
import { RECIPES, recipeById, type RecipeId } from "@/lib/studio/video/recipes";
import { CUE_SAMPLE, MOOD_IDS, MOODS, placeVoice, renderSoundtrack, type CueKind, type SfxSamples } from "@/lib/studio/video/audio";
import { LINE_GAP, LINE_LEAD } from "@/lib/studio/brand-voice";

// The video generator: pick a size, a category and a video type, and get a
// batch of ready-made short videos (Reels, TikTok, Shorts, feed). Click one
// to play it, re-roll its script, shots or colours, add an ElevenLabs
// voice-over with captions, then export the MP4 with its caption and SRT.

const card = { background: "var(--bg)", borderColor: "var(--border)" };
const input = { background: "var(--bg)", borderColor: "var(--border)", color: "var(--text-primary)" };
const btn = "inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold disabled:opacity-50";
const btnStyle = { borderColor: "var(--border)", color: "var(--text-primary)" };
const BATCH = 6;
const SIZES = [
  { id: "story", name: "Reel / TikTok / Shorts", hint: "9:16" },
  { id: "portrait", name: "Feed video", hint: "4:5" },
  { id: "square", name: "Square video", hint: "1:1" },
];

const Label = ({ children }: { children: React.ReactNode }) => (
  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide" style={{ color: "var(--text-muted)" }}>
    {children}
  </p>
);

/** Draws one frame of a video into a canvas of any size */
function paint(canvas: HTMLCanvasElement, design: Design, assets: Assets, t: number, cssW: number) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.round(cssW * dpr);
  const h = Math.round((w * design.height) / design.width);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(w / design.width, 0, 0, h / design.height, 0, 0);
  drawFrame(ctx, design, assets, t);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

/** The moment a thumbnail shows: the hook, fully landed */
const posterTime = (d: Design) => Math.max(0, d.scenes[0].duration - 0.7);

function VideoCard({ design, on, onClick, label, sub }: { design: Design; on: boolean; onClick: () => void; label: string; sub: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [assets, setAssets] = useState<Assets | null>(null);
  const [hover, setHover] = useState(false);
  useEffect(() => {
    let live = true;
    loadAssets(design).then((a) => live && setAssets(new Map(a)));
    return () => {
      live = false;
    };
  }, [design]);
  useEffect(() => {
    const c = ref.current;
    if (!c || !assets) return;
    if (!hover) return paint(c, design, assets, posterTime(design), 240);
    // Hovering plays the video on a loop
    let raf = 0;
    const start = performance.now();
    const total = totalDuration(design);
    const tick = (now: number) => {
      paint(c, design, assets, ((now - start) / 1000) % total, 240);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [design, assets, hover]);
  return (
    <button
      type="button"
      onClick={onClick}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      aria-label={label}
      aria-pressed={on}
      className={`group relative overflow-hidden rounded-xl border-2 text-left transition ${on ? "border-amber-500 shadow-lg" : "border-transparent hover:border-zinc-400"}`}
    >
      <canvas ref={ref} className="block h-auto w-full" style={{ aspectRatio: `${design.width} / ${design.height}` }} />
      <span className="absolute left-2 top-2 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] font-bold text-white">{sub}</span>
      {!hover && (
        <span className="absolute inset-0 grid place-items-center opacity-0 transition group-hover:opacity-100">
          <Play className="h-10 w-10 text-white drop-shadow" />
        </span>
      )}
    </button>
  );
}

/** Decodes base64 audio from the API */
const decode64 = (b64: string) => decodeAudio(Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0)).buffer);

/** Pack sounds (made with ElevenLabs first if they aren't saved yet), ready for the mixer */
async function fetchSounds(ids: string[]): Promise<SfxSamples> {
  const got: SfxSamples = {};
  for (const id of ids) {
    const res = await fetch("/api/admin/studio/sfx", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error ?? "ElevenLabs couldn't make that sound.");
    const buf = await decode64(data.audio);
    for (const [cue, sample] of Object.entries(CUE_SAMPLE)) if (sample === id) got[cue as CueKind] = buf;
  }
  return got;
}

async function copyText(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${what} copied`);
  } catch {
    toast.error("Couldn't copy. Select the text and copy it by hand.");
  }
}

interface Voice {
  /** The script it reads (re-rolling the script drops it) */
  forScript: string;
  buffer: AudioBuffer;
  durations: number[] | null;
  /** When each caption word is spoken, per scene */
  words: (number[] | undefined)[];
}

const scriptKey = (v: VideoChoice) => `${v.recipe}:${v.cat}:${v.scriptSeed}`;

export default function VideoClient() {
  const cats = useMemo(() => videoCats(), []);
  const [cat, setCat] = useState<CategoryId>("tips");
  const [recipe, setRecipe] = useState<RecipeId | "any">("any");
  const [formatId, setFormatId] = useState("story");
  const [items, setItems] = useState<VideoChoice[]>([]);
  const [selKey, setSelKey] = useState<string | null>(null);
  const [fontsReady, setFontsReady] = useState(false);
  const [captions, setCaptions] = useState(true);
  const [platform, setPlatform] = useState<Platform>("instagram");
  const [voice, setVoice] = useState<Voice | null>(null);
  const [voiceApi, setVoiceApi] = useState<{ enabled: boolean; voice: string } | null>(null);
  const [pack, setPack] = useState<{ enabled: boolean; items: { id: string; name: string; saved: boolean }[] } | null>(null);
  const [samples, setSamples] = useState<SfxSamples>({});
  const [busy, setBusy] = useState<null | "voice" | "video">(null);
  const [progress, setProgress] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);
  const [bigAssets, setBigAssets] = useState<Assets | null>(null);
  const [music, setMusic] = useState<MusicMood | "auto" | "off">("auto");
  const [tune, setTune] = useState(0);
  const [sfx, setSfx] = useState(true);
  const [mix, setMix] = useState<{ design: Design; voice: AudioBuffer | null; buffer: AudioBuffer | null } | null>(null);
  const acRef = useRef<AudioContext | null>(null);
  const bigRef = useRef<HTMLCanvasElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const format = formatById(formatId);
  const measure = useMemo(() => (fontsReady ? canvasMeasure() : approxMeasure), [fontsReady]);

  useEffect(() => {
    ensureFonts().then(() => setFontsReady(true));
    fetch("/api/admin/studio/voice")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setVoiceApi(d ? { enabled: Boolean(d.enabled), voice: String(d.voice ?? "") } : { enabled: false, voice: "" }))
      .catch(() => setVoiceApi({ enabled: false, voice: "" }));
    // The brand sound pack: load whatever's saved (playing saved sounds costs nothing)
    fetch("/api/admin/studio/sfx")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { enabled: boolean; pack: { id: string; name: string; saved: boolean }[] } | null) => {
        if (!d) return;
        setPack({ enabled: d.enabled, items: d.pack });
        const ids = d.pack.filter((x) => x.saved).map((x) => x.id);
        if (ids.length) void fetchSounds(ids).then((got) => setSamples((s) => ({ ...s, ...got })));
      })
      .catch(() => {});
  }, []);

  const make = useCallback(
    (append = false) => {
      const next = generateVideos(cat, recipe, Math.floor(Math.random() * 2 ** 31), BATCH);
      if (!next.length) return toast.error("No videos of that type for this category yet. Pick another type.");
      setItems((prev) => (append ? [...prev, ...next] : next));
      if (!append) setSelKey(next[0].key);
    },
    [cat, recipe],
  );

  // A new category or type makes a fresh batch
  useEffect(() => {
    make(false);
  }, [make]);

  // Types this category can make; fall back to "any" when the chosen one can't
  const types = useMemo(() => recipesFor(cat), [cat]);
  useEffect(() => {
    if (recipe !== "any" && !types.some((x) => x.id === recipe)) setRecipe("any");
  }, [types, recipe]);

  const sel = items.find((x) => x.key === selKey) ?? null;
  const script = useMemo(() => (sel ? scriptFor(sel) : null), [sel]);
  const vVoice = sel && voice && voice.forScript === scriptKey(sel) ? voice : null;

  const sound = useMemo(() => ({ music, sfx }), [music, sfx]);
  const designs = useMemo(() => new Map(items.map((v) => [v.key, renderVideo(v, { format, measure, captions: false, ...sound })])), [items, format, measure, sound]);
  const design = useMemo(
    () => (sel ? renderVideo(sel, { format, measure, captions, durations: vVoice?.durations, words: vVoice?.words, ...sound, musicSeed: sel.shotSeed + tune }) : null),
    [sel, format, measure, captions, vVoice, sound, tune],
  );

  // The soundtrack (music, effects and voice) is mixed ahead of time, so play starts at once
  useEffect(() => {
    if (!design) return;
    let live = true;
    const voiceBuf = vVoice?.buffer ?? null;
    const id = setTimeout(() => {
      renderSoundtrack(design, voiceBuf, samples)
        .then((buffer) => live && setMix({ design, voice: voiceBuf, buffer }))
        .catch(() => live && setMix({ design, voice: voiceBuf, buffer: null }));
    }, 250);
    return () => {
      live = false;
      clearTimeout(id);
    };
  }, [design, vVoice, samples]);
  const mixReady = mix && mix.design === design && mix.voice === (vVoice?.buffer ?? null) ? mix : null;
  const total = design ? totalDuration(design) : 0;

  // A newly opened video shows its hook, landed (not the empty first frame)
  const openedKey = useRef<string | null>(null);
  useEffect(() => {
    if (!design || !sel || openedKey.current === sel.key) return;
    openedKey.current = sel.key;
    setT(posterTime(design));
  }, [design, sel]);

  useEffect(() => {
    if (!design) return;
    let live = true;
    loadAssets(design).then((a) => live && setBigAssets(new Map(a)));
    return () => {
      live = false;
    };
  }, [design]);

  // The big player: draws the current frame; plays in real time when playing
  const tRef = useRef(0);
  useEffect(() => {
    tRef.current = t;
  }, [t]);
  useEffect(() => {
    const c = bigRef.current;
    if (!c || !design || !bigAssets) return;
    const cssW = c.parentElement?.clientWidth ?? 360;
    if (!playing) return paint(c, design, bigAssets, t, cssW);
    let raf = 0;
    let last = performance.now();
    let shown = tRef.current;
    let lastState = 0;
    const tick = (now: number) => {
      shown = (shown + (now - last) / 1000) % total;
      last = now;
      paint(c, design, bigAssets, shown, cssW);
      if (now - lastState > 120) {
        lastState = now;
        setT(shown);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // t is only read when paused (playing reads tRef)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [design, bigAssets, playing, total, playing ? 0 : t]);

  // The soundtrack plays along with the preview (and loops with it)
  useEffect(() => {
    const buf = mixReady?.buffer;
    if (!playing || !buf) return;
    const ac = (acRef.current ??= new AudioContext());
    void ac.resume();
    const src = ac.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.connect(ac.destination);
    src.start(0, tRef.current % buf.duration);
    return () => {
      try {
        src.stop();
      } catch {
        /* already stopped */
      }
      src.disconnect();
    };
  }, [playing, mixReady]);
  useEffect(() => () => void acRef.current?.close(), []);

  const select = (v: VideoChoice) => {
    setSelKey(v.key);
    setPlaying(false);
    setT(0);
  };

  const replace = (what: VideoReroll) => {
    if (!sel) return;
    const next = rerollVideo(sel, what);
    setItems((xs) => xs.map((x) => (x.key === sel.key ? next : x)));
    setSelKey(next.key);
    setPlaying(false);
    setT(0);
  };

  /* ───────── voice-over ───────── */

  const makePack = async () => {
    if (!pack) return;
    setBusy("voice");
    try {
      const got = await fetchSounds(pack.items.map((x) => x.id));
      setSamples((s) => ({ ...s, ...got }));
      setPack({ ...pack, items: pack.items.map((x) => ({ ...x, saved: true })) });
      toast.success("Sound pack saved. Every video uses it from now on.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "ElevenLabs couldn't make the sounds.");
    } finally {
      setBusy(null);
    }
  };

  /**
   * The voice-over, one line per scene in the brand voice. Lines said
   * before (in any video) come from the sound library at no cost. Each
   * scene then lasts as long as its line, plus a breath.
   */
  const generateVoice = async () => {
    if (!sel) return;
    setPlaying(false);
    setBusy("voice");
    try {
      const plain = renderVideo(sel, { format, measure });
      const lines = voLines(plain);
      let saved = 0;
      const clips = await Promise.all(
        lines.map(async (l) => {
          if (!l.speak) return null;
          const res = await fetch("/api/admin/studio/voice", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: l.speak }) });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(data.error ?? "ElevenLabs couldn't make the audio.");
          if (data.cached) saved++;
          return { buffer: await decode64(data.audio), alignment: (data.alignment ?? null) as Alignment | null };
        }),
      );
      const last = lines.length - 1;
      const durations = clips.map((c, i) => (c ? Math.max(i === 0 ? 1.8 : 2.4, LINE_LEAD + c.buffer.duration + LINE_GAP + (i === last ? 1.2 : 0)) : plain.scenes[i].duration));
      const total = durations.reduce((a, b) => a + b, 0);
      if (total > MAX_SECONDS) throw new Error(`The read runs ${Math.round(total)}s, over the ${MAX_SECONDS}s limit. Pick a shorter video.`);
      let at = 0;
      const placed: { buffer: AudioBuffer; at: number }[] = [];
      clips.forEach((c, i) => {
        if (c) placed.push({ buffer: c.buffer, at: at + LINE_LEAD });
        at += durations[i];
      });
      const buffer = await placeVoice(placed, total);
      // Captions follow ElevenLabs' own word timing, so they stay in sync with the read
      const words = clips.map((c, i) => (c?.alignment ? captionWordTimes(plain.scenes[i].vo ?? "", spokenWordStarts(c.alignment), LINE_LEAD) : undefined));
      setVoice({ forScript: scriptKey(sel), buffer, durations, words });
      setT(0);
      const made = clips.filter(Boolean).length - saved;
      toast.success(saved ? `Voice ready: ${saved} line${saved === 1 ? "" : "s"} from the library, ${made} new.` : "Voice ready. Lines are saved for reuse.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "ElevenLabs couldn't make the audio.");
    } finally {
      setBusy(null);
    }
  };

  const removeVoice = () => {
    setVoice(null);
  };

  /* ───────── export ───────── */

  const name = sel ? `duka-${sel.recipe}-${sel.cat}-${formatId}` : "duka-video";

  const exportMp4 = async () => {
    if (!design) return;
    setPlaying(false);
    setBusy("video");
    setProgress(0);
    const ac = new AbortController();
    abortRef.current = ac;
    try {
      const soundtrack = mixReady ? mixReady.buffer : await renderSoundtrack(design, vVoice?.buffer ?? null, samples);
      const { blob, ext } = await exportVideo(design, setProgress, ac.signal, soundtrack);
      download(blob, `${name}.${ext}`);
      toast.success(ext === "mp4" ? "Video downloaded" : "Video downloaded (WebM: this browser can't make MP4 with sound)");
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) toast.error(e instanceof Error ? e.message : "The video couldn't be made.");
    } finally {
      abortRef.current = null;
      setBusy(null);
    }
  };

  const caption = useMemo(() => {
    if (!script) return "";
    const points = script.beats.filter((b) => b.role !== "hook" && b.role !== "cta").map((b) => b.content.headline.replace(/\*/g, ""));
    const end = script.beats[script.beats.length - 1].content;
    return socialPost({ ...EMPTY_CONTENT, headline: script.title, points, cta: end.cta, link: "dukanigeria.com" }, platform);
  }, [script, platform]);

  const at = design ? sceneAt(design, t) : { index: 0, local: 0 };

  return (
    <div className="grid gap-5 xl:grid-cols-[260px_minmax(0,1fr)_380px]">
      {/* ───────── Left: what to make ───────── */}
      <aside className="space-y-5 xl:sticky xl:top-20 xl:self-start">
        <section className="space-y-3 rounded-xl border p-4" style={card}>
          <div>
            <Label>Size</Label>
            <div className="grid gap-1.5">
              {SIZES.map((s) => (
                <button key={s.id} type="button" onClick={() => setFormatId(s.id)} aria-pressed={formatId === s.id} className={`rounded-lg border px-3 py-2 text-left text-[13px] font-bold ${formatId === s.id ? "border-amber-500 bg-amber-50 dark:bg-amber-500/15" : "hover:border-zinc-400"}`} style={formatId === s.id ? { color: "var(--text-primary)" } : { borderColor: "var(--border)", color: "var(--text-primary)" }}>
                  {s.name} <span className="font-medium" style={{ color: "var(--text-muted)" }}>· {s.hint}</span>
                </button>
              ))}
            </div>
          </div>
          <div>
            <Label>Video type</Label>
            <select value={recipe} onChange={(e) => setRecipe(e.target.value as RecipeId | "any")} className="w-full rounded-lg border px-3 py-2 text-sm" style={input}>
              <option value="any">Any type (a mix)</option>
              {RECIPES.map((x) => (
                <option key={x.id} value={x.id} disabled={!types.some((y) => y.id === x.id)}>
                  {x.name} · {x.seconds}
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-[11px]" style={{ color: "var(--text-muted)" }}>
              {recipe === "any" ? "Each video picks a type that suits the category." : recipeById(recipe).blurb}
            </p>
          </div>
          <p className="text-[11px] font-semibold tabular-nums" style={{ color: "var(--text-muted)" }}>
            {videoVariety(recipe).toLocaleString("en-NG")} possible videos per size
          </p>
        </section>

        <section className="space-y-2 rounded-xl border p-4" style={card}>
          <Label>Category</Label>
          <div className="grid max-h-[420px] gap-1 overflow-y-auto pr-1">
            {cats.map((id) => {
              const c = categoryById(id);
              return (
                <button key={id} type="button" onClick={() => setCat(id)} aria-pressed={cat === id} className={`rounded-lg border px-3 py-1.5 text-left transition-colors ${cat === id ? "border-amber-500 bg-amber-50 dark:bg-amber-500/15" : "hover:border-zinc-400"}`} style={cat === id ? undefined : { borderColor: "var(--border)" }}>
                  <span className="block text-[13px] font-bold" style={{ color: "var(--text-primary)" }}>{c.name}</span>
                  <span className="block text-[11px]" style={{ color: "var(--text-muted)" }}>{c.blurb}</span>
                </button>
              );
            })}
          </div>
        </section>
      </aside>

      {/* ───────── Middle: the batch ───────── */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
            {categoryById(cat).name} videos <span className="font-medium" style={{ color: "var(--text-muted)" }}>· hover to play, click to open</span>
          </p>
          <button type="button" onClick={() => make(false)} className={btn} style={btnStyle}>
            <Shuffle className="h-4 w-4" /> New batch
          </button>
        </div>
        <div className={`grid gap-3 ${format.height > format.width ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-2"}`}>
          {items.map((v) => {
            const d = designs.get(v.key);
            if (!d) return null;
            return <VideoCard key={v.key} design={d} on={v.key === selKey} onClick={() => select(v)} label={`${recipeById(v.recipe).name}: ${scriptFor(v).title}`} sub={`${recipeById(v.recipe).name} · ${Math.round(totalDuration(d))}s`} />;
          })}
        </div>
        <button type="button" onClick={() => make(true)} className={`${btn} w-full justify-center`} style={btnStyle}>
          <RefreshCw className="h-4 w-4" /> Load {BATCH} more
        </button>
      </section>

      {/* ───────── Right: the open video ───────── */}
      <aside className="space-y-4 xl:sticky xl:top-20 xl:self-start">
        {sel && design && script ? (
          <>
            <section className="space-y-3 rounded-xl border p-4" style={card}>
              <div className="mx-auto overflow-hidden rounded-lg" style={{ width: format.height > format.width ? "min(100%, calc(60vh * 0.5625))" : "100%" }}>
                <canvas ref={bigRef} className="block h-auto w-full" style={{ aspectRatio: `${design.width} / ${design.height}` }} />
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setPlaying((p) => !p)} className={btn} style={btnStyle} aria-label={playing ? "Pause" : "Play"}>
                  {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                </button>
                <input type="range" min={0} max={total} step={0.05} value={Math.min(t, total)} onChange={(e) => (setPlaying(false), setT(Number(e.target.value)))} className="flex-1 accent-amber-500" aria-label="Time" />
                <span className="w-16 text-right text-xs tabular-nums" style={{ color: "var(--text-muted)" }}>{t.toFixed(1)} / {total.toFixed(0)}s</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => replace("script")} className={btn} style={btnStyle}><Sparkles className="h-4 w-4" /> New words</button>
                <button type="button" onClick={() => replace("shots")} className={btn} style={btnStyle}><Film className="h-4 w-4" /> New shots</button>
                <button type="button" onClick={() => replace("palette")} className={btn} style={btnStyle}><PaletteIcon className="h-4 w-4" /> New colours</button>
                <button type="button" onClick={() => replace("all")} className={btn} style={btnStyle}><Shuffle className="h-4 w-4" /> Shuffle all</button>
              </div>
            </section>

            <section className="space-y-2 rounded-xl border p-4" style={card}>
              <Label>Scenes · {recipeById(sel.recipe).name}</Label>
              <ol className="space-y-1.5">
                {script.beats.map((b, i) => (
                  <li key={i}>
                    <button
                      type="button"
                      onClick={() => {
                        setPlaying(false);
                        setT(design.scenes.slice(0, i).reduce((s, x) => s + x.duration, 0) + Math.min(1.2, design.scenes[i].duration - 0.3));
                      }}
                      className={`w-full rounded-lg border px-2.5 py-1.5 text-left text-[12px] ${at.index === i ? "border-amber-500" : ""}`}
                      style={at.index === i ? { color: "var(--text-primary)" } : { borderColor: "var(--border)", color: "var(--text-primary)" }}
                    >
                      <span className="font-bold">{i + 1}. {b.role === "cta" ? "End card" : b.role[0].toUpperCase() + b.role.slice(1)}</span>
                      <span className="tabular-nums" style={{ color: "var(--text-muted)" }}> · {design.scenes[i].duration.toFixed(1)}s</span>
                      <span className="block" style={{ color: "var(--text-secondary)" }}>{b.vo}</span>
                    </button>
                  </li>
                ))}
              </ol>
            </section>

            <section className="space-y-3 rounded-xl border p-4" style={card}>
              <Label>Sound</Label>
              <div className="flex items-center gap-2">
                <Music className="h-4 w-4 shrink-0" style={{ color: "var(--text-muted)" }} />
                <select value={music} onChange={(e) => setMusic(e.target.value as MusicMood | "auto" | "off")} className="min-w-0 flex-1 rounded-lg border px-2 py-1.5 text-sm" style={input} aria-label="Music">
                  <option value="auto">Music: auto{design.audio?.music ? ` (${MOODS[design.audio.music.mood].name})` : ""}</option>
                  {MOOD_IDS.map((m) => (
                    <option key={m} value={m}>
                      {MOODS[m].name}: {MOODS[m].blurb}
                    </option>
                  ))}
                  <option value="off">No music</option>
                </select>
                <button type="button" onClick={() => setTune((n) => n + 1)} disabled={music === "off"} className={btn} style={btnStyle} title="Same mood, a new tune">
                  <Shuffle className="h-4 w-4" /> Tune
                </button>
              </div>
              {design.audio?.music && (
                <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                  Original music made here, so it&apos;s free to post anywhere. {design.audio.music.bpm} BPM{vVoice ? "; it dips under the voice." : ", and every cut lands on the beat."}
                </p>
              )}
              <label className="flex items-center gap-2 text-sm" style={{ color: "var(--text-primary)" }}>
                <input type="checkbox" checked={sfx} onChange={(e) => setSfx(e.target.checked)} className="accent-amber-500" />
                Sound effects (whooshes, taps, pops, ka-ching)
              </label>
              {sfx && pack && (
                <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                  {pack.items.every((x) => x.saved) ? (
                    "Using Duka's ElevenLabs sound pack."
                  ) : pack.enabled ? (
                    <>
                      Using built-in sounds.{" "}
                      <button type="button" onClick={makePack} disabled={busy !== null} className="font-semibold text-amber-600 underline disabled:opacity-50">
                        Make the brand pack with ElevenLabs
                      </button>{" "}
                      ({pack.items.filter((x) => !x.saved).length} sounds, made once and saved).
                    </>
                  ) : (
                    "Using built-in sounds."
                  )}
                </p>
              )}
              <label className="flex items-center gap-2 text-sm" style={{ color: "var(--text-primary)" }}>
                <input type="checkbox" checked={captions} onChange={(e) => setCaptions(e.target.checked)} className="accent-amber-500" />
                <Captions className="h-4 w-4" /> Burn in captions
              </label>
              {vVoice ? (
                <div className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm" style={btnStyle}>
                  <span className="inline-flex items-center gap-1.5"><Mic className="h-4 w-4 text-amber-500" /> Voice added · {vVoice.buffer.duration.toFixed(0)}s</span>
                  <button type="button" onClick={removeVoice} aria-label="Remove voice" className="rounded p-1 hover:bg-zinc-100 dark:hover:bg-zinc-800"><Trash2 className="h-4 w-4" /></button>
                </div>
              ) : voiceApi?.enabled ? (
                <div className="space-y-2">
                  <button type="button" onClick={generateVoice} disabled={busy !== null} className={`${btn} w-full justify-center`} style={btnStyle}>
                    {busy === "voice" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mic className="h-4 w-4" />} Make the voice-over
                  </button>
                  <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>Read by {voiceApi.voice}, Duka&apos;s brand voice. New lines use ElevenLabs credits; lines said before play free from the sound library.</p>
                </div>
              ) : (
                <p className="text-[12px]" style={{ color: "var(--text-muted)" }}>ElevenLabs isn&apos;t set up, so videos export without a voice. Download the script below to record one.</p>
              )}
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => download(new Blob([srt(design)], { type: "text/plain" }), `${name}.srt`)} className={btn} style={btnStyle}><FileText className="h-4 w-4" /> SRT captions</button>
                <button type="button" onClick={() => download(new Blob([teamScript(design, script.title)], { type: "text/plain" }), `${name}-script.txt`)} className={btn} style={btnStyle}><FileText className="h-4 w-4" /> Script</button>
              </div>
            </section>

            <section className="space-y-3 rounded-xl border p-4" style={card}>
              <Label>Export</Label>
              {busy === "video" ? (
                <div className="space-y-2">
                  <div className="h-2 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                    <div className="h-full bg-amber-500 transition-all" style={{ width: `${Math.round(progress * 100)}%` }} />
                  </div>
                  <button type="button" onClick={() => abortRef.current?.abort()} className={`${btn} w-full justify-center`} style={btnStyle}><X className="h-4 w-4" /> Cancel ({Math.round(progress * 100)}%)</button>
                </div>
              ) : (
                <button type="button" onClick={exportMp4} disabled={busy !== null} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500 px-3 py-2.5 text-sm font-bold text-black disabled:opacity-50">
                  <Download className="h-4 w-4" /> Download MP4{design.audio || vVoice ? " with sound" : ""}
                </button>
              )}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <Label>Caption</Label>
                  <select value={platform} onChange={(e) => setPlatform(e.target.value as Platform)} className="rounded-md border px-2 py-1 text-xs" style={input} aria-label="Platform">
                    <option value="instagram">Instagram</option>
                    <option value="tiktok">TikTok</option>
                    <option value="whatsapp">WhatsApp status</option>
                  </select>
                </div>
                <textarea readOnly value={caption} rows={6} className="w-full rounded-lg border px-3 py-2 text-[12px]" style={input} aria-label="Caption" />
                <button type="button" onClick={() => copyText(caption, "Caption")} className={`${btn} mt-2`} style={btnStyle}><Copy className="h-4 w-4" /> Copy caption</button>
              </div>
            </section>
          </>
        ) : (
          <section className="rounded-xl border p-6 text-center text-sm" style={{ ...card, color: "var(--text-muted)" }}>
            Pick a video to play it here.
          </section>
        )}
      </aside>
    </div>
  );
}
