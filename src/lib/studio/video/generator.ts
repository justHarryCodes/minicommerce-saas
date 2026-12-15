// The video generator: endless short-form videos (Reels, TikTok, Shorts,
// feed videos) built from the content bank. A video is three seeds and a
// palette: the script seed picks the words, the shot seed picks layouts,
// cuts and camera moves, and the palette sets the colours, so each part can
// be re-rolled on its own. Pure apart from the measure: tests run it in node.

import { PALETTE_WEIGHTS, choicePost, fromContent, isPro, layoutsFor, newSeed, renderChoice, rng, weighted, type GenChoice, type LayoutId } from "../generator";
import type { Measure } from "../layout";
import { POSTS, type CategoryId } from "../posts";
import { PALETTES, paletteById, type Format } from "../presets";
import { VIDEO_SHOTS } from "../pro-layouts";
import type { BgMotion, CaptionStyle, Design, El, MusicMood, PatternKind, PropKind, Scene } from "../types";
import { MOOD_IDS, musicFor, snapToBeats } from "./audio";
import { retimeFlow } from "./flows";
import { RECIPES, buildScript, scriptCount, type Beat, type RecipeId, type Script } from "./recipes";
import { unsafeText } from "./safezones";
import { beatSeconds, editing } from "./timeline";

export interface VideoChoice {
  key: string;
  recipe: RecipeId;
  cat: CategoryId;
  scriptSeed: number;
  shotSeed: number;
  paletteId: string;
}

export interface VideoOpts {
  format: Format;
  measure: Measure;
  /** Exact scene lengths (from a timed voice-over) */
  durations?: number[] | null;
  /** When each caption word is spoken, per scene (from the voice-over) */
  words?: (number[] | undefined)[] | null;
  /** Burn the voice-over in as captions */
  captions?: boolean;
  /** How the captions look: style, size (1 = normal) and height (0–1 down the frame; default sits above the app's buttons) */
  captionLook?: { style?: CaptionStyle; scale?: number; y?: number };
  /** Background music: a mood, "auto" (picked for the video type) or "off" (the default) */
  music?: MusicMood | "auto" | "off";
  /** Changes the tune within the mood (default: the video's shot seed) */
  musicSeed?: number;
  /** Sound effects on cuts, stickers, taps and payments */
  sfx?: boolean;
  /** The film look: grain, vignette, light leaks on cuts (on unless false) */
  cinematic?: boolean;
}

/** Recipes that have enough posts to make a video for this category */
export const recipesFor = (cat: CategoryId) => RECIPES.filter((x) => x.cats.includes(cat) && scriptCount(x, cat) > 0);

/** Categories that at least one recipe can fill */
export const videoCats = (recipe: RecipeId | "any" = "any"): CategoryId[] => {
  const cats = [...new Set(POSTS.map((p) => p.cat))];
  return cats.filter((c) => recipesFor(c).some((x) => recipe === "any" || x.id === recipe));
};

/** n videos. "any" recipe deals the formats in turn, so a batch mixes them. */
export function generateVideos(cat: CategoryId, recipe: RecipeId | "any", seed: number, n: number): VideoChoice[] {
  const r = rng(seed);
  const fits = recipesFor(cat).filter((x) => recipe === "any" || x.id === recipe);
  if (!fits.length) return [];
  const deck = [...fits].sort(() => r() - 0.5);
  const titles = new Set<string>();
  const heads = new Set<string>();
  return Array.from({ length: n }, (_, i) => {
    // Formats take turns. Prefer a hook the batch hasn't shown yet, then at
    // least words it hasn't used; when one format runs dry the next fills in.
    let rec = deck[i % deck.length];
    let scriptSeed = Math.floor(r() * 2 ** 31);
    const fresh = (seen: Set<string>, key: (s: Script) => string) => {
      for (let j = 0; j < deck.length; j++) {
        const cand = deck[(i + j) % deck.length];
        for (let tries = 0; tries < 8; tries++) {
          const seed = Math.floor(r() * 2 ** 31);
          if (!seen.has(key(buildScript(cand.id, cat, rng(seed))))) return { cand, seed };
        }
      }
      return null;
    };
    const pick = fresh(heads, (s) => s.title) ?? fresh(titles, fingerprint);
    if (pick) [rec, scriptSeed] = [pick.cand, pick.seed];
    const script = buildScript(rec.id, cat, rng(scriptSeed));
    titles.add(fingerprint(script));
    heads.add(script.title);
    return { key: `${rec.id}-${cat}-${scriptSeed}`, recipe: rec.id, cat, scriptSeed, shotSeed: Math.floor(r() * 2 ** 31), paletteId: weighted(r, PALETTE_WEIGHTS) };
  });
}

/** What makes two scripts "the same video": their words, apart from the end card */
export const fingerprint = (s: Script) => s.beats.slice(0, -1).map((b) => b.content.headline).join("|");

export const scriptFor = (v: VideoChoice): Script => buildScript(v.recipe, v.cat, rng(v.scriptSeed));

export type VideoReroll = "script" | "shots" | "palette" | "all";

/** The same video with one part changed */
export function rerollVideo(v: VideoChoice, what: VideoReroll, seed = newSeed()): VideoChoice {
  const r = rng(seed);
  const next = { ...v, key: `${v.recipe}-${v.cat}-${seed}` };
  if (what === "script" || what === "all") next.scriptSeed = Math.floor(r() * 2 ** 31);
  if (what === "shots" || what === "all") next.shotSeed = Math.floor(r() * 2 ** 31);
  if (what === "palette" || what === "all") {
    const w = { ...PALETTE_WEIGHTS };
    delete w[v.paletteId];
    next.paletteId = weighted(r, w);
  }
  return next;
}

const SHOT_FNS = { meet: VIDEO_SHOTS.meet, kinetic: VIDEO_SHOTS.kinetic, step: VIDEO_SHOTS.step, count: VIDEO_SHOTS.count, flow: VIDEO_SHOTS.flow, storm: VIDEO_SHOTS.storm, end: VIDEO_SHOTS.end };

/** One beat as a scene: a poster layout that keeps its words clear of the platform's buttons, or a video shot */
function beatScene(beat: Beat, v: VideoChoice, seed: number, o: VideoOpts, recent: LayoutId[]): { scene: Scene; layout?: LayoutId } {
  const base = { format: o.format, measure: o.measure, animated: true };
  const r = rng(seed);
  if (beat.shot === "poster") {
    const post = POSTS.find((p) => p.id === beat.postId);
    const choice: GenChoice = post ? { ...choicePost(post, seed), content: beat.content } : fromContent(v.cat, beat.shape, beat.content, seed);
    // App-ad layouts first, and not the one the last scenes used
    const fits = [...layoutsFor(beat.shape, beat.content)].sort(() => r() - 0.5);
    const order = [...fits.filter((l) => isPro(l) && !recent.includes(l)), ...fits.filter((l) => !isPro(l) && !recent.includes(l)), ...fits.filter((l) => recent.includes(l))];
    for (const layout of order) {
      const scene = renderChoice({ ...choice, layout, paletteId: v.paletteId }, base).scenes[0];
      if (!unsafeText(scene, o.format.width, o.format.height, o.measure).length) return { scene, layout };
    }
    // Nothing fits the safe area: show the headline as a kinetic scene instead
    const kin = fromContent(v.cat, "hero", { ...beat.content, body: "" }, seed);
    return { scene: renderChoice({ ...kin, paletteId: v.paletteId }, { ...base, shot: SHOT_FNS.kinetic }).scenes[0] };
  }
  const choice = { ...fromContent(v.cat, beat.shape, beat.content, seed), paletteId: v.paletteId };
  // Some hooks burst their props out from behind the words
  const shot = beat.shot === "kinetic" && r() < 0.45 ? VIDEO_SHOTS.burst : SHOT_FNS[beat.shot];
  return { scene: renderChoice(choice, { ...base, shot }).scenes[0] };
}

const MOTIONS: BgMotion[] = ["floor", "bokeh", "aurora", "waves", "rays", "rings", "sparkles", "stripes"];
/** Patterns under the moving backdrop (Ankara and Adire nod to Nigerian textiles); sometimes none */
const PATTERNS: (PatternKind | null)[] = ["dots", "slant", "ankara", "wheels", "adire", "grid", null, null];
const PROPS: PropKind[] = ["bag", "box", "card", "gift", "sphere", "cartbadge", "shield", "bubble"];
const BRAND = "#F6921E";

/**
 * Depth for one scene: a couple of soft-focus props far behind everything,
 * and sometimes a big blurred one right up close in a bottom corner, as if
 * passing in front of the lens.
 */
function depthProps(r: () => number, W: number, H: number, near: boolean): { back: El[]; front: El[] } {
  const prop = (): PropKind => PROPS[Math.floor(r() * PROPS.length)];
  const back: El[] = [0, 1].map((i) => {
    // At the edges, clear of the headline column
    const size = W * (0.07 + r() * 0.04);
    return {
      type: "deco",
      kind: "prop",
      prop: prop(),
      x: i ? W * (0.86 + r() * 0.06) - size * 0.5 : W * (0.02 + r() * 0.06) - size * 0.3,
      y: H * (0.3 + r() * 0.3),
      w: size,
      h: size,
      color: BRAND,
      color2: r() < 0.4 ? "white" : undefined,
      rotate: (r() - 0.5) * 40,
      opacity: 0.55,
      depth: -0.85,
      motion: { enter: "fade", at: 0, dur: 0.8, loop: "float" },
    } as El;
  });
  const front: El[] = [];
  if (near) {
    const size = W * (0.28 + r() * 0.08);
    const left = r() < 0.5;
    front.push({
      type: "deco",
      kind: "prop",
      prop: prop(),
      x: left ? -size * 0.42 : W - size * 0.58,
      y: H - size * 0.62,
      w: size,
      h: size,
      color: BRAND,
      rotate: (left ? 1 : -1) * (12 + r() * 14),
      depth: 0.95,
      motion: { enter: "rise", at: 0.1, dur: 0.9, loop: "float" },
    } as El);
  }
  return { back, front };
}

/** The whole video as a Design: one scene per beat, timed, cut and (optionally) captioned */
export function renderVideo(v: VideoChoice, o: VideoOpts, script = scriptFor(v)): Design {
  const r = rng(v.shotSeed);
  const music = o.music && o.music !== "off" ? musicFor(v.recipe, o.music, o.musicSeed ?? v.shotSeed) : null;
  // With music (and no voice timing to follow), cuts land on the beat
  const timed = beatSeconds(script.beats, o.durations);
  const lengths = music && !o.durations ? snapToBeats(timed, music.bpm) : timed;
  const edit = editing(script.beats, r);
  // The look that runs through the whole video: one moving backdrop, plus depth per scene
  const look = rng(v.shotSeed ^ 0x5bd1e995);
  const motion = MOTIONS[Math.floor(look() * MOTIONS.length)];
  const pattern = PATTERNS[Math.floor(look() * PATTERNS.length)];
  const { width: W, height: H } = o.format;
  const recent: LayoutId[] = [];
  const scenes = script.beats.map((beat, i) => {
    const { scene, layout } = beatScene(beat, v, Math.floor(r() * 2 ** 31), o, recent.slice(-2));
    if (layout) recent.push(layout);
    const duration = lengths[i];
    // Phone flows spread their screens over the scene's real length
    // Phones turn slowly in depth; flows spread over the scene's real length
    const own = scene.elements.map((el) => {
      if (el.type !== "phone") return el;
      const flow = el.flow && el.flow.length > 1 ? retimeFlow(el.flow, duration) : el.flow;
      return { ...el, flow, motion: el.motion ? { ...el.motion, loop: "tilt" as const } : el.motion };
    });
    const { back, front } = depthProps(look, W, H, look() < 0.45);
    const elements = [...back, ...own, ...front];
    const bg = { ...scene.bg, motion, tint: BRAND, ...(pattern ? { pattern: { kind: pattern, color: BRAND, opacity: 0.08 } } : {}) };
    return { ...scene, bg, elements, duration, vo: beat.vo, voTag: beat.tag, words: o.words?.[i], transition: i === script.beats.length - 1 ? "fade" : edit[i].transition, camera: beat.shot === "meet" ? "in" : edit[i].camera };
  });
  const P = paletteById(v.paletteId);
  const tall = o.format.height / o.format.width > 1.55;
  return {
    width: o.format.width,
    height: o.format.height,
    scenes,
    easing: "smooth",
    // Captions sit above the platform's own caption area on vertical video
    captions: o.captions
      ? { bg: "rgba(9,9,11,0.82)", color: "#ffffff", hi: P.accent === "#09090B" ? "#FBBF24" : P.accent, y: o.captionLook?.y ?? (tall ? 0.7 : 0.82), style: o.captionLook?.style ?? "box", scale: o.captionLook?.scale ?? 1 }
      : undefined,
    audio: music || o.sfx ? { music, sfx: Boolean(o.sfx) } : undefined,
    fx: o.cinematic === false ? undefined : { grain: true, vignette: true, leaks: true, streak: rng(v.shotSeed ^ 0x2545f491)() < 0.7 },
  };
}

/**
 * How many different videos the generator can make (per size): every script
 * each recipe can write for each category, in every palette, with a few
 * editing styles each (cuts, camera moves and layouts add far more).
 */
export function videoVariety(recipe: RecipeId | "any" = "any"): number {
  const STYLES = 6;
  let n = 0;
  for (const rec of RECIPES) {
    if (recipe !== "any" && rec.id !== recipe) continue;
    // A shared recipe writes the same scripts in every category: count them once
    for (const cat of rec.shared ? rec.cats.slice(0, 1) : rec.cats) n += scriptCount(rec, cat);
  }
  // …and each can play with any of the music moods (or none)
  return n * PALETTES.length * STYLES * (MOOD_IDS.length + 1);
}
