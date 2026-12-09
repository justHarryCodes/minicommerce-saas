// Templates turn copy + a format + a palette into scenes. Each one lays
// itself out for every format (square, portrait, story, landscape, flyer),
// so switching format is instant and always on-brand. Animated designs get
// entrance timings; posters get the same layout with no motion.

import { Stack, fitSize, type Measure } from "./layout";
import { EMPTY_CONTENT, type Content, type Format, type Palette } from "./presets";
import { MAX_SECONDS, type Background, type Design, type Easing, type El, type Enter, type Motion, type Scene, type TextEl } from "./types";

export interface BuildInput {
  format: Format;
  palette: Palette;
  content: Content;
  animated: boolean;
  /** 0.75 (quick) – 1.5 (relaxed): scales scene lengths */
  pace: number;
  easing: Easing;
  measure: Measure;
}

export type FieldKind = "text" | "textarea" | "list" | "steps" | "photo";

export interface Field {
  key: keyof Content;
  label: string;
  kind: FieldKind;
  hint?: string;
  max?: number;
}

export interface Template {
  id: string;
  name: string;
  description: string;
  /** "story" templates have several scenes: an animation or a carousel */
  kind: "single" | "story";
  fields: Field[];
  sample: Partial<Content>;
  build: (i: BuildInput) => Scene[];
}

/* ───────────── shared building blocks ───────────── */

type Shape = "wide" | "square" | "portrait" | "tall";

function kit(i: BuildInput) {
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

  return { W, H, u, shape, pad, P, c, m, restart, stack, bg, logo, eyebrow, headline, body, cta, link, photoEl, checks, sparkles, len, clockNow: () => clock };
}

type Kit = ReturnType<typeof kit>;
const keep = (xs: (El | null | undefined)[]): El[] => xs.filter((x): x is El => Boolean(x));

/** Logo, call to action, link and a QR code: the last scene of every story. */
function outroScene(k: Kit, title: string): Scene {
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
  return { duration: k.len(5), bg: k.bg(), elements: keep(els), transition: "fade" };
}

/* ───────────── templates ───────────── */

const SPOTLIGHT: Template = {
  id: "spotlight",
  name: "Spotlight",
  description: "A bold headline beside a photo. The everyday ad.",
  kind: "single",
  fields: [
    { key: "eyebrow", label: "Small label", kind: "text", max: 40 },
    { key: "headline", label: "Headline", kind: "textarea", hint: "Wrap a word in *stars* to colour it", max: 70 },
    { key: "body", label: "Supporting text", kind: "textarea", max: 180 },
    { key: "cta", label: "Button", kind: "text", max: 28 },
    { key: "link", label: "Link", kind: "text", max: 40 },
    { key: "photo", label: "Photo", kind: "photo" },
  ],
  sample: {
    eyebrow: "For Nigerian vendors",
    headline: "Your shop, *online* today",
    body: "Create your Duka store for free, add your products and share one link. Customers browse, order and pay in one place.",
    cta: "Create your free store",
    link: "dukanigeria.com",
    photo: "/enterprenuer.jpg",
  },
  build(i) {
    const k = kit(i);
    const { W, H, u, pad, c, shape } = k;
    const els: (El | null)[] = [k.logo(pad, pad)];
    if (shape === "wide") {
      const st = k.stack(pad, pad + 170 * u, (c.photo ? W * 0.5 : W * 0.7) - pad);
      els.push(k.eyebrow(st, c.eyebrow), k.headline(st, c.headline, 104, 4), k.body(st, c.body));
      els.push(k.cta(pad, st.y, c.cta), k.link(pad, st.y + 100 * u, st.w, c.link));
      if (c.photo) {
        const x = W * 0.56, w = W - pad - x, h = H - pad * 2;
        els.push(...k.sparkles(x + 20 * u, pad + 40 * u, 90 * u), k.photoEl(c.photo, x, pad, w, h));
      }
    } else if (shape === "square") {
      const st = k.stack(pad, pad + 130 * u, W - pad * 2);
      els.push(k.eyebrow(st, c.eyebrow), k.headline(st, c.headline, 92, 3));
      const top = st.y + 10 * u;
      const colW = c.photo ? W * 0.5 - pad : W - pad * 2;
      const low = k.stack(pad, top, colW);
      els.push(k.body(low, c.body, "left", 5, 30));
      els.push(k.cta(pad, Math.max(low.y, H - pad - 170 * u), c.cta), k.link(pad, H - pad - 40 * u, colW, c.link));
      if (c.photo) {
        const x = W * 0.56, w = W - pad - x, h = H - pad - top;
        els.push(...k.sparkles(x + w, top + 30 * u, 70 * u), k.photoEl(c.photo, x, top, w, h, { arch: true, radius: 36 * u }));
      }
    } else {
      let y = pad + 120 * u;
      if (c.photo) {
        const h = H * (shape === "tall" ? 0.4 : 0.36);
        els.push(...k.sparkles(W - pad - 30 * u, y + 30 * u, 90 * u), k.photoEl(c.photo, pad, y, W - pad * 2, h));
        y += h + 70 * u;
      } else y += 80 * u;
      const st = k.stack(pad, y, W - pad * 2);
      els.push(k.eyebrow(st, c.eyebrow), k.headline(st, c.headline, shape === "tall" ? 112 : 100, 4), k.body(st, c.body, "left", 4, shape === "tall" ? 36 : 32));
      els.push(k.cta(pad, Math.min(st.y, H - pad - 170 * u), c.cta), k.link(pad, H - pad - 40 * u, W - pad * 2, c.link));
    }
    return [{ duration: k.len(6), bg: k.bg(), elements: keep(els) }];
  },
};

const POINTS: Template = {
  id: "points",
  name: "Three reasons",
  description: "A headline and a short list: features, tips or benefits.",
  kind: "single",
  fields: [
    { key: "eyebrow", label: "Small label", kind: "text", max: 40 },
    { key: "headline", label: "Headline", kind: "textarea", hint: "Wrap a word in *stars* to colour it", max: 60 },
    { key: "points", label: "Points (one per line, up to 4)", kind: "list", max: 70 },
    { key: "cta", label: "Button", kind: "text", max: 28 },
    { key: "link", label: "Link", kind: "text", max: 40 },
    { key: "photo", label: "Background photo (optional)", kind: "photo" },
  ],
  sample: {
    eyebrow: "Why vendors choose Duka",
    headline: "Sell *smarter*, not harder",
    points: ["Your own store link to share anywhere", "Orders on WhatsApp and in your dashboard", "Get paid with Duka Pay or bank transfer", "Beautiful themes for every kind of shop"],
    cta: "Start free",
    link: "dukanigeria.com",
    photo: null,
  },
  build(i) {
    const k = kit(i);
    const { W, H, u, pad, c, P, shape } = k;
    const els: (El | null)[] = [k.logo(pad, pad)];
    const items = c.points.filter((p) => p.trim()).slice(0, shape === "square" ? 3 : 4);
    const listItem = (x: number, y: number, w: number, n: number, text: string): { els: El[]; h: number } => {
      const r = 34 * u;
      const st = k.stack(x + r * 2 + 28 * u, y, w - r * 2 - 28 * u);
      const t = st.text({ text, size: 34 * u, font: "body", weight: 700, color: P.ink, accent: P.accentInk, maxLines: 2, lineHeight: 1.3, motion: k.m("left") });
      const h = Math.max(r * 2, st.y - y);
      const mo = t.motion;
      return {
        els: [
          { type: "circle", cx: x + r, cy: y + Math.min(h, r * 2) / 2, r, fill: P.accent, motion: mo ? { ...mo, enter: "pop" } : undefined },
          { type: "text", x, y: y + Math.min(h, r * 2) / 2 - 18 * u, w: r * 2, text: String(n), size: 32 * u, font: "display", weight: 800, color: P.onAccent, align: "center", lineHeight: 1.1, motion: mo ? { ...mo, enter: "pop" } : undefined },
          t,
        ],
        h,
      };
    };
    let st: Stack;
    let listX: number, listW: number, listY: number;
    if (shape === "wide") {
      st = k.stack(pad, pad + 170 * u, W * 0.42 - pad);
      els.push(k.eyebrow(st, c.eyebrow), k.headline(st, c.headline, 100, 4));
      els.push(k.cta(pad, st.y + 10 * u, c.cta), k.link(pad, st.y + 110 * u, st.w, c.link));
      listX = W * 0.5;
      listW = W * 0.5 - pad;
      listY = pad + 170 * u;
    } else {
      st = k.stack(pad, pad + (shape === "tall" ? 260 : 150) * u, W - pad * 2);
      els.push(k.eyebrow(st, c.eyebrow), k.headline(st, c.headline, shape === "square" ? 88 : 100, 3));
      listX = pad;
      listW = W - pad * 2;
      listY = st.y + 20 * u;
    }
    let y = listY;
    items.forEach((p, n) => {
      const it = listItem(listX, y, listW, n + 1, p);
      els.push(...it.els);
      y += it.h + (shape === "tall" ? 50 : 34) * u;
    });
    if (shape !== "wide") {
      els.push(k.cta(pad, Math.min(Math.max(y + 20 * u, H - pad - 260 * u), H - pad - 170 * u), c.cta), k.link(pad, H - pad - 40 * u, W - pad * 2, c.link));
    }
    const bg = c.photo ? k.bg({ photo: c.photo, overlay: 0.88, to: undefined }) : k.bg();
    return [{ duration: k.len(6.5), bg, elements: keep(els) }];
  },
};

const STAT: Template = {
  id: "stat",
  name: "Big number",
  description: "One number or short phrase, huge. Great for facts and education.",
  kind: "single",
  fields: [
    { key: "eyebrow", label: "Small label", kind: "text", max: 40 },
    { key: "stat", label: "Big number or word", kind: "text", hint: "Keep it short: 24/7, ₦0, 1 link", max: 8 },
    { key: "statLabel", label: "What it means", kind: "text", max: 50 },
    { key: "body", label: "Supporting text", kind: "textarea", max: 160 },
    { key: "cta", label: "Button", kind: "text", max: 28 },
    { key: "link", label: "Link", kind: "text", max: 40 },
  ],
  sample: {
    eyebrow: "Did you know?",
    stat: "24/7",
    statLabel: "Your store never closes",
    body: "Customers can browse and order from your Duka store any time, even while you sleep.",
    cta: "Open your store",
    link: "dukanigeria.com",
  },
  build(i) {
    const k = kit(i);
    const { W, H, u, pad, c, P, shape } = k;
    const els: (El | null)[] = [k.logo(W / 2, pad, "center")];
    const st = k.stack(pad, H * (shape === "tall" ? 0.24 : shape === "wide" ? 0.17 : 0.18), W - pad * 2);
    els.push(k.eyebrow(st, c.eyebrow, "center"));
    const statSize = fitSize(c.stat || "1", (shape === "wide" ? 300 : 320) * u, W - pad * 2, 1, "display", 800, i.measure);
    const statTop = st.y;
    const statEl = st.text({ text: c.stat, size: statSize, font: "display", weight: 800, color: P.accentInk, align: "center", maxLines: 1, lineHeight: 1, gap: 26 * u, motion: k.m("pop", { dur: 1 }) });
    els.push(...k.sparkles(W / 2, statTop + statSize / 2, statSize * 0.85).map((e) => ({ ...e, opacity: 0.45 })));
    els.push(statEl);
    els.push(k.headline(st, c.statLabel, shape === "wide" ? 64 : 68, 2, "center"));
    els.push(k.body(st, c.body, "center", 3));
    els.push(k.cta(W / 2, Math.min(st.y, H - pad - 170 * u), c.cta, "center"), k.link(pad, H - pad - 40 * u, W - pad * 2, c.link, "center"));
    els.unshift({ type: "confetti", x: 0, y: 0, w: W, h: H, count: 28, colors: P.pops, seed: 7, opacity: 0.7 });
    return [{ duration: k.len(6), bg: k.bg(), elements: keep(els) }];
  },
};

const LEAD: Template = {
  id: "lead",
  name: "Scan to start",
  description: "A lead-gen poster with a big QR code. Perfect for print and events.",
  kind: "single",
  fields: [
    { key: "eyebrow", label: "Small label", kind: "text", max: 40 },
    { key: "headline", label: "Headline", kind: "textarea", hint: "Wrap a word in *stars* to colour it", max: 60 },
    { key: "body", label: "Supporting text", kind: "textarea", max: 120 },
    { key: "points", label: "Ticks (one per line, up to 3)", kind: "list", max: 40 },
    { key: "link", label: "QR code link", kind: "text", hint: "Where the QR code goes", max: 80 },
    { key: "cta", label: "Under the QR code", kind: "text", max: 28 },
  ],
  sample: {
    eyebrow: "Free for vendors",
    headline: "Scan to open your *Duka store*",
    body: "No website skills needed. Set up on your phone in a few minutes.",
    points: ["Free to start", "Share one link", "Get paid online"],
    link: "dukanigeria.com",
    cta: "Scan with your camera",
  },
  build(i) {
    const k = kit(i);
    const { W, H, u, pad, c, P, shape } = k;
    const els: (El | null)[] = [k.logo(pad, pad)];
    const data = c.link.startsWith("http") ? c.link : `https://${c.link || "dukanigeria.com"}`;
    const card = (x: number, y: number, size: number) => {
      const cw = size + 120 * u, ch = size + 230 * u;
      return [
        { type: "rect", x, y, w: cw, h: ch, fill: P.card, radius: 44 * u, shadow: true, motion: k.m("pop") } as El,
        { type: "qr", data, x: x + 60 * u, y: y + 60 * u, size, dark: "#0F172A", light: "#ffffff", motion: k.m("zoom") } as El,
        { type: "text", x, y: y + size + 105 * u, w: cw, text: c.cta || "Scan me", size: 34 * u, font: "display", weight: 800, color: P.cardInk, align: "center", maxLines: 1, motion: k.m("fade") } as El,
        { type: "text", x, y: y + size + 160 * u, w: cw, text: c.link, size: 24 * u, font: "body", weight: 700, color: P.dark ? P.muted : "#64748B", align: "center", maxLines: 1, motion: k.m("fade") } as El,
      ];
    };
    if (shape === "wide") {
      const st = k.stack(pad, pad + 170 * u, W * 0.55 - pad);
      els.push(k.eyebrow(st, c.eyebrow), k.headline(st, c.headline, 100, 3), k.body(st, c.body), ...k.checks(st, c.points.slice(0, 3)));
      const size = 440 * u;
      els.push(...card(W - pad - size - 120 * u, (H - size - 230 * u) / 2, size));
    } else if (shape === "square") {
      const st = k.stack(pad, pad + 130 * u, W - pad * 2);
      els.push(k.eyebrow(st, c.eyebrow), k.headline(st, c.headline, 84, 3));
      const left = k.stack(pad, st.y, W * 0.5 - pad);
      els.push(k.body(left, c.body, "left", 4, 28), ...k.checks(left, c.points.slice(0, 3), P.ink, P.accentInk, 28));
      const size = 300 * u;
      els.push(...card(W - pad - size - 120 * u, H - pad - size - 230 * u, size));
    } else {
      const st = k.stack(pad, pad + 150 * u, W - pad * 2);
      els.push(k.eyebrow(st, c.eyebrow, "center"), k.headline(st, c.headline, 100, 3, "center"), k.body(st, c.body, "center", 3));
      const size = (shape === "tall" ? 500 : 420) * u;
      const cy = Math.max(st.y + 20 * u, H - pad - size - 230 * u - (shape === "tall" ? 160 * u : 70 * u));
      els.push(...card(W / 2 - (size + 120 * u) / 2, cy, size));
      const ticks = c.points.filter((p) => p.trim()).slice(0, 3).join("   ·   ");
      if (ticks) els.push(k.link(pad, H - pad - 40 * u, W - pad * 2, ticks, "center", P.ink));
    }
    return [{ duration: k.len(6), bg: k.bg(), elements: keep(els) }];
  },
};

const QUOTE: Template = {
  id: "quote",
  name: "Testimonial",
  description: "A real quote from a vendor or customer. Only use genuine quotes.",
  kind: "single",
  fields: [
    { key: "quote", label: "Quote", kind: "textarea", hint: "Use a real quote, with permission", max: 200 },
    { key: "author", label: "Who said it", kind: "text", max: 40 },
    { key: "eyebrow", label: "Their business / city", kind: "text", max: 50 },
    { key: "photo", label: "Their photo", kind: "photo" },
    { key: "cta", label: "Button", kind: "text", max: 28 },
    { key: "link", label: "Link", kind: "text", max: 40 },
  ],
  sample: {
    quote: "Add a real quote from a Duka vendor or customer here.",
    author: "Vendor name",
    eyebrow: "Business · City",
    photo: "/grant.jpg",
    cta: "Join them on Duka",
    link: "dukanigeria.com",
  },
  build(i) {
    const k = kit(i);
    const { W, H, u, pad, c, P, shape } = k;
    const els: (El | null)[] = [k.logo(pad, pad)];
    const wide = shape === "wide";
    const textW = wide && c.photo ? W * 0.58 - pad : W - pad * 2;
    const st = k.stack(pad, pad + (shape === "tall" ? 320 : 170) * u, textW);
    els.push({ type: "text", x: pad - 10 * u, y: st.y - 70 * u, w: 300 * u, text: "“", size: 300 * u, font: "display", weight: 800, color: P.accent, lineHeight: 1, opacity: 0.9, motion: k.m("drop") });
    st.space(110 * u);
    els.push(st.text({ text: c.quote, size: fitSize(c.quote, (wide ? 66 : 64) * u, textW, 6, "display", 700, i.measure), font: "display", weight: 700, color: P.ink, accent: P.accentInk, lineHeight: 1.2, maxLines: 6, gap: 50 * u, motion: k.m("type", { dur: 2.2 }) }));
    const av = 120 * u;
    const ay = st.y;
    if (c.photo && !wide) els.push({ type: "image", src: c.photo, x: pad, y: ay, w: av, h: av, radius: av / 2, ring: { color: P.accent, width: 5 * u }, motion: k.m("pop") });
    const nx = c.photo && !wide ? pad + av + 30 * u : pad;
    els.push({ type: "text", x: nx, y: ay + 18 * u, w: W - nx - pad, text: c.author, size: 34 * u, font: "body", weight: 800, color: P.ink, maxLines: 1, motion: k.m("fade") });
    els.push({ type: "text", x: nx, y: ay + 66 * u, w: W - nx - pad, text: c.eyebrow, size: 26 * u, font: "body", weight: 500, color: P.muted, maxLines: 1, motion: k.m("fade") });
    if (wide && c.photo) els.push(...k.sparkles(W - pad - 40 * u, pad + 60 * u, 80 * u), k.photoEl(c.photo, W * 0.64, pad, W * 0.36 - pad, H - pad * 2, { arch: true }));
    els.push(k.cta(pad, H - pad - 75 * u, c.cta), k.link(wide && c.photo ? pad + 520 * u : W - pad - 400 * u, H - pad - 52 * u, 400 * u, c.link, wide && c.photo ? "left" : "right"));
    return [{ duration: k.len(7), bg: k.bg(), elements: keep(els) }];
  },
};

const OFFER: Template = {
  id: "offer",
  name: "Offer flyer",
  description: "A sticker, a big promise and a photo behind. For promos, events and flyers.",
  kind: "single",
  fields: [
    { key: "badge", label: "Sticker word", kind: "text", hint: "FREE, NEW, a date…", max: 8 },
    { key: "statLabel", label: "Sticker small text", kind: "text", max: 14 },
    { key: "headline", label: "Headline", kind: "textarea", hint: "Wrap a word in *stars* to colour it", max: 60 },
    { key: "body", label: "Supporting text", kind: "textarea", max: 140 },
    { key: "points", label: "Ticks (one per line, up to 3)", kind: "list", max: 50 },
    { key: "cta", label: "Button", kind: "text", max: 28 },
    { key: "link", label: "Link", kind: "text", max: 40 },
    { key: "photo", label: "Background photo", kind: "photo" },
  ],
  sample: {
    badge: "FREE",
    statLabel: "to start",
    headline: "Open your *online store* this weekend",
    body: "Everything you need to sell online, from your phone.",
    points: ["No website skills needed", "Share on WhatsApp, Instagram & TikTok", "Payments confirmed for you with Duka Pay"],
    cta: "Get started",
    link: "dukanigeria.com",
    photo: "/campaign/celebrate.jpg",
  },
  build(i) {
    const k = kit(i);
    const { W, H, u, pad, c, P, shape } = k;
    const els: (El | null)[] = [{ type: "confetti", x: 0, y: 0, w: W, h: H * 0.6, count: 34, colors: P.pops, seed: 3, opacity: 0.85 }, k.logo(pad, pad)];
    const r = (shape === "wide" ? 130 : 150) * u;
    if (c.badge.trim()) els.push({ type: "badge", cx: W - pad - r, cy: pad + r + 20 * u, r, text: c.badge, sub: c.statLabel, bg: P.accent, color: P.onAccent, rotate: -10, motion: i.animated ? { enter: "pop", at: 0.5, dur: 0.8, loop: "sway" } : undefined });
    const w = shape === "wide" ? W * 0.6 - pad : W - pad * 2;
    const square = shape === "square";
    const ctaMax = H - pad - 170 * u;
    // Lay the copy out, dropping ticks until the button fits above the link
    const t0 = k.clockNow();
    const lay = (n: number) => {
      k.restart(t0);
      const st = k.stack(pad, shape === "wide" || square ? pad + 150 * u : shape === "tall" ? H * 0.3 : pad + 2 * r + 80 * u, w);
      // Square: the headline runs beside the sticker, with less below it
      st.w = square ? w - r * 2 - 30 * u : w;
      const out: (El | null)[] = [k.headline(st, c.headline, shape === "tall" ? 120 : square ? 96 : 108, square ? 3 : 4, "left", "#ffffff")];
      st.w = w;
      out.push(k.body(st, c.body, "left", square ? 2 : 3, square ? 30 : 34, "rgba(255,255,255,0.82)"));
      out.push(...k.checks(st, c.points.slice(0, n), "#ffffff", P.accent, square ? 28 : 32));
      st.space(20 * u);
      return { out, y: st.y };
    };
    let n = square ? 2 : 3;
    let laid = lay(n);
    while (n > 0 && laid.y > ctaMax) laid = lay(--n);
    els.push(...laid.out);
    els.push(k.cta(pad, Math.min(laid.y, ctaMax), c.cta), k.link(pad, H - pad - 40 * u, w, c.link, "left", "rgba(255,255,255,0.75)"));
    const bg: Background = c.photo ? { color: "#0b0f1a", photo: c.photo, overlay: 0.7, glow: [P.accent] } : { color: P.dark ? P.bg : "#0F172A", to: P.dark ? P.bg2 : "#1E293B", angle: 135, glow: [P.accent, P.pops[2]] };
    return [{ duration: k.len(6), bg, elements: keep(els) }];
  },
};

const STEPS: Template = {
  id: "steps",
  name: "How it works",
  description: "An intro, one scene per step, then a call to action. An explainer video or a carousel.",
  kind: "story",
  fields: [
    { key: "eyebrow", label: "Small label", kind: "text", max: 40 },
    { key: "headline", label: "Intro headline", kind: "textarea", hint: "Wrap a word in *stars* to colour it", max: 60 },
    { key: "steps", label: "Steps (up to 8)", kind: "steps" },
    { key: "body", label: "Closing line", kind: "text", max: 50 },
    { key: "cta", label: "Button", kind: "text", max: 28 },
    { key: "link", label: "Link (also the QR code)", kind: "text", max: 40 },
    { key: "photo", label: "Intro photo", kind: "photo" },
  ],
  sample: {
    eyebrow: "How it works",
    headline: "Start selling online in *4 steps*",
    steps: [
      { title: "Create your store", text: "Sign up free and pick your store name." },
      { title: "Add your products", text: "Photos, prices and stock in a few taps." },
      { title: "Share your link", text: "Post it on WhatsApp, Instagram and TikTok." },
      { title: "Get paid", text: "Customers pay online with Duka Pay or by bank transfer." },
    ],
    body: "Your store is waiting",
    cta: "Start free",
    link: "dukanigeria.com",
    photo: "/hero-poster.jpg",
  },
  build(i) {
    const k = kit(i);
    const { W, H, u, pad, c, P, shape } = k;
    const scenes: Scene[] = [];
    const wide = shape === "wide";

    // Intro
    {
      const st = k.stack(pad, wide ? H * 0.3 : H * 0.36, wide ? W * 0.62 : W - pad * 2);
      const els: (El | null)[] = [k.logo(pad, pad, "left", 54 * u, true), k.eyebrow(st, c.eyebrow, "left", P.accent), k.headline(st, c.headline, wide ? 110 : 112, 4, "left", "#ffffff", P.accent)];
      els.push(k.link(pad, H - pad - 40 * u, W - pad * 2, "Watch how →", "left", "rgba(255,255,255,0.7)"));
      // White type, so the intro is always dark (a photo, or night colours)
      const dark: Background = P.dark ? k.bg() : { color: "#0F172A", to: "#1E293B", angle: 135, glow: [P.accent] };
      scenes.push({ duration: k.len(4), bg: c.photo ? { color: "#0b0f1a", photo: c.photo, overlay: 0.72, glow: [P.accent] } : dark, elements: keep(els), transition: "fade" });
    }

    // One scene per step
    const steps = c.steps.filter((s) => s.title.trim()).slice(0, 8);
    steps.forEach((s, n) => {
      k.restart(0.15);
      const words = `${s.title} ${s.text}`.split(/\s+/).length;
      const els: (El | null)[] = [];
      const numSize = (wide ? 300 : 340) * u;
      const textX = wide ? W * 0.42 : pad;
      els.push({ type: "text", x: pad - 10 * u, y: wide ? H / 2 - numSize / 2 : H * 0.16, w: wide ? W * 0.36 : W - pad * 2, text: String(n + 1).padStart(2, "0"), size: numSize, font: "display", weight: 800, color: P.accentInk, lineHeight: 1, motion: k.m("pop", { dur: 0.9 }) });
      const st = k.stack(textX, wide ? H * 0.3 : H * (shape === "tall" ? 0.44 : 0.47), wide ? W - textX - pad : W - pad * 2);
      els.push(k.headline(st, s.title, wide ? 96 : 92, 3));
      els.push(k.body(st, s.text, "left", 5, 38));
      // Progress: one bar per step
      const bw = (W - pad * 2 - (steps.length - 1) * 12 * u) / steps.length;
      steps.forEach((_, j) =>
        els.push({ type: "rect", x: pad + j * (bw + 12 * u), y: H - pad - 10 * u, w: bw, h: 10 * u, radius: 5 * u, fill: j <= n ? P.accent : P.dark ? "rgba(255,255,255,0.18)" : "rgba(15,23,42,0.12)", motion: j === n ? k.m("wipe", { at: 0.1, dur: 0.8 }) : undefined }),
      );
      els.push(k.logo(pad, pad, "left", 44 * u));
      scenes.push({ duration: k.len(Math.min(7, Math.max(3.8, 2.4 + words * 0.22))), bg: k.bg({ glow: [P.accent] }), elements: keep(els), transition: "slide" });
    });

    scenes.push(outroScene(k, c.body));
    return scenes;
  },
};

const PROBLEM: Template = {
  id: "problem",
  name: "Problem → answer",
  description: "Ask the question your audience feels, then answer it. A 3-scene story.",
  kind: "story",
  fields: [
    { key: "eyebrow", label: "Small label", kind: "text", max: 40 },
    { key: "headline", label: "The problem (a question)", kind: "textarea", hint: "Wrap a word in *stars* to colour it", max: 60 },
    { key: "body", label: "The answer", kind: "textarea", max: 60 },
    { key: "points", label: "What they get (up to 4)", kind: "list", max: 50 },
    { key: "quote", label: "Closing line", kind: "text", max: 50 },
    { key: "cta", label: "Button", kind: "text", max: 28 },
    { key: "link", label: "Link (also the QR code)", kind: "text", max: 40 },
    { key: "photo", label: "Answer photo", kind: "photo" },
  ],
  sample: {
    eyebrow: "Sound familiar?",
    headline: "Still taking orders in your *DMs*?",
    body: "Give customers a *store* instead.",
    points: ["Every product in one link", "Orders tracked for you", "Payments confirmed automatically", "Works on any phone"],
    quote: "Your store is one tap away",
    cta: "Start free",
    link: "dukanigeria.com",
    photo: "/campaign/sharelink.jpg",
  },
  build(i) {
    const k = kit(i);
    const { W, H, u, pad, c, P, shape } = k;
    const wide = shape === "wide";
    const scenes: Scene[] = [];

    // 1 · The problem, typed out
    {
      const st = k.stack(pad, H * (wide ? 0.3 : 0.34), wide ? W * 0.75 : W - pad * 2);
      const els: (El | null)[] = [k.logo(pad, pad), k.eyebrow(st, c.eyebrow)];
      const size = fitSize(c.headline, (wide ? 120 : 118) * u, st.w, 4, "display", 800, i.measure);
      els.push(st.text({ text: c.headline, size, font: "display", weight: 800, color: P.ink, accent: P.accentInk, maxLines: 4, lineHeight: 1.06, motion: k.m("type", { dur: 1.6 }) }));
      els.push({ type: "text", x: W - pad - 260 * u, y: H - pad - 260 * u, w: 260 * u, text: "?", size: 280 * u, font: "display", weight: 800, color: P.accent, align: "right", opacity: 0.25, lineHeight: 1, motion: i.animated ? { enter: "pop", at: 1.4, loop: "sway" } : undefined });
      scenes.push({ duration: k.len(4), bg: k.bg(), elements: keep(els), transition: "slide" });
    }

    // 2 · The answer, on the accent colour
    {
      k.restart(0.15);
      const els: (El | null)[] = [];
      const photo = c.photo;
      let st: Stack;
      if (wide) {
        st = k.stack(pad, pad + 120 * u, (photo ? W * 0.55 : W * 0.8) - pad);
        if (photo) els.push(k.photoEl(photo, W * 0.6, pad, W * 0.4 - pad, H - pad * 2, { arch: true }));
      } else {
        const ph = photo ? H * (shape === "tall" ? 0.34 : shape === "portrait" ? 0.3 : 0) : 0;
        if (photo && ph) els.push(k.photoEl(photo, pad, pad, W - pad * 2, ph));
        st = k.stack(pad, ph ? pad + ph + 60 * u : pad + 120 * u, W - pad * 2);
      }
      els.push(k.headline(st, c.body, wide ? 96 : 90, 3, "left", P.onAccent, P.dark ? P.bg : "#ffffff"));
      els.push(...k.checks(st, c.points.slice(0, 4), P.onAccent, P.onAccent, 34));
      scenes.push({ duration: k.len(5.5), bg: { color: P.accent, to: P.dark ? P.accentInk : P.bg2, angle: 135 }, elements: keep(els), transition: "fade" });
    }

    scenes.push(outroScene(k, c.quote));
    return scenes;
  },
};

export const TEMPLATES: Template[] = [SPOTLIGHT, POINTS, STAT, LEAD, QUOTE, OFFER, STEPS, PROBLEM];
export const templateById = (id: string) => TEMPLATES.find((t) => t.id === id) ?? TEMPLATES[0];

export const sampleContent = (t: Template): Content => ({ ...EMPTY_CONTENT, ...t.sample });

/** Builds the full design; scene lengths are scaled down to fit 60 seconds. */
export function buildDesign(templateId: string, input: BuildInput): Design {
  const scenes = templateById(templateId).build(input);
  const total = scenes.reduce((s, x) => s + x.duration, 0);
  if (input.animated && total > MAX_SECONDS) {
    const f = MAX_SECONDS / total;
    for (const s of scenes) s.duration = Math.max(2, s.duration * f);
  }
  return { width: input.format.width, height: input.format.height, scenes, easing: input.easing };
}
