// The shared toolkit every Studio template is built with: the template and
// field types, and kit(), which gives a template its sizes, colours, motion
// clock and ready-made pieces (logo, headline, CTA, icons, phones, toasts…).

import { Stack, fitSize, type Measure } from "./layout";
import { stickerAspect, type Content, type Format, type Palette, type ScreenKind } from "./presets";
import type { Background, Easing, El, Enter, IconEl, Motion, PatternKind, PhoneEl, Scene, TextEl } from "./types";

export interface BuildInput {
  format: Format;
  palette: Palette;
  content: Content;
  animated: boolean;
  /** 0.75 (quick) – 1.5 (relaxed): scales scene lengths */
  pace: number;
  easing: Easing;
  measure: Measure;
  /** Lengthen scenes so their voice-over fits */
  voiceFit?: boolean;
  /** Exact scene lengths (from a generated voice track) */
  durations?: number[] | null;
  /** Burn the voice-over in as captions */
  captions?: boolean;
}

export type FieldKind = "text" | "textarea" | "list" | "steps" | "photo" | "sticker" | "chat" | "select" | "icon";

export interface Field {
  key: keyof Content;
  label: string;
  kind: FieldKind;
  hint?: string;
  max?: number;
  /** Lists and steps: how many items (default 4 for lists, 8 for steps) */
  items?: number;
  /** Steps: each one also picks an icon */
  icons?: boolean;
  options?: { value: string; label: string }[];
}

export type Group = "Posters" | "Infographics" | "Phone & UI" | "Reels & stories";
export const GROUPS: Group[] = ["Posters", "Infographics", "Phone & UI", "Reels & stories"];

export interface Template {
  id: string;
  name: string;
  description: string;
  group: Group;
  /** "story" templates have several scenes: an animation or a carousel */
  kind: "single" | "story";
  fields: Field[];
  sample: Partial<Content>;
  build: (i: BuildInput) => Scene[];
}

/* ───────────── shared building blocks ───────────── */

export type Shape = "wide" | "square" | "portrait" | "tall";

export function kit(i: BuildInput) {
  const { width: W, height: H } = i.format;
  const u = Math.min(W, H) / 1080;
  const ratio = H / W;
  const shape: Shape = W / H > 1.3 ? "wide" : ratio > 1.55 ? "tall" : ratio > 1.15 ? "portrait" : "square";
  const pad = (shape === "wide" ? 100 : 84) * u;
  const P = i.palette;
  const c = i.content;
  let clock = 0.2;
  const gapT = 0.17;

  /** Next entrance in the running sequence (undefined for posters) */
  const m = (enter: Enter, extra: Partial<Motion> = {}): Motion | undefined => {
    if (!i.animated) return undefined;
    const at = extra.at ?? clock;
    if (extra.at === undefined) clock += gapT;
    return { enter, dur: 0.75, ...extra, at };
  };
  const restart = (t = 0.2) => {
    clock = t;
  };
  const stack = (x: number, y: number, w: number) => new Stack(x, y, w, i.measure);
  const bg = (over: Partial<Background> = {}): Background => ({ color: P.bg, to: P.bg2, angle: 135, glow: P.dark ? [P.accent, P.pops[2]] : [P.accent], ...over });

  const logo = (x: number, y: number, align: "left" | "center" = "left", h = 54 * u, light = P.dark): El => ({ type: "logo", x, y, h, light, align, motion: m("fade") });

  const eyebrow = (st: Stack, text: string, align: TextEl["align"] = "left", color = P.accentInk) =>
    text.trim() ? st.text({ text, size: 26 * u, font: "body", weight: 800, color, upper: true, tracking: 3 * u, align, gap: 22 * u, motion: m("fade") }) : null;

  const headline = (st: Stack, text: string, base: number, maxLines: number, align: TextEl["align"] = "left", color = P.ink, accent = P.accentInk, enter: Enter = "rise") =>
    st.text({
      text,
      size: fitSize(text, base * u, st.w, maxLines, "display", 800, i.measure),
      font: "display",
      weight: 800,
      color,
      accent,
      align,
      maxLines,
      lineHeight: 1.06,
      gap: 30 * u,
      motion: m(enter, { dur: 0.9 }),
    });

  const body = (st: Stack, text: string, align: TextEl["align"] = "left", maxLines = 4, size = 32, color = P.muted) =>
    text.trim() ? st.text({ text, size: size * u, font: "body", weight: 500, color, accent: P.accentInk, lineHeight: 1.42, align, maxLines, gap: 40 * u, motion: m("rise") }) : null;

  const cta = (x: number, y: number, text: string, align: "left" | "center" = "left", bgc = P.accent, fg = P.onAccent): El | null =>
    text.trim() ? { type: "pill", x, y, text, size: 30 * u, bg: bgc, color: fg, align, arrow: true, motion: m("pop", { loop: "pulse" }) } : null;

  const link = (x: number, y: number, w: number, text: string, align: TextEl["align"] = "left", color = P.muted): El | null =>
    text.trim() ? { type: "text", x, y, w, text, size: 26 * u, font: "body", weight: 700, color, align, motion: m("fade") } : null;

  const photoEl = (src: string, x: number, y: number, w: number, h: number, extra: Partial<Extract<El, { type: "image" }>> = {}): El => ({
    type: "image",
    src,
    x,
    y,
    w,
    h,
    radius: 40 * u,
    shadow: true,
    ...extra,
    motion: i.animated ? { enter: "zoom", at: 0.05, dur: 1.1, loop: "float" } : undefined,
  });

  /** A ✓ list; returns the elements and moves the stack down */
  const checks = (st: Stack, items: string[], color = P.ink, mark = P.accentInk, size = 32, align: TextEl["align"] = "left") =>
    items.filter((p) => p.trim()).map((p) => st.text({ text: `*✓* ${p}`, size: size * u, font: "body", weight: 700, color, accent: mark, align, maxLines: 2, lineHeight: 1.3, gap: 18 * u, motion: m("left") }));

  /** Ring and dots that float around a photo or number */
  const sparkles = (cx: number, cy: number, r: number): El[] => [
    { type: "circle", cx, cy, r, fill: null, stroke: P.accent, strokeWidth: 3 * u, dash: 14 * u, opacity: 0.7, motion: i.animated ? { enter: "fade", at: 0, dur: 1, loop: "spin" } : undefined },
    { type: "circle", cx: cx + r * 0.78, cy: cy - r * 0.7, r: 16 * u, fill: P.accent, motion: i.animated ? { enter: "pop", at: 0.6, loop: "float" } : undefined },
    { type: "circle", cx: cx - r * 0.86, cy: cy + r * 0.62, r: 10 * u, fill: P.pops[1] ?? P.ink, opacity: 0.8, motion: i.animated ? { enter: "pop", at: 0.8, loop: "float" } : undefined },
  ];

  const len = (base: number) => (i.animated ? base * i.pace : 1);

  /** The brand orange whenever the palette's accent is ink (it must pop on a phone) */
  const brand = /^#0(9090b|f172a)$/i.test(P.accent) ? "#F6921E" : P.accent;
  /** Text on cards */
  const cardMuted = P.dark ? P.muted : "#52525B";

  const icon = (name: string, cx: number, cy: number, size: number, color = P.onAccent, bgc: string | undefined = P.accent, enter: Enter = "pop", shape: "circle" | "square" = "square"): IconEl => ({
    type: "icon",
    name,
    cx,
    cy,
    size,
    color,
    bg: bgc,
    shape,
    motion: m(enter),
  });

  /** A brand sticker (square PNG), tilted, that sways in animations */
  const sticker = (src: string | null | undefined, cx: number, cy: number, size: number, rotate = -8): El | null => {
    if (!src) return null;
    // Round stickers fill `size`; wide badges get more width and less height
    const ar = stickerAspect(src);
    const w = ar > 1.3 ? Math.min(size * 1.7, W * 0.5) : size;
    const h = w / ar;
    return { type: "image", src, x: Math.max(0, Math.min(W - w, cx - w / 2)), y: cy - h / 2, w, h, radius: 0, fit: "contain", rotate, motion: i.animated ? { enter: "pop", at: 0.7, dur: 0.8, loop: "sway" } : undefined };
  };

  const phone = (x: number, y: number, w: number, screen: ScreenKind = c.screen, extra: Partial<PhoneEl> = {}): El => ({
    type: "phone",
    x,
    y,
    w,
    screen,
    accent: brand,
    store: c.store,
    chat: c.chat.length ? c.chat : undefined,
    motion: i.animated ? { enter: "rise", at: 0.1, dur: 1, loop: "float" } : undefined,
    ...extra,
  });

  const toast = (x: number, y: number, w: number, iconName: string, title: string, sub: string, time = "now", motion?: Motion): El => ({
    type: "toast",
    x,
    y,
    w,
    icon: iconName,
    title,
    sub,
    time,
    accent: brand,
    dark: false,
    motion: motion ?? m("drop"),
  });

  /** Background with a brand pattern */
  const bgP = (kind: PatternKind, over: Partial<Background> = {}): Background => bg({ pattern: { kind, color: P.dark ? "#ffffff" : "#09090B", opacity: P.dark ? 0.05 : 0.06 }, ...over });

  /** CTA bottom-left, link bottom-right */
  const footerY = H - pad - 75 * u;
  const footer = (ctaText = c.cta, linkText = c.link, align: "split" | "center" = "split"): (El | null)[] =>
    align === "center"
      ? [cta(W / 2, footerY - 40 * u, ctaText, "center"), link(pad, H - pad - 30 * u, W - pad * 2, linkText, "center")]
      : [cta(pad, footerY, ctaText), link(W / 2, footerY + 24 * u, W / 2 - pad, linkText, "right")];

  return { W, H, u, shape, pad, P, c, m, restart, stack, bg, bgP, logo, eyebrow, headline, body, cta, link, photoEl, checks, sparkles, len, clockNow: () => clock, brand, cardMuted, icon, sticker, phone, toast, footer, footerY, animated: i.animated, measure: i.measure, pace: i.pace };
}

export type Kit = ReturnType<typeof kit>;

/** Joins copy into a spoken line: stars removed, each part ends with punctuation. */
export function say(...parts: (string | null | undefined | false)[]): string {
  return parts
    .map((p) => (p || "").replace(/\*/g, "").replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .map((p) => (/[.!?…:]$/.test(p) ? p : `${p}.`))
    .join(" ");
}

/** Words a voice reads per second (a calm, clear ad read) */
export const WORDS_PER_SECOND = 2.6;
export const wordCount = (s: string) => s.replace(/\*/g, "").split(/\s+/).filter(Boolean).length;
/** Seconds a line takes to say, with a breath after it */
export const speakSeconds = (s: string) => wordCount(s) / WORDS_PER_SECOND + 0.9;

/** "Adaeze Styles" → "adaezestyles.dukanigeria.com" */
export const storeUrl = (name: string) => `${name.toLowerCase().replace(/[^a-z0-9]+/g, "") || "yourbrand"}.dukanigeria.com`;

/** "Start free at dukanigeria.com" */
export const ctaLine = (c: Content) => (c.cta.trim() ? (c.link.trim() ? `${c.cta.trim()} at ${c.link.trim()}` : c.cta) : c.link.trim() ? `Visit ${c.link.trim()}` : "");

export const keep = (xs: (El | null | undefined)[]): El[] => xs.filter((x): x is El => Boolean(x));

/** Logo, call to action, link and a QR code: the last scene of every story. */
export function outroScene(k: Kit, title: string): Scene {
  const { W, H, u, P, c } = k;
  k.restart(0.15);
  const els: (El | null)[] = [];
  const wide = k.shape === "wide";
  const qr = c.link.trim() ? (wide ? 300 : k.shape === "square" ? 250 : 340) * u : 0;
  const st = k.stack(k.pad, (wide ? H * 0.2 : H * 0.18) + (k.shape === "tall" ? H * 0.06 : 0), wide ? W * 0.55 - k.pad : W - k.pad * 2);
  els.push({ type: "logo", x: wide ? k.pad : W / 2, y: st.y - 120 * u, h: 72 * u, light: P.dark, align: wide ? "left" : "center", motion: k.m("pop") });
  els.push(k.headline(st, title || "Start selling today", wide ? 96 : 88, 3, wide ? "left" : "center"));
  els.push(k.cta(wide ? k.pad : W / 2, st.y, c.cta || "Start free", wide ? "left" : "center"));
  st.space(120 * u);
  if (qr) {
    const qx = wide ? W - k.pad - qr - 40 * u : W / 2 - qr / 2;
    const qy = wide ? H / 2 - qr / 2 - 30 * u : Math.max(st.y + 30 * u, H - k.pad - qr - 110 * u);
    els.push({ type: "qr", data: c.link.startsWith("http") ? c.link : `https://${c.link}`, x: qx, y: qy, size: qr, dark: "#0F172A", light: "#ffffff", motion: k.m("pop") });
    els.push(k.link(qx - 100 * u, qy + qr + 40 * u, qr + 200 * u, `Scan or visit ${c.link}`, "center", P.ink));
  }
  return { duration: k.len(5), bg: k.bg(), elements: keep(els), transition: "fade", vo: say(title || "Start selling today", ctaLine(c)) };
}

