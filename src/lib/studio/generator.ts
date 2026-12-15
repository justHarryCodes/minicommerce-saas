// The poster generator: endless Duka posters from a category. A GenChoice
// is everything one poster needs (its copy, layout, palette, clip art and a
// seed for the small stuff), so any poster can be rebuilt exactly, or
// re-rolled one part at a time ("new colours", "new layout"…).
//
// Posters are built from elements and words, not photos: clip art, shapes,
// patterns, stickers-style badges and Duka's brand colours. Every layout
// works in every format (square, portrait, story, X, landscape, flyer).

import { CLIPS, clipsFor, mix } from "./clipart";
import { PRO_LAYOUTS, PRO_LAYOUT_FNS, type ProLayoutId } from "./pro-layouts";
import { ctaLine, keep, kit, say, type BuildInput, type Kit } from "./kit";
import { fitSize, type Measure, type Stack } from "./layout";
import {
  CATEGORIES,
  CHIPS,
  CTAS,
  POSTS,
  categoryById,
  postById,
  type CategoryId,
  type Post,
  type Shape,
} from "./posts";
import {
  EMPTY_CONTENT,
  PALETTES,
  paletteById,
  type Content,
  type Format,
} from "./presets";
import type {
  Background,
  ClipColors,
  DecoKind,
  Design,
  El,
  PatternKind,
  Scene,
  TextEl,
} from "./types";

export type LayoutId =
  | ProLayoutId
  | "spotlight"
  | "split"
  | "bold"
  | "burst"
  | "checklist"
  | "steps"
  | "tip"
  | "question"
  | "versus"
  | "collage"
  | "ticket"
  | "frame"
  | "tape";

export const LAYOUTS: { id: LayoutId; name: string }[] = [
  ...PRO_LAYOUTS,
  { id: "spotlight", name: "Spotlight" },
  { id: "split", name: "Split panel" },
  { id: "bold", name: "Big type" },
  { id: "burst", name: "Starburst" },
  { id: "checklist", name: "Checklist card" },
  { id: "steps", name: "Steps" },
  { id: "tip", name: "Tip card" },
  { id: "question", name: "Question" },
  { id: "versus", name: "This vs that" },
  { id: "collage", name: "Collage" },
  { id: "ticket", name: "Ticket" },
  { id: "frame", name: "Framed" },
  { id: "tape", name: "Tape" },
];

/** Which layouts can show each kind of post */
const FITS: Record<Shape, LayoutId[]> = {
  hero: ["showcase", "float", "desk", "people", "trio", "features", "tilt", "duo", "giant", "orbit", "stack", "spotlight", "split", "bold", "collage", "frame", "tape"],
  promo: ["showcase", "float", "desk", "people", "trio", "tilt", "orbit", "giant", "burst", "ticket", "spotlight", "split", "bold", "frame"],
  tip: ["tilt", "people", "float", "giant", "showcase", "tip", "frame", "split", "spotlight"],
  stat: ["showcase", "float", "desk", "trio", "tilt", "ticket", "burst", "spotlight", "split", "collage", "frame"],
  list: ["stack", "desk", "features", "showcase", "tilt", "checklist", "split", "spotlight", "tape"],
  steps: ["stack", "steps"],
  question: ["giant", "tilt", "question", "frame", "collage", "bold"],
  versus: ["versus"],
};
/** The app-ad layouts: dealt first, so a fresh batch leads with them */
export const isPro = (l: LayoutId) => PRO_LAYOUTS.some((p) => p.id === l);
export const layoutsFor = (shape: Shape, c?: Content): LayoutId[] =>
  shape === "question" && c?.titleA && c?.titleB ? ["versus"] : FITS[shape];

/** Brand palettes come up more often */
/**
 * How many different posters a category can make: every post in every layout
 * that fits it, in every palette (per size; shops, art and seeds add more).
 */
export function posterVariety(cat: CategoryId | "all" = "all"): number {
  const pool = cat === "all" ? POSTS : POSTS.filter((p) => p.cat === cat);
  return pool.reduce((n, p) => n + layoutsFor(p.shape, p as Content).length, 0) * PALETTES.length;
}

export const PALETTE_WEIGHTS: Record<string, number> = {
  white: 12,
  ink: 4,
  cream: 4,
  sunrise: 3,
  naija: 2,
  ember: 2,
  night: 1,
  day: 1,
  amber: 1,
  forest: 1,
  berry: 1,
};

export interface GenChoice {
  /** Unique per poster (for React keys) */
  key: string;
  cat: CategoryId;
  postId: string;
  shape: Shape;
  layout: LayoutId;
  paletteId: string;
  clip: string;
  /** Other clip art that suits the copy (collages, this-or-that) */
  clips: string[];
  seed: number;
  content: Content;
}

/* ───────────── randomness ───────────── */

export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pickOf = <T>(r: () => number, xs: readonly T[]): T =>
  xs[Math.floor(r() * xs.length) % xs.length];
export function weighted(r: () => number, w: Record<string, number>): string {
  const total = Object.values(w).reduce((a, b) => a + b, 0);
  let x = r() * total;
  for (const [k, v] of Object.entries(w)) if ((x -= v) < 0) return k;
  return Object.keys(w)[0];
}
export const newSeed = () => Math.floor(Math.random() * 2 ** 31);

/* ───────────── choosing ───────────── */

export function contentFor(post: Post, r: () => number = Math.random): Content {
  return {
    ...EMPTY_CONTENT,
    ...post,
    steps: post.steps ?? [],
    points: post.points ?? [],
    cons: post.cons ?? [],
    cta: post.cta ?? (post.shape === "question" ? "" : pickOf(r, CTAS)),
    link: "dukanigeria.com",
  } as Content;
}

function artFor(c: Content, base: string[], cat: CategoryId): string[] {
  const text = [c.headline, c.body, c.eyebrow, c.statLabel, ...c.points].join(
    " ",
  );
  const all = [...base, ...clipsFor(text, []), ...categoryById(cat).clips];
  return [...new Set(all)].filter((n) => CLIPS.some((x) => x.name === n));
}

/** A poster choice for one post (used by the video generator for its beats) */
export const choicePost = (post: Post, seed: number, layout?: LayoutId) => choose(post, seed, 0, layout);

function choose(
  post: Post,
  seed: number,
  keyN: number,
  layout?: LayoutId,
): GenChoice {
  const r = rng(seed);
  const content = contentFor(post, r);
  const clips = artFor(content, post.clips, post.cat);
  const fits = layoutsFor(post.shape, content);
  return {
    key: `${post.id}-${seed}-${keyN}`,
    cat: post.cat,
    postId: post.id,
    shape: post.shape,
    layout: layout && fits.includes(layout) ? layout : pickOf(r, fits),
    paletteId: weighted(r, PALETTE_WEIGHTS),
    clip: pickOf(r, post.clips.length ? post.clips : clips),
    clips,
    seed,
    content,
  };
}

/**
 * n posters from a category ("all" mixes them). Posts and layouts are dealt
 * like cards, so a batch repeats as little as it can.
 */
export function generateBatch(
  cat: CategoryId | "all",
  seed: number,
  n: number,
): GenChoice[] {
  const r = rng(seed);
  const pool = cat === "all" ? POSTS : POSTS.filter((p) => p.cat === cat);
  const deck = [...pool].sort(() => r() - 0.5);
  const used = new Map<Shape, LayoutId[]>();
  const out: GenChoice[] = [];
  for (let i = 0; i < n; i++) {
    const post = deck[i % deck.length];
    // Deal layouts per shape so neighbours look different
    let fits = used.get(post.shape);
    if (!fits?.length) {
      const all = [...FITS[post.shape]].sort(() => r() - 0.5);
      fits = [...all.filter(isPro), ...all.filter((l) => !isPro(l))];
    }
    const layout = fits.shift()!;
    used.set(post.shape, fits);
    out.push(choose(post, Math.floor(r() * 2 ** 31), i, layout));
  }
  return out;
}

export type Reroll = "layout" | "palette" | "art" | "copy" | "all" | "details";

/** A new version of a poster with one part changed */
export function reroll(
  g: GenChoice,
  what: Reroll,
  seed = newSeed(),
): GenChoice {
  const r = rng(seed);
  const key = `${g.postId}-${seed}`;
  switch (what) {
    case "layout": {
      const fits = layoutsFor(g.shape, g.content).filter((l) => l !== g.layout);
      return {
        ...g,
        key,
        layout: fits.length ? pickOf(r, fits) : g.layout,
        seed,
      };
    }
    case "palette": {
      const w = { ...PALETTE_WEIGHTS };
      delete w[g.paletteId];
      return { ...g, key, paletteId: weighted(r, w) };
    }
    case "art": {
      const others = g.clips.filter((c) => c !== g.clip);
      return {
        ...g,
        key,
        clip: others.length ? pickOf(r, others) : g.clip,
        seed,
      };
    }
    case "details":
      return { ...g, key, seed };
    case "copy": {
      const pool = POSTS.filter((p) => p.cat === g.cat && p.id !== g.postId);
      const post = pickOf(r, pool.length ? pool : POSTS);
      const next = choose(post, seed, 0);
      return { ...next, key, paletteId: g.paletteId };
    }
    case "all": {
      const pool = POSTS.filter((p) => p.cat === g.cat);
      return { ...choose(pickOf(r, pool), seed, 0), key };
    }
  }
}

/** A poster from copy written elsewhere (AI, or typed in) */
export function fromContent(
  cat: CategoryId,
  shape: Shape,
  content: Content,
  seed = newSeed(),
): GenChoice {
  const r = rng(seed);
  const clips = artFor(content, [], cat);
  return {
    key: `ai-${seed}`,
    cat,
    postId: `ai-${seed}`,
    shape,
    layout: pickOf(r, layoutsFor(shape, content)),
    paletteId: weighted(r, PALETTE_WEIGHTS),
    clip: clips[0] ?? "store",
    clips,
    seed,
    content: { ...content, link: content.link || "dukanigeria.com" },
  };
}

/** The Studio template whose AI-copy fields match each shape */
export const SHAPE_TEMPLATE: Record<Shape, string> = {
  hero: "spotlight",
  tip: "spotlight",
  question: "spotlight",
  promo: "offer",
  stat: "stat",
  list: "points",
  steps: "steps",
  versus: "compare",
};

/* ───────────── colour helpers ───────────── */

export function luma(hex: string): number {
  const h = hex.replace("#", "");
  const f =
    h.length === 3
      ? h
          .split("")
          .map((c) => c + c)
          .join("")
      : h.slice(0, 6);
  const n = parseInt(f, 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}
const alpha = (hex: string, a: number) => {
  const n = parseInt(hex.replace("#", "").slice(0, 6), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};
const textOn = (bg: string) => (luma(bg) > 0.45 ? "#09090B" : "#FFFFFF");
/** A calm shape to sit clip art on, that stands out from `surface` */
const backdropOn = (surface: string, accent: string) => {
  const l = luma(surface);
  return l < 0.2
    ? "#FFF7ED"
    : l > 0.85
      ? mix(surface, accent, 0.26)
      : "#FFFFFF";
};
const CLIP_COLORS: ClipColors = {
  main: "#F6921E",
  second: "#FBBF24",
  ink: "#1C1917",
  light: "#FFFFFF",
};

/* ───────────── building blocks ───────────── */

export interface G {
  k: Kit;
  c: Content;
  shape: Shape;
  clip: string;
  clips: string[];
  r: () => number;
  pick: <T>(xs: readonly T[]) => T;
}

type Backdrop = "blob" | "circle" | "rays" | "halftone" | "seal" | "none";

/** Clip art on a backdrop, with a sparkle or two */
function art(
  g: G,
  name: string,
  cx: number,
  cy: number,
  size: number,
  o: {
    style?: Backdrop;
    surface?: string;
    rotate?: number;
    at?: number;
    flip?: boolean;
    extras?: boolean;
  } = {},
): El[] {
  const { k } = g;
  const P = k.P;
  const style =
    o.style ??
    g.pick<Backdrop>(["blob", "blob", "circle", "rays", "halftone", "seal"]);
  const surface = o.surface ?? P.bg;
  const back = backdropOn(surface, P.accent);
  const anim = k.animated;
  const at = o.at ?? 0.25;
  const bs = size * 1.24;
  const els: El[] = [];
  const zoomIn = anim
    ? { enter: "zoom" as const, at: Math.max(0, at - 0.2), dur: 0.9 }
    : undefined;
  if (style === "rays") {
    els.push({
      type: "deco",
      kind: "rays",
      x: cx - bs * 0.85,
      y: cy - bs * 0.85,
      w: bs * 1.7,
      h: bs * 1.7,
      color: alpha(luma(surface) < 0.3 ? "#FFFFFF" : P.accent, 0.1),
      motion: anim ? { enter: "fade", at: 0, dur: 1, loop: "spin" } : undefined,
    });
    els.push({
      type: "circle",
      cx,
      cy,
      r: bs * 0.46,
      fill: back,
      motion: zoomIn,
    });
  } else if (style === "blob")
    els.push({
      type: "deco",
      kind: "blob",
      x: cx - bs / 2,
      y: cy - bs * 0.46,
      w: bs,
      h: bs * 0.92,
      color: back,
      seed: Math.floor(g.r() * 1e4),
      motion: zoomIn,
    });
  else if (style === "circle")
    els.push({ type: "circle", cx, cy, r: bs / 2, fill: back, motion: zoomIn });
  else if (style === "seal")
    els.push({
      type: "badge",
      shape: "seal",
      cx,
      cy,
      r: bs / 2,
      text: "",
      bg: back,
      color: alpha(textOn(back), 1),
      motion: zoomIn,
    });
  else if (style === "halftone") {
    els.push({
      type: "deco",
      kind: "halftone",
      x: cx - bs * 0.75,
      y: cy - bs * 0.1,
      w: bs * 0.8,
      h: bs * 0.8,
      color: alpha(P.accent, 0.55),
      motion: zoomIn,
    });
    els.push({
      type: "circle",
      cx,
      cy,
      r: bs * 0.47,
      fill: back,
      motion: zoomIn,
    });
  }
  els.push({
    type: "clip",
    name,
    cx,
    cy,
    size,
    colors: CLIP_COLORS,
    rotate: o.rotate ?? (g.r() - 0.5) * 10,
    flip: o.flip,
    motion: anim ? { enter: "pop", at, dur: 0.8, loop: "float" } : undefined,
  });
  if (o.extras !== false && g.r() > 0.35) {
    const s = size * 0.34;
    els.push({
      type: "deco",
      kind: g.pick<DecoKind>(["sparkles", "sparkles", "stars", "plus"]),
      x: cx + size * 0.32,
      y: cy - size * 0.72,
      w: s,
      h: s,
      color: P.pops[0] === P.bg ? P.accent : P.pops[0],
      color2: P.pops[1],
      seed: Math.floor(g.r() * 1e4),
      motion: anim ? { enter: "pop", at: at + 0.3, loop: "pulse" } : undefined,
    });
  }
  return els;
}

/** A small decoration in a free corner, sometimes */
function sprinkle(
  g: G,
  x: number,
  y: number,
  w: number,
  h: number,
  chance = 0.6,
): El[] {
  if (g.r() > chance) return [];
  const { k } = g;
  const kind = g.pick<DecoKind>([
    "dots",
    "squiggle",
    "plus",
    "rings",
    "zigzag",
    "stars",
    "halftone",
  ]);
  const thin = kind === "squiggle" || kind === "zigzag";
  return [
    {
      type: "deco",
      kind,
      x,
      y: thin ? y + h * 0.35 : y,
      w,
      h: thin ? h * 0.3 : h,
      color: alpha(k.P.accent, k.P.dark ? 0.5 : 0.6),
      color2: alpha(k.P.pops[1] ?? k.P.accent, 0.6),
      line: thin ? 8 * k.u : kind === "dots" ? 5 * k.u : undefined,
      seed: Math.floor(g.r() * 1e4),
      motion: k.animated ? { enter: "fade", at: 0.1, dur: 1 } : undefined,
    },
  ];
}

export function background(g: G, plain = false): Background {
  const { k } = g;
  if (plain) return { color: k.P.bg };
  const v = g.r();
  if (v < 0.38) return k.bg();
  if (v < 0.78)
    return k.bgP(
      g.pick<PatternKind>([
        "dots",
        "grid",
        "slant",
        "ankara",
        "wheels",
        "adire",
      ]),
    );
  return { color: k.P.bg, glow: k.P.dark ? [k.P.accent] : undefined };
}

/** Moves elements down by dy */
function shift(els: El[], dy: number): El[] {
  if (!dy) return els;
  return els.map((e) =>
    "cy" in e
      ? { ...e, cy: e.cy + dy }
      : "y" in e
        ? { ...e, y: (e as { y: number }).y + dy }
        : e,
  );
}

interface Tone {
  ink: string;
  accent: string;
  muted: string;
}
const toneOf = (k: Kit): Tone => ({
  ink: k.P.ink,
  accent: k.P.accentInk,
  muted: k.P.muted,
});

/**
 * Builds a text column between top and bottom, shrinking the type until it
 * fits, then centres it (valign 0.5) or keeps it at the top (0).
 */
export function column(
  g: G,
  x: number,
  w: number,
  top: number,
  bottom: number,
  build: (st: Stack, s: number) => (El | null | undefined)[],
  valign = 0.5,
): El[] {
  // Tall formats have room to spare: start bigger there
  const scales = [...(g.k.shape === "tall" ? [1.3, 1.15] : []), 1, 0.9, 0.8, 0.72, 0.64, 0.56];
  for (const s of scales) {
    g.k.restart(0.3);
    const st = g.k.stack(x, top, w);
    const els = keep(build(st, s));
    const h = st.y - top;
    if (h <= bottom - top || s === scales[scales.length - 1])
      return shift(els, Math.max(0, (bottom - top - h) * valign));
  }
  return [];
}

/** The words of a post, as its shape wants them */
export function words(
  g: G,
  st: Stack,
  align: TextEl["align"],
  s: number,
  o: {
    head?: number;
    lines?: number;
    points?: boolean;
    tone?: Tone;
    noEyebrow?: boolean;
    noBody?: boolean;
  } = {},
): (El | null)[] {
  const { k, c, shape } = g;
  const t = o.tone ?? toneOf(k);
  const u = k.u;
  const els: (El | null)[] = [];
  if (!o.noEyebrow) els.push(k.eyebrow(st, c.eyebrow, align, t.accent));
  if (shape === "stat" && c.stat.trim()) {
    els.push(
      st.text({
        text: c.stat,
        size: fitSize(c.stat, 220 * u * s, st.w, 1, "display", 800, k.measure),
        font: "display",
        weight: 800,
        color: t.accent,
        align,
        lineHeight: 1,
        gap: 12 * u,
        motion: k.m("pop"),
      }),
    );
    els.push(
      k.headline(
        st,
        c.statLabel || c.headline,
        60 * s,
        2,
        align,
        t.ink,
        t.accent,
      ),
    );
  } else
    els.push(
      k.headline(
        st,
        c.headline,
        (o.head ?? 86) * s,
        o.lines ?? 3,
        align,
        t.ink,
        t.accent,
      ),
    );
  const pts = c.points.filter((p) => p.trim());
  // Small text stays readable: the headline gives up space first
  const sb = Math.max(s, 0.86);
  if (o.points && pts.length)
    els.push(...k.checks(st, pts.slice(0, 5), t.ink, t.accent, 30 * sb, align));
  else if (!o.noBody) els.push(k.body(st, c.body, align, 3, 31 * sb, t.muted));
  return els;
}

export function ctaIn(g: G, st: Stack, align: "left" | "center", gap = 26): El | null {
  const { k, c } = g;
  if (!c.cta.trim()) return null;
  const el = k.cta(
    align === "center" ? st.x + st.w / 2 : st.x,
    st.y,
    c.cta,
    align,
  );
  st.space(75 * k.u + gap * k.u);
  return el;
}

function linkIn(
  g: G,
  st: Stack,
  align: TextEl["align"],
  color?: string,
): El | null {
  const { k, c } = g;
  if (!c.link.trim()) return null;
  return st.text({
    text: c.link,
    size: 26 * k.u,
    font: "body",
    weight: 700,
    color: color ?? k.P.muted,
    align,
    gap: 0,
    motion: k.m("fade"),
  });
}

export const scene = (
  g: G,
  bg: Background,
  els: (El | null | undefined)[],
): Scene => ({
  duration: g.k.len(6),
  bg,
  elements: keep(els),
  transition: "fade",
  vo: say(
    g.shape === "stat" ? [g.c.stat, g.c.statLabel].join(" ") : g.c.headline,
    g.c.body,
    ctaLine(g.c),
  ),
});

/* ───────────── layouts ───────────── */

const LAYOUT_FNS: Record<Exclude<LayoutId, ProLayoutId>, (g: G) => Scene> = {
  spotlight(g) {
    const { k } = g;
    const { W, H, u, pad } = k;
    const list = g.shape === "list" || g.shape === "promo";
    if (k.shape === "wide") {
      const size = Math.min(H * 0.56, W * 0.3);
      return scene(g, background(g), [
        ...art(g, g.clip, W * 0.75, H * 0.52, size),
        k.logo(pad, pad),
        ...column(g, pad, W * 0.52 - pad, pad + 100 * u, H - pad, (st, s) => [
          ...words(g, st, "left", s, { points: list, head: 84 }),
          ctaIn(g, st, "left"),
          linkIn(g, st, "left"),
        ]),
      ]);
    }
    const heavy = list || g.shape === "stat";
    const size =
      Math.min(W * 0.48, H * (k.shape === "tall" ? 0.28 : 0.3)) *
      (heavy && k.shape !== "tall" ? 0.78 : 1);
    const cy = pad + 80 * u + size * 0.62;
    return scene(g, background(g), [
      ...sprinkle(g, W - pad - 150 * u, pad, 150 * u, 110 * u),
      ...art(g, g.clip, W / 2, cy, size),
      k.logo(pad, pad),
      ...column(g, pad, W - pad * 2, cy + size * 0.7, H - pad, (st, s) => [
        ...words(g, st, "center", s, { points: list, head: 82 }),
        ctaIn(g, st, "center"),
        linkIn(g, st, "center"),
      ]),
    ]);
  },

  split(g) {
    const { k } = g;
    const { W, H, u, pad, P } = k;
    const panel = g.r() < 0.7 ? P.accent : P.dark ? P.bg2 : "#09090B";
    const onPanel = luma(panel) < 0.4;
    const list = g.shape === "list";
    const panelDeco = (x: number, y: number, w: number, h: number): El[] => [
      {
        type: "deco",
        kind: g.pick<DecoKind>(["dots", "halftone", "rings"]),
        x,
        y,
        w,
        h,
        color: alpha(textOn(panel), 0.12),
        line: 5 * u,
      },
    ];
    if (k.shape === "wide") {
      const pw = W * 0.42;
      return scene(g, background(g, true), [
        {
          type: "rect",
          x: 0,
          y: 0,
          w: pw,
          h: H,
          fill: panel,
          motion: k.animated ? { enter: "left", at: 0, dur: 0.7 } : undefined,
        },
        ...panelDeco(pw * 0.06, H * 0.62, pw * 0.4, H * 0.34),
        ...art(g, g.clip, pw / 2, H / 2, Math.min(pw * 0.62, H * 0.56), {
          surface: panel,
          style: g.pick<Backdrop>(["blob", "circle", "seal"]),
        }),
        k.logo(pw + pad * 0.8, pad),
        ...column(
          g,
          pw + pad * 0.8,
          W - pw - pad * 1.8,
          pad + 100 * u,
          H - pad,
          (st, s) => [
            ...words(g, st, "left", s, { points: list, head: 80 }),
            ctaIn(g, st, "left"),
            linkIn(g, st, "left"),
          ],
        ),
      ]);
    }
    const ph =
      H * (k.shape === "tall" ? 0.42 : k.shape === "portrait" ? 0.47 : 0.46);
    const size = Math.min(W * 0.44, ph * 0.62);
    const align = g.r() < 0.5 ? "left" : "center";
    return scene(g, background(g, true), [
      {
        type: "rect",
        x: 0,
        y: 0,
        w: W,
        h: ph,
        fill: panel,
        motion: k.animated ? { enter: "drop", at: 0, dur: 0.7 } : undefined,
      },
      ...panelDeco(W * 0.7, ph * 0.08, W * 0.26, ph * 0.3),
      {
        type: "deco",
        kind: "wave",
        x: 0,
        y: ph - 70 * u,
        w: W,
        h: 140 * u,
        color: P.bg,
      },
      ...art(g, g.clip, W / 2, ph * 0.52, size, {
        surface: panel,
        style: g.pick<Backdrop>(["blob", "circle", "seal"]),
      }),
      k.logo(pad, pad * 0.8, "left", 50 * u, onPanel),
      ...column(
        g,
        pad,
        W - pad * 2,
        ph + 50 * u,
        H - pad,
        (st, s) => [
          ...words(g, st, align, s, { points: list, head: 80 }),
          ctaIn(g, st, align),
          linkIn(g, st, align),
        ],
        0.4,
      ),
    ]);
  },

  bold(g) {
    const { k, c } = g;
    const { W, H, u, pad, P } = k;
    const wide = k.shape === "wide";
    const size = wide ? H * 0.5 : Math.min(W * 0.4, H * 0.27);
    const cx = wide ? W - pad - size * 0.55 : W - pad - size * 0.38;
    const cy = wide ? H * 0.55 : H - pad - size * 0.45;
    const colW = wide ? W * 0.6 : W - pad * 2;
    const bottom = wide ? H - pad : cy - size * 0.55;
    return scene(g, background(g), [
      ...art(g, g.clip, cx, cy, size, { rotate: 8 }),
      k.logo(pad, pad),
      ...column(
        g,
        pad,
        colW,
        pad + 110 * u,
        bottom,
        (st, s) => {
          const els: (El | null)[] = [k.eyebrow(st, c.eyebrow, "left")];
          els.push(
            k.headline(
              st,
              g.shape === "stat" ? `${c.stat} ${c.statLabel}` : c.headline,
              (wide ? 120 : k.shape === "tall" ? 150 : 128) * s,
              k.shape === "tall" ? 5 : 4,
              "left",
            ),
          );
          els.push({
            type: "deco",
            kind: "underline",
            x: st.x,
            y: st.y - 22 * u,
            w: Math.min(st.w * 0.5, 340 * u),
            h: 34 * u,
            color: P.accent,
            line: 14 * u,
            motion: k.m("wipe"),
          });
          st.space(30 * u);
          els.push(k.body(st, c.body, "left", 3, 30 * Math.max(s, 0.86)));
          els.push(ctaIn(g, st, "left"));
          return els;
        },
        k.shape === "tall" ? 0.42 : 0.15,
      ),
      k.link(pad, H - pad - 30 * u, W * 0.5, c.link),
    ]);
  },

  burst(g) {
    const { k, c } = g;
    const { W, H, u, pad, P } = k;
    const stat = g.shape === "stat";
    const big = (c.badge || (stat ? c.stat : "") || "FREE").slice(0, 8);
    const sub = c.badge ? c.statLabel : stat ? "" : "to start";
    const g2: G = stat
      ? {
          ...g,
          shape: "hero",
          c: { ...c, headline: c.statLabel || c.headline },
        }
      : g;
    const list = c.points.some((p) => p.trim());
    const badge = (cx: number, cy: number, r: number): El => ({
      type: "badge",
      shape: "burst",
      cx,
      cy,
      r,
      text: big,
      sub: sub || undefined,
      bg: P.accent,
      color: P.onAccent,
      rotate: 10,
      motion: k.animated
        ? { enter: "pop", at: 0.15, loop: "pulse" }
        : undefined,
    });
    if (k.shape === "wide") {
      const r = H * 0.2;
      return scene(g, background(g), [
        ...art(g, g.clip, W * 0.8, H * 0.66, H * 0.4, {
          style: "blob",
          extras: false,
        }),
        badge(W * 0.68, H * 0.3, r),
        k.logo(pad, pad),
        ...column(g, pad, W * 0.52, pad + 100 * u, H - pad, (st, s) => [
          ...words(g2, st, "left", s, { points: list, head: 78 }),
          ctaIn(g, st, "left"),
          linkIn(g, st, "left"),
        ]),
      ]);
    }
    const r = Math.min(W, H) * 0.16;
    const size = Math.min(W * 0.36, r * 2.1);
    const top = pad + 90 * u + Math.max(size * 1.2, r * 2.1) + 36 * u;
    return scene(g, background(g), [
      ...art(g, g.clip, pad + size * 0.62, pad + 90 * u + size * 0.6, size, {
        style: g.pick<Backdrop>(["blob", "circle", "halftone"]),
      }),
      badge(W - pad - r * 1.05, pad + 70 * u + r, r),
      k.logo(pad, pad),
      ...column(
        g,
        pad,
        W - pad * 2,
        top,
        H - pad,
        (st, s) => [
          ...words(g2, st, "left", s, { points: list, head: 80 }),
          ctaIn(g, st, "left"),
          linkIn(g, st, "left"),
        ],
        0.3,
      ),
    ]);
  },

  checklist(g) {
    const { k, c } = g;
    const { W, H, u, pad, P } = k;
    const wide = k.shape === "wide";
    const pts = c.points.filter((p) => p.trim()).slice(0, 5);
    const cardX = wide ? W * 0.47 : pad;
    const cardW = wide ? W - cardX - pad : W - pad * 2;
    const size = Math.min(W * 0.26, 280 * u);
    const cardInk = P.cardInk;
    const build = (s: number) => {
      k.restart(0.3);
      const head = k.stack(
        pad,
        pad + 110 * u,
        wide ? W * 0.4 - pad : W - pad * 2 - size * 0.8,
      );
      const headEls: (El | null)[] = [
        k.eyebrow(head, c.eyebrow, "left"),
        k.headline(head, c.headline, (wide ? 84 : 76) * s, 3, "left"),
      ];
      const cardY = wide
        ? pad + 60 * u + size * 0.5
        : Math.max(head.y + 20 * u, pad + 110 * u + size * 0.75);
      const inner = k.stack(
        cardX + 44 * u,
        cardY + 44 * u,
        cardW - 88 * u - 76 * u,
      );
      const rows: El[] = [];
      for (const p of pts) {
        const y0 = inner.y;
        const t = inner.text({
          text: p,
          size: 32 * u * s,
          font: "body",
          weight: 700,
          color: cardInk,
          maxLines: 2,
          lineHeight: 1.28,
          w: inner.w,
          gap: 0,
          motion: k.m("left"),
        });
        const th = inner.y - y0;
        const rowH = Math.max(th, 56 * u * s);
        rows.push(
          k.icon(
            "check",
            cardX + 44 * u + 28 * u * s,
            y0 + rowH / 2,
            26 * u * s,
            P.onAccent,
            P.accent,
            "pop",
            "circle",
          ),
        );
        rows.push({
          ...t,
          x: cardX + 44 * u + 76 * u * s,
          y: y0 + (rowH - th) / 2,
        });
        inner.y = y0 + rowH + 26 * u * s;
      }
      const cardH = inner.y - cardY + 18 * u;
      const after = k.stack(
        wide ? pad : pad,
        wide ? head.y + 10 * u : cardY + cardH + 50 * u,
        wide ? W * 0.4 - pad : W - pad * 2,
      );
      const tail = [ctaIn(g, after, "left"), linkIn(g, after, "left")];
      return {
        headEls,
        rows,
        cardY,
        cardH,
        tail,
        end: Math.max(after.y, cardY + cardH),
      };
    };
    let b = build(k.shape === "tall" ? 1.25 : 1);
    for (const s of [1.12, 1, 0.9, 0.8, 0.7, 0.62]) if (b.end > H - pad && (k.shape === "tall" || s < 1)) b = build(s);
    const dy = wide ? 0 : Math.max(0, (H - pad - b.end) * 0.42);
    return scene(g, background(g), [
      k.logo(pad, pad),
      ...shift(
        keep([
          ...b.headEls,
          {
            type: "rect",
            x: cardX,
            y: b.cardY,
            w: cardW,
            h: b.cardH,
            fill: P.card,
            radius: 30 * u,
            hard: { dx: 14 * u, dy: 14 * u, color: P.accent },
            motion: k.m("rise", { at: 0.2 }),
          },
          ...b.rows,
          ...art(
            g,
            g.clip,
            cardX + cardW - size * 0.32,
            b.cardY - size * 0.4,
            size,
            { style: "none", rotate: 10, extras: false },
          ),
          ...b.tail,
        ]),
        dy,
      ),
    ]);
  },

  steps(g) {
    const { k, c } = g;
    const { W, H, u, pad, P } = k;
    const steps = c.steps.filter((x) => x.title.trim()).slice(0, 4);
    const wide = k.shape === "wide";
    const size = Math.min(W * 0.26, 260 * u);
    const icons = g.r() < 0.5 && steps.every((x) => x.icon);
    const build = (s: number) => {
      k.restart(0.3);
      const head = k.stack(pad, pad + 110 * u, W - pad * 2 - size * 0.9);
      const els: (El | null)[] = [
        k.eyebrow(head, c.eyebrow, "left"),
        k.headline(head, c.headline, 78 * s, 2, "left"),
      ];
      let y = Math.max(head.y + 20 * u, pad + 110 * u + size * 0.9);
      if (wide) {
        const n = steps.length;
        const gap = 28 * u;
        const cw = (W - pad * 2 - gap * (n - 1)) / n;
        let maxH = 0;
        const cards: El[] = [];
        steps.forEach((st, i) => {
          const x = pad + i * (cw + gap);
          const inner = k.stack(x + 30 * u, y + 120 * u * s, cw - 60 * u);
          const t1 = inner.text({
            text: st.title,
            size: 36 * u * s,
            font: "display",
            weight: 800,
            color: P.cardInk,
            maxLines: 2,
            lineHeight: 1.1,
            gap: 10 * u,
            motion: k.m("rise"),
          });
          const t2 = inner.text({
            text: st.text,
            size: 26 * u * s,
            font: "body",
            weight: 500,
            color: k.cardMuted,
            maxLines: 3,
            lineHeight: 1.35,
            gap: 0,
          });
          maxH = Math.max(maxH, inner.y - y + 34 * u);
          cards.push(t1, t2);
          cards.push(
            icons
              ? k.icon(
                  st.icon!,
                  x + 30 * u + 32 * u * s,
                  y + 58 * u * s,
                  30 * u * s,
                  P.onAccent,
                  P.accent,
                  "pop",
                  "square",
                )
              : numberDot(
                  g,
                  i + 1,
                  x + 30 * u + 34 * u * s,
                  y + 58 * u * s,
                  34 * u * s,
                ),
          );
        });
        for (let i = 0; i < n; i++)
          els.push({
            type: "rect",
            x: pad + i * (cw + gap),
            y,
            w: cw,
            h: maxH,
            fill: P.card,
            radius: 26 * u,
            hard: { dx: 10 * u, dy: 10 * u, color: P.accent },
            motion: k.m("rise"),
          });
        els.push(...cards);
        y += maxH + 50 * u;
      } else {
        const r = 34 * u * s;
        const tops: number[] = [];
        steps.forEach((st, i) => {
          const tx = pad + r * 2 + 34 * u;
          const inner = k.stack(tx, y, W - pad - tx);
          const t1 = inner.text({
            text: st.title,
            size: 40 * u * s,
            font: "display",
            weight: 800,
            color: P.ink,
            maxLines: 2,
            lineHeight: 1.1,
            gap: 8 * u,
            motion: k.m("left"),
          });
          const t2 = inner.text({
            text: st.text,
            size: 28 * u * s,
            font: "body",
            weight: 500,
            color: P.muted,
            maxLines: 2,
            lineHeight: 1.35,
            gap: 0,
          });
          tops.push(y);
          els.push(
            icons
              ? k.icon(
                  st.icon!,
                  pad + r,
                  y + r * 0.9,
                  r * 0.9,
                  P.onAccent,
                  P.accent,
                  "pop",
                  "square",
                )
              : numberDot(g, i + 1, pad + r, y + r * 0.9, r),
          );
          els.push(t1, t2);
          y = Math.max(inner.y, y + r * 2) + 40 * u * s;
        });
        for (let i = 0; i < tops.length - 1; i++)
          els.unshift({
            type: "rect",
            x: pad + r - 2.5 * u,
            y: tops[i] + r * 2,
            w: 5 * u,
            h: tops[i + 1] - tops[i] - r * 2 + r * 0.1,
            fill: alpha(P.accent, 0.45),
            radius: 3 * u,
          });
      }
      const tail = k.stack(pad, y, W - pad * 2);
      els.push(ctaIn(g, tail, "left"), linkIn(g, tail, "left"));
      return { els, end: tail.y };
    };
    let b = build(k.shape === "tall" ? 1.25 : 1);
    for (const s of [1.12, 1, 0.9, 0.8, 0.7, 0.62]) if (b.end > H - pad && (k.shape === "tall" || s < 1)) b = build(s);
    const dy = Math.max(0, (H - pad - b.end) * 0.4);
    return scene(g, background(g), [
      k.logo(pad, pad),
      ...shift(
        [
          ...art(
            g,
            g.clip,
            W - pad - size * 0.5,
            pad + 40 * u + size * 0.55,
            size,
            { style: g.pick<Backdrop>(["blob", "circle", "seal"]) },
          ),
          ...keep(b.els),
        ],
        dy,
      ),
    ]);
  },

  tip(g) {
    const { k, c } = g;
    const { W, H, u, pad, P } = k;
    const wide = k.shape === "wide";
    const label = (c.eyebrow || "Duka tip").toUpperCase();
    const cardX = pad;
    const cardW = wide ? W * 0.6 : W - pad * 2;
    const size = Math.min(W * 0.28, wide ? H * 0.5 : 300 * u);
    const ribbonY = pad + 100 * u;
    const build = (s: number) => {
      k.restart(0.3);
      const cardY = ribbonY + 110 * u;
      const inner = k.stack(
        cardX + 56 * u,
        cardY + 64 * u,
        cardW - 112 * u - (wide ? 0 : size * 0.3),
      );
      const t: (El | null)[] = [
        k.headline(
          inner,
          c.headline,
          84 * s,
          4,
          "left",
          P.cardInk,
          P.accentInk,
        ),
        k.body(inner, c.body, "left", 4, 32 * s, k.cardMuted),
      ];
      const cardH = inner.y - cardY + 20 * u;
      const after = k.stack(pad, cardY + cardH + 60 * u, W - pad * 2);
      const tail = [ctaIn(g, after, "left"), linkIn(g, after, "left")];
      return { t, cardY, cardH, tail, end: after.y };
    };
    let b = build(k.shape === "tall" ? 1.25 : 1);
    for (const s of [1.12, 1, 0.9, 0.8, 0.7, 0.62]) if (b.end > H - pad && (k.shape === "tall" || s < 1)) b = build(s);
    const extra = H - pad - b.end;
    const dy = extra > 0 ? extra * 0.35 : 0;
    const clipCx = wide ? W * 0.82 : cardX + cardW - size * 0.32;
    const clipCy = wide ? H * 0.52 : b.cardY - size * 0.15;
    return scene(g, background(g), [
      k.logo(pad, pad),
      ...shift(
        keep([
          {
            type: "rect",
            x: cardX + 18 * u,
            y: b.cardY + 10 * u,
            w: cardW,
            h: b.cardH,
            fill: alpha(P.accent, 0.35),
            radius: 30 * u,
            rotate: 2.5,
          },
          {
            type: "rect",
            x: cardX,
            y: b.cardY,
            w: cardW,
            h: b.cardH,
            fill: P.card,
            radius: 30 * u,
            hard: {
              dx: 12 * u,
              dy: 12 * u,
              color: P.dark ? "#000000" : "#09090B",
            },
            motion: k.m("rise", { at: 0.15 }),
          },
          ...b.t,
          ...(wide
            ? []
            : art(g, g.clip, clipCx, clipCy, size, {
                style: "none",
                rotate: 12,
                extras: false,
              })),
          {
            type: "pill",
            x: cardX + 30 * u,
            y: ribbonY,
            text: label,
            size: 26 * u,
            bg: P.accent,
            color: P.onAccent,
            shape: "ribbon",
            motion: k.m("pop", { at: 0.1 }),
          },
          ...b.tail,
        ]),
        dy,
      ),
      ...(wide ? art(g, g.clip, clipCx, clipCy, size) : []),
    ]);
  },

  question(g) {
    const { k, c } = g;
    const { W, H, u, pad, P } = k;
    const wide = k.shape === "wide";
    const bub = P.dark ? "#FFFFFF" : "#09090B";
    const bubInk = textOn(bub);
    const bubAcc = P.dark
      ? "#B45309"
      : P.accent === "#09090B"
        ? "#FBBF24"
        : P.accent;
    const bw = wide ? W * 0.56 : W - pad * 2;
    const size = Math.min(W * 0.3, wide ? H * 0.5 : H * 0.2);
    const build = (s: number) => {
      k.restart(0.3);
      const top = pad + 120 * u;
      const inner = k.stack(pad + 56 * u, top + 60 * u, bw - 112 * u);
      const head = k.headline(
        inner,
        c.headline,
        (wide ? 92 : 100) * s,
        5,
        "left",
        bubInk,
        bubAcc,
      );
      const bh = inner.y - top + 30 * u;
      const after = k.stack(
        pad,
        top + bh + 90 * u,
        wide ? bw : W - pad * 2 - size * 0.8,
      );
      const tail = [
        k.body(after, c.body, "left", 3, 34 * s, P.ink),
        linkIn(g, after, "left"),
      ];
      return { head, top, bh, tail, end: after.y };
    };
    let b = build(k.shape === "tall" ? 1.25 : 1);
    for (const s of [1.12, 1, 0.9, 0.8, 0.7, 0.62]) if (b.end > H - pad && (k.shape === "tall" || s < 1)) b = build(s);
    const qdy = wide ? 0 : Math.max(0, (H - pad - b.end - size) * 0.4);
    return scene(g, background(g), [
      k.logo(pad, pad),
      ...shift(
        keep([
          {
            type: "rect",
            x: pad + 70 * u,
            y: b.top + b.bh - 40 * u,
            w: 70 * u,
            h: 70 * u,
            fill: bub,
            rotate: 45,
            radius: 8 * u,
            motion: k.m("pop", { at: 0.1 }),
          },
          {
            type: "rect",
            x: pad,
            y: b.top,
            w: bw,
            h: b.bh,
            fill: bub,
            radius: 44 * u,
            motion: k.m("pop", { at: 0.1 }),
          },
          b.head,
          ...b.tail,
          ...art(
            g,
            g.clip,
            wide ? W * 0.82 : W - pad - size * 0.5,
            wide
              ? H * 0.55
              : Math.min(H - pad - size * 0.55, b.end + size * 0.3),
            size,
          ),
        ]),
        qdy,
      ),
    ]);
  },

  versus(g) {
    const { k, c } = g;
    const { W, H, u, pad, P } = k;
    const lists =
      c.cons.some((x) => x.trim()) || c.points.some((x) => x.trim());
    const side = k.shape === "wide" || k.shape === "square" || !lists;
    const gap = side ? 70 * u : 40 * u;
    const head = (s: number) => {
      const st = k.stack(pad, pad + 110 * u, W - pad * 2);
      return {
        els: [
          k.eyebrow(st, c.eyebrow, "center"),
          k.headline(st, c.headline, 78 * s, 2, "center"),
        ],
        y: st.y + 20 * u,
      };
    };
    const build = (s: number) => {
      k.restart(0.3);
      const h = head(s);
      const cw = side ? (W - pad * 2 - gap) / 2 : W - pad * 2;
      const card = (i: 0 | 1, x: number, y: number) => {
        const good = i === 1;
        const title = good ? c.titleB : c.titleA;
        const items = (good ? c.points : c.cons)
          .filter((p) => p.trim())
          .slice(0, 4);
        const fill = good
          ? P.card
          : alpha(P.dark ? "#FFFFFF" : "#09090B", 0.06);
        const ink = good ? P.cardInk : P.ink;
        const inner = k.stack(x + 36 * u, y + 36 * u, cw - 72 * u);
        const els: El[] = [];
        if (!lists) {
          const sz = Math.min(cw * 0.5, 230 * u);
          els.push(
            ...art(
              g,
              g.clips[i] ?? g.clip,
              x + cw / 2,
              y + 36 * u + sz * 0.55,
              sz,
              { style: "none", extras: false },
            ),
          );
          inner.space(sz * 1.15);
        }
        els.push(
          inner.text({
            text: title,
            size: (lists ? 40 : 46) * u * s,
            font: "display",
            weight: 800,
            color: ink,
            align: lists ? "left" : "center",
            maxLines: 2,
            lineHeight: 1.1,
            gap: 22 * u,
            motion: k.m("rise"),
          }),
        );
        for (const p of items)
          els.push(
            inner.text({
              text: `${good ? "*✓*" : "*✗*"} ${p}`,
              size: 28 * u * s,
              font: "body",
              weight: 700,
              color: ink,
              accent: good ? P.accentInk : "#DC2626",
              maxLines: 2,
              lineHeight: 1.3,
              gap: 14 * u,
              motion: k.m("left"),
            }),
          );
        return { els, h: inner.y - y + 24 * u, fill, good };
      };
      const a = card(0, pad, h.y);
      const bY = side ? h.y : h.y + a.h + gap;
      const b = card(1, side ? pad + cw + gap : pad, bY);
      const ch = side ? Math.max(a.h, b.h) : 0;
      const ah = side ? ch : a.h,
        bh = side ? ch : b.h;
      const end = side ? h.y + ch : bY + bh;
      const orX = side ? W / 2 : W / 2,
        orY = side ? h.y + ch / 2 : h.y + a.h + gap / 2;
      const tail = k.stack(pad, end + 50 * u, W - pad * 2);
      const t = [
        k.body(tail, c.body, "center", 2, 30 * s, P.ink),
        ctaIn(g, tail, "center"),
        linkIn(g, tail, "center"),
      ];
      const els: (El | null)[] = [
        ...h.els,
        {
          type: "rect",
          x: pad,
          y: h.y,
          w: cw,
          h: ah,
          fill: a.fill,
          radius: 28 * u,
          motion: k.m("rise"),
        },
        {
          type: "rect",
          x: side ? pad + cw + gap : pad,
          y: bY,
          w: cw,
          h: bh,
          fill: b.fill,
          radius: 28 * u,
          hard: { dx: 12 * u, dy: 12 * u, color: P.accent },
          motion: k.m("rise"),
        },
        ...a.els,
        ...b.els,
        {
          type: "badge",
          cx: orX,
          cy: orY,
          r: 46 * u,
          text: lists ? "VS" : "OR",
          bg: P.accent,
          color: P.onAccent,
          motion: k.m("pop"),
        },
        ...t,
      ];
      return { els, end: tail.y };
    };
    let b = build(k.shape === "tall" ? 1.25 : 1);
    for (const s of [1.12, 1, 0.9, 0.8, 0.7, 0.62]) if (b.end > H - pad && (k.shape === "tall" || s < 1)) b = build(s);
    const dy = Math.max(0, (H - pad - b.end) * 0.4);
    return scene(g, background(g), [
      k.logo(W / 2, pad, "center"),
      ...shift(keep(b.els), dy),
    ]);
  },

  collage(g) {
    const { k } = g;
    const { W, H, u, pad } = k;
    const wide = k.shape === "wide";
    const names = [...new Set([g.clip, ...g.clips])].slice(0, 5);
    while (names.length < 4)
      names.push(g.pick(["sparkles", "star", "heart", "bag"]));
    const spots = wide
      ? [
          [0.12, 0.28],
          [0.88, 0.26],
          [0.12, 0.76],
          [0.88, 0.74],
          [0.5, 0.9],
        ]
      : k.shape === "tall"
        ? [
            [0.24, 0.16],
            [0.78, 0.2],
            [0.2, 0.82],
            [0.8, 0.8],
            [0.5, 0.92],
          ]
        : [
            [0.2, 0.17],
            [0.82, 0.2],
            [0.17, 0.82],
            [0.83, 0.8],
            [0.5, 0.94],
          ];
    const size = Math.min(W, H) * (wide ? 0.2 : 0.21);
    const els: El[] = [];
    names
      .slice(0, 4)
      .forEach((n, i) =>
        els.push(
          ...art(g, n, W * spots[i][0], H * spots[i][1], size, {
            style: g.pick<Backdrop>(["blob", "circle", "none"]),
            rotate: (g.r() - 0.5) * 24,
            at: 0.15 + i * 0.15,
            extras: i === 0,
          }),
        ),
      );
    const x = wide ? W * 0.24 : pad + 20 * u;
    const top = wide ? pad + 60 * u : H * (k.shape === "tall" ? 0.27 : 0.3);
    const bottom = wide
      ? H - pad - 40 * u
      : H * (k.shape === "tall" ? 0.7 : 0.68);
    return scene(g, background(g), [
      ...els,
      k.logo(W / 2, pad, "center"),
      ...column(g, x, W - x * 2, top, bottom, (st, s) => [
        ...words(g, st, "center", s, { head: 84, lines: 3 }),
        ctaIn(g, st, "center"),
      ]),
    ]);
  },

  ticket(g) {
    const { k, c } = g;
    const { W, H, u, pad, P } = k;
    const wide = k.shape === "wide";
    const big = (c.badge || c.stat || "₦0").trim();
    const label = (c.badge ? c.statLabel : c.statLabel || "to start").trim();
    const g2: G =
      g.shape === "stat"
        ? {
            ...g,
            shape: "hero",
            c: { ...c, headline: c.headline || c.statLabel, statLabel: "" },
          }
        : g;
    const tw = wide ? W * 0.46 : W - pad * 2;
    const th = Math.min(tw * 0.42, wide ? H * 0.42 : H * 0.26);
    const stub = th * 0.95;
    const paper = P.dark ? "#FFF7ED" : "#FFFFFF";
    const ink = "#09090B";
    const tx = wide ? W - pad - tw : pad;
    const ty = wide ? H * 0.5 - th / 2 : pad + 110 * u;
    const bigSize = fitSize(
      big,
      th * 0.6,
      tw - stub - 80 * u,
      1,
      "display",
      800,
      k.measure,
      th * 0.18,
    );
    const ticket: (El | null)[] = [
      {
        type: "rect",
        x: tx,
        y: ty,
        w: tw,
        h: th,
        fill: paper,
        radius: 26 * u,
        hard: { dx: 14 * u, dy: 14 * u, color: P.accent },
        motion: k.m("pop", { at: 0.1 }),
      },
      { type: "circle", cx: tx, cy: ty + th / 2, r: 30 * u, fill: P.bg },
      { type: "circle", cx: tx + tw, cy: ty + th / 2, r: 30 * u, fill: P.bg },
      {
        type: "rect",
        x: tx + tw - stub,
        y: ty + 24 * u,
        w: 4 * u,
        h: th - 48 * u,
        fill: alpha(ink, 0.25),
      },
      {
        type: "text",
        x: tx + 50 * u,
        y: ty + th / 2 - bigSize * 0.62 - (label ? 18 * u : 0),
        w: tw - stub - 80 * u,
        text: big,
        size: bigSize,
        maxLines: 1,
        font: "display",
        weight: 800,
        color: P.dark
          ? "#B45309"
          : P.accent === "#09090B"
            ? "#B45309"
            : P.accentInk,
        lineHeight: 1.1,
        motion: k.m("pop"),
      },
      label
        ? {
            type: "text",
            x: tx + 52 * u,
            y: ty + th / 2 + bigSize * 0.5 - 6 * u,
            w: tw - stub - 80 * u,
            text: label,
            size: 30 * u,
            font: "body",
            weight: 800,
            color: ink,
            upper: true,
            tracking: 3 * u,
            motion: k.m("fade"),
          }
        : null,
      ...art(g, g.clip, tx + tw - stub / 2, ty + th / 2, stub * 0.66, {
        style: "none",
        extras: false,
        rotate: -6,
      }),
    ];
    if (wide)
      return scene(g, background(g), [
        k.logo(pad, pad),
        ...ticket,
        ...column(g, pad, W * 0.44 - pad, pad + 100 * u, H - pad, (st, s) => [
          ...words(g2, st, "left", s, { head: 80, points: true }),
          ctaIn(g, st, "left"),
          linkIn(g, st, "left"),
        ]),
      ]);
    return scene(g, background(g), [
      k.logo(pad, pad),
      ...ticket,
      ...sprinkle(g, W - pad - 140 * u, pad - 10 * u, 140 * u, 90 * u, 0.5),
      ...column(
        g,
        pad,
        W - pad * 2,
        ty + th + 70 * u,
        H - pad,
        (st, s) => [
          ...words(g2, st, "left", s, {
            head: 80,
            points: g.shape === "promo",
          }),
          ctaIn(g, st, "left"),
          linkIn(g, st, "left"),
        ],
        0.35,
      ),
    ]);
  },

  frame(g) {
    const { k, c } = g;
    const { W, H, u, pad, P } = k;
    const inset = pad * 0.5;
    const size = Math.min(W, H) * 0.22;
    const top = inset + 70 * u + size;
    const g2: G = { ...g };
    return scene(g, background(g), [
      {
        type: "rect",
        x: inset,
        y: inset,
        w: W - inset * 2,
        h: H - inset * 2,
        fill: "rgba(0,0,0,0)",
        radius: 30 * u,
        stroke: alpha(P.accent, 0.75),
        strokeWidth: 4 * u,
        motion: k.m("fade", { at: 0 }),
      },
      {
        type: "deco",
        kind: "corners",
        x: inset + 22 * u,
        y: inset + 22 * u,
        w: W - inset * 2 - 44 * u,
        h: H - inset * 2 - 44 * u,
        color: P.accent,
        line: 6 * u,
      },
      ...art(g, g.clip, W / 2, inset + 50 * u + size * 0.55, size, {
        style: g.pick<Backdrop>(["circle", "seal", "blob"]),
      }),
      ...column(
        g2,
        pad + 20 * u,
        W - (pad + 20 * u) * 2,
        top + 30 * u,
        H - inset - 130 * u,
        (st, s) => [
          ...words(g2, st, "center", s, {
            head: 80,
            points: g.shape === "list",
          }),
          ctaIn(g, st, "center"),
        ],
      ),
      k.logo(W / 2, H - inset - 100 * u, "center", 44 * u),
      c.link.trim()
        ? k.link(pad, H - inset - 48 * u, W - pad * 2, c.link, "center")
        : null,
    ]);
  },

  tape(g) {
    const { k } = g;
    const { W, H, u, pad, P } = k;
    const wide = k.shape === "wide";
    const chips = [...CHIPS].sort(() => g.r() - 0.5).slice(0, 5);
    const ts = (wide ? 30 : 34) * u;
    const t1y = wide ? H * 0.74 : H * 0.76;
    const tapes: El[] = [
      {
        type: "marquee",
        x: -W * 0.2,
        y: t1y,
        w: W * 1.4,
        items: chips,
        size: ts,
        bg: P.accent,
        color: P.onAccent,
        speed: 70 * u,
        rotate: -5,
      },
      {
        type: "marquee",
        x: -W * 0.2,
        y: t1y + ts * 2.6,
        w: W * 1.4,
        items: [...chips].reverse(),
        size: ts,
        bg: P.dark ? "#FFFFFF" : "#09090B",
        color: P.dark ? "#09090B" : "#FFFFFF",
        speed: -70 * u,
        rotate: 4,
      },
    ];
    const size = wide ? H * 0.4 : Math.min(W * 0.32, H * 0.2);
    return scene(g, background(g), [
      k.logo(pad, pad),
      ...column(
        g,
        pad,
        wide ? W * 0.58 : W - pad * 2 - size * 0.62,
        pad + 110 * u,
        t1y - 40 * u,
        (st, s) => [
          ...words(g, st, "left", s, {
            head: wide ? 84 : 92,
            points: g.shape === "list",
          }),
          ctaIn(g, st, "left"),
        ],
        0.45,
      ),
      ...tapes,
      ...art(
        g,
        g.clip,
        wide ? W * 0.8 : W - pad - size * 0.45,
        wide ? H * 0.4 : t1y - size * 0.1,
        size,
        { rotate: -6, style: g.pick<Backdrop>(["circle", "seal", "blob"]) },
      ),
    ]);
  },
};

function numberDot(g: G, n: number, cx: number, cy: number, r: number): El {
  const { k } = g;
  return {
    type: "badge",
    cx,
    cy,
    r,
    text: String(n),
    bg: k.P.accent,
    color: k.P.onAccent,
    motion: k.m("pop"),
  };
}

/* ───────────── rendering ───────────── */

export interface RenderOpts {
  format: Format;
  measure: Measure;
  animated?: boolean;
}

/** The finished poster (or a short animation of it) */
function layoutScene(g: G, choice: GenChoice): Scene {
  const fits = layoutsFor(choice.shape, choice.content);
  const layout = fits.includes(choice.layout) ? choice.layout : fits[0];
  return isPro(layout) ? PRO_LAYOUT_FNS[layout as ProLayoutId](g) : LAYOUT_FNS[layout as Exclude<LayoutId, ProLayoutId>](g);
}

export function renderChoice(choice: GenChoice, o: RenderOpts & { shot?: (g: G) => Scene }): Design {
  const palette = paletteById(choice.paletteId);
  const input: BuildInput = {
    format: o.format,
    palette,
    content: choice.content,
    animated: Boolean(o.animated),
    pace: 1,
    easing: "smooth",
    measure: o.measure,
  };
  const k = kit(input);
  const r = rng(choice.seed);
  const g: G = {
    k,
    c: choice.content,
    shape: choice.shape,
    clip: choice.clip,
    clips: choice.clips,
    r,
    pick: (xs) => pickOf(r, xs),
  };
  const s = o.shot ? o.shot(g) : layoutScene(g, choice);
  return {
    width: o.format.width,
    height: o.format.height,
    scenes: [s],
    easing: "smooth",
  };
}

export const CATEGORY_LIST = CATEGORIES;
export { postById };
export const paletteIds = PALETTES.map((p) => p.id);
