// Duka Studio: the data model for posters, flyers and short animations.
//
// A Design is a list of Scenes. A single-scene design is a poster; several
// scenes play one after another as an animation (60 seconds at most) or
// export as a carousel of images. Every element has an optional Motion: how
// it enters, when, and an idle loop once it's in. The same renderer draws
// the live preview, PNG exports and every MP4 frame, so they always match.

export type Easing = "smooth" | "bouncy" | "snappy";
export type Enter = "none" | "fade" | "rise" | "drop" | "left" | "right" | "pop" | "zoom" | "type" | "wipe" | "words" | "count" | "grow" | "fly";
export type Loop = "none" | "float" | "pulse" | "spin" | "sway" | "tilt";

export interface Motion {
  enter?: Enter;
  /** Seconds after the scene starts */
  at?: number;
  /** Entrance length in seconds */
  dur?: number;
  loop?: Loop;
  /** "fly": where it flies in from, as a px offset from its place (a burst flies out from the middle) */
  from?: [number, number];
}

/** A flat colour or a linear gradient (angle in degrees, 0 = left→right) */
export type Paint = string | { from: string; to: string; angle: number };

interface Base {
  opacity?: number;
  /**
   * Videos: how near the camera it sits, -1 (far) to 1 (near); 0 is the
   * main plane. Camera moves shift near things more (parallax), and things
   * far behind or right up close are softly out of focus.
   */
  depth?: number;
  /** Degrees */
  rotate?: number;
  motion?: Motion;
}

export interface RectEl extends Base {
  type: "rect";
  x: number;
  y: number;
  w: number;
  h: number;
  fill: Paint;
  radius?: number;
  stroke?: string;
  strokeWidth?: number;
  shadow?: boolean;
  /** A solid offset shadow (the flat "sticker" look) */
  hard?: { dx: number; dy: number; color: string };
}

export interface CircleEl extends Base {
  type: "circle";
  cx: number;
  cy: number;
  r: number;
  fill: Paint | null;
  stroke?: string;
  strokeWidth?: number;
  dash?: number;
}

export interface TextEl extends Base {
  type: "text";
  x: number;
  y: number;
  w: number;
  /** Words wrapped in *stars* are drawn in `accent` */
  text: string;
  size: number;
  font: "display" | "body";
  weight: 500 | 600 | 700 | 800;
  color: string;
  accent?: string;
  align?: "left" | "center" | "right";
  lineHeight?: number;
  maxLines?: number;
  upper?: boolean;
  /** Letter spacing in px */
  tracking?: number;
  /** A rounded highlight behind the *starred* words */
  accentBg?: string;
  /** Starred words fade from `accent` to this colour */
  accentTo?: string;
}

export interface ImageEl extends Base {
  type: "image";
  src: string;
  x: number;
  y: number;
  w: number;
  h: number;
  radius?: number;
  /** Fully round top corners (an arch) */
  arch?: boolean;
  /** "contain" fits the whole picture in the box (stickers); default covers it */
  fit?: "cover" | "contain";
  ring?: { color: string; width: number };
  shadow?: boolean;
  /** A soft shadow that follows the picture's shape (transparent PNGs) */
  drop?: boolean;
  /**
   * A phone held in the photo: its screen's top-left, top-right and
   * bottom-left corners (fractions of the picture), where a Duka screen is drawn
   */
  screen?: { tl: [number, number]; tr: [number, number]; bl: [number, number]; phone: Omit<PhoneEl, "type" | "x" | "y" | "w"> };
}

export interface LogoEl extends Base {
  type: "logo";
  x: number;
  y: number;
  /** Height of the mark; the DUKA wordmark scales with it */
  h: number;
  light: boolean;
  align?: "left" | "center";
}

export interface QrEl extends Base {
  type: "qr";
  data: string;
  x: number;
  y: number;
  size: number;
  dark: string;
  light: string;
}

/** A call-to-action button */
export interface PillEl extends Base {
  type: "pill";
  x: number;
  y: number;
  text: string;
  size: number;
  bg: string;
  color: string;
  align?: "left" | "center";
  arrow?: boolean;
  /** "ribbon" has notched ends; "square" is a tag with small corners */
  shape?: "round" | "ribbon" | "square";
}

/** A round sticker: "FREE", "NEW", a date */
export interface BadgeEl extends Base {
  type: "badge";
  cx: number;
  cy: number;
  r: number;
  text: string;
  sub?: string;
  bg: string;
  color: string;
  /** A spiky starburst or a wavy seal instead of a circle */
  shape?: "circle" | "burst" | "seal";
}

/** Falling confetti inside an area (animated; frozen in posters) */
export interface ConfettiEl extends Base {
  type: "confetti";
  x: number;
  y: number;
  w: number;
  h: number;
  count: number;
  colors: string[];
  seed: number;
}

/** A line icon from icons.ts, optionally on a round or square tile */
export interface IconEl extends Base {
  type: "icon";
  name: string;
  cx: number;
  cy: number;
  /** Width of the drawn icon */
  size: number;
  color: string;
  bg?: string;
  shape?: "circle" | "square";
  /** Tile size relative to the icon (default 1.9) */
  pad?: number;
}

export type PhoneScreen = "store" | "checkout" | "orders" | "chat" | "product" | "paid" | "grid" | "cart" | "track" | "add";

export interface PhoneItem {
  name: string;
  price: string;
  img?: string;
}

export interface ChatLine {
  from: "customer" | "vendor";
  text: string;
}

/** A phone mockup with a live-looking Duka screen. Height is w × 2.04. */
export interface PhoneEl extends Base {
  type: "phone";
  x: number;
  y: number;
  w: number;
  screen: PhoneScreen;
  accent: string;
  store?: string;
  items?: PhoneItem[];
  chat?: ChatLine[];
  total?: string;
  shadow?: boolean;
  /** "titanium": a metal rim with side buttons, like a current flagship */
  frame?: "black" | "titanium" | "light" | "none";
  /**
   * Videos: the phone moves through these screens (stills show `screen`).
   * Each step slides in at `at` seconds; `tap` is where a finger taps the
   * screen before it (0–100 across, down from the top; negative counts up
   * from the bottom), just before the step.
   */
  flow?: FlowStep[];
}

export interface FlowStep {
  screen: PhoneScreen;
  at: number;
  tap?: [number, number];
}

/** A phone notification: "New order · ₦18,500". Height is w × 0.24. */
export interface ToastEl extends Base {
  type: "toast";
  x: number;
  y: number;
  w: number;
  icon: string;
  title: string;
  sub: string;
  time?: string;
  accent: string;
  dark?: boolean;
}

/** A chat bubble. `x`/`w` are the lane it sits in; it hugs its side. */
export interface BubbleEl extends Base {
  type: "bubble";
  x: number;
  y: number;
  w: number;
  text: string;
  side: "left" | "right";
  size: number;
  bg: string;
  color: string;
  time?: string;
}

/** A small bar chart (grows in with the "grow" entrance) */
export interface BarsEl extends Base {
  type: "bars";
  x: number;
  y: number;
  w: number;
  h: number;
  values: number[];
  labels?: string[];
  color: string;
  track?: string;
  labelColor?: string;
  /** Index drawn in `hi` */
  highlight?: number;
  hi?: string;
}

/** A progress ring with a label inside */
export interface RingEl extends Base {
  type: "ring";
  cx: number;
  cy: number;
  r: number;
  /** 0–1 */
  value: number;
  color: string;
  track: string;
  width: number;
  label?: string;
  labelColor?: string;
}

/** A store product card. Height is w × 1.5. */
export interface ProductEl extends Base {
  type: "product";
  x: number;
  y: number;
  w: number;
  src?: string | null;
  name: string;
  price: string;
  was?: string;
  tag?: string;
  bg: string;
  ink: string;
  muted: string;
  accent: string;
  onAccent: string;
  shadow?: boolean;
}

/** A row of chips that scrolls sideways across the full width */
export interface MarqueeEl extends Base {
  type: "marquee";
  x: number;
  y: number;
  w: number;
  items: string[];
  size: number;
  bg: string;
  color: string;
  /** px per second; negative scrolls right */
  speed: number;
}

/** A flat vector illustration from clipart.ts, drawn in a size × size box */
export interface ClipEl extends Base {
  type: "clip";
  name: string;
  cx: number;
  cy: number;
  size: number;
  colors?: Partial<ClipColors>;
  flip?: boolean;
}

export interface ClipColors {
  main: string;
  second: string;
  ink: string;
  light: string;
}

export type DecoKind = "prop" | "swoosh" | "orbit" | "slabs" | "glowline" | "seal" | "hangtag" | "pinbadge" | "ribbon" | "blob" | "rays" | "squiggle" | "arrow" | "sparkles" | "dots" | "rings" | "zigzag" | "underline" | "plus" | "wave" | "corners" | "halftone" | "stars";

export type PropKind = "bag" | "box" | "card" | "gift" | "sphere" | "cartbadge" | "shield" | "bubble";

/** A decorative shape that fills its box */
export interface DecoEl extends Base {
  type: "deco";
  kind: DecoKind;
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  color2?: string;
  seed?: number;
  /** Line width for strokes (defaults to the box size) */
  line?: number;
  /** Which 3D prop to draw ("prop"): bag, box, card, gift, sphere, cartbadge, shield, bubble */
  prop?: PropKind;
  /** Words on a badge ("seal", "hangtag", "pinbadge", "ribbon") */
  text?: string;
  text2?: string;
  /** Badge text colours */
  ink?: string;
  ink2?: string;
}

export type UiKind = "search" | "cart" | "paid" | "link" | "callout" | "stat" | "delivery" | "feature" | "notify" | "social" | "product" | "info" | "dash" | "laptop";

/**
 * A floating piece of app UI (the cards that hover around phones in app
 * ads). Height depends on the kind: see UI_RATIO in render.ts.
 */
export interface UiEl extends Base {
  type: "ui";
  kind: UiKind;
  x: number;
  y: number;
  w: number;
  title?: string;
  sub?: string;
  value?: string;
  img?: string;
  icon?: string;
  /** Bullet lines ("info") or ingredient-style chips ("product") */
  points?: string[];
  accent: string;
  dark?: boolean;
}

export type El = UiEl | ClipEl | DecoEl | RectEl | CircleEl | TextEl | ImageEl | LogoEl | QrEl | PillEl | BadgeEl | ConfettiEl | IconEl | PhoneEl | ToastEl | BubbleEl | BarsEl | RingEl | ProductEl | MarqueeEl;

export type PatternKind = "dots" | "slant" | "ankara" | "wheels" | "adire" | "grid";

export interface Background {
  color: string;
  /** Second colour: a gradient from `color` to `to` */
  to?: string;
  angle?: number;
  photo?: string;
  /** 0–1: how much `color` covers the photo */
  overlay?: number;
  /** Soft glowing blobs that drift slowly */
  glow?: string[];
  /** A repeating brand pattern drawn over the colour (drifts in animations) */
  pattern?: { kind: PatternKind; color: string; opacity?: number };
  /** A moving backdrop (videos): a 3D floor, rising soft lights, an aurora or waves, in `tint` */
  motion?: BgMotion;
  tint?: string;
}

export type BgMotion = "floor" | "bokeh" | "aurora" | "waves" | "rays" | "rings" | "sparkles" | "stripes";

export interface Scene {
  duration: number;
  bg: Background;
  elements: El[];
  /** How this scene hands over to the next */
  transition?: Transition;
  /** Voice-over line for this scene (on-screen spelling: ₦, 24/7…) */
  vo?: string;
  /** How the voice delivers the line (an Eleven v3 cue such as "sighs"; never shown) */
  voTag?: string;
  /**
   * When each caption word is spoken (seconds into the scene), from the
   * voice-over's own timing. Without it, captions spread evenly.
   */
  words?: number[];
  /** A slow camera move across the whole scene (videos): push in, pull out or pan */
  camera?: Camera;
}

export type Camera = "in" | "out" | "left" | "right";

/** "blur": a zoom through a focus pull; "whip": a fast pan with motion blur */
export type Transition = "fade" | "slide" | "cut" | "zoom" | "wipe" | "circle" | "push" | "blur" | "whip";

/** Burned-in captions (the scene's voice-over, a few words at a time) */
/**
 * How burnt-in captions look: a dark box ("box"), outlined words ("bold"),
 * the spoken word on a colour pill ("highlight"), one big word at a time
 * ("word") or a quiet sentence-case line ("minimal").
 */
export type CaptionStyle = "box" | "bold" | "highlight" | "word" | "minimal";
export const CAPTION_STYLES: { id: CaptionStyle; name: string }[] = [
  { id: "box", name: "Box" },
  { id: "bold", name: "Bold outline" },
  { id: "highlight", name: "Highlight" },
  { id: "word", name: "One word" },
  { id: "minimal", name: "Minimal" },
];

export interface Captions {
  bg: string;
  color: string;
  hi: string;
  /** 0–1 down the canvas */
  y: number;
  style?: CaptionStyle;
  /** Text size, 1 = normal */
  scale?: number;
}

/**
 * The film look: grain, a soft vignette, warm light leaks washing over each
 * cut, and a light streak across the opening shot.
 */
export interface Cinematic {
  grain?: boolean;
  vignette?: boolean;
  leaks?: boolean;
  streak?: boolean;
}

export type MusicMood = "afro" | "amapiano" | "pop" | "chill";

/** The soundtrack, made in the browser: original music and sound effects (nothing to license) */
export interface Soundtrack {
  /** Background music, or none */
  music?: { mood: MusicMood; seed: number; bpm: number } | null;
  /** Whooshes on cuts, pops on stickers, taps and payment chimes */
  sfx?: boolean;
}

export interface Design {
  width: number;
  height: number;
  scenes: Scene[];
  easing: Easing;
  captions?: Captions;
  audio?: Soundtrack;
  /** Videos: a film look over every frame */
  fx?: Cinematic;
}

export const MAX_SECONDS = 60;
/** Videos run at least this long (30 to 60 seconds) */
export const MIN_SECONDS = 30;
export const TRANSITION = 0.5;
export const FPS = 30;

export const totalDuration = (d: Design) => d.scenes.reduce((s, x) => s + x.duration, 0);
