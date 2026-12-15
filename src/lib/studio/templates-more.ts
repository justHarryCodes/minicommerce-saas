// Infographics, phone mockups and reels. Every template lays itself out for
// every format, and every scene carries a voice-over line (scene.vo) that the
// voice-over panel, the ElevenLabs script and burned-in captions all read.
//
// Copy in the samples sticks to what Duka really does (see DUKA_FACTS in
// copy.ts). Amounts on phones and notifications are illustrative.

import { ICON_NAMES } from "./icons";
import { fitSize, layoutText } from "./layout";
import { bubbleGeom, marqueeHeight, PRODUCT_RATIO, TOAST_RATIO } from "./render";
import { ctaLine, keep, kit, outroScene, say, speakSeconds, storeUrl, type Field, type Kit, type Template } from "./kit";
import type { Step } from "./presets";
import type { Background, El, Scene, TextEl, Transition } from "./types";

/* ───────────── shared fields ───────────── */

const F = {
  eyebrow: { key: "eyebrow", label: "Small label", kind: "text", max: 40 },
  headline: { key: "headline", label: "Headline", kind: "textarea", hint: "Wrap a word in *stars* to colour it", max: 70 },
  body: { key: "body", label: "Supporting text", kind: "textarea", max: 160 },
  cta: { key: "cta", label: "Button", kind: "text", max: 28 },
  link: { key: "link", label: "Link", kind: "text", max: 40 },
  sticker: { key: "sticker", label: "Sticker", kind: "sticker" },
  closing: { key: "quote", label: "Closing line (last scene)", kind: "text", max: 50 },
  store: { key: "store", label: "Store name on the phone", kind: "text", max: 24 },
  screen: {
    key: "screen",
    label: "Phone screen",
    kind: "select",
    options: [
      { value: "store", label: "Storefront" },
      { value: "checkout", label: "Checkout & payment" },
      { value: "orders", label: "Orders dashboard" },
      { value: "chat", label: "WhatsApp chat" },
    ],
  },
} satisfies Record<string, Field>;

const ICON_FIELD: Field = { key: "icon", label: "Icon", kind: "icon", options: ICON_NAMES.map((n) => ({ value: n, label: n })) };

/* ───────────── shared pieces ───────────── */

/** Logo, then eyebrow + headline in a column; returns the elements and where the copy ends. */
function header(k: Kit, opts: { base?: number; lines?: number; align?: TextEl["align"]; w?: number; logo?: boolean } = {}) {
  const { W, u, pad, c, shape } = k;
  const align = opts.align ?? "left";
  const els: (El | null)[] = [];
  if (opts.logo !== false) els.push(k.logo(align === "center" ? W / 2 : pad, pad, align === "center" ? "center" : "left"));
  const top = pad + (shape === "tall" ? 210 : shape === "wide" ? 140 : 120) * u;
  const st = k.stack(align === "center" ? pad : pad, top, opts.w ?? W - pad * 2);
  els.push(k.eyebrow(st, c.eyebrow, align));
  const base = opts.base ?? (shape === "wide" ? 84 : shape === "square" ? 72 : 88);
  els.push(k.headline(st, c.headline, base, opts.lines ?? 2, align));
  return { els, st };
}

const card = (k: Kit, x: number, y: number, w: number, h: number, fill?: string): El => ({
  type: "rect",
  x,
  y,
  w,
  h,
  fill: fill ?? k.P.card,
  radius: 34 * k.u,
  stroke: k.P.dark ? "rgba(255,255,255,0.08)" : "rgba(9,9,11,0.06)",
  strokeWidth: 2 * k.u,
  motion: k.m("pop"),
});

/** Height of a block of text, without placing it */
function textH(k: Kit, text: string, size: number, w: number, font: TextEl["font"], weight: TextEl["weight"], maxLines?: number, lineHeight?: number) {
  return layoutText({ text, size, font, weight, w, maxLines, lineHeight }, k.measure).height;
}

const steps = (k: Kit, n: number) => k.c.steps.filter((s) => s.title.trim()).slice(0, n);
const ICON_TILE = 1.9;

/** An infographic card: icon, title (big when `stat`), text. Stacks when tall, sits in a row when short. */
function infoCard(k: Kit, s: Step, x: number, y: number, w: number, h: number, opts: { stat?: boolean; fill?: string; ink?: string; muted?: string; iconBg?: string; iconInk?: string } = {}): El[] {
  const { u, P } = k;
  const ink = opts.ink ?? P.cardInk, muted = opts.muted ?? k.cardMuted;
  const p = Math.min(34 * u, h * 0.16);
  const out: El[] = [card(k, x, y, w, h, opts.fill)];
  const iconSize = Math.min(38 * u, h * 0.2);
  const tile = iconSize * ICON_TILE;
  const row = h < 300 * u || w > h * 2.2;
  const icon = (cx: number, cy: number) => k.icon(s.icon || "sparkles", cx, cy, iconSize, opts.iconInk ?? P.onAccent, opts.iconBg ?? P.accent);
  const tx = row ? x + p + tile + 22 * u : x + p;
  const tw = row ? x + w - p - tx : w - p * 2;
  const room = row ? h - p * 2 : h - p * 2 - tile - 22 * u;
  const titleSize = opts.stat ? fitSize(s.title, Math.min(room * (row ? 0.34 : 0.42), (row ? 76 : 110) * u), tw, 1, "display", 800, k.measure) : Math.min(34 * u, room * 0.3);
  const titleLines = opts.stat ? 1 : 2;
  const bodySize = Math.max(18 * u, Math.min((row ? 25 : 27) * u, room * 0.2));
  const tH = textH(k, s.title, titleSize, tw, "display", 800, titleLines, 1.08);
  const bodyLines = Math.max(1, Math.min(4, Math.floor((room - tH - 10 * u) / (bodySize * 1.32))));
  const bH = s.text.trim() ? textH(k, s.text, bodySize, tw, "body", 600, bodyLines, 1.32) : 0;
  let ty: number;
  if (row) {
    out.push(icon(x + p + tile / 2, y + h / 2));
    ty = y + (h - tH - 10 * u - bH) / 2;
  } else {
    out.push(icon(x + p + tile / 2, y + p + tile / 2));
    ty = y + p + tile + 22 * u;
  }
  const st = k.stack(tx, ty, tw);
  out.push(st.text({ text: s.title, size: titleSize, font: "display", weight: 800, color: ink, maxLines: titleLines, lineHeight: 1.08, gap: 10 * u, motion: k.m(opts.stat ? "count" : "fade", opts.stat ? { dur: 1.3 } : {}) }));
  if (s.text.trim()) out.push(st.text({ text: s.text, size: bodySize, font: "body", weight: 600, color: muted, maxLines: bodyLines, lineHeight: 1.32, motion: k.m("fade") }));
  return out;
}

/** Lays n cells in a grid inside a box */
function grid(n: number, cols: number, x: number, y: number, w: number, h: number, gap: number) {
  const rows = Math.ceil(n / cols);
  const cw = (w - gap * (cols - 1)) / cols, ch = (h - gap * (rows - 1)) / rows;
  return Array.from({ length: n }, (_, i) => ({ x: x + (i % cols) * (cw + gap), y: y + Math.floor(i / cols) * (ch + gap), w: cw, h: ch }));
}

/* ───────────── infographics ───────────── */

const STATS: Template = {
  id: "stats",
  name: "Numbers grid",
  description: "Four big numbers with icons. Facts at a glance, counting up in animations.",
  group: "Infographics",
  kind: "single",
  fields: [F.eyebrow, F.headline, { key: "steps", label: "Numbers (title = the number, text = what it means)", kind: "steps", items: 4, icons: true }, F.cta, F.link, F.sticker],
  sample: {
    eyebrow: "Duka in numbers",
    headline: "Everything you need to *sell online*",
    steps: [
      { title: "₦0", text: "to open your store and start selling", icon: "wallet" },
      { title: "4", text: "ways to get paid: card, transfer, USSD, delivery", icon: "card" },
      { title: "24/7", text: "your store stays open, even while you sleep", icon: "clock" },
      { title: "1", text: "link for every product you sell", icon: "link" },
    ],
    cta: "Start free",
    link: "dukanigeria.com",
    sticker: "/studio/stickers/made-in-naija.png",
  },
  build(i) {
    const k = kit(i);
    const { W, u, pad, c, shape } = k;
    const wide = shape === "wide";
    const sz = 190 * u;
    const h = header(k, { w: (wide ? W * 0.7 : W - pad * 2) - (c.sticker && !wide ? sz : 0) });
    const items = steps(k, 4);
    const cols = wide ? Math.max(1, items.length) : 2;
    const top = h.st.y + 10 * u;
    const cells = grid(items.length, cols, pad, top, W - pad * 2, k.footerY - 36 * u - top, 24 * u);
    const els: (El | null)[] = [...h.els, k.sticker(c.sticker, W - pad - sz / 2, pad + sz / 2, sz, 8)];
    cells.forEach((cell, n) => els.push(...infoCard(k, items[n], cell.x, cell.y, cell.w, cell.h, { stat: true })));
    els.push(...k.footer());
    return [{ duration: k.len(7), bg: k.bgP("dots"), elements: keep(els), vo: say(c.headline, ...items.map((s) => `${s.title}: ${s.text}`), ctaLine(c)) }];
  },
};

const COMPARE: Template = {
  id: "compare",
  name: "Before vs after",
  description: "The old way next to the Duka way: DMs vs a real store, notebook vs dashboard.",
  group: "Infographics",
  kind: "single",
  fields: [
    F.eyebrow,
    F.headline,
    { key: "titleA", label: "Old way: title", kind: "text", max: 24 },
    { key: "cons", label: "Old way: problems (one per line)", kind: "list", max: 50 },
    { key: "titleB", label: "Duka way: title", kind: "text", max: 24 },
    { key: "points", label: "Duka way: answers (one per line)", kind: "list", max: 50 },
    F.cta,
    F.link,
  ],
  sample: {
    eyebrow: "Sound familiar?",
    headline: "Selling in DMs vs selling on *Duka*",
    titleA: "In your DMs",
    cons: ["“How much?” under every post", "“Send proof of payment”", "Orders lost in old chats", "Stock counted in a notebook"],
    titleB: "On your Duka store",
    points: ["A price on every product", "Payments confirmed for you", "Every order in one dashboard", "Stock that updates itself"],
    cta: "Switch to Duka free",
    link: "dukanigeria.com",
  },
  build(i) {
    const k = kit(i);
    const { W, u, pad, c, P, shape } = k;
    const tall = shape === "tall";
    const h = header(k, { w: shape === "wide" ? W * 0.75 : W - pad * 2 });
    const top = h.st.y + 10 * u, bottom = k.footerY - 36 * u, gap = 24 * u;
    const cons = c.cons.filter((x) => x.trim()).slice(0, 4);
    const pros = c.points.filter((x) => x.trim()).slice(0, 4);
    const boxes = tall
      ? [{ x: pad, y: top, w: W - pad * 2, h: (bottom - top - gap) / 2 }, { x: pad, y: top + (bottom - top + gap) / 2, w: W - pad * 2, h: (bottom - top - gap) / 2 }]
      : [{ x: pad, y: top, w: (W - pad * 2 - gap) / 2, h: bottom - top }, { x: pad + (W - pad * 2 + gap) / 2, y: top, w: (W - pad * 2 - gap) / 2, h: bottom - top }];

    const column = (b: (typeof boxes)[number], title: string, items: string[], good: boolean): (El | null)[] => {
      const ink = good ? P.onAccent : P.ink;
      const p = 32 * u;
      const out: (El | null)[] = [card(k, b.x, b.y, b.w, b.h, good ? P.accent : P.dark ? "rgba(255,255,255,0.06)" : "rgba(9,9,11,0.05)")];
      const isz = 26 * u, tile = isz * ICON_TILE;
      out.push(k.icon(good ? "check" : "x", b.x + p + tile / 2, b.y + p + tile / 2, isz, good ? P.accent : "#ffffff", good ? P.onAccent : "#DC2626", "pop", "circle"));
      const tw = b.w - p * 2 - tile - 18 * u;
      const ts = fitSize(title, 36 * u, tw, 1, "display", 800, k.measure);
      out.push({ type: "text", x: b.x + p + tile + 18 * u, y: b.y + p + (tile - ts * 1.1) / 2, w: tw, text: title, size: ts, font: "display", weight: 800, color: ink, maxLines: 1, lineHeight: 1.1, motion: k.m("fade") });
      // Rows: shrink until they fit the card
      const rx = b.x + p + 40 * u, rw = b.w - p * 2 - 40 * u;
      const room = b.h - p * 2 - tile - 26 * u;
      let size = (b.w < 520 * u ? 27 : 31) * u;
      const need = (s: number) => items.reduce((a, it) => a + textH(k, it, s, rw, "body", 700, 2, 1.28) + 18 * u, 0);
      while (size > 18 * u && need(size) > room) size *= 0.92;
      const st = k.stack(rx, b.y + p + tile + 26 * u, rw);
      for (const it of items) {
        const y0 = st.y;
        const t = st.text({ text: it, size, font: "body", weight: 700, color: ink, maxLines: 2, lineHeight: 1.28, gap: 18 * u, motion: k.m(good ? "right" : "left") });
        out.push({ type: "icon", name: good ? "check" : "x", cx: b.x + p + 14 * u, cy: y0 + size * 0.64, size: size * 0.8, color: good ? P.onAccent : "#DC2626", motion: t.motion }, t);
      }
      return out;
    };
    const els: (El | null)[] = [...h.els, ...column(boxes[0], c.titleA, cons, false), ...column(boxes[1], c.titleB, pros, true), ...k.footer()];
    return [{ duration: k.len(7.5), bg: k.bg(), elements: keep(els), vo: say(c.headline, c.titleA && `${c.titleA}: ${cons.join(", ")}`, c.titleB && `${c.titleB}: ${pros.join(", ")}`, ctaLine(c)) }];
  },
};

const FLOW: Template = {
  id: "flow",
  name: "Order journey",
  description: "A connected chain of steps with icons: how an order flows through Duka.",
  group: "Infographics",
  kind: "single",
  fields: [F.eyebrow, F.headline, { key: "steps", label: "Steps (up to 6)", kind: "steps", items: 6, icons: true }, F.cta, F.link],
  sample: {
    eyebrow: "How an order flows",
    headline: "From *link* to *payout*, handled",
    steps: [
      { title: "Share your link", text: "On WhatsApp, Instagram and TikTok", icon: "link" },
      { title: "Customer orders", text: "Photos and prices on every product", icon: "bag" },
      { title: "They pay at checkout", text: "Card, transfer, USSD or on delivery", icon: "card" },
      { title: "You get the alert", text: "New orders straight to your phone", icon: "bell" },
      { title: "You deliver", text: "Update the status as it ships", icon: "truck" },
      { title: "Get your payout", text: "Next working day, to your bank", icon: "bank" },
    ],
    cta: "Start free",
    link: "dukanigeria.com",
  },
  build(i) {
    const k = kit(i);
    const { W, u, pad, c, P, shape } = k;
    const items = steps(k, 6);
    const n = Math.max(1, items.length);
    const h = header(k, { w: shape === "wide" ? W * 0.75 : W - pad * 2 });
    const els: (El | null)[] = [...h.els];
    const top = h.st.y + 20 * u, bottom = k.footerY - 40 * u;
    const lineFill = P.dark ? "rgba(255,255,255,0.16)" : "rgba(9,9,11,0.12)";
    if (shape === "wide") {
      const span = (W - pad * 2) / n;
      const r = Math.min(56 * u, span * 0.28);
      const cy = top + r + 10 * u;
      els.push({ type: "rect", x: pad + span / 2, y: cy - 4 * u, w: span * (n - 1), h: 8 * u, radius: 4 * u, fill: lineFill, motion: k.m("wipe", { at: 0.3, dur: 1.4 }) });
      items.forEach((s, j) => {
        const cx = pad + span * (j + 0.5);
        els.push({ ...k.icon(s.icon || "sparkles", cx, cy, r * 0.9, P.onAccent, P.accent, "pop", "circle"), pad: 2.2 });
        const st = k.stack(cx - span / 2 + 12 * u, cy + r + 28 * u, span - 24 * u);
        els.push(st.text({ text: s.title, size: fitSize(s.title, 30 * u, st.w, 2, "display", 800, k.measure), font: "display", weight: 800, color: P.ink, align: "center", maxLines: 2, lineHeight: 1.1, gap: 12 * u, motion: k.m("rise") }));
        els.push(k.body(st, s.text, "center", 3, 22));
      });
    } else {
      const rowH = (bottom - top) / n;
      const r = Math.min(rowH * 0.38, 54 * u);
      const x0 = pad + r;
      els.push({ type: "rect", x: x0 - 4 * u, y: top + rowH / 2, w: 8 * u, h: rowH * (n - 1), radius: 4 * u, fill: lineFill, motion: k.m("fade", { at: 0.2 }) });
      items.forEach((s, j) => {
        const cy = top + rowH * (j + 0.5);
        els.push({ ...k.icon(s.icon || "sparkles", x0, cy, r * 0.9, P.onAccent, P.accent, "pop", "circle"), pad: 2.2 });
        const tx = x0 + r + 30 * u, tw = W - pad - tx;
        const ts = Math.min(36 * u, rowH * 0.3);
        const bs = Math.min(26 * u, rowH * 0.22);
        const showBody = rowH > ts * 1.2 + bs * 1.4 + 10 * u && s.text.trim();
        const hh = ts * 1.1 + (showBody ? 6 * u + bs * 1.32 : 0);
        const st = k.stack(tx, cy - hh / 2, tw);
        els.push(st.text({ text: s.title, size: ts, font: "display", weight: 800, color: P.ink, maxLines: 1, lineHeight: 1.1, gap: 6 * u, motion: k.m("left") }));
        if (showBody) els.push(st.text({ text: s.text, size: bs, font: "body", weight: 600, color: P.muted, maxLines: 1, lineHeight: 1.32, motion: k.m("fade") }));
      });
    }
    els.push(...k.footer());
    return [{ duration: k.len(4 + n * 0.6), bg: k.bgP("wheels"), elements: keep(els), vo: say(c.headline, ...items.map((s) => s.title), ctaLine(c)) }];
  },
};

const FEATURES: Template = {
  id: "features",
  name: "Feature grid",
  description: "Up to six features as icon cards. The \"everything you get\" post.",
  group: "Infographics",
  kind: "single",
  fields: [F.eyebrow, F.headline, { key: "steps", label: "Features (up to 6)", kind: "steps", items: 6, icons: true }, F.cta, F.link],
  sample: {
    eyebrow: "Every tool your store needs",
    headline: "One app. Your *whole business*.",
    steps: [
      { title: "Your own store link", text: "yourbrand.dukanigeria.com, live in minutes", icon: "store" },
      { title: "Duka Pay", text: "Card, transfer and USSD, secured by Paystack", icon: "card" },
      { title: "WhatsApp shop bot", text: "Customers browse and buy inside the chat", icon: "whatsapp" },
      { title: "Stock that updates itself", text: "Low-stock alerts before you run out", icon: "box" },
      { title: "Found on Google", text: "Your products show up in search", icon: "search" },
      { title: "Team accounts", text: "Logins for your packers and cashiers", icon: "users" },
    ],
    cta: "Start free",
    link: "dukanigeria.com",
  },
  build(i) {
    const k = kit(i);
    const { W, u, pad, c, shape } = k;
    const items = steps(k, shape === "square" ? 4 : 6);
    const h = header(k, { w: shape === "wide" ? W * 0.75 : W - pad * 2 });
    const top = h.st.y + 10 * u;
    const cols = shape === "wide" ? 3 : 2;
    const cells = grid(items.length, cols, pad, top, W - pad * 2, k.footerY - 36 * u - top, 22 * u);
    const els: (El | null)[] = [...h.els];
    cells.forEach((cell, n) => els.push(...infoCard(k, items[n], cell.x, cell.y, cell.w, cell.h)));
    els.push(...k.footer());
    return [{ duration: k.len(7.5), bg: k.bgP("grid"), elements: keep(els), vo: say(c.headline, ...items.map((s) => s.title), ctaLine(c)) }];
  },
};

const PLANS: Template = {
  id: "plans",
  name: "Grow with Duka",
  description: "The plan ladder: Free, Pro, Business. Start free, upgrade when you grow.",
  group: "Infographics",
  kind: "single",
  fields: [F.eyebrow, F.headline, { key: "steps", label: "Plans (title = plan, text = what you get)", kind: "steps", items: 3, icons: true }, { key: "body", label: "Note under the plans", kind: "text", max: 70 }, F.cta, F.link],
  sample: {
    eyebrow: "Plans that grow with you",
    headline: "Start *free*. Grow into a *brand*.",
    steps: [
      { title: "Free", text: "Start from your phone. Your own store link, for ₦0.", icon: "phone" },
      { title: "Pro", text: "Your own .com, discount codes, cart reminders and analytics.", icon: "trend" },
      { title: "Business", text: "Room for a big catalogue, plus staff accounts for your team.", icon: "users" },
    ],
    body: "No card needed to start. Upgrade only when you need more.",
    cta: "See plans",
    link: "dukanigeria.com/pricing",
  },
  build(i) {
    const k = kit(i);
    const { W, u, pad, c, P, shape } = k;
    const items = steps(k, 3);
    const h = header(k, { w: shape === "wide" ? W * 0.75 : W - pad * 2 });
    const els: (El | null)[] = [...h.els];
    const noteH = c.body.trim() ? 70 * u : 0;
    const top = h.st.y + 10 * u, bottom = k.footerY - 30 * u - noteH;
    const cells = grid(items.length, shape === "tall" ? 1 : items.length, pad, top, W - pad * 2, bottom - top, 22 * u);
    cells.forEach((cell, n) => {
      const hi = n === 1;
      els.push(...infoCard(k, items[n], cell.x, cell.y, cell.w, cell.h, hi ? { fill: P.accent, ink: P.onAccent, muted: P.onAccent, iconBg: P.onAccent, iconInk: P.accent } : {}));
    });
    if (noteH) els.push({ type: "text", x: pad, y: bottom + 14 * u, w: W - pad * 2, text: c.body, size: 26 * u, font: "body", weight: 700, color: P.muted, align: "center", maxLines: 1, motion: k.m("fade") });
    els.push(...k.footer());
    return [{ duration: k.len(7), bg: k.bgP("slant"), elements: keep(els), vo: say(c.headline, ...items.map((s) => `${s.title}: ${s.text}`), c.body, ctaLine(c)) }];
  },
};

/* ───────────── phone & UI ───────────── */

const TOASTS: Record<string, [string, string, string][]> = {
  store: [["bag", "New order", "Ankara wrap dress · ₦18,500"], ["card", "Payment received", "₦18,500 confirmed by Duka Pay"]],
  checkout: [["card", "Payment received", "₦42,500 · paid by card"], ["receipt", "Receipt sent", "Your customer has their receipt"]],
  orders: [["box", "Low stock", "Only 2 left: Adire two-piece"], ["bank", "Payout sent", "₦186,000 to your bank account"]],
  chat: [["whatsapp", "New order from WhatsApp", "Beaded clutch bag · ₦9,800"], ["card", "Payment received", "₦9,800 confirmed by Duka Pay"]],
};

const PHONE: Template = {
  id: "phone",
  name: "Store on a phone",
  description: "A phone showing a Duka storefront, checkout, dashboard or chat, with live order alerts.",
  group: "Phone & UI",
  kind: "single",
  fields: [F.eyebrow, F.headline, F.body, F.screen, F.store, F.cta, F.link, F.sticker],
  sample: {
    eyebrow: "Your store, in your pocket",
    headline: "Look like a *big brand* from day one",
    body: "A beautiful store with your products, prices and checkout. Share one link anywhere.",
    screen: "store",
    store: "Adaeze Styles",
    cta: "Create your free store",
    link: "dukanigeria.com",
    sticker: "/studio/stickers/shop-on-duka.png",
  },
  build(i) {
    const k = kit(i);
    const { W, H, u, pad, c, shape } = k;
    const els: (El | null)[] = [];
    const toasts = TOASTS[c.screen] ?? TOASTS.store;
    const at = (n: number) => (k.animated ? { enter: "drop" as const, at: 1.2 + n * 0.9, dur: 0.6, loop: "float" as const } : undefined);
    let px: number, py: number, pw: number;
    let t1: [number, number, number], t2: [number, number, number];
    let stickerAt: [number, number, number];
    if (shape === "wide" || shape === "square") {
      const wide = shape === "wide";
      els.push(k.logo(pad, pad));
      const st = k.stack(pad, pad + (wide ? 170 : 130) * u, wide ? W * 0.5 - pad : W * 0.47 - pad);
      els.push(k.eyebrow(st, c.eyebrow), k.headline(st, c.headline, wide ? 96 : 70, 4), k.body(st, c.body, "left", 4, wide ? 32 : 26));
      const ctaY = Math.min(st.y + 10 * u, H - pad - 150 * u);
      els.push(k.cta(pad, ctaY, c.cta), k.link(pad, ctaY + 100 * u, st.w, c.link));
      const ph = H * (wide ? 0.86 : 0.84);
      pw = ph / 2.04;
      px = wide ? W * 0.72 - pw / 2 : W - pad - pw + 10 * u;
      py = (H - ph) / 2;
      const tw = wide ? 540 * u : 400 * u;
      t1 = [Math.max(pad, px - tw * 0.45), py + ph * 0.22, tw];
      t2 = [Math.min(W - pad - tw, px + pw - tw * 0.55), py + ph * 0.62, tw];
      stickerAt = [px + pw - 40 * u, py + 70 * u, wide ? 210 * u : 170 * u];
    } else {
      const tall = shape === "tall";
      els.push(k.logo(W / 2, pad, "center"));
      const st = k.stack(pad, pad + (tall ? 190 : 120) * u, W - pad * 2);
      els.push(k.eyebrow(st, c.eyebrow, "center"), k.headline(st, c.headline, tall ? 96 : 80, 3, "center"), k.body(st, c.body, "center", tall ? 3 : 2, tall ? 32 : 28));
      els.push(k.cta(W / 2, st.y, c.cta, "center"));
      py = st.y + 130 * u;
      pw = W * (tall ? 0.58 : 0.46);
      px = W / 2 - pw / 2;
      const tw = W * (tall ? 0.6 : 0.52);
      t1 = [pad * 0.6, py + pw * 0.45, tw];
      t2 = [W - pad * 0.6 - tw, py + pw * 0.95, tw];
      stickerAt = [W - pad - 80 * u, py + 10 * u, 180 * u];
    }
    els.push(k.phone(px, py, pw));
    els.push(k.toast(t1[0], t1[1], t1[2], toasts[0][0], toasts[0][1], toasts[0][2], "now", at(0)));
    if (t2[1] + t2[2] * TOAST_RATIO < H - 20 * u) els.push(k.toast(t2[0], t2[1], t2[2], toasts[1][0], toasts[1][1], toasts[1][2], "2m ago", at(1)));
    els.push(k.sticker(c.sticker, stickerAt[0], stickerAt[1], stickerAt[2], 10));
    return [{ duration: k.len(7), bg: k.bgP("adire"), elements: keep(els), vo: say(c.headline, c.body, ctaLine(c)) }];
  },
};

const ALERTS: Template = {
  id: "alerts",
  name: "Order alerts",
  description: "Notifications pop in one by one: new order, paid, shipped, payout. Made for Reels and TikTok.",
  group: "Phone & UI",
  kind: "single",
  fields: [F.eyebrow, F.headline, { key: "steps", label: "Notifications (title + detail)", kind: "steps", items: 5, icons: true }, F.cta, F.link],
  sample: {
    eyebrow: "A normal day on Duka",
    headline: "The sound of your *business* moving",
    steps: [
      { title: "New order", text: "Ankara wrap dress · ₦18,500", icon: "bag" },
      { title: "Payment received", text: "₦18,500 confirmed by Duka Pay", icon: "card" },
      { title: "Order shipped", text: "Your customer gets the update", icon: "truck" },
      { title: "Low stock", text: "Only 2 left: Adire two-piece", icon: "box" },
      { title: "Payout sent", text: "₦186,000 to your bank account", icon: "bank" },
    ],
    cta: "Start selling",
    link: "dukanigeria.com",
  },
  build(i) {
    const k = kit(i);
    const { W, H, u, pad, c, shape } = k;
    const wide = shape === "wide";
    const max = shape === "square" ? 3 : shape === "portrait" ? 4 : 5;
    const items = steps(k, wide ? 5 : max);
    const els: (El | null)[] = [];
    const gap = 18 * u;
    let x: number, top: number, avail: number, maxW: number;
    if (wide) {
      els.push(k.logo(pad, pad));
      const st = k.stack(pad, pad + 170 * u, W * 0.42 - pad);
      els.push(k.eyebrow(st, c.eyebrow), k.headline(st, c.headline, 96, 4));
      els.push(k.cta(pad, st.y + 10 * u, c.cta), k.link(pad, st.y + 110 * u, st.w, c.link));
      maxW = W * 0.5 - pad;
      top = pad;
      avail = H - pad * 2;
      x = W - pad;
    } else {
      const h = header(k, { align: "center", base: shape === "square" ? 70 : 90 });
      els.push(...h.els);
      maxW = W - pad * 2;
      top = h.st.y + 20 * u;
      avail = k.footerY - 80 * u - top;
      x = W / 2;
      els.push(...k.footer(c.cta, c.link, "center"));
    }
    const n = Math.max(1, items.length);
    const tw = Math.min(maxW, (avail - gap * (n - 1)) / n / TOAST_RATIO);
    const th = tw * TOAST_RATIO;
    const y0 = top + (avail - (th * n + gap * (n - 1))) / 2;
    const tx = wide ? x - tw : x - tw / 2;
    items.forEach((s, j) => {
      els.push(k.toast(tx, y0 + j * (th + gap), tw, s.icon || "bell", s.title, s.text, j === 0 ? "now" : `${j * 3}m ago`, k.animated ? { enter: "drop", at: 1 + j * 0.85, dur: 0.55 } : undefined));
    });
    return [{ duration: k.len(Math.max(6.5, 2.5 + n * 0.85 + 2.5)), bg: k.bg(), elements: keep(els), vo: say(c.headline, ...items.map((s) => s.title), ctaLine(c)) }];
  },
};

const PRODUCT: Template = {
  id: "product",
  name: "Product drop",
  description: "A store product card with price and sticker: what every product on Duka looks like.",
  group: "Phone & UI",
  kind: "single",
  fields: [
    F.eyebrow,
    F.headline,
    { key: "product", label: "Product name", kind: "text", max: 30 },
    { key: "price", label: "Price", kind: "text", hint: "e.g. ₦18,500", max: 14 },
    { key: "oldPrice", label: "Old price (optional)", kind: "text", max: 14 },
    { key: "photo", label: "Product photo (optional)", kind: "photo" },
    F.store,
    F.sticker,
    F.cta,
    F.link,
  ],
  sample: {
    eyebrow: "New on Adaeze Styles",
    headline: "Fresh drop. *Order it* before it sells out.",
    product: "Ankara wrap dress",
    price: "₦18,500",
    oldPrice: "",
    photo: null,
    store: "Adaeze Styles",
    sticker: "/studio/stickers/new-drop.png",
    cta: "Shop now",
    link: "adaezestyles.dukanigeria.com",
  },
  build(i) {
    const k = kit(i);
    const { W, H, u, pad, c, P, shape } = k;
    const els: (El | null)[] = [];
    const url: El = { type: "pill", x: pad, y: 0, text: storeUrl(c.store), size: 22 * u, bg: P.dark ? "rgba(255,255,255,0.1)" : "#ffffff", color: P.ink, motion: k.m("fade") };
    let cx: number, cy: number, cw: number;
    if (shape === "wide" || shape === "square") {
      const wide = shape === "wide";
      els.push(k.logo(pad, pad));
      const st = k.stack(pad, pad + (wide ? 170 : 130) * u, wide ? W * 0.5 - pad : W * 0.5 - pad);
      els.push(k.eyebrow(st, c.eyebrow), k.headline(st, c.headline, wide ? 100 : 74, 4));
      els.push({ ...url, y: st.y });
      els.push(k.cta(pad, Math.max(st.y + 110 * u, H - pad - 170 * u), c.cta));
      cw = wide ? H * 0.56 : W * 0.4;
      cx = wide ? W * 0.72 - cw / 2 : W - pad - cw;
      cy = (H - cw * PRODUCT_RATIO) / 2 + (wide ? 0 : 30 * u);
    } else {
      els.push(k.logo(W / 2, pad, "center"));
      const st = k.stack(pad, pad + (shape === "tall" ? 190 : 120) * u, W - pad * 2);
      els.push(k.eyebrow(st, c.eyebrow, "center"), k.headline(st, c.headline, shape === "tall" ? 96 : 80, 3, "center"));
      const top = st.y + 10 * u;
      cw = Math.min(W * 0.62, (k.footerY - 70 * u - top) / PRODUCT_RATIO);
      cx = W / 2 - cw / 2;
      cy = top;
      els.push(...k.footer(c.cta, storeUrl(c.store), "center"));
    }
    els.push({ type: "product", x: cx, y: cy, w: cw, src: c.photo, name: c.product || "Product", price: c.price || "₦0", was: c.oldPrice || undefined, tag: "New", bg: "#ffffff", ink: "#09090B", muted: "#71717A", accent: k.brand, onAccent: "#09090B", motion: k.animated ? { enter: "rise", at: 0.15, dur: 0.9, loop: "float" } : undefined });
    els.push(k.sticker(c.sticker, cx + cw - 10 * u, cy + 20 * u, cw * 0.42, 12));
    return [{ duration: k.len(6), bg: k.bgP("ankara"), elements: keep(els), vo: say(c.headline, c.product && (c.price ? `${c.product}, ${c.price}` : c.product), ctaLine(c)) }];
  },
};

const CHAT: Template = {
  id: "chat",
  name: "WhatsApp chat",
  description: "The DM chaos every vendor knows, then the Duka answer. A 3-scene story.",
  group: "Phone & UI",
  kind: "story",
  fields: [
    { key: "eyebrow", label: "Caption on the chat", kind: "text", max: 40 },
    { key: "chat", label: "The chat", kind: "chat" },
    { key: "headline", label: "The answer (scene 2)", kind: "textarea", hint: "Wrap a word in *stars* to colour it", max: 60 },
    { key: "points", label: "What changes (up to 3)", kind: "list", max: 45, items: 3 },
    F.store,
    F.closing,
    F.cta,
    F.link,
  ],
  sample: {
    eyebrow: "Still selling like this?",
    chat: [
      { from: "customer", text: "Good evening. How much is the black bag?" },
      { from: "customer", text: "Abeg send pictures of the other colours" },
      { from: "vendor", text: "Ok ma, sending now…" },
      { from: "customer", text: "Do you have size 40 in the slides?" },
      { from: "customer", text: "I've sent the money. Check am" },
      { from: "customer", text: "Hello?? Are you there?" },
    ],
    headline: "Let your *store* answer for you",
    points: ["Prices and sizes on every product", "Customers pay at checkout", "You just pack and deliver"],
    store: "Adaeze Styles",
    quote: "Your store is one link away",
    cta: "Start free",
    link: "dukanigeria.com",
  },
  build(i) {
    const k = kit(i);
    const { W, H, u, pad, c, P, shape } = k;
    const wide = shape === "wide";
    const scenes: Scene[] = [];

    // 1 · The chat
    {
      const els: (El | null)[] = [];
      const hb = (wide ? 130 : 160) * u;
      els.push({ type: "rect", x: 0, y: 0, w: W, h: hb, fill: "#075E54" });
      els.push({ type: "circle", cx: pad + 38 * u, cy: hb * 0.55, r: 38 * u, fill: "#25D366" });
      els.push({ type: "icon", name: "users", cx: pad + 38 * u, cy: hb * 0.55, size: 38 * u, color: "#ffffff" });
      els.push({ type: "text", x: pad + 96 * u, y: hb * 0.55 - 34 * u, w: W * 0.5, text: "Customers", size: 34 * u, font: "body", weight: 800, color: "#ffffff", maxLines: 1 });
      els.push({ type: "text", x: pad + 96 * u, y: hb * 0.55 + 8 * u, w: W * 0.5, text: "typing…", size: 24 * u, font: "body", weight: 600, color: "rgba(255,255,255,0.75)", maxLines: 1 });
      els.push(k.logo(W - pad - 150 * u, hb * 0.55 - 22 * u, "left", 44 * u, true));
      const capSize = (wide ? 64 : shape === "square" ? 58 : 74) * u;
      const capH = textH(k, c.eyebrow, capSize, W - pad * 2, "display", 800, 2, 1.08);
      const capY = H - pad - capH - 30 * u;
      const laneW = wide ? W * 0.6 : W - pad * 2, laneX = (W - laneW) / 2;
      const size = (shape === "tall" ? 40 : wide ? 32 : 31) * u;
      let y = hb + 36 * u;
      const times = ["7:02 PM", "7:03 PM", "7:15 PM", "7:31 PM", "8:46 PM", "10:12 PM", "10:40 PM", "11:05 PM"];
      let shown = 0;
      const said: string[] = [];
      for (const [j, msg] of c.chat.slice(0, 8).entries()) {
        const el: El = { type: "bubble", x: laneX, y, w: laneW, text: msg.text, side: msg.from === "vendor" ? "right" : "left", size, bg: msg.from === "vendor" ? "#DCF8C6" : "#ffffff", color: "#09090B", time: times[j], motion: k.animated ? { enter: "pop", at: 0.4 + j * 0.75, dur: 0.4 } : undefined };
        const g = bubbleGeom(el as Extract<El, { type: "bubble" }>, k.measure);
        if (y + g.h > capY - 30 * u) break;
        els.push(el);
        if (msg.from === "customer" && said.length < 2) said.push(msg.text);
        y += g.h + 16 * u;
        shown++;
      }
      if (c.eyebrow.trim()) {
        els.push({ type: "rect", x: pad - 20 * u, y: capY - 24 * u, w: W - pad * 2 + 40 * u, h: capH + 48 * u, radius: 30 * u, fill: P.accent, rotate: -1.5, motion: k.m("pop", { at: 0.6 + shown * 0.75 }) });
        els.push({ type: "text", x: pad, y: capY, w: W - pad * 2, text: c.eyebrow, size: capSize, font: "display", weight: 800, color: P.onAccent, align: "center", maxLines: 2, lineHeight: 1.08, rotate: -1.5, motion: k.m("words", { at: 0.8 + shown * 0.75, dur: 0.8 }) });
      }
      scenes.push({ duration: k.len(Math.max(5, 1.6 + shown * 0.75 + 2)), bg: { color: "#ECE5DD", pattern: { kind: "dots", color: "#09090B", opacity: 0.05 } }, elements: keep(els), transition: "circle", vo: say(...said, c.eyebrow) });
    }

    // 2 · The answer, with the store on a phone
    {
      k.restart(0.15);
      const els: (El | null)[] = [];
      if (wide || shape === "square") {
        els.push(k.logo(pad, pad));
        const st = k.stack(pad, pad + (wide ? 170 : 130) * u, W * 0.52 - pad);
        els.push(k.headline(st, c.headline, wide ? 96 : 70, 4), ...k.checks(st, c.points.slice(0, 3), P.ink, P.accentInk, wide ? 32 : 27));
        const ph = H * 0.84, pw = ph / 2.04;
        els.push(k.phone(wide ? W * 0.74 - pw / 2 : W - pad - pw + 10 * u, (H - ph) / 2, pw, "store"));
      } else {
        els.push(k.logo(W / 2, pad, "center"));
        const st = k.stack(pad, pad + (shape === "tall" ? 190 : 120) * u, W - pad * 2);
        els.push(k.headline(st, c.headline, shape === "tall" ? 100 : 84, 3, "center"));
        const pts = c.points.filter((p) => p.trim()).slice(0, 3);
        if (pts.length) els.push(k.link(pad, st.y, W - pad * 2, pts.join("  ·  "), "center", P.ink));
        const pw = W * (shape === "tall" ? 0.62 : 0.5);
        els.push(k.phone(W / 2 - pw / 2, st.y + 90 * u, pw, "store"));
      }
      scenes.push({ duration: k.len(5.5), bg: k.bgP("adire"), elements: keep(els), transition: "zoom", vo: say(c.headline, ...c.points.slice(0, 3)) });
    }

    scenes.push(outroScene(k, c.quote));
    return scenes;
  },
};

/* ───────────── reels & stories ───────────── */

/** Five looks a kinetic reel cycles through, so the background changes every beat */
function looks(k: Kit): { bg: Background; ink: string; hi: string; light: boolean }[] {
  const { P, c } = k;
  const hiOnAccent = P.onAccent.toLowerCase() === "#ffffff" ? "#FBBF24" : "#ffffff";
  return [
    { bg: k.bgP("ankara"), ink: P.ink, hi: P.accentInk, light: P.dark },
    { bg: { color: P.accent, to: P.accent, pattern: { kind: "slant", color: P.onAccent, opacity: 0.07 } }, ink: P.onAccent, hi: hiOnAccent, light: P.onAccent.toLowerCase() === "#ffffff" },
    c.photo
      ? { bg: { color: "#09090B", photo: c.photo, overlay: 0.62 }, ink: "#ffffff", hi: "#FBBF24", light: true }
      : { bg: { color: "#FFF7ED", to: "#FDEBD7", angle: 135, pattern: { kind: "adire", color: "#09090B", opacity: 0.06 } }, ink: "#09090B", hi: "#B45309", light: false },
    { bg: { color: "#09090B", to: "#18181B", angle: 135, pattern: { kind: "wheels", color: "#F6921E", opacity: 0.12 }, glow: ["#F6921E"] }, ink: "#ffffff", hi: "#F6921E", light: true },
    { bg: { color: "#FBBF24", to: "#F6921E", angle: 135, pattern: { kind: "dots", color: "#09090B", opacity: 0.08 } }, ink: "#09090B", hi: "#ffffff", light: false },
  ];
}
const BEATS: Transition[] = ["zoom", "wipe", "circle", "push", "slide"];

const KINETIC: Template = {
  id: "kinetic",
  name: "Kinetic words",
  description: "Big words land one at a time while the background changes every line. Built for voice-over Reels and TikToks.",
  group: "Reels & stories",
  kind: "story",
  fields: [
    { key: "lines", label: "Lines (one per scene, up to 10)", kind: "list", hint: "Short and punchy. *Stars* colour words.", max: 60, items: 10 },
    { key: "photo", label: "Photo for the 3rd beat (optional)", kind: "photo" },
    F.closing,
    F.cta,
    F.link,
  ],
  sample: {
    lines: ["Still saying *“DM for price”*?", "Your customers are *tired* of asking.", "Put every product in *one link*.", "Let them *pay* at checkout.", "Get the alert. Pack. *Deliver.*", "That's *Duka*."],
    photo: "/hero-poster.jpg",
    quote: "Open your store today",
    cta: "Start free",
    link: "dukanigeria.com",
  },
  build(i) {
    const k = kit(i);
    const { W, H, u, pad, c, shape } = k;
    const L = looks(k);
    const base = (shape === "tall" ? 140 : shape === "wide" ? 130 : 118) * u;
    const lines = c.lines.filter((l) => l.trim()).slice(0, 10);
    const scenes: Scene[] = lines.map((line, j) => {
      k.restart(0.1);
      const look = L[j % L.length];
      const w = shape === "wide" ? W * 0.78 : W - pad * 2;
      const size = fitSize(line, base, w, 4, "display", 800, k.measure);
      const hh = textH(k, line, size, w, "display", 800, 4, 1.04);
      const words = line.split(/\s+/).length;
      const els: (El | null)[] = [
        { type: "circle", cx: W * 0.9, cy: H * 0.12, r: Math.min(W, H) * 0.3, fill: null, stroke: look.hi, strokeWidth: 4 * u, dash: 18 * u, opacity: 0.35, motion: k.animated ? { enter: "fade", at: 0, dur: 0.6, loop: "spin" } : undefined },
        k.logo(pad, pad, "left", 46 * u, look.light),
        { type: "text", x: (W - w) / 2, y: (H - hh) / 2 - 20 * u, w, text: line, size, font: "display", weight: 800, color: look.ink, accent: look.hi, align: "center", maxLines: 4, lineHeight: 1.04, motion: k.m("words", { at: 0.1, dur: Math.max(0.6, words * 0.14) }) },
        { type: "text", x: pad, y: H - pad - 30 * u, w: W - pad * 2, text: c.link, size: 24 * u, font: "body", weight: 700, color: look.ink, align: "center", opacity: 0.7, motion: k.m("fade") },
      ];
      return { duration: k.len(Math.max(1.8, speakSeconds(line) * 0.95)), bg: look.bg, elements: keep(els), transition: BEATS[j % BEATS.length], vo: say(line) };
    });
    scenes.push(outroScene(k, c.quote));
    return scenes;
  },
};

const CITIES: Template = {
  id: "cities",
  name: "From Lagos to Kano",
  description: "City names scroll across the screen. Proudly Naija, for nationwide reach posts.",
  group: "Reels & stories",
  kind: "single",
  fields: [F.eyebrow, F.headline, F.body, { key: "lines", label: "Cities (one per line)", kind: "list", max: 20, items: 24 }, F.cta, F.link],
  sample: {
    eyebrow: "Proudly Naija",
    headline: "From *Lagos* to *Kano*, one store reaches them all",
    body: "Customers anywhere in Nigeria can find your store, order and pay online.",
    lines: ["Lagos", "Abuja", "Port Harcourt", "Kano", "Ibadan", "Enugu", "Aba", "Benin City", "Onitsha", "Kaduna", "Jos", "Owerri", "Calabar", "Abeokuta", "Uyo", "Ilorin", "Warri", "Asaba"],
    cta: "Open your store",
    link: "dukanigeria.com",
  },
  build(i) {
    const k = kit(i);
    const { W, u, pad, c, P, shape } = k;
    const h = header(k, { align: "center", lines: 3, base: shape === "wide" ? 80 : shape === "square" ? 66 : 88 });
    const els: (El | null)[] = [...h.els, k.body(h.st, c.body, "center", 2, shape === "square" ? 26 : 30)];
    const cities = c.lines.filter((x) => x.trim());
    const rows = shape === "square" || shape === "wide" ? 3 : 4;
    const size = (shape === "wide" ? 38 : 40) * u;
    const rh = marqueeHeight(size);
    const top = h.st.y + 10 * u, bottom = k.footerY - 70 * u;
    const step = Math.max(rh + 14 * u, (bottom - top) / rows);
    for (let r = 0; r < rows && cities.length; r++) {
      const items = cities.slice((r * 5) % cities.length).concat(cities.slice(0, (r * 5) % cities.length));
      els.push({ type: "marquee", x: -W * 0.1, y: top + r * step + (step - rh) / 2, w: W * 1.2, items, size, speed: (r % 2 ? -1 : 1) * (55 + r * 14) * u, bg: r % 2 ? P.accent : P.dark ? "rgba(255,255,255,0.1)" : "#ffffff", color: r % 2 ? P.onAccent : P.ink, rotate: r % 2 ? 2.5 : -2.5, motion: k.m("fade") });
    }
    els.push(...k.footer(c.cta, c.link, "center"));
    return [{ duration: k.len(7), bg: k.bgP("ankara", { glow: [P.accent] }), elements: keep(els), vo: say(c.headline, c.body, ctaLine(c)) }];
  },
};

const MYTH: Template = {
  id: "myth",
  name: "Myth vs fact",
  description: "Bust the beliefs that stop people selling online. One myth per scene.",
  group: "Reels & stories",
  kind: "story",
  fields: [F.eyebrow, F.headline, { key: "steps", label: "Myths (title = myth, text = fact)", kind: "steps", items: 5 }, F.closing, F.cta, F.link],
  sample: {
    eyebrow: "Myth vs fact",
    headline: "3 myths stopping you from *selling online*",
    steps: [
      { title: "I need to pay a developer to build a website", text: "Your Duka store is live in minutes, right from your phone." },
      { title: "Collecting payments online is complicated", text: "Duka Pay, secured by Paystack, is built into your checkout." },
      { title: "Selling online is only for big brands", text: "Start free on Duka. Upgrade only when you need more." },
    ],
    quote: "No more excuses. Start today.",
    cta: "Start free",
    link: "dukanigeria.com",
  },
  build(i) {
    const k = kit(i);
    const { W, H, u, pad, c, P, shape } = k;
    const wide = shape === "wide";
    const scenes: Scene[] = [];
    {
      const st = k.stack(pad, H * (wide ? 0.3 : 0.32), wide ? W * 0.72 : W - pad * 2);
      const els: (El | null)[] = [k.logo(pad, pad), k.eyebrow(st, c.eyebrow), k.headline(st, c.headline, wide ? 116 : 110, 4, "left", P.ink, P.accentInk, "words")];
      els.push({ type: "pill", x: pad, y: H - pad - 80 * u, text: "Swipe", size: 26 * u, bg: P.accent, color: P.onAccent, arrow: true, motion: k.m("pop", { loop: "pulse" }) });
      scenes.push({ duration: k.len(3.5), bg: k.bgP("slant"), elements: keep(els), transition: "push", vo: say(c.headline) });
    }
    const pairs = steps(k, 5);
    pairs.forEach((s, j) => {
      k.restart(0.15);
      const els: (El | null)[] = [k.logo(pad, pad, "left", 44 * u)];
      const colW = wide ? (W - pad * 3) / 2 : W - pad * 2;
      const top = pad + 130 * u;
      const tag = (x: number, y: number, text: string, bgc: string, icon: string): El[] => [
        { type: "pill", x, y, text, size: 24 * u, bg: bgc, color: "#ffffff", motion: k.m("pop") },
        { type: "icon", name: icon, cx: x + 175 * u, cy: y + 30 * u, size: 40 * u, color: bgc, motion: k.m("pop") },
      ];
      const mx = pad, my = top;
      els.push(...tag(mx, my, "MYTH", "#DC2626", "x"));
      const ms = fitSize(s.title, (wide ? 64 : 60) * u, colW, 4, "display", 700, k.measure);
      els.push({ type: "text", x: mx, y: my + 100 * u, w: colW, text: s.title, size: ms, font: "display", weight: 700, color: P.muted, maxLines: 4, lineHeight: 1.12, motion: k.m("fade") });
      const mh = textH(k, s.title, ms, colW, "display", 700, 4, 1.12);
      const fx = wide ? pad * 2 + colW : pad;
      const fy = wide ? top : Math.max(my + 100 * u + mh + 70 * u, H * 0.48);
      if (!wide) els.push({ type: "rect", x: pad, y: fy - 36 * u, w: W - pad * 2, h: 3 * u, fill: P.dark ? "rgba(255,255,255,0.15)" : "rgba(9,9,11,0.12)" });
      els.push(...tag(fx, fy, "FACT", "#16A34A", "check"));
      const fs = fitSize(s.text, (wide ? 76 : 74) * u, colW, 5, "display", 800, k.measure);
      els.push({ type: "text", x: fx, y: fy + 100 * u, w: colW, text: s.text, size: fs, font: "display", weight: 800, color: P.ink, accent: P.accentInk, maxLines: 5, lineHeight: 1.08, motion: k.m("words", { dur: 1.1 }) });
      els.push({ type: "text", x: pad, y: H - pad - 30 * u, w: W - pad * 2, text: `${j + 1} / ${pairs.length}`, size: 24 * u, font: "body", weight: 800, color: P.muted, align: "right" });
      scenes.push({ duration: k.len(Math.max(4.5, speakSeconds(`Myth: ${s.title}. Fact: ${s.text}`))), bg: k.bg(), elements: keep(els), transition: "push", vo: say(`Myth: ${s.title}`, `Fact: ${s.text}`) });
    });
    scenes.push(outroScene(k, c.quote));
    return scenes;
  },
};

const TIPS: Template = {
  id: "tips",
  name: "Seller tips",
  description: "A cover and one card per tip: the save-worthy carousel. Great for education posts.",
  group: "Reels & stories",
  kind: "story",
  fields: [F.eyebrow, F.headline, { key: "steps", label: "Tips (up to 8)", kind: "steps", items: 8, icons: true }, { key: "photo", label: "Cover photo (optional)", kind: "photo" }, F.closing, F.cta, F.link],
  sample: {
    eyebrow: "Save this for later",
    headline: "5 ways to get more orders this *December*",
    steps: [
      { title: "Post your link daily", text: "Put your Duka store link on your WhatsApp status every day.", icon: "link" },
      { title: "Show the price", text: "“DM for price” loses buyers. Your store shows every price.", icon: "tag" },
      { title: "Use clear photos", text: "A plain background, good daylight, and the item in use.", icon: "sparkles" },
      { title: "Offer pay on delivery", text: "It helps first-time customers trust you.", icon: "truck" },
      { title: "Reply fast", text: "New-order alerts on your phone help you answer in minutes.", icon: "bell" },
    ],
    photo: null,
    quote: "Your store is ready when you are",
    cta: "Start free",
    link: "dukanigeria.com",
  },
  build(i) {
    const k = kit(i);
    const { W, H, u, pad, c, P, shape } = k;
    const wide = shape === "wide";
    const tips = steps(k, 8);
    const scenes: Scene[] = [];
    {
      const st = k.stack(pad, H * (wide ? 0.26 : 0.3), wide ? W * 0.65 : W - pad * 2);
      const dark = Boolean(c.photo);
      const els: (El | null)[] = [k.logo(pad, pad, "left", 54 * u, dark || P.dark), k.eyebrow(st, c.eyebrow, "left", dark ? "#FBBF24" : P.accentInk), k.headline(st, c.headline, wide ? 110 : 108, 4, "left", dark ? "#ffffff" : P.ink, dark ? "#FBBF24" : P.accentInk)];
      els.push({ type: "pill", x: pad, y: Math.min(st.y + 20 * u, H - pad - 90 * u), text: "Swipe", size: 28 * u, bg: P.accent, color: P.onAccent, arrow: true, motion: k.m("pop", { loop: "pulse" }) });
      const num = String(tips.length);
      els.push({ type: "text", x: W - pad - 420 * u, y: H - pad - 430 * u, w: 420 * u, text: num, size: 420 * u, font: "display", weight: 800, color: dark ? "#ffffff" : P.accentInk, align: "right", lineHeight: 1, opacity: 0.18, motion: k.m("pop") });
      scenes.push({ duration: k.len(3.5), bg: c.photo ? { color: "#09090B", photo: c.photo, overlay: 0.66 } : k.bgP("ankara"), elements: keep(els), transition: "slide", vo: say(c.headline) });
    }
    tips.forEach((s, j) => {
      k.restart(0.15);
      const els: (El | null)[] = [k.logo(pad, pad, "left", 44 * u)];
      const x = pad, y = pad + (shape === "tall" ? 200 : 110) * u, w = W - pad * 2, h = H - y - pad - 70 * u;
      els.push(card(k, x, y, w, h));
      const p = (wide ? 70 : 56) * u;
      const ns = (wide ? 150 : 170) * u;
      const big = Math.min(w, h) * 0.32;
      // A big faint icon fills the corner; the copy sits in the middle
      els.push({ type: "icon", name: s.icon || "sparkles", cx: x + w - p - big / 2, cy: y + h - p - big / 2, size: big, color: P.accent, opacity: 0.14, motion: k.m("fade") });
      els.push({ ...k.icon(s.icon || "sparkles", x + w - p - 55 * u, y + p + 55 * u, 56 * u), pad: 1.95 });
      const tw = w - p * 2;
      const ts = fitSize(s.title, (wide ? 84 : 80) * u, tw, 3, "display", 800, k.measure);
      const bs = (wide ? 36 : 40) * u;
      const tH = textH(k, s.title, ts, tw, "display", 800, 3, 1.06);
      const maxBody = Math.max(1, Math.floor((h - p * 2 - ns - 40 * u - tH - 28 * u) / (bs * 1.4)));
      const bH = textH(k, s.text, bs, tw, "body", 600, maxBody, 1.4);
      const y0 = y + Math.max(p, (h - (ns + 40 * u + tH + 28 * u + bH)) / 2 - 20 * u);
      els.push({ type: "text", x: x + p, y: y0, w: 400 * u, text: String(j + 1).padStart(2, "0"), size: ns, font: "display", weight: 800, color: P.accent, lineHeight: 1, motion: k.m("pop") });
      const st = k.stack(x + p, y0 + ns + 40 * u, tw);
      els.push(st.text({ text: s.title, size: ts, font: "display", weight: 800, color: P.cardInk, accent: P.accentInk, maxLines: 3, lineHeight: 1.06, gap: 28 * u, motion: k.m("rise") }));
      els.push(st.text({ text: s.text, size: bs, font: "body", weight: 600, color: k.cardMuted, maxLines: maxBody, lineHeight: 1.4, motion: k.m("fade") }));
      // Progress dots
      const dot = 14 * u, gap = 16 * u, dw = tips.length * dot + (tips.length - 1) * gap;
      tips.forEach((_, d) => els.push({ type: "circle", cx: W / 2 - dw / 2 + dot / 2 + d * (dot + gap), cy: H - pad - 26 * u, r: dot / 2, fill: d === j ? P.accent : P.dark ? "rgba(255,255,255,0.25)" : "rgba(9,9,11,0.18)" }));
      scenes.push({ duration: k.len(Math.max(4, speakSeconds(`${s.title}. ${s.text}`))), bg: k.bgP(j % 2 ? "slant" : "dots"), elements: keep(els), transition: "slide", vo: say(`Tip ${j + 1}: ${s.title}`, s.text) });
    });
    scenes.push(outroScene(k, c.quote));
    return scenes;
  },
};

const LAUNCH: Template = {
  id: "launch",
  name: "Feature spotlight",
  description: "A glowing icon, a sticker and a headline. For launches and \"did you know\" feature posts.",
  group: "Posters",
  kind: "single",
  fields: [
    ICON_FIELD,
    { key: "badge", label: "Sticker word", kind: "text", hint: "NEW, 24/7, FREE…", max: 6 },
    { key: "statLabel", label: "Sticker small text", kind: "text", max: 14 },
    F.eyebrow,
    F.headline,
    F.body,
    { key: "points", label: "Ticks (up to 3)", kind: "list", max: 50, items: 3 },
    F.cta,
    F.link,
  ],
  sample: {
    icon: "whatsapp",
    badge: "24/7",
    statLabel: "in the chat",
    eyebrow: "On Duka",
    headline: "Sell *inside WhatsApp* with the Duka shop bot",
    body: "Customers browse, add to cart and check out right in the chat, any time of day.",
    points: ["Answers customers for you", "Takes orders while you sleep"],
    cta: "Connect WhatsApp",
    link: "dukanigeria.com",
  },
  build(i) {
    const k = kit(i);
    const { W, H, u, pad, c, P, shape } = k;
    const side = shape === "wide" || shape === "square";
    const R = (shape === "wide" ? 280 : shape === "square" ? 170 : shape === "tall" ? 250 : 200) * u;
    const cx = side ? W * (shape === "wide" ? 0.76 : 0.75) : W / 2;
    const cy = side ? H * 0.42 : pad + 110 * u + R;
    const els: (El | null)[] = [k.logo(pad, pad)];
    const spin = (r: number, at: number, dash: number): El => ({ type: "circle", cx, cy, r, fill: null, stroke: P.accent, strokeWidth: 3 * u, dash, opacity: 0.6, motion: k.animated ? { enter: "pop", at, dur: 0.8, loop: "spin" } : undefined });
    els.push({ type: "circle", cx, cy, r: R * 0.95, fill: P.dark ? "rgba(255,255,255,0.04)" : "rgba(9,9,11,0.04)", motion: k.m("zoom", { at: 0.05 }) });
    els.push(spin(R, 0.1, 16 * u), spin(R * 0.75, 0.2, 9 * u));
    els.push({ ...k.icon(c.icon || "sparkles", cx, cy, R * 0.42, P.onAccent, P.accent, "zoom"), pad: 2.1, motion: k.animated ? { enter: "zoom", at: 0.3, dur: 0.9, loop: "float" } : undefined });
    if (c.badge.trim()) els.push({ type: "badge", cx: cx + R * 0.8, cy: cy - R * 0.72, r: R * 0.34, text: c.badge, sub: c.statLabel, bg: P.dark ? "#ffffff" : "#09090B", color: P.dark ? "#09090B" : "#ffffff", rotate: 10, motion: k.animated ? { enter: "pop", at: 0.8, loop: "sway" } : undefined });
    const st = side ? k.stack(pad, pad + (shape === "wide" ? 170 : 130) * u, (shape === "wide" ? W * 0.52 : W * 0.5) - pad) : k.stack(pad, cy + R + 70 * u, W - pad * 2);
    const align = side ? "left" : "center";
    els.push(k.eyebrow(st, c.eyebrow, align), k.headline(st, c.headline, shape === "wide" ? 96 : shape === "square" ? 66 : 84, side ? 4 : 3, align), k.body(st, c.body, align, 3, shape === "square" ? 26 : 30));
    if (side) els.push(...k.checks(st, c.points.slice(0, shape === "square" ? 2 : 3), P.ink, P.accentInk, shape === "square" ? 26 : 30));
    if (side) els.push(k.cta(pad, Math.min(st.y + 10 * u, H - pad - 160 * u), c.cta), k.link(pad, H - pad - 40 * u, st.w, c.link));
    else els.push(...k.footer(c.cta, c.link, "center"));
    return [{ duration: k.len(6.5), bg: k.bg(), elements: keep(els), vo: say(c.headline, c.body, ...c.points.slice(0, 3), ctaLine(c)) }];
  },
};

export const MORE_TEMPLATES: Template[] = [LAUNCH, STATS, COMPARE, FLOW, FEATURES, PLANS, PHONE, ALERTS, PRODUCT, CHAT, KINETIC, CITIES, MYTH, TIPS];
