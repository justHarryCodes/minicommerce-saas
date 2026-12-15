// Draws a Design at time t onto a 2D canvas. The preview, PNG exports and
// every MP4 frame all go through drawFrame, so what you see is what you get.
// `still` draws the settled state (everything entered, loops at rest), which
// is what posters and carousel images use.

import { drawClip } from "./clipart";
import { UI_RATIO, drawProDeco, drawUi, softShadow } from "./pro-render";
import { iconPath2D } from "./icons";
import { fontFor, layoutText, type Measure } from "./layout";
import { TRANSITION, type Background, type DecoEl, type Design, type El, type Motion, type Paint, type PhoneEl, type PhoneItem, type PhoneScreen, type Scene } from "./types";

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

export function cover(ctx: Ctx, img: CanvasImageSource & { width: number; height: number }, x: number, y: number, w: number, h: number, src?: string) {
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
  if (bg.pattern) drawPattern(ctx, bg.pattern, W, H, t, Math.min(W, H) / 1080);
  if (bg.motion) drawMotion(ctx, bg, W, H, t);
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

/** Moving backdrops for videos, in a light tint of the brand colour */
function drawMotion(ctx: Ctx, bg: Background, W: number, H: number, t: number) {
  const tint = bg.tint ?? "#F6921E";
  const u = Math.min(W, H) / 1080;
  ctx.save();
  switch (bg.motion) {
    case "floor": {
      // A 3D floor gliding towards the camera, fading into the horizon
      const y0 = H * 0.6;
      const vx = W / 2;
      const vy = y0 - H * 0.12;
      const fade = ctx.createLinearGradient(0, y0, 0, H);
      fade.addColorStop(0, withAlpha(tint, 0));
      fade.addColorStop(1, withAlpha(tint, 0.3));
      ctx.strokeStyle = fade;
      ctx.lineWidth = 2.2 * u;
      ctx.beginPath();
      for (let k = -10; k <= 10; k++) {
        const x = vx + k * W * 0.16;
        ctx.moveTo(vx + (x - vx) * ((y0 - vy) / (H * 1.4 - vy)), y0);
        ctx.lineTo(x * 1 + (x - vx) * 0.6, H * 1.4);
      }
      const rows = 9;
      for (let i = 0; i < rows; i++) {
        const z = ((i + t * 0.45) % rows) / rows;
        const y = y0 + (H - y0) * z * z;
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
      }
      ctx.stroke();
      // A soft glow where the floor meets the horizon
      const g = ctx.createRadialGradient(vx, y0, 0, vx, y0, W * 0.6);
      g.addColorStop(0, withAlpha(tint, 0.14));
      g.addColorStop(1, withAlpha(tint, 0));
      ctx.fillStyle = g;
      ctx.fillRect(0, y0 - W * 0.6, W, W * 1.2);
      break;
    }
    case "bokeh": {
      // Soft out-of-focus lights drifting up: big ones are near and move faster
      for (let i = 0; i < 16; i++) {
        const near = ((i * 37) % 10) / 10;
        const r = (24 + near * 80) * u;
        const speed = (14 + near * 40) * u;
        const x = W * (((i * 0.618) % 1) * 1.1 - 0.05) + Math.sin(t * 0.4 + i) * 20 * u;
        const span = H + r * 2;
        const y = H + r - ((i * 0.37 * span + t * speed) % span);
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        const a = 0.1 + (1 - near) * 0.1;
        g.addColorStop(0, withAlpha(i % 3 === 0 ? "#FFFFFF" : tint, a));
        g.addColorStop(0.7, withAlpha(i % 3 === 0 ? "#FFFFFF" : tint, a * 0.6));
        g.addColorStop(1, withAlpha(tint, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, TAU);
        ctx.fill();
      }
      break;
    }
    case "aurora": {
      // Slow ribbons of light folding across the frame
      for (let k = 0; k < 3; k++) {
        const base = H * (0.25 + k * 0.25);
        const amp = H * 0.06;
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let x = 0; x <= W; x += W / 24) ctx.lineTo(x, base + Math.sin(x / W * TAU * 1.2 + t * (0.25 + k * 0.1) + k * 2) * amp);
        ctx.lineTo(W, H);
        ctx.closePath();
        const g = ctx.createLinearGradient(0, base - amp, 0, base + H * 0.3);
        g.addColorStop(0, withAlpha(tint, 0.1));
        g.addColorStop(1, withAlpha(tint, 0));
        ctx.fillStyle = g;
        ctx.fill();
      }
      break;
    }
    case "rays": {
      // Soft light rays turning slowly behind everything
      const cx = W / 2, cy = H * 0.42;
      const R = Math.hypot(W, H);
      const n = 14;
      ctx.translate(cx, cy);
      ctx.rotate(t * 0.06);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU;
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 0.6);
        g.addColorStop(0, withAlpha(tint, 0.12));
        g.addColorStop(1, withAlpha(tint, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, R, a, a + (TAU / n) * 0.45);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case "rings": {
      // Rings spreading out from the middle, like a pulse
      const cx = W / 2, cy = H * 0.45;
      const R = Math.hypot(W, H) * 0.6;
      ctx.lineWidth = 3 * u;
      for (let i = 0; i < 6; i++) {
        const p = (i / 6 + t * 0.08) % 1;
        ctx.strokeStyle = withAlpha(tint, 0.22 * (1 - p));
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(1, R * p), 0, TAU);
        ctx.stroke();
      }
      break;
    }
    case "sparkles": {
      // Little four-point sparkles drifting up and twinkling
      for (let i = 0; i < 26; i++) {
        const sp = (18 + ((i * 53) % 30)) * u;
        const x = W * ((i * 0.381) % 1) + Math.sin(t * 0.7 + i) * 12 * u;
        const y = H + 40 * u - ((i * 0.613 * H + t * sp) % (H + 80 * u));
        const tw = 0.5 + 0.5 * Math.sin(t * 2.4 + i * 1.7);
        const r = (6 + ((i * 7) % 9)) * u * (0.6 + tw * 0.6);
        ctx.fillStyle = withAlpha(i % 4 === 0 ? "#FFFFFF" : tint, 0.18 + tw * 0.25);
        ctx.beginPath();
        ctx.moveTo(x, y - r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.quadraticCurveTo(x, y, x, y + r);
        ctx.quadraticCurveTo(x, y, x - r, y);
        ctx.quadraticCurveTo(x, y, x, y - r);
        ctx.fill();
      }
      break;
    }
    case "stripes": {
      // Wide diagonal bands sliding slowly across
      const s = 220 * u;
      const o = (t * 40 * u) % (s * 2);
      ctx.fillStyle = withAlpha(tint, 0.07);
      ctx.translate(W / 2, H / 2);
      ctx.rotate(-0.5);
      const R = Math.hypot(W, H);
      for (let x = -R - s * 2 + o; x < R; x += s * 2) ctx.fillRect(x, -R, s, R * 2);
      break;
    }
    case "waves": {
      // Layered waves along the bottom, the nearer ones quicker
      for (let k = 0; k < 3; k++) {
        const base = H * (0.8 + k * 0.06);
        const amp = (18 + k * 10) * u;
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let x = 0; x <= W; x += W / 30) ctx.lineTo(x, base + Math.sin((x / W) * TAU * 1.5 + t * (0.5 + k * 0.35)) * amp);
        ctx.lineTo(W, H);
        ctx.closePath();
        ctx.fillStyle = withAlpha(tint, 0.07 + k * 0.05);
        ctx.fill();
      }
      break;
    }
  }
  ctx.restore();
}

/** Repeating brand patterns. Ankara and Adire nod to Nigerian textiles; wheels echo the cart in the Duka mark. */
function drawPattern(ctx: Ctx, p: NonNullable<Background["pattern"]>, W: number, H: number, t: number, u: number) {
  ctx.save();
  ctx.globalAlpha *= p.opacity ?? 0.12;
  ctx.strokeStyle = p.color;
  ctx.fillStyle = p.color;
  ctx.lineCap = "round";
  const drift = t * 14 * u;
  const grid = (s: number, fn: (x: number, y: number, row: number, col: number) => void) => {
    const o = drift % s;
    for (let row = -1, y = -s; y < H + s; y += s, row++) for (let col = -1, x = -s; x < W + s; x += s, col++) fn(x + o, y + o * 0.5, row, col);
  };
  switch (p.kind) {
    case "dots":
      grid(44 * u, (x, y) => {
        ctx.beginPath();
        ctx.arc(x, y, 4.5 * u, 0, TAU);
        ctx.fill();
      });
      break;
    case "grid": {
      const s = 80 * u, o = drift % s;
      ctx.lineWidth = 2 * u;
      ctx.beginPath();
      for (let x = -s; x < W + s; x += s) ctx.moveTo(x + o, 0), ctx.lineTo(x + o, H);
      for (let y = -s; y < H + s; y += s) ctx.moveTo(0, y + o), ctx.lineTo(W, y + o);
      ctx.stroke();
      break;
    }
    case "slant": {
      const s = 64 * u, o = drift % s;
      ctx.lineWidth = 12 * u;
      ctx.beginPath();
      for (let x = -H; x < W + H; x += s) ctx.moveTo(x + o, 0), ctx.lineTo(x + o - H, H);
      ctx.stroke();
      break;
    }
    case "wheels":
      ctx.lineWidth = 7 * u;
      grid(130 * u, (x, y, row) => {
        const cx = x + (row % 2 ? 65 * u : 0);
        ctx.beginPath();
        ctx.arc(cx, y, 24 * u, 0, TAU);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, y, 7 * u, 0, TAU);
        ctx.fill();
      });
      break;
    case "adire":
      ctx.lineWidth = 5 * u;
      grid(150 * u, (x, y) => {
        for (const r of [18, 38, 58]) {
          ctx.beginPath();
          ctx.arc(x, y, r * u, 0, TAU);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(x + 75 * u, y + 75 * u, 7 * u, 0, TAU);
        ctx.fill();
      });
      break;
    case "ankara": {
      const s = 150 * u;
      ctx.lineWidth = 5 * u;
      grid(s, (x, y, row, col) => {
        const d = s / 2;
        ctx.beginPath();
        ctx.moveTo(x, y - d), ctx.lineTo(x + d, y), ctx.lineTo(x, y + d), ctx.lineTo(x - d, y), ctx.closePath();
        ctx.stroke();
        const k = (row + col) % 2 ? 0.22 : 0.36;
        ctx.beginPath();
        ctx.moveTo(x, y - d * k * 2), ctx.lineTo(x + d * k * 2, y), ctx.lineTo(x, y + d * k * 2), ctx.lineTo(x - d * k * 2, y), ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x + d, y + d, 12 * u, 0, TAU);
        ctx.fill();
      });
      break;
    }
  }
  ctx.restore();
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

export function bubbleGeom(el: Extract<El, { type: "bubble" }>, m: Measure) {
  const pad = el.size * 0.7;
  const maxW = el.w * 0.8;
  const L = layoutText({ text: el.text, size: el.size, font: "body", weight: 600, w: maxW - pad * 2, lineHeight: 1.3 }, m);
  const timeW = el.time ? m(el.time, fontFor({ font: "body", weight: 600, size: el.size * 0.6 })) : 0;
  const textW = Math.max(...L.lines.map((l) => l.w), 0);
  const w = Math.min(maxW, Math.max(textW, timeW + el.size * 1.6) + pad * 2);
  const h = L.height + pad * 1.3 + (el.time ? el.size * 0.75 : 0);
  return { x: el.side === "right" ? el.x + el.w - w : el.x, w, h, pad, L };
}

export const PHONE_RATIO = 2.04;
export const TOAST_RATIO = 0.24;
export const PRODUCT_RATIO = 1.5;
export const marqueeHeight = (size: number) => size * 2.2;

export function boxOf(el: El, m: Measure): Box {
  switch (el.type) {
    case "clip":
      return { x: el.cx - el.size / 2, y: el.cy - el.size / 2, w: el.size, h: el.size };
    case "deco":
    case "rect":
    case "image":
    case "confetti":
    case "bars":
      return { x: el.x, y: el.y, w: el.w, h: el.h };
    case "phone":
      return { x: el.x, y: el.y, w: el.w, h: el.w * PHONE_RATIO };
    case "ui":
      return { x: el.x, y: el.y, w: el.w, h: el.w * UI_RATIO[el.kind] };
    case "toast":
      return { x: el.x, y: el.y, w: el.w, h: el.w * TOAST_RATIO };
    case "product":
      return { x: el.x, y: el.y, w: el.w, h: el.w * PRODUCT_RATIO };
    case "marquee":
      return { x: el.x, y: el.y, w: el.w, h: marqueeHeight(el.size) };
    case "bubble": {
      const g = bubbleGeom(el, m);
      return { x: g.x, y: el.y, w: g.w, h: g.h };
    }
    case "ring":
      return { x: el.cx - el.r, y: el.cy - el.r, w: el.r * 2, h: el.r * 2 };
    case "icon": {
      const s = el.bg ? el.size * (el.pad ?? 1.9) : el.size;
      return { x: el.cx - s / 2, y: el.cy - s / 2, w: s, h: s };
    }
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
  /** A turn around the vertical axis (radians), drawn with perspective */
  yaw: number;
}

function animState(motion: Motion | undefined, t: number, still: boolean, easing: Design["easing"], u: number): AnimState {
  const s: AnimState = { alpha: 1, dx: 0, dy: 0, scale: 1, rot: 0, reveal: 1, kind: motion?.enter ?? "none", yaw: 0 };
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
    case "words": s.reveal = raw; break;
    case "count": s.reveal = raw; s.alpha = clamp(raw * 4); break;
    case "grow": s.reveal = cubic(raw); s.alpha = clamp(raw * 4); break;
    case "fly": {
      const e = expo(raw);
      s.alpha = clamp(raw * 3);
      s.dx = (motion.from?.[0] ?? 0) * (1 - e);
      s.dy = (motion.from?.[1] ?? 0) * (1 - e);
      s.scale = 0.35 + 0.65 * e;
      break;
    }
  }
  // Idle loops ease in as the entrance finishes
  const live = t - at;
  switch (motion.loop) {
    case "float": s.dy += Math.sin((live / 3.2) * TAU) * 10 * u * raw; break;
    case "pulse": s.scale *= 1 + 0.035 * Math.sin((live / 1.4) * TAU) * raw; break;
    case "spin": s.rot += live * 22; break;
    case "sway": s.rot += Math.sin((live / 3) * TAU) * 4 * raw; break;
    case "tilt":
      // A slow turn left and right, like a phone held up to the camera
      s.yaw = Math.sin((live / 5) * TAU) * 0.2 * raw;
      s.dy += Math.sin((live / 3.4) * TAU) * 8 * u * raw;
      break;
  }
  return s;
}

/** "₦186,000" at 40% → "₦74,400" (for count-up numbers) */
export function countText(text: string, p: number): string {
  return text.replace(/\d[\d,]*/g, (n) => {
    const v = Math.round(Number(n.replace(/,/g, "")) * p);
    return n.includes(",") ? v.toLocaleString("en-US") : String(v);
  });
}

function drawText(ctx: Ctx, el: Extract<El, { type: "text" }>, m: Measure, reveal: number, typing: boolean, kind: Motion["enter"] = "none") {
  const L = layoutText(el, m);
  const font = fontFor(el);
  ctx.font = font;
  (ctx as unknown as { letterSpacing: string }).letterSpacing = `${el.tracking ?? 0}px`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  const total = L.lines.reduce((n, l) => n + l.toks.reduce((k, tk) => k + tk.text.length, 0), 0);
  let left = typing ? Math.floor(total * reveal) : Infinity;
  const nWords = L.lines.reduce((n, l) => n + l.toks.length, 0);
  let wi = 0;
  L.lines.forEach((line, i) => {
    let x = el.align === "center" ? el.x + (el.w - line.w) / 2 : el.align === "right" ? el.x + el.w - line.w : el.x;
    const y = el.y + i * L.lineH + L.lineH / 2;
    // Runs of starred words: a pill behind them and/or a gradient across them
    const runFill: (string | CanvasGradient | undefined)[] = [];
    if (el.accent && (el.accentBg || el.accentTo)) {
      let px = x;
      let start = -1;
      let x0 = 0;
      const flush = (end: number, x1: number) => {
        if (start < 0) return;
        const padX = el.size * 0.13;
        if (el.accentBg && reveal > 0) {
          ctx.fillStyle = el.accentBg;
          roundRect(ctx, x0 - padX, y - L.lineH * 0.47, x1 - x0 + padX * 2, L.lineH * 0.94, L.lineH * 0.47);
          ctx.fill();
        }
        if (el.accentTo) {
          const g = ctx.createLinearGradient(x0, 0, x1, 0);
          g.addColorStop(0, el.accent!);
          g.addColorStop(1, el.accentTo);
          for (let k = start; k < end; k++) runFill[k] = g;
        }
        start = -1;
      };
      line.toks.forEach((tk, n) => {
        if (n > 0 && !tk.glue) px += L.space;
        if (tk.accent && start < 0) {
          start = n;
          x0 = px;
        }
        if (!tk.accent) flush(n, px - (n > 0 && !tk.glue ? L.space : 0));
        px += tk.w;
      });
      flush(line.toks.length, px);
    }
    for (const [n, tk] of line.toks.entries()) {
      if (left <= 0) return;
      if (n > 0 && !tk.glue) x += L.space;
      const shown = kind === "count" && reveal < 1 ? countText(tk.text, cubic(reveal)) : tk.text.slice(0, left);
      left -= tk.text.length;
      ctx.fillStyle = tk.accent && el.accent ? runFill[n] ?? el.accent : el.color;
      if (kind === "words" && reveal < 1) {
        // Each word lands in turn: fades up and settles
        const p = clamp((reveal - (wi / Math.max(1, nWords)) * 0.7) / 0.3);
        if (p > 0) {
          ctx.save();
          ctx.globalAlpha *= p;
          ctx.fillText(shown, x, y + (1 - back(p)) * el.size * 0.45);
          ctx.restore();
        }
      } else ctx.fillText(shown, x, y);
      wi++;
      x += tk.w;
    }
  });
}

/** Perceived brightness 0–1 */
function luma(hex: string): number {
  const h = hex.replace("#", "");
  if (!/^[0-9a-f]{3,8}$/i.test(h)) return 0;
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h.slice(0, 6);
  const n = parseInt(full, 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}
/** Ink or white, whichever reads on `bg` */
export const onColor = (bg: string) => (luma(bg) > 0.6 ? "#09090B" : "#ffffff");

export function drawIcon(ctx: Ctx, name: string, cx: number, cy: number, size: number, color: string) {
  ctx.save();
  ctx.translate(cx - size / 2, cy - size / 2);
  ctx.scale(size / 24, size / 24);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke(iconPath2D(name));
  ctx.restore();
}

/** One line of text, shrunk with "…" to fit maxW. `y` is the middle of the line. */
export function label(ctx: Ctx, text: string, x: number, y: number, size: number, weight: 500 | 600 | 700 | 800, font: "display" | "body", color: string, align: "left" | "center" | "right" = "left", maxW = Infinity, tracking = 0) {
  ctx.font = fontFor({ font, weight, size });
  (ctx as unknown as { letterSpacing: string }).letterSpacing = `${tracking}px`;
  let s = text;
  if (ctx.measureText(s).width > maxW) {
    while (s.length > 1 && ctx.measureText(`${s}…`).width > maxW) s = s.slice(0, -1);
    s = `${s.trimEnd()}…`;
  }
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(s, x, y);
  (ctx as unknown as { letterSpacing: string }).letterSpacing = "0px";
}

const TILE_BG = ["#FDE2C4", "#D7F0E6", "#E5E1FB", "#FCE1E4", "#FEF3C7", "#DBEAFE"];
const TILE_INK = ["#B45309", "#047857", "#5B21B6", "#BE123C", "#A16207", "#1D4ED8"];

/** A product picture stand-in: a soft Ankara-style tile with a glyph */
function productTile(ctx: Ctx, x: number, y: number, w: number, h: number, n: number, icon: string, u: number) {
  const k = n % TILE_BG.length;
  ctx.fillStyle = TILE_BG[k];
  ctx.fillRect(x, y, w, h);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = TILE_INK[k];
  const s = Math.max(w, h) / 4;
  for (let yy = y - s; yy < y + h + s; yy += s)
    for (let xx = x - s; xx < x + w + s; xx += s) {
      ctx.beginPath();
      ctx.moveTo(xx, yy - s * 0.3), ctx.lineTo(xx + s * 0.3, yy), ctx.lineTo(xx, yy + s * 0.3), ctx.lineTo(xx - s * 0.3, yy), ctx.closePath();
      ctx.fill();
    }
  ctx.restore();
  drawIcon(ctx, icon, x + w / 2, y + h / 2, Math.min(w, h) * 0.42, TILE_INK[k]);
  void u;
}

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "") || "yourbrand";

const DEFAULT_ITEMS: PhoneItem[] = [
  { name: "Ankara wrap dress", price: "₦18,500" },
  { name: "Adire two-piece", price: "₦24,000" },
  { name: "Leather slides", price: "₦12,500" },
  { name: "Beaded clutch bag", price: "₦9,800" },
];
const DEFAULT_CHAT = [
  { from: "customer", text: "Good afternoon, how much is the Ankara dress?" },
  { from: "vendor", text: "Hi! Everything is on my store with prices 👇" },
  { from: "vendor", text: "adaezestyles.dukanigeria.com" },
  { from: "customer", text: "Ordered and paid. That was easy!" },
] as const;
const TILE_ICONS = ["shirt", "shirt", "bag", "bag"];

/**
 * A phone with a Duka screen, laid out on a 100-unit-wide grid so it scales
 * with any width. The data is illustrative: sample products and amounts.
 */
/** Seconds a flow screen takes to slide in, and how long before it the finger taps */
export const FLOW_SLIDE = 0.38;
export const FLOW_TAP_LEAD = 0.42;

function drawPhone(ctx: Ctx, el: PhoneEl, assets: Assets, u: number, m: Measure, t = 0, still = true) {
  const { x, y, w } = el;
  const h = w * PHONE_RATIO;
  const R = w * 0.15;
  if (el.frame === "titanium" || el.frame === "light") {
    // Side buttons, a brushed-metal rim, then the black bezel
    const metal = el.frame === "light" ? ["#FAFAFA", "#A1A1AA", "#E4E4E7", "#71717A"] : ["#E4E4E7", "#52525B", "#A1A1AA", "#27272A"];
    ctx.fillStyle = metal[3];
    [[0.2, 0.06], [0.29, 0.1], [0.42, 0.1]].forEach(([t, l]) => {
      roundRect(ctx, x - w * 0.012, y + h * t, w * 0.03, h * l, w * 0.01);
      ctx.fill();
    });
    roundRect(ctx, x + w - w * 0.018, y + h * 0.32, w * 0.03, h * 0.14, w * 0.01);
    ctx.fill();
    if (el.shadow !== false) softShadow(ctx, u, 1.4);
    const g = ctx.createLinearGradient(x, y, x + w, y + h * 0.4);
    g.addColorStop(0, metal[0]);
    g.addColorStop(0.35, metal[1]);
    g.addColorStop(0.65, metal[2]);
    g.addColorStop(1, metal[3]);
    ctx.fillStyle = g;
    roundRect(ctx, x, y, w, h, R);
    ctx.fill();
    shadow(ctx, false, u);
    ctx.fillStyle = "#050507";
    roundRect(ctx, x + w * 0.012, y + w * 0.012, w - w * 0.024, h - w * 0.024, R - w * 0.012);
    ctx.fill();
  } else if (el.frame !== "none") {
    if (el.shadow !== false) softShadow(ctx, u, 1.4);
    ctx.fillStyle = "#0b0b0f";
    roundRect(ctx, x, y, w, h, R);
    ctx.fill();
    shadow(ctx, false, u);
    ctx.strokeStyle = "#3F3F46";
    ctx.lineWidth = w * 0.006;
    ctx.stroke();
  }
  // "none": just the screen, for a phone that's already in a photo
  const b = el.frame === "none" ? 0 : w * 0.035;
  const sx = x + b, sy = y + b, sw = w - b * 2, sh = h - b * 2;
  const f = sw / 100;
  const X = (v: number) => sx + v * f;
  const Y = (v: number) => sy + v * f;
  const ink = "#09090B", muted = "#71717A", line = "#E4E4E7";

  ctx.save();
  roundRect(ctx, sx, sy, sw, sh, R - b);
  ctx.clip();

  const store = el.store?.trim() || "Adaeze Styles";
  const items = (el.items?.length ? el.items : DEFAULT_ITEMS).slice(0, 4);
  const rr = (vx: number, vy: number, vw: number, vh: number, r: number, fill: string, stroke?: string) => {
    roundRect(ctx, X(vx), Y(vy), vw * f, vh * f, r * f);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 0.4 * f;
      ctx.stroke();
    }
  };
  const tx = (s: string, vx: number, vy: number, size: number, weight: 500 | 600 | 700 | 800, color: string, align: "left" | "center" | "right" = "left", maxW = 200, font: "display" | "body" = "body") =>
    label(ctx, s, X(vx), Y(vy), size * f, weight, font, color, align, maxW * f);
  const ic = (name: string, vx: number, vy: number, size: number, color: string) => drawIcon(ctx, name, X(vx), Y(vy), size * f, color);
  const tile = (i: number, vx: number, vy: number, vw: number, vh: number) => {
    const src = items[i]?.img;
    const img = src ? assets.get(src) : undefined;
    ctx.save();
    roundRect(ctx, X(vx), Y(vy), vw * f, vh * f, 3 * f);
    ctx.clip();
    if (img) cover(ctx, img, X(vx), Y(vy), vw * f, vh * f, src);
    else productTile(ctx, X(vx), Y(vy), vw * f, vh * f, i, TILE_ICONS[i % 4], u);
    ctx.restore();
  };
  const sumItems = () => {
    const total = items.slice(0, 2).reduce((s, it) => s + Number(it.price.replace(/[^\d]/g, "") || 0), 0);
    return `₦${total.toLocaleString("en-US")}`;
  };

  // One screen's contents (a flow draws two while they slide)
  const paint = (screen: PhoneScreen) => {
  ctx.fillStyle = screen === "chat" ? "#ECE5DD" : screen === "store" || screen === "product" || screen === "paid" || screen === "grid" || screen === "track" || screen === "add" ? "#ffffff" : "#F7F7F8";
  ctx.fillRect(sx, sy, sw, sh);
  // Status bar
  const onHeader = screen === "chat";
  tx("9:41", 9, 5.2, 3.6, 700, onHeader ? "#ffffff" : ink);
  rr(82, 3.4, 8, 3.6, 1.2, onHeader ? "#ffffff" : ink);

  switch (screen) {
    case "store": {
      ctx.beginPath();
      ctx.arc(X(10), Y(19), 6 * f, 0, TAU);
      ctx.fillStyle = el.accent;
      ctx.fill();
      tx(store.charAt(0).toUpperCase(), 10, 19.3, 6, 800, onColor(el.accent), "center", 20, "display");
      tx(store, 19, 16.5, 4.6, 800, ink, "left", 62, "display");
      tx(`${slugify(store)}.dukanigeria.com`, 19, 22.5, 3.1, 600, muted, "left", 62);
      ic("cart", 90, 19, 6, ink);
      rr(5, 29, 90, 9, 4.5, "#F4F4F5");
      ic("search", 11, 33.5, 4, muted);
      tx("Search products", 16, 33.5, 3.3, 600, muted);
      // Banner
      roundRect(ctx, X(5), Y(42), 90 * f, 28 * f, 4 * f);
      ctx.fillStyle = paintStyle(ctx, { from: el.accent, to: "#09090B", angle: 20 }, X(5), Y(42), 90 * f, 28 * f);
      ctx.fill();
      tx("New collection", 10, 51, 5.4, 800, "#ffffff", "left", 60, "display");
      tx("Fresh styles every week", 10, 57.5, 3.2, 600, "rgba(255,255,255,0.85)", "left", 60);
      rr(10, 61.5, 20, 5.6, 2.8, "#ffffff");
      tx("Shop now", 20, 64.4, 2.7, 800, ink, "center");
      ic("bag", 82, 56, 14, "rgba(255,255,255,0.55)");
      // Chips
      let cx = 5;
      ["All", "New in", "Dresses", "Bags"].forEach((c, i) => {
        ctx.font = fontFor({ font: "body", weight: 700, size: 3.2 * f });
        const cw = ctx.measureText(c).width / f + 6;
        rr(cx, 74, cw, 7, 3.5, i === 0 ? ink : "#F4F4F5");
        tx(c, cx + cw / 2, 77.6, 3.2, 700, i === 0 ? "#ffffff" : ink, "center");
        cx += cw + 2.2;
      });
      // Products
      items.forEach((it, i) => {
        const vx = 5 + (i % 2) * 46.5, vy = 86 + Math.floor(i / 2) * 58;
        tile(i, vx, vy, 43.5, 40);
        ctx.beginPath();
        ctx.arc(X(vx + 38.5), Y(vy + 5), 3.2 * f, 0, TAU);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ic("heart", vx + 38.5, vy + 5.1, 3.4, ink);
        tx(it.name, vx + 0.5, vy + 45, 3.3, 700, muted, "left", 43);
        tx(it.price, vx + 0.5, vy + 51, 4.2, 800, ink, "left", 43, "display");
      });
      rr(5, sh / f - 20, 90, 12, 6, ink);
      ic("bag", 13, sh / f - 14, 4.5, "#ffffff");
      tx("View cart · 2 items", 19, sh / f - 14, 3.5, 800, "#ffffff", "left", 45);
      tx(sumItems(), 91, sh / f - 14, 3.8, 800, el.accent, "right", 30, "display");
      break;
    }
    case "checkout": {
      tx("Checkout", 6, 17, 6, 800, ink, "left", 60, "display");
      ic("lock", 80, 17, 3.6, "#15803D");
      tx("Secure", 84, 17, 3.1, 700, "#15803D");
      items.slice(0, 2).forEach((it, i) => {
        const vy = 25 + i * 22;
        rr(5, vy, 90, 19, 3.5, "#ffffff", line);
        tile(i, 8, vy + 2.5, 14, 14);
        tx(it.name, 26, vy + 7, 3.6, 700, ink, "left", 45);
        tx("Qty 1", 26, vy + 12.5, 3, 600, muted);
        tx(it.price, 91, vy + 9.5, 3.8, 800, ink, "right", 30, "display");
      });
      const total = sumItems();
      [["Subtotal", total], ["Delivery", "Set by seller"]].forEach(([k, v], i) => {
        tx(k, 6, 75 + i * 7, 3.3, 600, muted);
        tx(v, 94, 75 + i * 7, 3.3, 700, ink, "right");
      });
      ctx.fillStyle = line;
      ctx.fillRect(X(6), Y(86.5), 88 * f, 0.4 * f);
      tx("Total", 6, 92, 4.4, 800, ink);
      tx(total, 94, 92, 5.2, 800, ink, "right", 40, "display");
      tx("PAY WITH", 6, 102, 2.9, 800, muted, "left", 60);
      const opts: [string, string][] = [["card", "Card"], ["bank", "Bank transfer"], ["phone", "USSD"], ["truck", "Pay on delivery"]];
      opts.forEach(([icon, name], i) => {
        const vy = 106 + i * 15;
        const on = i === 0;
        rr(5, vy, 90, 12.5, 3.5, on ? withAlpha(el.accent.startsWith("#") ? el.accent : "#F6921E", 0.1) : "#ffffff", on ? el.accent : line);
        ic(icon, 12, vy + 6.25, 4.4, ink);
        tx(name, 18, vy + 6.25, 3.5, 700, ink);
        ctx.beginPath();
        ctx.arc(X(88), Y(vy + 6.25), 2.4 * f, 0, TAU);
        ctx.strokeStyle = on ? el.accent : "#A1A1AA";
        ctx.lineWidth = 0.6 * f;
        ctx.stroke();
        if (on) {
          ctx.beginPath();
          ctx.arc(X(88), Y(vy + 6.25), 1.3 * f, 0, TAU);
          ctx.fillStyle = el.accent;
          ctx.fill();
        }
      });
      rr(5, 172, 90, 13, 6.5, el.accent);
      tx(`Pay ${total}`, 50, 178.5, 4.2, 800, onColor(el.accent), "center", 80, "display");
      ic("lock", 30.5, 192, 3, muted);
      tx("Duka Pay · secured by Paystack", 33.5, 192, 2.9, 600, muted, "left", 64);
      break;
    }
    case "orders": {
      tx("Good morning, Ada", 6, 16, 4.8, 800, ink, "left", 70, "display");
      tx(`${store} · today`, 6, 22, 3.1, 600, muted, "left", 70);
      ic("bell", 90, 17, 5, ink);
      roundRect(ctx, X(5), Y(28), 90 * f, 46 * f, 5 * f);
      ctx.fillStyle = paintStyle(ctx, { from: "#18181B", to: "#09090B", angle: 135 }, X(5), Y(28), 90 * f, 46 * f);
      ctx.fill();
      tx("Today's sales", 10, 36, 3.2, 600, "rgba(255,255,255,0.65)");
      tx("₦186,500", 10, 45, 8, 800, "#ffffff", "left", 48, "display");
      rr(10, 52, 22, 6.5, 3.25, el.accent);
      tx("12 orders", 21, 55.3, 2.8, 800, onColor(el.accent), "center");
      [0.35, 0.5, 0.42, 0.7, 0.55, 0.85, 1].forEach((v, i) => {
        const bh = v * 30;
        rr(56 + i * 5.2, 68 - bh, 3.6, bh, 1.5, i === 6 ? el.accent : "rgba(255,255,255,0.22)");
      });
      [["Orders", "12", "bag"], ["Visitors", "348", "users"]].forEach(([k, v, icon], i) => {
        const vx = 5 + i * 46.5;
        rr(vx, 79, 43.5, 21, 4, "#ffffff", line);
        ic(icon, vx + 6.5, 85, 3.8, muted);
        tx(k, vx + 10.5, 85, 3, 600, muted);
        tx(v, vx + 4.5, 94, 5.4, 800, ink, "left", 35, "display");
      });
      tx("Recent orders", 6, 108, 4.2, 800, ink, "left", 60, "display");
      const rows: [string, string, string, string, string][] = [
        ["Tolu A.", items[0]?.name ?? "Order", items[0]?.price ?? "", "Paid", "#15803D"],
        ["Chinedu O.", items[1]?.name ?? "Order", items[1]?.price ?? "", "Shipped", "#1D4ED8"],
        ["Aisha B.", items[2]?.name ?? "Order", items[2]?.price ?? "", "New", "#B45309"],
        ["Efe M.", items[3]?.name ?? "Order", items[3]?.price ?? "", "Delivered", "#15803D"],
      ];
      rows.forEach(([who, what, amt, st, c], i) => {
        const vy = 114 + i * 19;
        rr(5, vy, 90, 16.5, 3.5, "#ffffff", line);
        ctx.beginPath();
        ctx.arc(X(12), Y(vy + 8.25), 4.2 * f, 0, TAU);
        ctx.fillStyle = TILE_BG[i];
        ctx.fill();
        tx(who.charAt(0), 12, vy + 8.4, 3.6, 800, TILE_INK[i], "center");
        tx(who, 19, vy + 5.6, 3.3, 800, ink, "left", 36);
        tx(what, 19, vy + 11, 2.8, 600, muted, "left", 36);
        tx(amt, 91, vy + 5.6, 3.4, 800, ink, "right", 30, "display");
        ctx.font = fontFor({ font: "body", weight: 800, size: 2.6 * f });
        const pw = ctx.measureText(st).width / f + 4;
        rr(91 - pw, vy + 8.8, pw, 5, 2.5, withAlpha(c, 0.12));
        tx(st, 91 - pw / 2, vy + 11.4, 2.6, 800, c, "center");
      });
      break;
    }
    case "product": {
      const it = items[0];
      const src = it?.img;
      const img = src ? assets.get(src) : undefined;
      rr(4, 12, 92, 92, 6, "#F4F4F5");
      if (img) {
        ctx.save();
        roundRect(ctx, X(4), Y(12), 92 * f, 92 * f, 6 * f);
        ctx.clip();
        cover(ctx, img, X(4), Y(12), 92 * f, 92 * f, src);
        ctx.restore();
      } else productTile(ctx, X(4), Y(12), 92 * f, 92 * f, 0, TILE_ICONS[0], u);
      [[11, "x"], [89, "heart"]].forEach(([vx, icon]) => {
        ctx.beginPath();
        ctx.arc(X(vx as number), Y(19), 4.6 * f, 0, TAU);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ic(icon as string, vx as number, 19, 4, ink);
      });
      [0, 1, 2, 3].forEach((i) => rr(41 + i * 5, 99, i === 0 ? 6 : 2.4, 2.4, 1.2, i === 0 ? ink : "#D4D4D8"));
      tx(store.toUpperCase(), 6, 112, 2.9, 800, muted, "left", 80);
      tx(it?.name ?? "Product", 6, 119, 5.4, 800, ink, "left", 88, "display");
      tx(it?.price ?? "₦0", 6, 127, 6, 800, el.accent, "left", 60, "display");
      tx("Colour", 6, 136, 3.1, 700, muted);
      ["#09090B", "#B45309", "#E4E4E7", el.accent].forEach((c, i) => {
        ctx.beginPath();
        ctx.arc(X(9 + i * 9), Y(142.5), 3 * f, 0, TAU);
        ctx.fillStyle = c;
        ctx.fill();
        if (i === 0) {
          ctx.beginPath();
          ctx.arc(X(9), Y(142.5), 4.3 * f, 0, TAU);
          ctx.strokeStyle = ink;
          ctx.lineWidth = 0.5 * f;
          ctx.stroke();
        }
      });
      tx("Size", 52, 136, 3.1, 700, muted);
      ["S", "M", "L"].forEach((z, i) => {
        rr(52 + i * 10, 139, 8, 7, 2, i === 1 ? ink : "#F4F4F5");
        tx(z, 56 + i * 10, 142.6, 3, 800, i === 1 ? "#ffffff" : ink, "center");
      });
      [88, 76, 60].forEach((lw, i) => rr(6, 152 + i * 5, lw, 2, 1, "#EDEDEF"));
      rr(5, sh / f - 22, 16, 13, 5, "#F4F4F5");
      ic("cart", 13, sh / f - 15.5, 5, ink);
      rr(24, sh / f - 22, 71, 13, 6.5, el.accent);
      tx("Add to cart", 59.5, sh / f - 15.5, 4, 800, onColor(el.accent), "center", 60, "display");
      break;
    }
    case "paid": {
      const total = el.total ?? sumItems();
      ctx.beginPath();
      ctx.arc(X(50), Y(42), 16 * f, 0, TAU);
      ctx.fillStyle = withAlpha("#16A34A", 0.12);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(X(50), Y(42), 10.5 * f, 0, TAU);
      ctx.fillStyle = "#16A34A";
      ctx.fill();
      ic("check", 50, 42, 10, "#ffffff");
      tx("Payment successful", 50, 67, 5.4, 800, ink, "center", 90, "display");
      tx(`Thank you for shopping with ${store}`, 50, 74, 3.1, 600, muted, "center", 86);
      tx(total, 50, 86, 10, 800, ink, "center", 90, "display");
      rr(5, 98, 90, 52, 4, "#FAFAFA", line);
      const rows: [string, string][] = [["Order", "#1042"], ["Paid with", "Duka Pay"], ["Items", `${Math.min(2, items.length)}`], ["Ship to", "Ikeja, Lagos"]];
      rows.forEach(([k, v], i) => {
        tx(k, 10, 106 + i * 11.5, 3.3, 600, muted);
        tx(v, 90, 106 + i * 11.5, 3.4, 800, ink, "right", 50);
      });
      rr(5, 158, 90, 12, 6, el.accent);
      tx("Track my order", 50, 164, 3.8, 800, onColor(el.accent), "center", 80, "display");
      rr(5, 174, 90, 12, 6, "#ffffff", line);
      tx("Download receipt", 50, 180, 3.6, 700, ink, "center", 80);
      break;
    }
    case "grid": {
      tx(`Hi there 👋`, 6, 15, 3.4, 600, muted, "left", 60);
      tx(store, 6, 21, 5.4, 800, ink, "left", 70, "display");
      ctx.beginPath();
      ctx.arc(X(89), Y(18), 5.5 * f, 0, TAU);
      ctx.fillStyle = "#F4F4F5";
      ctx.fill();
      ic("cart", 89, 18, 4.6, ink);
      ctx.beginPath();
      ctx.arc(X(92.5), Y(14.2), 2.3 * f, 0, TAU);
      ctx.fillStyle = el.accent;
      ctx.fill();
      tx("2", 92.5, 14.3, 2.6, 800, onColor(el.accent), "center");
      rr(5, 29, 74, 10, 5, "#F4F4F5");
      ic("search", 11, 34, 4, muted);
      tx("Search products", 16, 34, 3.2, 600, muted);
      rr(82, 29, 13, 10, 4, el.accent);
      ic("sparkles", 88.5, 34, 4.4, onColor(el.accent));
      let gx = 5;
      ["All", "New in", "Popular", "Sale"].forEach((c, i) => {
        ctx.font = fontFor({ font: "body", weight: 700, size: 3.1 * f });
        const cw = ctx.measureText(c).width / f + 7;
        rr(gx, 44, cw, 7.4, 3.7, i === 0 ? el.accent : "#ffffff", i === 0 ? undefined : line);
        tx(c, gx + cw / 2, 47.8, 3.1, 700, i === 0 ? onColor(el.accent) : ink, "center");
        gx += cw + 2.2;
      });
      items.forEach((it, i) => {
        const vx = 5 + (i % 2) * 46.5, vy = 56 + Math.floor(i / 2) * 64;
        rr(vx, vy, 43.5, 60, 4, "#ffffff", line);
        tile(i, vx + 2, vy + 2, 39.5, 36);
        ctx.beginPath();
        ctx.arc(X(vx + 36.5), Y(vy + 7), 3 * f, 0, TAU);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ic("heart", vx + 36.5, vy + 7.1, 3.2, i === 1 ? "#E11D48" : ink);
        tx(it.name, vx + 3, vy + 44, 3.1, 700, ink, "left", 38);
        tx(it.price, vx + 3, vy + 51.5, 4, 800, ink, "left", 28, "display");
        rr(vx + 33, vy + 47.5, 8, 8, 2.6, el.accent);
        tx("+", vx + 37, vy + 51.3, 5, 800, onColor(el.accent), "center");
      });
      // Bottom navigation
      rr(5, sh / f - 19, 90, 13, 6.5, ink);
      ["home", "search", "cart", "heart", "users"].forEach((n, i) => {
        const cx = 15 + i * 17.5;
        if (i === 0) {
          ctx.beginPath();
          ctx.arc(X(cx), Y(sh / f - 12.5), 4.6 * f, 0, TAU);
          ctx.fillStyle = el.accent;
          ctx.fill();
        }
        ic(n, cx, sh / f - 12.5, 4, i === 0 ? onColor(el.accent) : "#ffffff");
      });
      break;
    }
    case "cart": {
      ic("x", 9, 17, 3.6, ink);
      tx("My cart", 50, 17, 5, 800, ink, "center", 60, "display");
      tx(`${Math.min(3, items.length)} items`, 94, 17, 3, 700, muted, "right", 20);
      items.slice(0, 3).forEach((it, i) => {
        const vy = 26 + i * 24;
        rr(5, vy, 90, 21, 4, "#ffffff", line);
        tile(i, 7.5, vy + 2.5, 16, 16);
        tx(it.name, 27, vy + 6.5, 3.4, 800, ink, "left", 40);
        tx(store, 27, vy + 11.5, 2.7, 600, muted, "left", 40);
        tx(it.price, 27, vy + 16.5, 3.8, 800, el.accent, "left", 34, "display");
        rr(68, vy + 12.5, 24, 7, 3.5, "#F4F4F5");
        tx("−", 72.5, vy + 16, 3.6, 800, ink, "center");
        tx(i === 0 ? "2" : "1", 80, vy + 16, 3.2, 800, ink, "center");
        tx("+", 87.5, vy + 16, 3.6, 800, ink, "center");
        ic("x", 90, vy + 5.5, 2.6, muted);
      });
      rr(5, 100, 90, 11, 5.5, "#FAFAFA", line);
      ic("tag", 11, 105.5, 3.6, el.accent);
      tx("Discount code", 16, 105.5, 3.2, 600, muted);
      tx("Apply", 90, 105.5, 3.2, 800, el.accent, "right");
      const nums = items.slice(0, 3).map((it, i) => Number(it.price.replace(/[^\d]/g, "") || 0) * (i === 0 ? 2 : 1));
      const sub = nums.reduce((a, b) => a + b, 0);
      const naira = (n: number) => `₦${n.toLocaleString("en-US")}`;
      [["Subtotal", naira(sub)], ["Delivery", "Set by seller"]].forEach(([k, v], i) => {
        tx(k, 6, 120 + i * 7.5, 3.3, 600, muted);
        tx(v, 94, 120 + i * 7.5, 3.4, 700, ink, "right", 50);
      });
      ctx.fillStyle = line;
      ctx.fillRect(X(6), Y(133), 88 * f, 0.4 * f);
      tx("Total", 6, 139, 4.4, 800, ink);
      tx(naira(sub), 94, 139, 5.4, 800, ink, "right", 50, "display");
      rr(5, 150, 90, 13, 6.5, el.accent);
      tx("Checkout", 50, 156.5, 4.2, 800, onColor(el.accent), "center", 60, "display");
      ic("lock", 31, 170, 3, muted);
      tx("Secure checkout with Duka Pay", 34, 170, 2.9, 600, muted, "left", 64);
      break;
    }
    case "add": {
      // The vendor's side: adding a product in the Duka Vendors app
      const it = items[0];
      ic("x", 9, 17, 3.6, ink);
      tx("Add product", 50, 17, 5, 800, ink, "center", 60, "display");
      tx("Save", 93, 17, 3.4, 800, el.accent, "right", 14);
      tile(0, 5, 25, 42, 42);
      rr(52, 25, 20, 20, 4, "#FAFAFA", line);
      ic("sparkles", 62, 33, 5, muted);
      tx("+ Photo", 62, 41, 2.8, 700, muted, "center", 18);
      rr(75, 25, 20, 20, 4, "#FAFAFA", line);
      ic("phone", 85, 33, 5, muted);
      tx("Camera", 85, 41, 2.8, 700, muted, "center", 18);
      tx("AI suggested a category", 52, 52, 2.6, 700, el.accent, "left", 44);
      const field = (lab: string, val: string, vy: number, w = 90, vx = 5) => {
        tx(lab, vx + 1, vy, 2.8, 700, muted, "left", w);
        rr(vx, vy + 2.5, w, 9.5, 3, "#FAFAFA", line);
        tx(val, vx + 3, vy + 7.3, 3.4, 700, ink, "left", w - 6);
      };
      field("Product name", it?.name ?? "New product", 72);
      field("Price", it?.price ?? "₦0", 88, 43);
      field("Stock", "12 in stock", 88, 43, 52);
      tx("Category", 6, 104, 2.8, 700, muted, "left", 40);
      let gx = 5;
      ["New in", "Best sellers", "Sale"].forEach((c, i) => {
        ctx.font = fontFor({ font: "body", weight: 700, size: 3 * f });
        const cw = ctx.measureText(c).width / f + 7;
        rr(gx, 107, cw, 7.4, 3.7, i === 0 ? el.accent : "#ffffff", i === 0 ? undefined : line);
        tx(c, gx + cw / 2, 110.8, 3, 700, i === 0 ? onColor(el.accent) : ink, "center");
        gx += cw + 2;
      });
      [["Pay on delivery", true], ["Low-stock alert", true], ["Show on Duka Discover", true]].forEach(([k, on], i) => {
        const vy = 124 + i * 10;
        tx(k as string, 6, vy, 3.2, 700, ink, "left", 60);
        rr(82, vy - 3, 12, 6.4, 3.2, on ? el.accent : "#E4E4E7");
        ctx.beginPath();
        ctx.arc(X(on ? 90.8 : 85.2), Y(vy + 0.2), 2.4 * f, 0, TAU);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
      });
      rr(5, 156, 90, 13, 6.5, el.accent);
      tx("Publish product", 50, 162.5, 4.2, 800, onColor(el.accent), "center", 60, "display");
      break;
    }
    case "track": {
      ic("x", 9, 17, 3.6, ink);
      tx("Order #1042", 50, 17, 5, 800, ink, "center", 60, "display");
      const it = items[0];
      rr(5, 26, 90, 22, 4, "#FAFAFA", line);
      tile(0, 8, 29, 16, 16);
      tx(it?.name ?? "Order", 28, 33, 3.6, 800, ink, "left", 50);
      tx(`From ${store}`, 28, 38.5, 2.9, 600, muted, "left", 50);
      tx(it?.price ?? "", 28, 44, 3.8, 800, el.accent, "left", 40, "display");
      tx("ORDER STATUS", 6, 57, 2.9, 800, muted, "left", 60);
      const steps: [string, string, string][] = [["Order placed", "Paid with Duka Pay", "check"], ["Confirmed", "The seller accepted your order", "check"], ["Packed", "Your items are ready", "box"], ["Out for delivery", "On its way to you", "truck"], ["Delivered", "Enjoy!", "home"]];
      const done = 4;
      steps.forEach(([t, d, icon], i) => {
        const vy = 65 + i * 17;
        if (i < steps.length - 1) {
          ctx.fillStyle = i < done - 1 ? el.accent : "#E4E4E7";
          ctx.fillRect(X(11.6), Y(vy + 4), 0.8 * f, 13 * f);
        }
        ctx.beginPath();
        ctx.arc(X(12), Y(vy), 4.2 * f, 0, TAU);
        ctx.fillStyle = i < done ? el.accent : "#F4F4F5";
        ctx.fill();
        ic(icon, 12, vy, 3.6, i < done ? onColor(el.accent) : muted);
        tx(t, 20, vy - 2, 3.5, 800, i < done ? ink : muted, "left", 56);
        tx(d, 20, vy + 3.2, 2.8, 600, muted, "left", 60);
        if (i === done - 1) {
          rr(76, vy - 3.5, 18, 7, 3.5, withAlpha(el.accent.startsWith("#") ? el.accent : "#F6921E", 0.14));
          tx("Now", 85, vy, 3, 800, el.accent, "center");
        }
      });
      rr(5, 152, 90, 20, 4, "#ffffff", line);
      ctx.beginPath();
      ctx.arc(X(14), Y(162), 5.4 * f, 0, TAU);
      ctx.fillStyle = TILE_BG[1];
      ctx.fill();
      tx("E", 14, 162.2, 4.4, 800, TILE_INK[1], "center");
      tx("Emeka", 23, 159.5, 3.6, 800, ink, "left", 40);
      tx("Delivery rider", 23, 165, 2.9, 600, muted, "left", 40);
      [["phone", 74], ["chat", 86]].forEach(([n, vx]) => {
        ctx.beginPath();
        ctx.arc(X(vx as number), Y(162), 4.8 * f, 0, TAU);
        ctx.fillStyle = n === "phone" ? el.accent : "#F4F4F5";
        ctx.fill();
        ic(n as string, vx as number, 162, 3.8, n === "phone" ? onColor(el.accent) : ink);
      });
      break;
    }
    case "chat": {
      ctx.fillStyle = "#075E54";
      ctx.fillRect(sx, sy, sw, 27 * f);
      tx("9:41", 9, 5.2, 3.6, 700, "#ffffff");
      ic("x", 7, 18, 3.4, "#ffffff");
      ctx.beginPath();
      ctx.arc(X(17), Y(18), 5 * f, 0, TAU);
      ctx.fillStyle = el.accent;
      ctx.fill();
      tx(store.charAt(0).toUpperCase(), 17, 18.3, 4.6, 800, onColor(el.accent), "center", 10, "display");
      tx(store, 25, 15.8, 4, 800, "#ffffff", "left", 55);
      tx("online", 25, 21, 2.9, 600, "rgba(255,255,255,0.75)");
      let vy = 34;
      for (const msg of (el.chat?.length ? el.chat : DEFAULT_CHAT).slice(0, 7)) {
        const bub = { type: "bubble" as const, x: X(4), y: Y(vy), w: 92 * f, text: msg.text, side: msg.from === "vendor" ? ("right" as const) : ("left" as const), size: 3.4 * f, bg: msg.from === "vendor" ? "#DCF8C6" : "#ffffff", color: ink };
        const g = bubbleGeom(bub, m);
        if (Y(vy) + g.h > sy + sh - 22 * f) break;
        const r = bub.size * 0.7;
        roundRect(ctx, g.x, bub.y, g.w, g.h, bub.side === "right" ? [r, f, r, r] : [f, r, r, r]);
        ctx.fillStyle = bub.bg;
        ctx.fill();
        drawText(ctx, { type: "text", x: g.x + g.pad, y: bub.y + g.pad * 0.65, w: g.w - g.pad * 2, text: msg.text, size: bub.size, font: "body", weight: 600, color: ink, lineHeight: 1.3 }, m, 1, false);
        vy += g.h / f + 3;
      }
      rr(4, sh / f - 17, 76, 11, 5.5, "#ffffff");
      tx("Message", 10, sh / f - 11.5, 3.3, 600, muted);
      ctx.beginPath();
      ctx.arc(X(89), Y(sh / f - 11.5), 5.5 * f, 0, TAU);
      ctx.fillStyle = "#128C7E";
      ctx.fill();
      ic("send", 89, sh / f - 11.5, 4.4, "#ffffff");
      break;
    }
  }
  // Home indicator
  rr(35, sh / f - 3.2, 30, 1.2, 0.6, screen === "chat" ? "#00000055" : "#09090B66");
  };

  const steps = !still && el.flow?.length ? el.flow : null;
  if (!steps) paint(el.screen);
  else {
    // The newest step that has started; it slides in over the one before
    let i = 0;
    steps.forEach((st, k) => {
      if (t >= st.at) i = k;
    });
    const p = i > 0 ? clamp((t - steps[i].at) / FLOW_SLIDE) : 1;
    if (p >= 1) paint(steps[i].screen);
    else {
      const e = cubic(p);
      ctx.save();
      ctx.translate(-sw * 0.3 * e, 0);
      paint(steps[i - 1].screen);
      ctx.restore();
      ctx.fillStyle = `rgba(0,0,0,${(0.2 * e).toFixed(3)})`;
      ctx.fillRect(sx, sy, sw, sh);
      ctx.save();
      ctx.translate(sw * (1 - e), 0);
      ctx.shadowColor = "rgba(0,0,0,0.25)";
      ctx.shadowBlur = 6 * f;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(sx, sy, sw, sh);
      ctx.shadowColor = "transparent";
      paint(steps[i].screen);
      ctx.restore();
    }
    // A fingertip that presses, with a ripple, just before each step
    for (const st of steps) {
      if (!st.tap) continue;
      const d = t - (st.at - FLOW_TAP_LEAD);
      if (d < -0.3 || d > 0.65) continue;
      const tx0 = X(st.tap[0]);
      const ty0 = Y(st.tap[1] < 0 ? sh / f + st.tap[1] : st.tap[1]);
      if (d >= 0) {
        const q = clamp(d / 0.5);
        ctx.beginPath();
        ctx.arc(tx0, ty0, (5 + 16 * cubic(q)) * f, 0, TAU);
        ctx.fillStyle = withAlpha(el.accent.startsWith("#") ? el.accent : "#F6921E", 0.35 * (1 - q));
        ctx.fill();
      }
      const a = clamp((d + 0.3) / 0.2) * (1 - clamp((d - 0.3) / 0.3));
      const r = 6.5 * f * (d >= 0 && d < 0.18 ? 0.82 : 1);
      ctx.save();
      ctx.globalAlpha *= a;
      ctx.shadowColor = "rgba(0,0,0,0.3)";
      ctx.shadowBlur = 4 * f;
      ctx.beginPath();
      ctx.arc(tx0, ty0, r, 0, TAU);
      ctx.fillStyle = "rgba(255,255,255,0.72)";
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.lineWidth = 0.7 * f;
      ctx.strokeStyle = "rgba(9,9,11,0.35)";
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();
  // Dynamic island
  roundRect(ctx, x + w / 2 - w * 0.14, y + b + w * 0.02, w * 0.28, w * 0.075, w * 0.0375);
  ctx.fillStyle = "#0b0b0f";
  ctx.fill();
}

/* ───────────── decorations ───────────── */

/** Points around a star: n tips at ro, valleys at ri */
function starPath(ctx: Ctx, cx: number, cy: number, ro: number, ri: number, n: number, rot = -Math.PI / 2) {
  ctx.beginPath();
  for (let k = 0; k < n * 2; k++) {
    const a = rot + (k * Math.PI) / n;
    const r = k % 2 ? ri : ro;
    if (k) ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    else ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  ctx.closePath();
}

/** A wavy-edged circle (a seal) */
function sealPath(ctx: Ctx, cx: number, cy: number, r: number, waves = 22, depth = 0.06) {
  ctx.beginPath();
  for (let k = 0; k <= 180; k++) {
    const a = (k / 180) * TAU;
    const rr = r * (1 - depth + depth * Math.cos(a * waves));
    if (k) ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    else ctx.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  ctx.closePath();
}

function drawDeco(ctx: Ctx, el: DecoEl, u: number) {
  if (drawProDeco(ctx, el, u)) return;
  const { x, y, w, h, color } = el;
  const c2 = el.color2 ?? color;
  const r = rng(el.seed ?? 7);
  const cx = x + w / 2, cy = y + h / 2;
  const lw = el.line ?? Math.max(3 * u, Math.min(w, h) * 0.12);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  switch (el.kind) {
    case "blob": {
      const n = 7;
      const pts = Array.from({ length: n }, (_, k) => {
        const a = (k / n) * TAU + r() * 0.3;
        const k2 = 0.8 + r() * 0.2;
        return [cx + Math.cos(a) * (w / 2) * k2, cy + Math.sin(a) * (h / 2) * k2];
      });
      ctx.beginPath();
      const mid = (i: number) => [(pts[i][0] + pts[(i + 1) % n][0]) / 2, (pts[i][1] + pts[(i + 1) % n][1]) / 2];
      const s0 = mid(n - 1);
      ctx.moveTo(s0[0], s0[1]);
      for (let i = 0; i < n; i++) {
        const md = mid(i);
        ctx.quadraticCurveTo(pts[i][0], pts[i][1], md[0], md[1]);
      }
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      break;
    }
    case "rays": {
      const n = 18;
      const R = Math.max(w, h) / 2;
      ctx.fillStyle = color;
      for (let k = 0; k < n; k++) {
        const a0 = (k / n) * TAU, a1 = a0 + TAU / n / 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, R, a0, a1);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case "squiggle":
    case "zigzag": {
      const waves = Math.max(2, Math.round(w / (h * 1.6)));
      const amp = (h - lw) / 2;
      ctx.beginPath();
      for (let k = 0; k <= waves * 24; k++) {
        const p = k / (waves * 24);
        const ph = p * waves * TAU;
        const v = el.kind === "zigzag" ? (2 / Math.PI) * Math.asin(Math.sin(ph)) : Math.sin(ph);
        const px = x + lw / 2 + p * (w - lw), py = cy + v * amp;
        if (k) ctx.lineTo(px, py);
        else ctx.moveTo(px, py);
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = lw;
      ctx.stroke();
      break;
    }
    case "arrow": {
      const l = el.line ?? Math.max(4 * u, Math.min(w, h) * 0.06);
      ctx.strokeStyle = color;
      ctx.lineWidth = l;
      ctx.beginPath();
      ctx.moveTo(x + l, y + h - l);
      ctx.bezierCurveTo(x + w * 0.15, y + h * 0.2, x + w * 0.6, y + h * 0.95, x + w - l * 2, y + l * 2);
      ctx.stroke();
      // Head, pointing along the curve's end
      const ex = x + w - l * 2, ey = y + l * 2;
      const a = Math.atan2(ey - (y + h * 0.95), ex - (x + w * 0.6));
      const hs = Math.min(w, h) * 0.22;
      ctx.beginPath();
      ctx.moveTo(ex - Math.cos(a - 0.5) * hs, ey - Math.sin(a - 0.5) * hs);
      ctx.lineTo(ex, ey);
      ctx.lineTo(ex - Math.cos(a + 0.5) * hs, ey - Math.sin(a + 0.5) * hs);
      ctx.stroke();
      break;
    }
    case "sparkles":
    case "stars":
    case "plus": {
      const n = el.kind === "sparkles" ? 3 : 5;
      const base = Math.min(w, h);
      for (let k = 0; k < n; k++) {
        const s = base * (k === 0 ? 0.42 : 0.14 + r() * 0.16);
        const px = k === 0 ? x + w * 0.42 : x + s + r() * (w - s * 2);
        const py = k === 0 ? y + h * 0.55 : y + s + r() * (h - s * 2);
        ctx.fillStyle = k % 2 ? c2 : color;
        ctx.strokeStyle = k % 2 ? c2 : color;
        if (el.kind === "plus") {
          ctx.lineWidth = s * 0.3;
          ctx.beginPath();
          ctx.moveTo(px - s / 2, py);
          ctx.lineTo(px + s / 2, py);
          ctx.moveTo(px, py - s / 2);
          ctx.lineTo(px, py + s / 2);
          ctx.stroke();
        } else {
          starPath(ctx, px, py, s / 2, el.kind === "sparkles" ? s * 0.13 : s * 0.2, el.kind === "sparkles" ? 4 : 5);
          ctx.fill();
        }
      }
      break;
    }
    case "dots": {
      const d = el.line ?? 5 * u;
      const gap = d * 4.2;
      ctx.fillStyle = color;
      for (let py = y + d; py <= y + h - d; py += gap)
        for (let px = x + d; px <= x + w - d; px += gap) {
          ctx.beginPath();
          ctx.arc(px, py, d, 0, TAU);
          ctx.fill();
        }
      break;
    }
    case "halftone": {
      const R = Math.min(w, h) / 2;
      const gap = R / 7;
      ctx.fillStyle = color;
      for (let py = cy - R; py <= cy + R; py += gap)
        for (let px = cx - R; px <= cx + R; px += gap) {
          const d = Math.hypot(px - cx, py - cy) / R;
          if (d > 1) continue;
          ctx.beginPath();
          ctx.arc(px, py, gap * 0.42 * (1 - d * 0.8), 0, TAU);
          ctx.fill();
        }
      break;
    }
    case "rings": {
      const R = Math.min(w, h) / 2;
      ctx.strokeStyle = color;
      ctx.lineWidth = el.line ?? Math.max(2 * u, R * 0.035);
      for (const k of [1, 0.72, 0.44]) {
        ctx.beginPath();
        ctx.arc(cx, cy, R * k - ctx.lineWidth, 0, TAU);
        ctx.stroke();
      }
      break;
    }
    case "underline": {
      ctx.strokeStyle = color;
      ctx.lineWidth = el.line ?? h * 0.5;
      ctx.beginPath();
      ctx.moveTo(x + ctx.lineWidth / 2, y + h * 0.65);
      ctx.quadraticCurveTo(cx, y + h * 0.2, x + w - ctx.lineWidth / 2, y + h * 0.45);
      ctx.stroke();
      break;
    }
    case "wave": {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x, y + h * 0.35);
      const n = 3;
      for (let k = 0; k < n; k++) {
        const x0 = x + (w / n) * k, x1 = x0 + w / n;
        ctx.bezierCurveTo(x0 + (w / n) * 0.35, y, x1 - (w / n) * 0.35, y + h * 0.7, x1, y + h * 0.35);
      }
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x, y + h);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case "corners": {
      const L = Math.min(w, h) * 0.14;
      ctx.strokeStyle = color;
      ctx.lineWidth = el.line ?? 5 * u;
      ctx.lineCap = "square";
      ctx.beginPath();
      for (const [px, py, sx, sy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) {
        ctx.moveTo(px, py + sy * L);
        ctx.lineTo(px, py);
        ctx.lineTo(px + sx * L, py);
      }
      ctx.stroke();
      break;
    }
  }
}

/** How near the camera an element sits when it doesn't say (0 = the main plane) */
export function depthOf(el: El): number {
  if (el.depth !== undefined) return el.depth;
  if (el.type === "deco") return el.kind === "prop" ? 0.3 : el.kind === "blob" || el.kind === "rays" || el.kind === "halftone" ? -0.5 : -0.2;
  if (el.type === "phone") return 0.15;
  if (el.type === "ui" || el.type === "toast" || el.type === "badge") return 0.4;
  if (el.type === "confetti") return 0.6;
  return 0;
}

/** Soft focus for things far behind or right up close (videos only) */
const focusBlur = (depth: number, u: number) => (Math.abs(depth) >= 0.7 ? (Math.abs(depth) - 0.5) * 16 * u : 0);

function drawElement(ctx: Ctx, el: El, t: number, still: boolean, design: Design, assets: Assets, u: number) {
  const m = measurer(ctx);
  const a = animState(el.motion, t, still, design.easing, u);
  if (a.alpha <= 0.001 || a.scale <= 0.001) return;
  const b = boxOf(el, m);
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;

  ctx.save();
  ctx.globalAlpha *= a.alpha * (el.opacity ?? 1);
  const blur = still ? 0 : focusBlur(depthOf(el), u);
  if (blur > 0.5) ctx.filter = `blur(${blur.toFixed(1)}px)`;
  ctx.translate(cx + a.dx, cy + a.dy);
  ctx.rotate((((el.rotate ?? 0) + a.rot) * Math.PI) / 180);
  ctx.scale(a.scale, a.scale);
  // A turn in depth: narrower as it turns, the near edge taller (a perspective skew)
  if (a.yaw) ctx.transform(Math.cos(a.yaw), Math.sin(a.yaw) * 0.16, 0, 1, 0, 0);
  ctx.translate(-cx, -cy);
  if (a.kind === "wipe" && a.reveal < 1) {
    ctx.beginPath();
    ctx.rect(b.x - 4, b.y - 4, (b.w + 8) * a.reveal, b.h + 8);
    ctx.clip();
  }

  switch (el.type) {
    case "ui":
      drawUi(ctx, el, assets, u);
      break;
    case "clip":
      drawClip(ctx, el.name, b.x, b.y, el.size, el.colors, el.flip);
      break;
    case "deco":
      drawDeco(ctx, el, u);
      break;
    case "rect":
      if (el.hard) {
        ctx.fillStyle = el.hard.color;
        roundRect(ctx, el.x + el.hard.dx, el.y + el.hard.dy, el.w, el.h, el.radius ?? 0);
        ctx.fill();
      }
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
      drawText(ctx, el, m, a.reveal, a.kind === "type", a.kind);
      break;
    case "image": {
      const img = assets.get(el.src);
      const r = el.arch ? [el.w / 2, el.w / 2, el.radius ?? 0, el.radius ?? 0] : el.radius ?? 0;
      if (img && el.fit === "contain" && el.drop) {
        // Cut-outs and 3D stickers: the shadow follows the picture
        const k = Math.min(el.w / img.width, el.h / img.height);
        softShadow(ctx, u, 0.9);
        const ix = el.x + (el.w - img.width * k) / 2, iy = el.y + (el.h - img.height * k) / 2;
        ctx.drawImage(img, ix, iy, img.width * k, img.height * k);
        shadow(ctx, false, u);
        if (el.screen) {
          // Map a phone screen onto the photo's phone: an affine fit through three corners
          const P = (p: [number, number]) => [ix + p[0] * img.width * k, iy + p[1] * img.height * k] as const;
          const [tl, tr, bl] = [P(el.screen.tl), P(el.screen.tr), P(el.screen.bl)];
          const sw = Math.hypot(tr[0] - tl[0], tr[1] - tl[1]);
          const sh = sw * PHONE_RATIO;
          ctx.save();
          ctx.transform((tr[0] - tl[0]) / sw, (tr[1] - tl[1]) / sw, (bl[0] - tl[0]) / sh, (bl[1] - tl[1]) / sh, tl[0], tl[1]);
          roundRect(ctx, 0, 0, sw, sh, sw * 0.1);
          ctx.fillStyle = "#0b0b0f";
          ctx.fill();
          drawPhone(ctx, { ...el.screen.phone, type: "phone", x: sw * 0.02, y: sw * 0.02, w: sw * 0.96, frame: "none", shadow: false }, assets, u, m, t, still);
          ctx.restore();
        }
        break;
      }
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
      if (img && el.fit === "contain") {
        const k = Math.min(el.w / img.width, el.h / img.height);
        ctx.drawImage(img, el.x + (el.w - img.width * k) / 2, el.y + (el.h - img.height * k) / 2, img.width * k, img.height * k);
      } else if (img) cover(ctx, img, el.x, el.y, el.w, el.h, el.src);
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
      if (el.shape === "ribbon") {
        const tl = s.h * 0.42;
        ctx.beginPath();
        ctx.moveTo(b.x - tl, el.y);
        ctx.lineTo(b.x + s.w + tl, el.y);
        ctx.lineTo(b.x + s.w + tl * 0.45, el.y + s.h / 2);
        ctx.lineTo(b.x + s.w + tl, el.y + s.h);
        ctx.lineTo(b.x - tl, el.y + s.h);
        ctx.lineTo(b.x - tl * 0.55, el.y + s.h / 2);
        ctx.closePath();
      } else roundRect(ctx, b.x, el.y, s.w, s.h, el.shape === "square" ? s.h * 0.16 : s.h / 2);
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
      if (el.shape === "burst") starPath(ctx, el.cx, el.cy, el.r * 1.08, el.r * 0.9, 16);
      else if (el.shape === "seal") sealPath(ctx, el.cx, el.cy, el.r * 1.04);
      else {
        ctx.beginPath();
        ctx.arc(el.cx, el.cy, el.r, 0, TAU);
      }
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
    case "icon": {
      if (el.bg) {
        const s = el.size * (el.pad ?? 1.9);
        ctx.fillStyle = el.bg;
        if (el.shape === "square") roundRect(ctx, el.cx - s / 2, el.cy - s / 2, s, s, s * 0.28);
        else {
          ctx.beginPath();
          ctx.arc(el.cx, el.cy, s / 2, 0, TAU);
        }
        ctx.fill();
      }
      drawIcon(ctx, el.name, el.cx, el.cy, el.size, el.color);
      break;
    }
    case "phone":
      drawPhone(ctx, el, assets, u, m, t, still);
      if (a.yaw) {
        // Light glancing off the glass as it turns
        const R = el.w * 0.15;
        const h = el.w * PHONE_RATIO;
        const sweep = el.x + el.w * (0.5 + a.yaw * 3);
        ctx.save();
        roundRect(ctx, el.x, el.y, el.w, h, R);
        ctx.clip();
        const g = ctx.createLinearGradient(sweep - el.w * 0.5, el.y, sweep + el.w * 0.5, el.y + h * 0.35);
        g.addColorStop(0, "rgba(255,255,255,0)");
        g.addColorStop(0.5, `rgba(255,255,255,${(0.1 + Math.abs(a.yaw) * 0.6).toFixed(3)})`);
        g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = g;
        ctx.fillRect(el.x, el.y, el.w, h);
        ctx.restore();
      }
      break;
    case "toast": {
      const h = el.w * TOAST_RATIO;
      shadow(ctx, true, u * 0.6);
      ctx.fillStyle = el.dark ? "rgba(24,24,27,0.94)" : "rgba(255,255,255,0.97)";
      roundRect(ctx, el.x, el.y, el.w, h, h * 0.26);
      ctx.fill();
      shadow(ctx, false, u);
      const s = h * 0.6, ix = el.x + h * 0.2, iy = el.y + h * 0.2;
      ctx.fillStyle = el.accent;
      roundRect(ctx, ix, iy, s, s, s * 0.26);
      ctx.fill();
      drawIcon(ctx, el.icon, ix + s / 2, iy + s / 2, s * 0.55, onColor(el.accent));
      const tx = ix + s + h * 0.18, tw = el.x + el.w - tx - h * 0.2;
      const ink = el.dark ? "#ffffff" : "#09090B", muted = el.dark ? "#A1A1AA" : "#71717A";
      label(ctx, "DUKA", tx, el.y + h * 0.27, h * 0.12, 800, "body", muted, "left", tw * 0.6, h * 0.02);
      if (el.time) label(ctx, el.time, tx + tw, el.y + h * 0.27, h * 0.12, 600, "body", muted, "right");
      label(ctx, el.title, tx, el.y + h * 0.5, h * 0.18, 800, "body", ink, "left", tw);
      label(ctx, el.sub, tx, el.y + h * 0.74, h * 0.15, 500, "body", muted, "left", tw);
      break;
    }
    case "bubble": {
      const g = bubbleGeom(el, m);
      const r = el.size * 0.7;
      ctx.fillStyle = el.bg;
      shadow(ctx, true, u * 0.25);
      roundRect(ctx, g.x, el.y, g.w, g.h, el.side === "right" ? [r, 4 * u, r, r] : [4 * u, r, r, r]);
      ctx.fill();
      shadow(ctx, false, u);
      drawText(ctx, { type: "text", x: g.x + g.pad, y: el.y + g.pad * 0.65, w: g.w - g.pad * 2, text: el.text, size: el.size, font: "body", weight: 600, color: el.color, lineHeight: 1.3 }, m, 1, false);
      if (el.time) label(ctx, el.time, g.x + g.w - g.pad * 0.7, el.y + g.h - el.size * 0.55, el.size * 0.6, 600, "body", withAlpha(el.color.startsWith("#") ? el.color : "#000000", 0.55), "right");
      break;
    }
    case "bars": {
      const n = Math.max(1, el.values.length);
      const labelH = el.labels?.length ? Math.min(el.h * 0.14, 40 * u) : 0;
      const gap = (el.w / n) * 0.3;
      const bw = (el.w - gap * (n - 1)) / n;
      const max = Math.max(...el.values, 1);
      const area = el.h - labelH;
      el.values.forEach((v, i) => {
        const bx = el.x + i * (bw + gap);
        if (el.track) {
          ctx.fillStyle = el.track;
          roundRect(ctx, bx, el.y, bw, area, bw * 0.22);
          ctx.fill();
        }
        const bh = Math.max(bw * 0.3, (v / max) * area) * a.reveal;
        ctx.fillStyle = i === el.highlight && el.hi ? el.hi : el.color;
        roundRect(ctx, bx, el.y + area - bh, bw, bh, Math.min(bw * 0.22, bh / 2));
        ctx.fill();
        const lb = el.labels?.[i];
        if (lb) label(ctx, lb, bx + bw / 2, el.y + area + labelH * 0.62, labelH * 0.62, 700, "body", el.labelColor ?? el.color, "center");
      });
      break;
    }
    case "ring": {
      ctx.lineWidth = el.width;
      ctx.lineCap = "round";
      ctx.strokeStyle = el.track;
      ctx.beginPath();
      ctx.arc(el.cx, el.cy, el.r, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = el.color;
      ctx.beginPath();
      ctx.arc(el.cx, el.cy, el.r, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(el.value) * a.reveal);
      ctx.stroke();
      if (el.label) label(ctx, a.reveal < 1 ? countText(el.label, a.reveal) : el.label, el.cx, el.cy, el.r * 0.5, 800, "display", el.labelColor ?? el.color, "center", el.r * 1.6);
      break;
    }
    case "product": {
      const w = el.w, h = w * PRODUCT_RATIO;
      shadow(ctx, el.shadow !== false, u * 0.7);
      ctx.fillStyle = el.bg;
      roundRect(ctx, el.x, el.y, w, h, w * 0.07);
      ctx.fill();
      shadow(ctx, false, u);
      const ix = el.x + w * 0.05, iy = el.y + w * 0.05, iw = w * 0.9, ih = w * 0.86;
      const img = el.src ? assets.get(el.src) : undefined;
      ctx.save();
      roundRect(ctx, ix, iy, iw, ih, w * 0.05);
      ctx.clip();
      if (img) cover(ctx, img, ix, iy, iw, ih, el.src ?? undefined);
      else productTile(ctx, ix, iy, iw, ih, 0, "bag", u);
      ctx.restore();
      if (el.tag) {
        const fs = w * 0.05;
        const tw = m(el.tag.toUpperCase(), fontFor({ font: "body", weight: 800, size: fs })) + fs * 1.6;
        ctx.fillStyle = el.accent;
        roundRect(ctx, ix + w * 0.04, iy + w * 0.04, tw, fs * 2, fs);
        ctx.fill();
        label(ctx, el.tag.toUpperCase(), ix + w * 0.04 + tw / 2, iy + w * 0.04 + fs, fs, 800, "body", el.onAccent, "center");
      }
      label(ctx, el.name, ix, el.y + w * 1.0, w * 0.068, 700, "body", el.muted, "left", iw);
      label(ctx, el.price, ix, el.y + w * 1.1, w * 0.095, 800, "display", el.ink, "left", iw);
      if (el.was) {
        ctx.font = fontFor({ font: "display", weight: 800, size: w * 0.095 });
        const pw = ctx.measureText(el.price).width;
        const wx = ix + pw + w * 0.04;
        label(ctx, el.was, wx, el.y + w * 1.11, w * 0.06, 600, "body", el.muted, "left");
        ctx.font = fontFor({ font: "body", weight: 600, size: w * 0.06 });
        const ww = ctx.measureText(el.was).width;
        ctx.strokeStyle = el.muted;
        ctx.lineWidth = Math.max(1, w * 0.006);
        ctx.beginPath();
        ctx.moveTo(wx, el.y + w * 1.11);
        ctx.lineTo(wx + ww, el.y + w * 1.11);
        ctx.stroke();
      }
      const by = el.y + w * 1.2, bh = w * 0.17;
      ctx.fillStyle = el.accent;
      roundRect(ctx, ix, by, iw, bh, bh / 2);
      ctx.fill();
      label(ctx, "Add to cart", ix + iw / 2, by + bh / 2, w * 0.062, 800, "body", el.onAccent, "center");
      break;
    }
    case "marquee": {
      const h = marqueeHeight(el.size);
      const font = fontFor({ font: "display", weight: 800, size: el.size });
      ctx.font = font;
      const gap = el.size * 0.5;
      const widths = el.items.map((it) => ctx.measureText(it).width + el.size * 1.8);
      const L = widths.reduce((a2, b2) => a2 + b2 + gap, 0);
      if (L <= 0) break;
      const off = still ? 0 : (((t * el.speed) % L) + L) % L;
      let x = el.x - off;
      let i = 0;
      while (x < el.x + el.w) {
        const k = i % el.items.length;
        ctx.fillStyle = el.bg;
        roundRect(ctx, x, el.y, widths[k], h, h / 2);
        ctx.fill();
        label(ctx, el.items[k], x + widths[k] / 2, el.y + h / 2, el.size, 800, "display", el.color, "center");
        x += widths[k] + gap;
        i++;
        if (i > 400) break;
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
  const { width: W, height: H } = design;
  // A slow, eased camera move. Each layer follows it by its depth (parallax):
  // the background barely, the main plane fully, near things more. Zoom
  // never drops below 1, so no edges show.
  let s = 1, dx = 0;
  if (!still && scene.camera) {
    const p = cubic(clamp(t / Math.max(0.1, scene.duration)));
    const cam = scene.camera;
    s = cam === "in" ? 1 + 0.07 * p : cam === "out" ? 1.07 - 0.07 * p : 1.05;
    dx = cam === "left" ? W * 0.02 * (1 - 2 * p) : cam === "right" ? -W * 0.02 * (1 - 2 * p) : 0;
  }
  const camera = (depth: number) => {
    const f = Math.max(0.15, 1 + depth);
    const z = Math.max(1, 1 + (s - 1) * f);
    ctx.translate(W / 2 + dx * f, H / 2);
    ctx.scale(z, z);
    ctx.translate(-W / 2, -H / 2);
  };
  const moving = s !== 1 || dx !== 0;
  ctx.save();
  if (moving) camera(-0.75);
  drawBackground(ctx, scene.bg, W, H, still ? 0 : t, assets);
  ctx.restore();
  for (const el of scene.elements) {
    if (!moving) {
      drawElement(ctx, el, t, still, design, assets, u);
      continue;
    }
    ctx.save();
    camera(depthOf(el));
    drawElement(ctx, el, t, still, design, assets, u);
    ctx.restore();
  }
}

/**
 * How long a scene has already been animating when it becomes the current
 * one: its clock starts as the transition into it begins, so its words and
 * stickers come in during the cut instead of after an empty moment.
 */
export const sceneLead = (design: Design, index: number) => (index > 0 && design.scenes[index - 1].transition !== "cut" ? TRANSITION : 0);

/** A small tile of film grain, made once (none outside a browser) */
let grainTile: HTMLCanvasElement | OffscreenCanvas | null | undefined;
function grain(): HTMLCanvasElement | OffscreenCanvas | null {
  if (grainTile !== undefined) return grainTile;
  const n = 160;
  const c = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(n, n) : typeof document !== "undefined" ? document.createElement("canvas") : null;
  if (!c) return (grainTile = null);
  c.width = n;
  c.height = n;
  const x = c.getContext("2d") as Ctx | null;
  if (!x) return (grainTile = null);
  const img = x.createImageData(n, n);
  let seed = 7;
  for (let i = 0; i < img.data.length; i += 4) {
    seed = (seed * 16807) % 2147483647;
    const v = seed % 256;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  return (grainTile = c);
}

/** The film look over a video frame: vignette, light leaks at the cuts, an opening streak and grain */
function drawFx(ctx: Ctx, d: Design, t: number) {
  const fx = d.fx!;
  const { width: W, height: H } = d;
  const u = Math.min(W, H) / 1080;
  ctx.save();
  if (fx.vignette) {
    const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.45, W / 2, H / 2, Math.hypot(W, H) * 0.56);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, "rgba(20,10,0,0.26)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  if (fx.leaks) {
    // A warm wash of light sweeps across as each scene hands over (and as the video opens)
    let at = 0;
    const cuts = [0];
    for (const sc of d.scenes.slice(0, -1)) cuts.push((at += sc.duration) - TRANSITION * 0.5);
    ctx.globalCompositeOperation = "screen";
    cuts.forEach((c, i) => {
      const p = (t - c + 0.2) / 1.1;
      if (p <= 0 || p >= 1) return;
      const a = Math.sin(Math.PI * p);
      const fromLeft = i % 2 === 0;
      const x = fromLeft ? -W * 0.3 + W * 1.6 * p : W * 1.3 - W * 1.6 * p;
      const y = H * (0.2 + 0.25 * ((i * 0.37) % 1));
      const g = ctx.createRadialGradient(x, y, 0, x, y, W * 0.9);
      g.addColorStop(0, `rgba(255,190,110,${(0.55 * a).toFixed(3)})`);
      g.addColorStop(0.45, `rgba(246,146,30,${(0.22 * a).toFixed(3)})`);
      g.addColorStop(1, "rgba(246,146,30,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    });
    ctx.globalCompositeOperation = "source-over";
  }
  if (fx.streak && t < 2.2) {
    // An anamorphic light streak gliding across the opening shot
    const p = clamp((t - 0.3) / 1.6);
    if (p > 0 && p < 1) {
      const a = Math.sin(Math.PI * p);
      const y = H * 0.3;
      const x = -W * 0.2 + W * 1.4 * cubic(p);
      ctx.globalCompositeOperation = "screen";
      const g = ctx.createLinearGradient(x - W * 0.6, 0, x + W * 0.6, 0);
      g.addColorStop(0, "rgba(255,220,170,0)");
      g.addColorStop(0.5, `rgba(255,236,200,${(0.7 * a).toFixed(3)})`);
      g.addColorStop(1, "rgba(255,220,170,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, y - 3 * u, W, 6 * u);
      const glow = ctx.createRadialGradient(x, y, 0, x, y, 120 * u);
      glow.addColorStop(0, `rgba(255,236,200,${(0.5 * a).toFixed(3)})`);
      glow.addColorStop(1, "rgba(255,236,200,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(x - 120 * u, y - 120 * u, 240 * u, 240 * u);
      ctx.globalCompositeOperation = "source-over";
    }
  }
  const tile = fx.grain ? grain() : null;
  if (tile) {
    // Grain that moves every frame (24 fps), like film
    const f = Math.floor(t * 24);
    const pat = ctx.createPattern(tile as CanvasImageSource, "repeat");
    if (pat) {
      ctx.globalAlpha = 0.07;
      ctx.globalCompositeOperation = "overlay";
      ctx.translate(((f * 37) % 160) - 160, ((f * 71) % 160) - 160);
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, W + 320, H + 320);
    }
  }
  ctx.restore();
}

/** Two reusable full-size layers for transitions (none outside a browser) */
const layers: (HTMLCanvasElement | OffscreenCanvas | null)[] = [null, null];
function offscreen(k: 0 | 1, W: number, H: number) {
  let c = layers[k];
  if (!c) {
    if (typeof OffscreenCanvas !== "undefined") c = new OffscreenCanvas(W, H);
    else if (typeof document !== "undefined") c = document.createElement("canvas");
    else return null;
    layers[k] = c;
  }
  if (c.width !== W || c.height !== H) {
    c.width = W;
    c.height = H;
  }
  return c;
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
    const both = (a: () => void, b: () => void) => {
      ctx.save();
      a();
      drawScene(ctx, scene, local + sceneLead(design, index), false, design, assets);
      ctx.restore();
      ctx.save();
      b();
      drawScene(ctx, next, into, false, design, assets);
      ctx.restore();
    };
    const scaleAt = (s: number) => {
      ctx.translate(W / 2, H / 2);
      ctx.scale(s, s);
      ctx.translate(-W / 2, -H / 2);
    };
    // Transitions that blur draw each scene once to a layer, then the layer
    const layer = (k: 0 | 1, sc: Scene, at: number) => {
      const c = offscreen(k, W, H);
      if (!c) return null;
      const lc = c.getContext("2d") as Ctx;
      lc.setTransform(1, 0, 0, 1, 0, 0);
      lc.clearRect(0, 0, W, H);
      drawScene(lc, sc, at, false, design, assets);
      return c;
    };
    const ease = (q: number) => (q < 0.5 ? 4 * q * q * q : 1 - (-2 * q + 2) ** 3 / 2);
    const u = Math.min(W, H) / 1080;
    switch (scene.transition) {
      case "blur": {
        // A zoom through a focus pull: the old scene rushes past, the new one pulls into focus
        const q = clamp(into / TRANSITION);
        const e = ease(q);
        const out = layer(0, scene, local + sceneLead(design, index));
        const inn = layer(1, next, into);
        if (!out || !inn) {
          both(() => scaleAt(1 + 0.2 * p), () => (ctx.globalAlpha = p));
          break;
        }
        ctx.save();
        scaleAt(1 + 0.3 * e);
        ctx.filter = `blur(${(e * 22 * u).toFixed(1)}px)`;
        ctx.globalAlpha = 1 - e;
        ctx.drawImage(out, 0, 0);
        ctx.restore();
        ctx.save();
        scaleAt(0.86 + 0.14 * e);
        ctx.filter = `blur(${((1 - e) * 22 * u).toFixed(1)}px)`;
        ctx.globalAlpha = e;
        ctx.drawImage(inn, 0, 0);
        ctx.restore();
        break;
      }
      case "whip": {
        // A fast pan: both scenes smear sideways while they move fastest
        const q = clamp(into / TRANSITION);
        const e = ease(q);
        const speed = Math.sin(Math.PI * q);
        const out = layer(0, scene, local + sceneLead(design, index));
        const inn = layer(1, next, into);
        if (!out || !inn) {
          both(() => ctx.translate(-W * p, 0), () => ctx.translate(W * (1 - p), 0));
          break;
        }
        const smear = (img: HTMLCanvasElement | OffscreenCanvas, x: number) => {
          const n = 6;
          const spread = speed * W * 0.06;
          for (let k = 0; k < n; k++) {
            ctx.globalAlpha = k === 0 ? 1 : 0.5 / n;
            ctx.drawImage(img, x - spread * (k / n), 0);
          }
          ctx.globalAlpha = 1;
        };
        ctx.save();
        smear(out, -W * e);
        smear(inn, W * (1 - e));
        ctx.restore();
        break;
      }
      case "slide":
        both(() => ctx.translate(-W * p, 0), () => ctx.translate(W * (1 - p), 0));
        break;
      case "push":
        both(() => ctx.translate(0, -H * p), () => ctx.translate(0, H * (1 - p)));
        break;
      case "zoom":
        both(() => scaleAt(1 + 0.2 * p), () => {
          ctx.globalAlpha = p;
          scaleAt(1.14 - 0.14 * p);
        });
        break;
      case "wipe": {
        const e = -H * 0.35 + (W + H * 0.7) * p;
        both(() => undefined, () => {
          ctx.beginPath();
          ctx.moveTo(0, 0), ctx.lineTo(e + H * 0.35, 0), ctx.lineTo(e - H * 0.35, H), ctx.lineTo(0, H), ctx.closePath();
          ctx.clip();
        });
        break;
      }
      case "circle":
        both(() => undefined, () => {
          ctx.beginPath();
          ctx.arc(W / 2, H / 2, Math.max(1, Math.hypot(W, H) * 0.5 * p), 0, TAU);
          ctx.clip();
        });
        break;
      default:
        both(() => undefined, () => (ctx.globalAlpha = p));
    }
  } else {
    drawScene(ctx, scene, local + sceneLead(design, index), false, design, assets);
  }
  if (design.fx) drawFx(ctx, design, t);
  if (design.captions && scene.vo) drawCaptions(ctx, design, scene, local);
  ctx.restore();
}

/** Splits a voice-over line into short caption chunks (up to 4 words, breaking at punctuation). */
export function captionChunks(vo: string): string[][] {
  const words = vo.replace(/\*/g, "").split(/\s+/).filter(Boolean);
  const out: string[][] = [];
  let cur: string[] = [];
  for (const w of words) {
    cur.push(w);
    if (cur.length >= 4 || (cur.length >= 2 && /[.,!?;:]$/.test(w))) {
      out.push(cur);
      cur = [];
    }
  }
  if (cur.length) out.push(cur);
  return out;
}

/** TikTok-style captions: the line a few words at a time, the spoken word picked out (style from design.captions) */
function drawCaptions(ctx: Ctx, design: Design, scene: Scene, local: number) {
  const cap = design.captions!;
  const style = cap.style ?? "box";
  const chunks = captionChunks(scene.vo ?? "");
  const n = chunks.reduce((a, c) => a + c.length, 0);
  if (!n) return;
  // Follow the voice word by word when its timing is known; else spread evenly
  const synced = scene.words && scene.words.length === n ? scene.words : null;
  const start = synced ? synced[0] : 0.25, end = Math.max(start + 0.6, scene.duration - 0.45);
  if (local < start) return;
  const per = (end - start) / n;
  let wi = Math.min(n - 1, Math.floor((local - start) / per));
  if (synced) {
    wi = 0;
    while (wi < n - 1 && synced[wi + 1] <= local) wi++;
  }
  let acc = 0, ci = 0;
  while (ci < chunks.length && acc + chunks[ci].length <= wi) acc += chunks[ci++].length;
  const chunk = chunks[Math.min(ci, chunks.length - 1)];
  const inChunk = wi - acc;
  // "One word" shows the spoken word alone; the rest show its chunk
  const sinceWord = local - (synced ? synced[wi] : start + wi * per);
  const since = style === "word" ? sinceWord : local - (synced ? synced[acc] : start + acc * per);
  const { width: W, height: H } = design;
  const u = Math.min(W, H) / 1080;
  const upper = style !== "minimal";
  let size = (style === "word" ? 84 : style === "minimal" ? 38 : 46) * u * (cap.scale ?? 1);
  const m = measurer(ctx);
  const weight = style === "minimal" ? 600 : 800;
  const font = () => fontFor({ font: style === "minimal" ? "body" : "display", weight, size });
  const shown = style === "word" ? [chunk[inChunk] ?? ""] : chunk;
  const hiAt = style === "word" ? 0 : inChunk;
  const words = shown.map((w) => (upper ? w.toUpperCase() : w));
  let space = m(" ", font());
  let widths = words.map((w) => m(w, font()));
  let total = widths.reduce((a, b) => a + b, 0) + space * (words.length - 1);
  if (total > W * 0.84) {
    size *= (W * 0.84) / total;
    space = m(" ", font());
    widths = words.map((w) => m(w, font()));
    total = widths.reduce((a, b) => a + b, 0) + space * (words.length - 1);
  }
  const pop = style === "minimal" ? 1 : style === "word" ? 0.7 + 0.3 * back(clamp(since / 0.16)) : 0.92 + 0.08 * back(clamp(since / 0.18));
  const cy = H * cap.y;
  ctx.save();
  if (style === "minimal") ctx.globalAlpha = clamp(since / 0.15);
  ctx.translate(W / 2, cy);
  ctx.scale(pop, pop);
  ctx.translate(-W / 2, -cy);
  const padX = size * 0.6, bh = size * 1.6;
  if (style === "box" || style === "minimal") {
    ctx.fillStyle = style === "minimal" ? "rgba(9,9,11,0.55)" : cap.bg;
    roundRect(ctx, W / 2 - total / 2 - padX, cy - bh / 2, total + padX * 2, bh, bh * (style === "minimal" ? 0.5 : 0.3));
    ctx.fill();
  }
  ctx.font = font();
  (ctx as unknown as { letterSpacing: string }).letterSpacing = "0px";
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.lineJoin = "round";
  let x = W / 2 - total / 2;
  words.forEach((w, i) => {
    const on = i === hiAt;
    const ty = cy + size * 0.04;
    if (style === "highlight" && on) {
      // The spoken word sits on a brand-colour pill
      ctx.fillStyle = cap.hi;
      roundRect(ctx, x - size * 0.22, cy - size * 0.68, widths[i] + size * 0.44, size * 1.36, size * 0.3);
      ctx.fill();
    }
    if (style === "bold" || style === "highlight" || style === "word") {
      ctx.strokeStyle = "rgba(0,0,0,0.92)";
      ctx.lineWidth = size * (style === "highlight" && on ? 0 : 0.2);
      if (ctx.lineWidth) ctx.strokeText(w, x, ty);
    }
    ctx.fillStyle = style === "highlight" ? (on ? "#09090B" : "#FFFFFF") : style === "minimal" ? (on ? "#FFFFFF" : "rgba(255,255,255,0.72)") : on ? cap.hi : style === "word" ? "#FFFFFF" : cap.color;
    ctx.fillText(w, x, ty);
    x += widths[i] + space;
  });
  ctx.restore();
}
