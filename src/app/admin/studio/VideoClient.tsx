"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  Captions as CaptionsIcon,
  Check,
  ChevronDown,
  Copy,
  Download,
  FileText,
  Film,
  Gauge,
  Layers,
  ListVideo,
  Loader2,
  Mic,
  Music,
  Palette as PaletteIcon,
  Pause,
  Play,
  Plus,
  Rocket,
  Shuffle,
  SkipBack,
  Smartphone,
  Sparkles,
  Trash2,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";
import toast from "react-hot-toast";
import { canvasMeasure, ensureFonts, loadAssets } from "@/lib/studio/assets";
import { decodeAudio, download, exportVideo } from "@/lib/studio/export";
import { approxMeasure } from "@/lib/studio/layout";
import { categoryById, type CategoryId } from "@/lib/studio/posts";
import { EMPTY_CONTENT, formatById } from "@/lib/studio/presets";
import { drawFrame, sceneAt, type Assets } from "@/lib/studio/render";
import { socialPost, type Platform } from "@/lib/studio/social";
import { CAPTION_STYLES, MAX_SECONDS, totalDuration, type CaptionStyle, type Design, type MusicMood } from "@/lib/studio/types";
import { type Alignment, scaleAlignment, srt, teamScript, voiceScript, voiceTiming } from "@/lib/studio/voice";
import { generateVideos, recipesFor, renderVideo, rerollVideo, scriptFor, videoCats, videoVariety, type VideoChoice, type VideoReroll } from "@/lib/studio/video/generator";
import { RECIPES, recipeById, type RecipeId } from "@/lib/studio/video/recipes";
import { CUE_SAMPLE, MOOD_IDS, MOODS, VOICE_SPEED, placeVoice, renderSoundtrack, sliceAudio, timeStretch, type CueKind, type SfxSamples } from "@/lib/studio/video/audio";
import { LINE_LEAD } from "@/lib/studio/brand-voice";

// The video generator, laid out like an editor: a toolbar (what to make,
// new batch, export), a dock of tools, the preview stage with its scene
// timeline and the batch underneath, and an inspector for the open tool.
// On phones the dock sits at the bottom and each tool opens as a sheet.

const BATCH = 6;
const SIZES = [
  { id: "story", name: "Reel / TikTok / Shorts", short: "9:16", w: 9, h: 16 },
  { id: "portrait", name: "Feed video", short: "4:5", w: 4, h: 5 },
  { id: "square", name: "Square video", short: "1:1", w: 1, h: 1 },
];
const RECIPE_ICONS: Record<RecipeId, LucideIcon> = { pain: Zap, story: BookOpen, triple: Layers, walk: Smartphone, start: Rocket };

type Tool = "scenes" | "voice" | "captions" | "sound" | "look" | "export";
const TOOLS: { id: Tool; name: string; icon: LucideIcon }[] = [
  { id: "scenes", name: "Scenes", icon: ListVideo },
  { id: "voice", name: "Voice", icon: Mic },
  { id: "captions", name: "Captions", icon: CaptionsIcon },
  { id: "sound", name: "Sound", icon: Music },
  { id: "look", name: "Look", icon: PaletteIcon },
  { id: "export", name: "Export", icon: Download },
];

const SPEED_PRESETS = [1, 1.15, 1.3, 1.45];
const CAPTION_SIZES = [
  { id: 0.85, name: "S" },
  { id: 1, name: "M" },
  { id: 1.2, name: "L" },
];
const CAPTION_SPOTS = [
  { id: 0.22, name: "Top" },
  { id: 0.5, name: "Middle" },
  { id: 0, name: "Bottom" },
];

const surface = { background: "var(--bg)", borderColor: "var(--border)" };
const field = { background: "var(--bg)", borderColor: "var(--border)", color: "var(--text-primary)" };
const btn = "inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold transition-colors hover:bg-zinc-100 disabled:opacity-50 dark:hover:bg-zinc-800";
const btnStyle = { borderColor: "var(--border)", color: "var(--text-primary)" };
const primary = "inline-flex items-center justify-center gap-2 rounded-lg bg-amber-500 px-3 py-2 text-sm font-bold text-black transition hover:bg-amber-400 disabled:opacity-50";

/** Saved between visits: how this admin likes their videos */
interface Prefs {
  captions: boolean;
  captionStyle: CaptionStyle;
  captionScale: number;
  /** 0 = the format's own spot, above the platform's buttons */
  captionY: number;
  speed: number;
  music: MusicMood | "auto" | "off";
  sfx: boolean;
  cinematic: boolean;
}
const PREFS: Prefs = { captions: true, captionStyle: "box", captionScale: 1, captionY: 0, speed: VOICE_SPEED.def, music: "auto", sfx: true, cinematic: true };
const PREFS_KEY = "duka.studio.video.prefs";

const Label = ({ children }: { children: React.ReactNode }) => (
  <p className="mb-2 text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
    {children}
  </p>
);
const Hint = ({ children }: { children: React.ReactNode }) => (
  <span className="block text-[11px] font-normal leading-relaxed" style={{ color: "var(--text-muted)" }}>
    {children}
  </span>
);

/** An on/off switch with its label */
function Switch({ on, set, children }: { on: boolean; set: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => set(!on)} className="flex w-full items-center justify-between gap-3 py-1.5 text-left text-sm" style={{ color: "var(--text-primary)" }}>
      <span className="min-w-0">{children}</span>
      <span className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${on ? "bg-amber-500" : "bg-zinc-300 dark:bg-zinc-700"}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? "left-[22px]" : "left-0.5"}`} />
      </span>
    </button>
  );
}

/** A row of choices, one picked */
function Segmented<T extends string | number>({ value, set, options, label }: { value: T; set: (v: T) => void; options: { id: T; name: string }[]; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid gap-1 rounded-lg border p-1" style={{ ...surface, gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => (
        <button key={String(o.id)} type="button" role="radio" aria-checked={value === o.id} onClick={() => set(o.id)} className={`rounded-md px-2 py-1.5 text-xs font-bold transition-colors ${value === o.id ? "bg-amber-500 text-black" : "hover:bg-zinc-100 dark:hover:bg-zinc-800"}`} style={value === o.id ? undefined : { color: "var(--text-secondary)" }}>
          {o.name}
        </button>
      ))}
    </div>
  );
}

/** A small picture of each caption style */
function CaptionSample({ style }: { style: CaptionStyle }) {
  const base = "text-[10px] font-black uppercase leading-none";
  const outline = { textShadow: "0 0 2px #000, 0 0 2px #000, 0 0 2px #000" };
  switch (style) {
    case "box":
      return <span className={`${base} rounded bg-black/85 px-1.5 py-1 text-white`}>Sell <span className="text-amber-400">more</span></span>;
    case "bold":
      return <span className={`${base} text-white`} style={outline}>Sell <span className="text-amber-400">more</span></span>;
    case "highlight":
      return <span className={`${base} text-white`} style={outline}>Sell <span className="rounded bg-amber-500 px-1 py-0.5 text-black" style={{ textShadow: "none" }}>more</span></span>;
    case "word":
      return <span className="text-[15px] font-black uppercase leading-none text-white" style={outline}>More</span>;
    default:
      return <span className="rounded-full bg-black/55 px-2 py-1 text-[10px] font-semibold leading-none text-white">Sell more</span>;
  }
}

/** Draws one frame of a video into a canvas of any size */
function paint(canvas: HTMLCanvasElement, design: Design, assets: Assets, t: number, cssW: number) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.max(1, Math.round(cssW * dpr));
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
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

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
    if (!hover) return paint(c, design, assets, posterTime(design), 160);
    // Hovering plays the video on a loop
    let raf = 0;
    const start = performance.now();
    const total = totalDuration(design);
    const tick = (now: number) => {
      paint(c, design, assets, ((now - start) / 1000) % total, 160);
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
      title={label}
      className={`relative shrink-0 snap-start overflow-hidden rounded-lg ring-2 transition ${on ? "ring-amber-500" : "ring-transparent hover:ring-zinc-400"} ${design.height > design.width ? "w-[84px] sm:w-24" : "w-32 sm:w-36"}`}
    >
      <canvas ref={ref} className="block h-auto w-full bg-zinc-200 dark:bg-zinc-800" style={{ aspectRatio: `${design.width} / ${design.height}` }} />
      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-1.5 pb-1 pt-4 text-left text-[10px] font-bold leading-tight text-white">{sub}</span>
      {on && (
        <span className="absolute right-1 top-1 grid h-5 w-5 place-items-center rounded-full bg-amber-500 text-black">
          <Check className="h-3 w-3" />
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

/** ElevenLabs' read, as it came back: re-timed locally for any speed, at no cost */
interface Read {
  forScript: string;
  clip: AudioBuffer;
  alignment: Alignment;
  vs: ReturnType<typeof voiceScript>;
  plain: Design;
  roles: Parameters<typeof voiceTiming>[4];
}

interface Voice {
  forScript: string;
  speed: number;
  buffer: AudioBuffer;
  durations: number[] | null;
  /** When each caption word is spoken, per scene */
  words: (number[] | undefined)[];
}

const scriptKey = (v: VideoChoice) => `${v.recipe}:${v.cat}:${v.scriptSeed}`;

/** The read at one speed, cut into scene lines and placed on the timeline */
async function timeRead(read: Read, speed: number): Promise<Voice> {
  const clip = timeStretch(read.clip, speed);
  const timing = voiceTiming(read.plain, read.vs, scaleAlignment(read.alignment, speed), clip.duration, read.roles);
  if (timing.total > MAX_SECONDS) throw new Error(`At ${speed.toFixed(2)}× the read runs ${Math.round(timing.total)}s, over the ${MAX_SECONDS}s limit. Try a faster speed.`);
  let at = 0;
  const placed: { buffer: AudioBuffer; at: number }[] = [];
  timing.durations.forEach((d, i) => {
    const seg = timing.segments[i];
    if (seg) placed.push({ buffer: sliceAudio(clip, seg[0], seg[1]), at: at + LINE_LEAD });
    at += d;
  });
  const buffer = await placeVoice(placed, timing.total);
  return { forScript: read.forScript, speed, buffer, durations: timing.durations, words: timing.words };
}

export default function VideoClient() {
  const cats = useMemo(() => videoCats(), []);
  const [cat, setCat] = useState<CategoryId>("pain");
  const [recipe, setRecipe] = useState<RecipeId | "any">("any");
  const [formatId, setFormatId] = useState("story");
  const [items, setItems] = useState<VideoChoice[]>([]);
  const [selKey, setSelKey] = useState<string | null>(null);
  const [fontsReady, setFontsReady] = useState(false);
  const [prefs, setPrefs] = useState<Prefs>(PREFS);
  const [platform, setPlatform] = useState<Platform>("instagram");
  const [read, setRead] = useState<Read | null>(null);
  const [voice, setVoice] = useState<Voice | null>(null);
  const [retiming, setRetiming] = useState(false);
  const [voiceApi, setVoiceApi] = useState<{ enabled: boolean; voice: string } | null>(null);
  const [pack, setPack] = useState<{ enabled: boolean; items: { id: string; name: string; saved: boolean }[] } | null>(null);
  const [samples, setSamples] = useState<SfxSamples>({});
  const [busy, setBusy] = useState<null | "voice" | "video">(null);
  const [progress, setProgress] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);
  const [bigAssets, setBigAssets] = useState<Assets | null>(null);
  const [tune, setTune] = useState(0);
  const [mix, setMix] = useState<{ design: Design; voice: AudioBuffer | null; buffer: AudioBuffer | null } | null>(null);
  const [tool, setTool] = useState<Tool>("scenes");
  const [sheet, setSheet] = useState(false);
  const [picker, setPicker] = useState(false);
  const [stageW, setStageW] = useState(0);
  const acRef = useRef<AudioContext | null>(null);
  const bigRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const set = useCallback(<K extends keyof Prefs>(k: K, v: Prefs[K]) => setPrefs((p) => ({ ...p, [k]: v })), []);
  const { captions, music, sfx, cinematic, speed } = prefs;

  const format = formatById(formatId);
  const size = SIZES.find((s) => s.id === formatId) ?? SIZES[0];
  const measure = useMemo(() => (fontsReady ? canvasMeasure() : approxMeasure), [fontsReady]);

  // Saved preferences, then the voice and sound set-up
  const loaded = useRef(false);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PREFS_KEY) ?? "null");
      if (saved && typeof saved === "object") setPrefs({ ...PREFS, ...saved });
    } catch {
      /* first visit */
    }
    loaded.current = true;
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
  useEffect(() => {
    if (loaded.current) localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  }, [prefs]);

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

  // The read re-timed whenever the speed changes (no new ElevenLabs request)
  useEffect(() => {
    if (!read) return;
    let live = true;
    setRetiming(true);
    const id = setTimeout(() => {
      timeRead(read, speed)
        .then((v) => live && setVoice(v))
        .catch((e) => live && toast.error(e instanceof Error ? e.message : "Couldn't re-time the voice."))
        .finally(() => live && setRetiming(false));
    }, 220);
    return () => {
      live = false;
      clearTimeout(id);
    };
  }, [read, speed]);
  const vVoice = sel && voice && voice.forScript === scriptKey(sel) ? voice : null;
  const vRead = sel && read && read.forScript === scriptKey(sel) ? read : null;

  const sound = useMemo(() => ({ music, sfx }), [music, sfx]);
  const captionLook = useMemo(() => ({ style: prefs.captionStyle, scale: prefs.captionScale, y: prefs.captionY || undefined }), [prefs.captionStyle, prefs.captionScale, prefs.captionY]);
  const designs = useMemo(() => new Map(items.map((v) => [v.key, renderVideo(v, { format, measure, captions: false, ...sound })])), [items, format, measure, sound]);
  const design = useMemo(
    () => (sel ? renderVideo(sel, { format, measure, captions, captionLook, durations: vVoice?.durations, words: vVoice?.words, ...sound, cinematic, musicSeed: sel.shotSeed + tune }) : null),
    [sel, format, measure, captions, captionLook, vVoice, sound, cinematic, tune],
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

  // The preview repaints when its box changes size (rotating a phone, resizing the window)
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setStageW(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // The big player: draws the current frame; plays in real time when playing
  const tRef = useRef(0);
  useEffect(() => {
    tRef.current = t;
  }, [t]);
  useEffect(() => {
    const c = bigRef.current;
    if (!c || !design || !bigAssets) return;
    const cssW = c.parentElement?.clientWidth || 320;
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
  }, [design, bigAssets, playing, total, stageW, playing ? 0 : t]);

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

  // Space plays and pauses; Escape closes the picker or the sheet
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (e.key === "Escape") {
        setPicker(false);
        setSheet(false);
      } else if (e.key === " " && tag !== "INPUT" && tag !== "TEXTAREA" && tag !== "SELECT" && tag !== "BUTTON") {
        e.preventDefault();
        setPlaying((p) => !p);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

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

  const seekScene = (i: number) => {
    if (!design) return;
    setPlaying(false);
    setT(design.scenes.slice(0, i).reduce((s, x) => s + x.duration, 0) + Math.min(1.2, design.scenes[i].duration - 0.3));
  };

  const openTool = (id: Tool) => {
    setTool(id);
    setSheet(true);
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
   * The voice-over: the whole script in one ElevenLabs read (v3 reads best
   * that way), kept as it came back. It is then sped up to the chosen speed
   * and split into scene lines here, so changing the speed later is free.
   */
  const generateVoice = async () => {
    if (!sel) return;
    setPlaying(false);
    setBusy("voice");
    try {
      const plain = renderVideo(sel, { format, measure });
      const vs = voiceScript(plain);
      if (!vs.text) throw new Error("This video has no voice-over lines.");
      const res = await fetch("/api/admin/studio/voice", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: vs.text }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "ElevenLabs couldn't make the audio.");
      if (!data.alignment) throw new Error("ElevenLabs didn't send timings for the read. Try again.");
      const clip = await decode64(data.audio);
      const next: Read = { forScript: scriptKey(sel), clip, alignment: data.alignment as Alignment, vs, plain, roles: scriptFor(sel).beats.map((b) => b.role) };
      // Time it now, so a read that's too long is caught before it replaces the last one
      setVoice(await timeRead(next, speed));
      setRead(next);
      setT(0);
      toast.success(data.cached ? "Voice ready, from the library (no ElevenLabs credits used)." : "Voice ready. It's saved for reuse.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "ElevenLabs couldn't make the audio.");
    } finally {
      setBusy(null);
    }
  };

  const removeVoice = () => {
    setRead(null);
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
  const tall = format.height > format.width;

  /* ───────── tool panels ───────── */

  const rerolls = (
    <div className="grid grid-cols-2 gap-2">
      <button type="button" onClick={() => replace("script")} className={btn} style={btnStyle}><Sparkles className="h-4 w-4" /> New words</button>
      <button type="button" onClick={() => replace("shots")} className={btn} style={btnStyle}><Film className="h-4 w-4" /> New shots</button>
      <button type="button" onClick={() => replace("palette")} className={btn} style={btnStyle}><PaletteIcon className="h-4 w-4" /> New colours</button>
      <button type="button" onClick={() => replace("all")} className={btn} style={btnStyle}><Shuffle className="h-4 w-4" /> Shuffle all</button>
    </div>
  );

  const exportButton = busy === "video" ? (
    <div className="space-y-2">
      <div className="h-2 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
        <div className="h-full bg-amber-500 transition-all" style={{ width: `${Math.round(progress * 100)}%` }} />
      </div>
      <button type="button" onClick={() => abortRef.current?.abort()} className={`${btn} w-full`} style={btnStyle}><X className="h-4 w-4" /> Cancel ({Math.round(progress * 100)}%)</button>
    </div>
  ) : (
    <button type="button" onClick={exportMp4} disabled={busy !== null || !design} className={`${primary} w-full py-2.5`}>
      <Download className="h-4 w-4" /> Download MP4{design?.audio || vVoice ? " with sound" : ""}
    </button>
  );

  const panel = (id: Tool) => {
    if (!sel || !design || !script) return <Hint>Pick a video from the batch to edit it.</Hint>;
    switch (id) {
      case "scenes":
        return (
          <div className="space-y-4">
            <div>
              <Label>{recipeById(sel.recipe).name} · {design.scenes.length} scenes · {Math.round(total)}s</Label>
              <ol className="space-y-1.5">
                {script.beats.map((b, i) => (
                  <li key={i}>
                    <button type="button" onClick={() => seekScene(i)} className={`flex w-full gap-2.5 rounded-lg border p-2 text-left transition-colors ${at.index === i ? "border-amber-500 bg-amber-50 dark:bg-amber-500/10" : "hover:bg-zinc-50 dark:hover:bg-zinc-900"}`} style={at.index === i ? undefined : { borderColor: "var(--border)" }}>
                      <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-md text-[11px] font-black ${at.index === i ? "bg-amber-500 text-black" : "bg-zinc-100 dark:bg-zinc-800"}`} style={at.index === i ? undefined : { color: "var(--text-secondary)" }}>{i + 1}</span>
                      <span className="min-w-0 text-[12px]">
                        <span className="font-bold" style={{ color: "var(--text-primary)" }}>{b.role === "cta" ? "End card" : b.role[0].toUpperCase() + b.role.slice(1)}</span>
                        <span className="tabular-nums" style={{ color: "var(--text-muted)" }}> · {design.scenes[i].duration.toFixed(1)}s</span>
                        <span className="mt-0.5 block leading-snug" style={{ color: "var(--text-secondary)" }}>{b.vo}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            </div>
            <div>
              <Label>Remix</Label>
              {rerolls}
            </div>
          </div>
        );
      case "voice":
        return (
          <div className="space-y-5">
            <div className="space-y-2">
              <Label>Voice-over</Label>
              {vVoice ? (
                <div className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-sm" style={btnStyle}>
                  <span className="inline-flex items-center gap-2">
                    <span className="grid h-7 w-7 place-items-center rounded-md bg-amber-500/15"><Mic className="h-4 w-4 text-amber-500" /></span>
                    <span>
                      <span className="block font-semibold">Voice added</span>
                      <span className="block text-[11px] tabular-nums" style={{ color: "var(--text-muted)" }}>{Math.round(vVoice.buffer.duration)}s at {vVoice.speed.toFixed(2)}×{retiming ? " · re-timing…" : ""}</span>
                    </span>
                  </span>
                  <button type="button" onClick={removeVoice} aria-label="Remove voice" className="rounded-md p-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-800"><Trash2 className="h-4 w-4" /></button>
                </div>
              ) : voiceApi?.enabled ? (
                <>
                  <button type="button" onClick={generateVoice} disabled={busy !== null} className={`${primary} w-full py-2.5`}>
                    {busy === "voice" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mic className="h-4 w-4" />} Make the voice-over
                  </button>
                  <Hint>Read by Duka&apos;s brand voice in one take, with captions synced word by word. New lines use ElevenLabs credits; lines said before play free from the sound library.</Hint>
                </>
              ) : (
                <Hint>ElevenLabs isn&apos;t set up, so videos export without a voice. Download the script below to record one.</Hint>
              )}
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>
                  <span className="inline-flex items-center gap-1.5"><Gauge className="h-3.5 w-3.5" /> Speed</span>
                </Label>
                <span className="mb-2 rounded-md bg-zinc-100 px-1.5 py-0.5 text-xs font-bold tabular-nums dark:bg-zinc-800" style={{ color: "var(--text-primary)" }}>{speed.toFixed(2)}×</span>
              </div>
              <input type="range" min={VOICE_SPEED.min} max={VOICE_SPEED.max} step={VOICE_SPEED.step} value={speed} onChange={(e) => set("speed", Number(e.target.value))} className="w-full accent-amber-500" aria-label="Voice speed" />
              <Segmented label="Speed presets" value={SPEED_PRESETS.includes(speed) ? speed : -1} set={(v) => set("speed", v)} options={SPEED_PRESETS.map((s) => ({ id: s, name: `${s}×` }))} />
              <Hint>Same pitch, just quicker. Changing it is free: the same read is re-timed here, scenes and captions follow.</Hint>
            </div>
            <button type="button" onClick={() => download(new Blob([teamScript(design, script.title)], { type: "text/plain" }), `${name}-script.txt`)} className={`${btn} w-full`} style={btnStyle}><FileText className="h-4 w-4" /> Download the script</button>
          </div>
        );
      case "captions":
        return (
          <div className="space-y-5">
            <Switch on={captions} set={(v) => set("captions", v)}>
              <span className="font-semibold">Burn in captions</span>
              <Hint>{vRead ? "Synced to the voice, word by word." : "Timed evenly until you add the voice."}</Hint>
            </Switch>
            <div className={captions ? "space-y-5" : "pointer-events-none space-y-5 opacity-40"}>
              <div>
                <Label>Style</Label>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-2">
                  {CAPTION_STYLES.map((s) => (
                    <button key={s.id} type="button" onClick={() => set("captionStyle", s.id)} aria-pressed={prefs.captionStyle === s.id} className={`overflow-hidden rounded-lg border-2 text-left transition ${prefs.captionStyle === s.id ? "border-amber-500" : "border-transparent hover:border-zinc-400"}`}>
                      <span className="grid h-14 place-items-center bg-gradient-to-br from-zinc-500 to-zinc-700">
                        <CaptionSample style={s.id} />
                      </span>
                      <span className="block px-2 py-1.5 text-[11px] font-bold" style={{ color: "var(--text-primary)", background: "var(--bg-secondary)" }}>{s.name}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <Label>Size</Label>
                <Segmented label="Caption size" value={prefs.captionScale} set={(v) => set("captionScale", v)} options={CAPTION_SIZES} />
              </div>
              <div>
                <Label>Position</Label>
                <Segmented label="Caption position" value={prefs.captionY} set={(v) => set("captionY", v)} options={CAPTION_SPOTS} />
                <div className="mt-1.5"><Hint>Bottom sits just above TikTok and Reels buttons.</Hint></div>
              </div>
            </div>
            <button type="button" onClick={() => download(new Blob([srt(design)], { type: "text/plain" }), `${name}.srt`)} className={`${btn} w-full`} style={btnStyle}><FileText className="h-4 w-4" /> Download SRT captions</button>
          </div>
        );
      case "sound":
        return (
          <div className="space-y-5">
            <div className="space-y-2">
              <Label>Music</Label>
              <div className="flex gap-2">
                <select value={music} onChange={(e) => set("music", e.target.value as Prefs["music"])} className="min-w-0 flex-1 rounded-lg border px-2.5 py-2 text-sm" style={field} aria-label="Music">
                  <option value="auto">Auto{design.audio?.music ? ` (${MOODS[design.audio.music.mood].name})` : ""}</option>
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
              {design.audio?.music && <Hint>Original music made here, free to post anywhere. {design.audio.music.bpm} BPM{vVoice ? "; it dips under the voice." : ", and every cut lands on the beat."}</Hint>}
            </div>
            <div>
              <Switch on={sfx} set={(v) => set("sfx", v)}>
                <span className="font-semibold">Sound effects</span>
                <Hint>Whooshes, taps, pops and ka-ching on cuts and payments.</Hint>
              </Switch>
              {sfx && pack && (
                <Hint>
                  {pack.items.every((x) => x.saved) ? (
                    "Using Duka's ElevenLabs sound pack."
                  ) : pack.enabled ? (
                    <>
                      Using built-in sounds.{" "}
                      <button type="button" onClick={makePack} disabled={busy !== null} className="font-semibold text-amber-600 underline disabled:opacity-50">
                        Make the brand pack
                      </button>{" "}
                      ({pack.items.filter((x) => !x.saved).length} sounds, made once with ElevenLabs and saved).
                    </>
                  ) : (
                    "Using built-in sounds."
                  )}
                </Hint>
              )}
            </div>
          </div>
        );
      case "look":
        return (
          <div className="space-y-5">
            <Switch on={cinematic} set={(v) => set("cinematic", v)}>
              <span className="font-semibold">Film look</span>
              <Hint>Grain, a soft vignette, warm light leaks on every cut.</Hint>
            </Switch>
            <div>
              <Label>Remix the look</Label>
              {rerolls}
            </div>
            <Hint>Each video gets its own moving backdrop (light rays, rings, sparkles, waves…) and a faint pattern such as Ankara or Adire. New shots picks again.</Hint>
          </div>
        );
      case "export":
        return (
          <div className="space-y-5">
            <div className="space-y-2">
              <Label>Video</Label>
              {exportButton}
              <Hint>{format.width}×{format.height} · {Math.round(total)}s{vVoice ? ` · voice at ${vVoice.speed.toFixed(2)}×` : ""}{captions ? ` · ${CAPTION_STYLES.find((s) => s.id === prefs.captionStyle)?.name.toLowerCase()} captions` : ""}</Hint>
            </div>
            <div>
              <div className="mb-2 flex items-center justify-between">
                <Label>Post caption</Label>
                <select value={platform} onChange={(e) => setPlatform(e.target.value as Platform)} className="mb-2 rounded-md border px-2 py-1 text-xs" style={field} aria-label="Platform">
                  <option value="instagram">Instagram</option>
                  <option value="tiktok">TikTok</option>
                  <option value="whatsapp">WhatsApp status</option>
                </select>
              </div>
              <textarea readOnly value={caption} rows={6} className="w-full rounded-lg border px-3 py-2 text-[12px]" style={field} aria-label="Caption" />
              <button type="button" onClick={() => copyText(caption, "Caption")} className={`${btn} mt-2 w-full`} style={btnStyle}><Copy className="h-4 w-4" /> Copy caption</button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => download(new Blob([srt(design)], { type: "text/plain" }), `${name}.srt`)} className={btn} style={btnStyle}><FileText className="h-4 w-4" /> SRT</button>
              <button type="button" onClick={() => download(new Blob([teamScript(design, script.title)], { type: "text/plain" }), `${name}-script.txt`)} className={btn} style={btnStyle}><FileText className="h-4 w-4" /> Script</button>
            </div>
          </div>
        );
    }
  };

  const toolName = TOOLS.find((x) => x.id === tool)!.name;
  const RecipeIcon = recipe === "any" ? Shuffle : RECIPE_ICONS[recipe];

  return (
    <div className="pb-20 lg:pb-0">
      <div className="overflow-hidden rounded-2xl border" style={surface}>
        {/* ───────── Toolbar ───────── */}
        <header className="flex items-center gap-2 border-b px-2.5 py-2 sm:px-3" style={{ borderColor: "var(--border)" }}>
          <button type="button" onClick={() => setPicker(true)} className="flex min-w-0 items-center gap-2.5 rounded-lg px-2 py-1.5 text-left hover:bg-zinc-100 dark:hover:bg-zinc-800" aria-label="Choose size, type and category">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-amber-500 text-black">
              <RecipeIcon className="h-4 w-4" />
            </span>
            <span className="min-w-0">
              <span className="flex items-center gap-1 truncate text-sm font-bold" style={{ color: "var(--text-primary)" }}>
                {categoryById(cat).name} <ChevronDown className="h-3.5 w-3.5 shrink-0" />
              </span>
              <span className="block truncate text-[11px]" style={{ color: "var(--text-muted)" }}>
                {recipe === "any" ? "Any type" : recipeById(recipe).name} · {size.short}
              </span>
            </span>
          </button>
          <div className="ml-auto flex items-center gap-1.5">
            <button type="button" onClick={() => make(false)} className={btn} style={btnStyle} title="Make a new batch">
              <Shuffle className="h-4 w-4" /> <span className="hidden sm:inline">New batch</span>
            </button>
            <button type="button" onClick={() => (window.matchMedia("(min-width: 1024px)").matches ? setTool("export") : openTool("export"))} disabled={!design} className={primary}>
              <Download className="h-4 w-4" /> <span className="hidden sm:inline">Export</span>
            </button>
          </div>
        </header>

        <div className="grid lg:grid-cols-[76px_minmax(0,1fr)_360px]">
          {/* ───────── Dock (desktop) ───────── */}
          <nav aria-label="Tools" className="hidden flex-col gap-1 border-r p-2 lg:flex" style={{ borderColor: "var(--border)" }}>
            {TOOLS.map((x) => (
              <button key={x.id} type="button" onClick={() => setTool(x.id)} aria-pressed={tool === x.id} className={`flex flex-col items-center gap-1 rounded-xl px-1 py-2.5 text-[10px] font-bold transition-colors ${tool === x.id ? "bg-amber-500 text-black" : "hover:bg-zinc-100 dark:hover:bg-zinc-800"}`} style={tool === x.id ? undefined : { color: "var(--text-secondary)" }}>
                <x.icon className="h-5 w-5" />
                {x.name}
              </button>
            ))}
          </nav>

          {/* ───────── Stage ───────── */}
          <main className="min-w-0 space-y-3 p-3 sm:p-5" style={{ background: "var(--bg-secondary)" }}>
            <div ref={stageRef} className="mx-auto [--stage-h:54vh] lg:[--stage-h:min(66vh,760px)]" style={{ width: tall ? "min(100%, calc(var(--stage-h) * 0.5625))" : `min(100%, calc(var(--stage-h) * ${(format.width / format.height).toFixed(4)}))` }}>
              {design ? (
                <button type="button" onClick={() => setPlaying((p) => !p)} className="group relative block w-full overflow-hidden rounded-xl shadow-xl ring-1 ring-black/10" aria-label={playing ? "Pause" : "Play"}>
                  <canvas ref={bigRef} className="block h-auto w-full bg-zinc-200 dark:bg-zinc-800" style={{ aspectRatio: `${design.width} / ${design.height}` }} />
                  {!playing && (
                    <span className="absolute inset-0 grid place-items-center bg-black/0 transition group-hover:bg-black/10">
                      <span className="grid h-14 w-14 place-items-center rounded-full bg-black/55 text-white backdrop-blur-sm transition group-hover:scale-105">
                        <Play className="ml-0.5 h-6 w-6" />
                      </span>
                    </span>
                  )}
                </button>
              ) : (
                <div className="grid aspect-[9/16] place-items-center rounded-xl border border-dashed text-sm" style={{ borderColor: "var(--border-strong)", color: "var(--text-muted)" }}>
                  <Loader2 className="h-5 w-5 animate-spin" />
                </div>
              )}
            </div>

            {/* Transport: play, the scenes as a timeline, time */}
            {design && (
              <div className="mx-auto flex max-w-2xl items-center gap-2">
                <button type="button" onClick={() => (setPlaying(false), setT(0))} className="rounded-lg p-2 hover:bg-zinc-200 dark:hover:bg-zinc-800" aria-label="Back to start" style={{ color: "var(--text-primary)" }}>
                  <SkipBack className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => setPlaying((p) => !p)} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-amber-500 text-black" aria-label={playing ? "Pause" : "Play"}>
                  {playing ? <Pause className="h-4 w-4" /> : <Play className="ml-0.5 h-4 w-4" />}
                </button>
                <div className="relative h-9 flex-1">
                  <div className="absolute inset-x-0 top-1/2 flex h-3 -translate-y-1/2 gap-0.5 overflow-hidden rounded-full">
                    {design.scenes.map((s, i) => {
                      const from = design.scenes.slice(0, i).reduce((a, x) => a + x.duration, 0);
                      const fill = Math.max(0, Math.min(1, (t - from) / s.duration));
                      return (
                        <span key={i} className="relative h-full bg-zinc-300 dark:bg-zinc-700" style={{ flex: s.duration }}>
                          <span className="absolute inset-y-0 left-0 bg-amber-500" style={{ width: `${fill * 100}%` }} />
                        </span>
                      );
                    })}
                  </div>
                  <input type="range" min={0} max={total} step={0.05} value={Math.min(t, total)} onChange={(e) => (setPlaying(false), setT(Number(e.target.value)))} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" aria-label="Time" />
                </div>
                <span className="w-[72px] shrink-0 text-right text-xs font-semibold tabular-nums" style={{ color: "var(--text-secondary)" }}>
                  {fmt(t)} / {fmt(total)}
                </span>
              </div>
            )}

            {/* The batch */}
            <div className="mx-auto max-w-3xl">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                  This batch · {items.length} videos
                </p>
                <p className="hidden text-[11px] sm:block" style={{ color: "var(--text-muted)" }}>Hover to play, click to open</p>
              </div>
              <div className="flex snap-x gap-2 overflow-x-auto pb-2">
                {items.map((v) => {
                  const d = designs.get(v.key);
                  if (!d) return null;
                  return <VideoCard key={v.key} design={d} on={v.key === selKey} onClick={() => select(v)} label={`${recipeById(v.recipe).name}: ${scriptFor(v).title}`} sub={`${recipeById(v.recipe).name} · ${Math.round(totalDuration(d))}s`} />;
                })}
                <button type="button" onClick={() => make(true)} className={`grid shrink-0 snap-start place-items-center rounded-lg border-2 border-dashed text-[11px] font-bold transition hover:border-amber-500 ${tall ? "w-[84px] sm:w-24" : "w-32 sm:w-36"}`} style={{ borderColor: "var(--border-strong)", color: "var(--text-secondary)", aspectRatio: `${format.width} / ${format.height}` }}>
                  <span className="grid place-items-center gap-1">
                    <Plus className="h-5 w-5" /> {BATCH} more
                  </span>
                </button>
              </div>
            </div>
          </main>

          {/* ───────── Inspector (desktop) ───────── */}
          <aside className="hidden border-l lg:block" style={{ borderColor: "var(--border)" }}>
            <div className="sticky top-16 max-h-[calc(100vh-5rem)] overflow-y-auto">
              <div className="flex items-center gap-2 border-b px-4 py-3" style={{ borderColor: "var(--border)" }}>
                {(() => {
                  const Icon = TOOLS.find((x) => x.id === tool)!.icon;
                  return <Icon className="h-4 w-4 text-amber-500" />;
                })()}
                <h2 className="text-sm font-black" style={{ color: "var(--text-primary)" }}>{toolName}</h2>
                {script && <span className="ml-auto truncate pl-2 text-[11px]" style={{ color: "var(--text-muted)" }}>{script.title}</span>}
              </div>
              <div className="p-4">{panel(tool)}</div>
            </div>
          </aside>
        </div>
      </div>

      {/* ───────── Dock (phones) ───────── */}
      <nav aria-label="Tools" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t px-1 pb-[max(env(safe-area-inset-bottom),4px)] pt-1 shadow-[0_-4px_20px_rgba(0,0,0,0.08)] lg:hidden" style={surface}>
        {TOOLS.map((x) => (
          <button key={x.id} type="button" onClick={() => openTool(x.id)} className={`flex flex-col items-center gap-0.5 rounded-lg py-1.5 text-[10px] font-bold ${sheet && tool === x.id ? "text-amber-500" : ""}`} style={sheet && tool === x.id ? undefined : { color: "var(--text-secondary)" }}>
            <x.icon className="h-5 w-5" />
            {x.name}
          </button>
        ))}
      </nav>

      {/* ───────── Tool sheet (phones) ───────── */}
      {sheet && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label={toolName}>
          <button type="button" aria-label="Close" onClick={() => setSheet(false)} className="absolute inset-0 bg-black/40" />
          <div className="absolute inset-x-0 bottom-0 flex max-h-[78vh] flex-col rounded-t-2xl shadow-2xl" style={{ background: "var(--bg)" }}>
            <div className="mx-auto mt-2 h-1.5 w-10 rounded-full bg-zinc-300 dark:bg-zinc-700" />
            <div className="flex items-center gap-1 overflow-x-auto border-b px-2 py-2" style={{ borderColor: "var(--border)" }}>
              {TOOLS.map((x) => (
                <button key={x.id} type="button" onClick={() => setTool(x.id)} className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ${tool === x.id ? "bg-amber-500 text-black" : ""}`} style={tool === x.id ? undefined : { color: "var(--text-secondary)" }}>
                  <x.icon className="h-3.5 w-3.5" /> {x.name}
                </button>
              ))}
              <button type="button" onClick={() => setSheet(false)} aria-label="Close" className="ml-auto shrink-0 rounded-full p-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-800" style={{ color: "var(--text-primary)" }}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="overflow-y-auto p-4 pb-[max(env(safe-area-inset-bottom),16px)]">{panel(tool)}</div>
          </div>
        </div>
      )}

      {picker && (
        <Picker
          cats={cats}
          initial={{ cat, recipe, formatId }}
          onClose={() => setPicker(false)}
          onApply={(x) => {
            setFormatId(x.formatId);
            setCat(x.cat);
            setRecipe(x.recipe);
            setPicker(false);
          }}
        />
      )}
    </div>
  );
}

/** Choose what to make: size, video type and category, then show the batch */
function Picker({ cats, initial, onClose, onApply }: { cats: CategoryId[]; initial: { cat: CategoryId; recipe: RecipeId | "any"; formatId: string }; onClose: () => void; onApply: (x: { cat: CategoryId; recipe: RecipeId | "any"; formatId: string }) => void }) {
  const [draft, setDraft] = useState(initial);
  const types = recipesFor(draft.cat);
  const recipe = draft.recipe !== "any" && !types.some((x) => x.id === draft.recipe) ? "any" : draft.recipe;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label="Choose what to make">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-black/50 backdrop-blur-[2px]" />
      <div className="relative flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl shadow-2xl sm:rounded-2xl" style={{ background: "var(--bg)" }}>
        <div className="flex items-center justify-between border-b px-5 py-4" style={{ borderColor: "var(--border)" }}>
          <div>
            <h2 className="text-base font-black" style={{ color: "var(--text-primary)" }}>What should we make?</h2>
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>{videoVariety(recipe).toLocaleString("en-NG")} possible videos per size</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-2 hover:bg-zinc-100 dark:hover:bg-zinc-800" style={{ color: "var(--text-primary)" }}>
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="space-y-6 overflow-y-auto px-5 py-5">
          <section>
            <Label>Size</Label>
            <div className="grid grid-cols-3 gap-2">
              {SIZES.map((s) => {
                const on = draft.formatId === s.id;
                return (
                  <button key={s.id} type="button" onClick={() => setDraft({ ...draft, formatId: s.id })} aria-pressed={on} className={`flex flex-col items-center gap-2 rounded-xl border-2 p-3 transition ${on ? "border-amber-500 bg-amber-50 dark:bg-amber-500/10" : "hover:border-zinc-400"}`} style={on ? undefined : { borderColor: "var(--border)" }}>
                    <span className="grid h-12 place-items-center">
                      <span className={`block rounded-[4px] border-2 ${on ? "border-amber-500 bg-amber-500/20" : "border-zinc-400"}`} style={{ height: 44, width: (44 * s.w) / s.h }} />
                    </span>
                    <span className="text-center text-[12px] font-bold leading-tight" style={{ color: "var(--text-primary)" }}>
                      {s.name}
                      <span className="block font-medium" style={{ color: "var(--text-muted)" }}>{s.short}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
          <section>
            <Label>Video type</Label>
            <div className="grid gap-2 sm:grid-cols-2">
              {[{ id: "any" as const, name: "Any type", blurb: "A mix: each video picks a type that suits the category.", seconds: "30–60 s" }, ...RECIPES].map((x) => {
                const ok = x.id === "any" || types.some((y) => y.id === x.id);
                const on = recipe === x.id;
                const Icon = x.id === "any" ? Shuffle : RECIPE_ICONS[x.id];
                return (
                  <button key={x.id} type="button" disabled={!ok} onClick={() => setDraft({ ...draft, recipe: x.id })} aria-pressed={on} className={`flex gap-3 rounded-xl border-2 p-3 text-left transition disabled:cursor-not-allowed disabled:opacity-40 ${on ? "border-amber-500 bg-amber-50 dark:bg-amber-500/10" : "hover:border-zinc-400"}`} style={on ? undefined : { borderColor: "var(--border)" }}>
                    <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${on ? "bg-amber-500 text-black" : "bg-zinc-100 dark:bg-zinc-800"}`} style={on ? undefined : { color: "var(--text-secondary)" }}>
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[13px] font-bold" style={{ color: "var(--text-primary)" }}>
                        {x.name} <span className="font-medium" style={{ color: "var(--text-muted)" }}>· {x.seconds}</span>
                      </span>
                      <span className="mt-0.5 block text-[11px] leading-snug" style={{ color: "var(--text-muted)" }}>{ok ? x.blurb : "Not made for this category."}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
          <section>
            <Label>Category</Label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {cats.map((id) => {
                const c = categoryById(id);
                const on = draft.cat === id;
                return (
                  <button key={id} type="button" onClick={() => setDraft({ ...draft, cat: id })} aria-pressed={on} className={`rounded-xl border-2 px-3 py-2 text-left transition ${on ? "border-amber-500 bg-amber-50 dark:bg-amber-500/10" : "hover:border-zinc-400"}`} style={on ? undefined : { borderColor: "var(--border)" }}>
                    <span className="block text-[13px] font-bold" style={{ color: "var(--text-primary)" }}>{c.name}</span>
                    <span className="line-clamp-2 block text-[11px] leading-snug" style={{ color: "var(--text-muted)" }}>{c.blurb}</span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
        <div className="flex items-center justify-end gap-2 border-t px-5 py-3 pb-[max(env(safe-area-inset-bottom),12px)]" style={{ borderColor: "var(--border)" }}>
          <button type="button" onClick={onClose} className={btn} style={btnStyle}>Cancel</button>
          <button type="button" onClick={() => onApply({ ...draft, recipe })} className={primary}>
            <Check className="h-4 w-4" /> Show videos
          </button>
        </div>
      </div>
    </div>
  );
}
