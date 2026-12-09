// Draws a Design at time t onto a 2D canvas. The preview, PNG exports and
// every MP4 frame all go through drawFrame, so what you see is what you get.
// `still` draws the settled state (everything entered, loops at rest), which
// is what posters and carousel images use.

import { fontFor, layoutText, type Measure } from "./layout";
import { TRANSITION, type Background, type Design, type El, type Motion, type Paint, type Scene } from "./types";

export type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
/** Loaded images keyed by src (and "qr:<data>|<dark>|<light>" for QR codes) */
export type Assets = Map<string, CanvasImageSource & { width: number; height: number }>;

export const LOGO_SRC = "/logo-mark.png";
export const qrKey = (data: string, dark: string, light: string) => `qr:${data}|${dark}|${light}`;

/* ───────────── maths ───────────── */

const clamp = (n: number, a = 0, b = 1) => Math.min(b, Math.max(a, n));
const cubic = (p: number) => 1 - (1 - p) ** 3;
const expo = (p: number) => (p >= 1 ? 1 : 1 - 2 ** (-10 * p));
const back = (p: number) => {
  const c1 = 1.70158;
  return 1 + (c1 + 1) * (p - 1) ** 3 + c1 * (p - 1) ** 2;
};
const TAU = Math.PI * 2;

export function withAlpha(hex: string, a: number): string {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h.slice(0, 6);
  const n = parseInt(full, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const measurer = (ctx: Ctx): Measure => (text, font, tracking = 0) => {
  ctx.font = font;
  (ctx as unknown as { letterSpacing: string }).letterSpacing = `${tracking}px`;
  return ctx.measureText(text).width;
};

/* ───────────── shapes ───────────── */

function paintStyle(ctx: Ctx, paint: Paint, x: number, y: number, w: number, h: number): string | CanvasGradient {
  if (typeof paint === "string") return paint;
  const a = (paint.angle * Math.PI) / 180;
  const cx = x + w / 2, cy = y + h / 2;
  const r = (Math.abs(w * Math.cos(a)) + Math.abs(h * Math.sin(a))) / 2;
  const g = ctx.createLinearGradient(cx - Math.cos(a) * r, cy - Math.sin(a) * r, cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  g.addColorStop(0, paint.from);
  g.addColorStop(1, paint.to);
  return g;
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number | number[]) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function shadow(ctx: Ctx, on: boolean, u: number) {
  ctx.shadowColor = on ? "rgba(0,0,0,0.35)" : "transparent";
  ctx.shadowBlur = on ? 48 * u : 0;
  ctx.shadowOffsetY = on ? 22 * u : 0;
}

/** Draws `img` to cover the box (like object-fit: cover). */
/** Part of a photo that is safe to show (fractions). Campaign art has the Duka logo printed top-left, which would clash with ours. */
export function safeRegion(src: string | undefined) {
  return src?.startsWith("/campaign/") ? { x: 0.28, y: 0, w: 0.72, h: 1 } : { x: 0, y: 0, w: 1, h: 1 };
}

function cover(ctx: Ctx, img: CanvasImageSource & { width: number; height: number }, x: number, y: number, w: number, h: number, src?: string) {
  const r = safeRegion(src);
  const iw = img.width * r.w, ih = img.height * r.h;
  const s = Math.max(w / iw, h / ih);
  const sw = w / s, sh = h / s;
  ctx.drawImage(img, img.width * r.x + (iw - sw) / 2, img.height * r.y + (ih - sh) / 2, sw, sh, x, y, w, h);
}

/* ───────────── background ───────────── */

function drawBackground(ctx: Ctx, bg: Background, W: number, H: number, t: number, assets: Assets) {
  ctx.fillStyle = bg.to ? paintStyle(ctx, { from: bg.color, to: bg.to, angle: bg.angle ?? 120 }, 0, 0, W, H) : bg.color;
  ctx.fillRect(0, 0, W, H);
  const photo = bg.photo ? assets.get(bg.photo) : undefined;
  if (photo) {
    // A slow push-in keeps photo backgrounds alive in animations
    const z = 1 + Math.min(t, 12) * 0.006;
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(z, z);
    cover(ctx, photo, -W / 2, -H / 2, W, H, bg.photo);
    ctx.restore();
    ctx.fillStyle = withAlpha(bg.color, bg.overlay ?? 0.6);
    ctx.fillRect(0, 0, W, H);
  }
  (bg.glow ?? []).forEach((c, i) => {
    const cx = W * (0.15 + ((i * 0.61) % 1) * 0.7) + Math.sin(t * 0.35 + i * 2) * W * 0.06;
    const cy = H * (0.2 + ((i * 0.37 + 0.3) % 1) * 0.6) + Math.cos(t * 0.3 + i) * H * 0.05;
    const r = Math.max(W, H) * 0.55;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, withAlpha(c, 0.32));
    g.addColorStop(1, withAlpha(c, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  });
}

/* ───────────── elements ───────────── */

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

function pillSize(el: Extract<El, { type: "pill" }>, m: Measure) {
  const font = fontFor({ font: "body", weight: 800, size: el.size });
  const label = el.arrow ? `${el.text}  →` : el.text;
  const h = el.size * 2.5;
  return { w: m(label, font) + el.size * 2.4, h, label, font };
}

function logoSize(el: Extract<El, { type: "logo" }>, m: Measure) {
  const mw = el.h * (163 / 256);
  const fs = el.h * 0.78;
  const font = `800 ${Math.round(fs)}px "StudioDisplay", system-ui, sans-serif`;
  const tw = m("DUKA", font, fs * 0.04);
  return { mw, gap: el.h * 0.22, tw, font, fs, w: mw + el.h * 0.22 + tw };
}

function boxOf(el: El, m: Measure): Box {
  switch (el.type) {
    case "rect":
    case "image":
    case "confetti":
      return { x: el.x, y: el.y, w: el.w, h: el.h };
    case "circle":
      return { x: el.cx - el.r, y: el.cy - el.r, w: el.r * 2, h: el.r * 2 };
    case "badge":
      return { x: el.cx - el.r, y: el.cy - el.r, w: el.r * 2, h: el.r * 2 };
    case "qr":
      return { x: el.x, y: el.y, w: el.size, h: el.size };
    case "text":
      return { x: el.x, y: el.y, w: el.w, h: layoutText(el, m).height };
    case "pill": {
      const s = pillSize(el, m);
      return { x: el.align === "center" ? el.x - s.w / 2 : el.x, y: el.y, w: s.w, h: s.h };
    }
    case "logo": {
      const s = logoSize(el, m);
      return { x: el.align === "center" ? el.x - s.w / 2 : el.x, y: el.y, w: s.w, h: el.h };
    }
  }
}

interface AnimState {
  alpha: number;
  dx: number;
  dy: number;
  scale: number;
  rot: number;
  /** 0–1: share of text typed / width wiped */
  reveal: number;
  kind: Motion["enter"];
}

function animState(motion: Motion | undefined, t: number, still: boolean, easing: Design["easing"], u: number): AnimState {
  const s: AnimState = { alpha: 1, dx: 0, dy: 0, scale: 1, rot: 0, reveal: 1, kind: motion?.enter ?? "none" };
  if (!motion || still) return s;
  const at = motion.at ?? 0;
  const dur = motion.dur ?? 0.7;
  const raw = motion.enter && motion.enter !== "none" ? clamp((t - at) / dur) : 1;
  const move = easing === "bouncy" ? back(raw) : easing === "snappy" ? expo(raw) : cubic(raw);
  const fade = cubic(raw);
  switch (motion.enter) {
    case "fade": s.alpha = fade; break;
    case "rise": s.alpha = fade; s.dy = (1 - move) * 60 * u; break;
    case "drop": s.alpha = fade; s.dy = -(1 - move) * 60 * u; break;
    case "left": s.alpha = fade; s.dx = -(1 - move) * 120 * u; break;
    case "right": s.alpha = fade; s.dx = (1 - move) * 120 * u; break;
    case "pop": s.alpha = clamp(raw * 3); s.scale = Math.max(0, easing === "smooth" ? cubic(raw) : back(raw)); break;
    case "zoom": s.alpha = fade; s.scale = 1.18 - 0.18 * cubic(raw); break;
    case "type": s.reveal = raw; break;
    case "wipe": s.reveal = cubic(raw); break;
  }
  // Idle loops ease in as the entrance finishes
  const live = t - at;
  switch (motion.loop) {
    case "float": s.dy += Math.sin((live / 3.2) * TAU) * 10 * u * raw; break;
    case "pulse": s.scale *= 1 + 0.035 * Math.sin((live / 1.4) * TAU) * raw; break;
    case "spin": s.rot += live * 22; break;
    case "sway": s.rot += Math.sin((live / 3) * TAU) * 4 * raw; break;
  }
  return s;
}

function drawText(ctx: Ctx, el: Extract<El, { type: "text" }>, m: Measure, reveal: number, typing: boolean) {
  const L = layoutText(el, m);
  const font = fontFor(el);
  ctx.font = font;
  (ctx as unknown as { letterSpacing: string }).letterSpacing = `${el.tracking ?? 0}px`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  const total = L.lines.reduce((n, l) => n + l.toks.reduce((k, tk) => k + tk.text.length, 0), 0);
  let left = typing ? Math.floor(total * reveal) : Infinity;
  L.lines.forEach((line, i) => {
    let x = el.align === "center" ? el.x + (el.w - line.w) / 2 : el.align === "right" ? el.x + el.w - line.w : el.x;
    const y = el.y + i * L.lineH + L.lineH / 2;
    for (const [n, tk] of line.toks.entries()) {
      if (left <= 0) return;
      if (n > 0 && !tk.glue) x += L.space;
      const shown = tk.text.slice(0, left);
      left -= tk.text.length;
      ctx.fillStyle = tk.accent && el.accent ? el.accent : el.color;
      ctx.fillText(shown, x, y);
      x += tk.w;
    }
  });
}

function drawElement(ctx: Ctx, el: El, t: number, still: boolean, design: Design, assets: Assets, u: number) {
  const m = measurer(ctx);
  const a = animState(el.motion, t, still, design.easing, u);
  if (a.alpha <= 0.001 || a.scale <= 0.001) return;
  const b = boxOf(el, m);
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;

  ctx.save();
  ctx.globalAlpha *= a.alpha * (el.opacity ?? 1);
  ctx.translate(cx + a.dx, cy + a.dy);
  ctx.rotate((((el.rotate ?? 0) + a.rot) * Math.PI) / 180);
  ctx.scale(a.scale, a.scale);
  ctx.translate(-cx, -cy);
  if (a.kind === "wipe" && a.reveal < 1) {
    ctx.beginPath();
    ctx.rect(b.x - 4, b.y - 4, (b.w + 8) * a.reveal, b.h + 8);
    ctx.clip();
  }

  switch (el.type) {
    case "rect":
      shadow(ctx, Boolean(el.shadow), u);
      ctx.fillStyle = paintStyle(ctx, el.fill, el.x, el.y, el.w, el.h);
      roundRect(ctx, el.x, el.y, el.w, el.h, el.radius ?? 0);
      ctx.fill();
      shadow(ctx, false, u);
      if (el.stroke) {
        ctx.strokeStyle = el.stroke;
        ctx.lineWidth = el.strokeWidth ?? 2;
        ctx.stroke();
      }
      break;
    case "circle":
      ctx.beginPath();
      ctx.arc(el.cx, el.cy, el.r, 0, TAU);
      if (el.fill) {
        ctx.fillStyle = paintStyle(ctx, el.fill, b.x, b.y, b.w, b.h);
        ctx.fill();
      }
      if (el.stroke) {
        ctx.setLineDash(el.dash ? [el.dash, el.dash] : []);
        ctx.strokeStyle = el.stroke;
        ctx.lineWidth = el.strokeWidth ?? 2;
        ctx.stroke();
        ctx.setLineDash([]);
      }
      break;
    case "text":
      drawText(ctx, el, m, a.reveal, a.kind === "type");
      break;
    case "image": {
      const img = assets.get(el.src);
      const r = el.arch ? [el.w / 2, el.w / 2, el.radius ?? 0, el.radius ?? 0] : el.radius ?? 0;
      if (el.shadow) {
        shadow(ctx, true, u);
        ctx.fillStyle = "#000";
        roundRect(ctx, el.x, el.y, el.w, el.h, r);
        ctx.fill();
        shadow(ctx, false, u);
      }
      ctx.save();
      roundRect(ctx, el.x, el.y, el.w, el.h, r);
      ctx.clip();
      if (img) cover(ctx, img, el.x, el.y, el.w, el.h, el.src);
      else {
        ctx.fillStyle = "rgba(127,127,127,0.25)";
        ctx.fillRect(el.x, el.y, el.w, el.h);
      }
      ctx.restore();
      if (el.ring) {
        roundRect(ctx, el.x, el.y, el.w, el.h, r);
        ctx.strokeStyle = el.ring.color;
        ctx.lineWidth = el.ring.width;
        ctx.stroke();
      }
      break;
    }
    case "logo": {
      const s = logoSize(el, m);
      const mark = assets.get(LOGO_SRC);
      if (mark) ctx.drawImage(mark, b.x, el.y, s.mw, el.h);
      ctx.font = s.font;
      (ctx as unknown as { letterSpacing: string }).letterSpacing = `${s.fs * 0.04}px`;
      ctx.textBaseline = "middle";
      ctx.textAlign = "left";
      ctx.fillStyle = el.light ? "#ffffff" : "#0F172A";
      ctx.fillText("DUKA", b.x + s.mw + s.gap, el.y + el.h * 0.55);
      break;
    }
    case "qr": {
      const pad = el.size * 0.07;
      ctx.fillStyle = el.light;
      roundRect(ctx, el.x - pad, el.y - pad, el.size + pad * 2, el.size + pad * 2, pad * 1.4);
      ctx.fill();
      const img = assets.get(qrKey(el.data, el.dark, el.light));
      if (img) ctx.drawImage(img, el.x, el.y, el.size, el.size);
      break;
    }
    case "pill": {
      const s = pillSize(el, m);
      ctx.fillStyle = el.bg;
      roundRect(ctx, b.x, el.y, s.w, s.h, s.h / 2);
      ctx.fill();
      ctx.font = s.font;
      (ctx as unknown as { letterSpacing: string }).letterSpacing = "0px";
      ctx.fillStyle = el.color;
      ctx.textBaseline = "middle";
      ctx.textAlign = "center";
      ctx.fillText(s.label, b.x + s.w / 2, el.y + s.h / 2 + el.size * 0.04);
      break;
    }
    case "badge": {
      ctx.beginPath();
      ctx.arc(el.cx, el.cy, el.r, 0, TAU);
      ctx.fillStyle = el.bg;
      ctx.fill();
      // A dashed inner ring, like a sticker
      ctx.beginPath();
      ctx.arc(el.cx, el.cy, el.r * 0.86, 0, TAU);
      ctx.setLineDash([el.r * 0.06, el.r * 0.05]);
      ctx.strokeStyle = withAlpha(el.color.startsWith("#") ? el.color : "#000000", 0.45);
      ctx.lineWidth = el.r * 0.025;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = el.color;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const fs = Math.min(el.r * 0.5, (el.r * 1.5) / Math.max(1, el.text.length * 0.6));
      ctx.font = fontFor({ font: "display", weight: 800, size: fs });
      (ctx as unknown as { letterSpacing: string }).letterSpacing = "0px";
      ctx.fillText(el.text, el.cx, el.cy - (el.sub ? el.r * 0.12 : 0));
      if (el.sub) {
        ctx.font = fontFor({ font: "body", weight: 700, size: el.r * 0.19 });
        ctx.fillText(el.sub.toUpperCase(), el.cx, el.cy + el.r * 0.32);
      }
      break;
    }
    case "confetti": {
      const r = rng(el.seed);
      const span = el.h + 80 * u;
      for (let i = 0; i < el.count; i++) {
        const x0 = el.x + r() * el.w;
        const y0 = r() * span;
        const size = (10 + r() * 16) * u;
        const speed = (60 + r() * 120) * u;
        const spin = (r() - 0.5) * 6;
        const colour = el.colors[Math.floor(r() * el.colors.length)];
        const round = r() > 0.6;
        const tt = still ? 0 : t;
        const y = el.y - 40 * u + ((y0 + tt * speed) % span);
        const x = x0 + Math.sin(tt * 1.5 + i) * 14 * u;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(i + tt * spin);
        ctx.fillStyle = colour;
        if (round) {
          ctx.beginPath();
          ctx.arc(0, 0, size / 2.4, 0, TAU);
          ctx.fill();
        } else ctx.fillRect(-size / 2, -size / 5, size, size / 2.5);
        ctx.restore();
      }
      break;
    }
  }
  ctx.restore();
}

/* ───────────── scenes and frames ───────────── */

export function drawScene(ctx: Ctx, scene: Scene, t: number, still: boolean, design: Design, assets: Assets) {
  const u = Math.min(design.width, design.height) / 1080;
  drawBackground(ctx, scene.bg, design.width, design.height, still ? 0 : t, assets);
  for (const el of scene.elements) drawElement(ctx, el, t, still, design, assets, u);
}

/** Which scene plays at global time t, and how far into it we are. */
export function sceneAt(design: Design, t: number): { index: number; local: number } {
  let start = 0;
  for (let i = 0; i < design.scenes.length; i++) {
    const d = design.scenes[i].duration;
    if (t < start + d || i === design.scenes.length - 1) return { index: i, local: Math.min(t - start, d) };
    start += d;
  }
  return { index: 0, local: 0 };
}

export function drawFrame(ctx: Ctx, design: Design, assets: Assets, t: number, opts: { still?: boolean; scene?: number } = {}) {
  const { width: W, height: H } = design;
  ctx.save();
  ctx.clearRect(0, 0, W, H);
  if (opts.still) {
    drawScene(ctx, design.scenes[opts.scene ?? 0], 0, true, design, assets);
    ctx.restore();
    return;
  }
  const { index, local } = sceneAt(design, t);
  const scene = design.scenes[index];
  const next = design.scenes[index + 1];
  const into = local - (scene.duration - TRANSITION);
  if (next && into > 0 && scene.transition !== "cut") {
    const p = cubic(clamp(into / TRANSITION));
    if (scene.transition === "slide") {
      ctx.save();
      ctx.translate(-W * p, 0);
      drawScene(ctx, scene, local, false, design, assets);
      ctx.restore();
      ctx.save();
      ctx.translate(W * (1 - p), 0);
      drawScene(ctx, next, 0, false, design, assets);
      ctx.restore();
    } else {
      drawScene(ctx, scene, local, false, design, assets);
      ctx.globalAlpha = p;
      drawScene(ctx, next, 0, false, design, assets);
    }
  } else {
    drawScene(ctx, scene, local, false, design, assets);
  }
  ctx.restore();
}
