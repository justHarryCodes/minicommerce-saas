// Duka clip art: flat vector illustrations for posters, drawn in code so
// they stay sharp at any size and take each palette's colours. Every piece
// is drawn on a 100 × 100 grid with an ink outline (the friendly sticker
// look), from a handful of colour roles:
//
//   m  main (Duka orange)      md  main, darker
//   s  second (Market gold)    sd  second, darker
//   i  ink (outlines, screens) l   light (white)      lg  light, shaded
//   g  Naija green             gd  green, darker      r   pepper red (food)
//   sh soft shadow under things
//
// Each piece has tags, so the generator can pick art that matches the copy.

import type { ClipColors } from "./types";

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export type Role = "m" | "md" | "s" | "sd" | "i" | "l" | "lg" | "g" | "gd" | "r" | "sh";

export interface Draw {
  rect(x: number, y: number, w: number, h: number, r: number, f: Role, line?: boolean): void;
  circ(cx: number, cy: number, r: number, f: Role, line?: boolean): void;
  ell(cx: number, cy: number, rx: number, ry: number, f: Role, line?: boolean, rot?: number): void;
  poly(pts: number[], f: Role, line?: boolean): void;
  path(d: string, f: Role, line?: boolean): void;
  /** An open line through points (or an SVG path) */
  stroke(pts: number[] | string, c: Role, w?: number): void;
  arc(cx: number, cy: number, r: number, a0: number, a1: number, c: Role, w?: number): void;
  star(cx: number, cy: number, ro: number, ri: number, n: number, f: Role, line?: boolean, rot?: number): void;
  text(s: string, x: number, y: number, size: number, f: Role): void;
  rot(deg: number, cx: number, cy: number, fn: () => void): void;
}

export interface Clip {
  name: string;
  label: string;
  tags: string[];
  draw: (d: Draw) => void;
}

const OUT = 2.4;
const D2R = Math.PI / 180;

/* ───────────── colour helpers ───────────── */

function rgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const f = h.length === 3 ? h.split("").map((c) => c + c).join("") : h.slice(0, 6);
  const n = parseInt(f, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const hex = (c: number[]) => `#${c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("")}`;
/** Mixes `a` toward `b` by t (0–1) */
export function mix(a: string, b: string, t: number): string {
  const x = rgb(a), y = rgb(b);
  return hex(x.map((v, i) => v + (y[i] - v) * t));
}

export const CLIP_DEFAULTS: ClipColors = { main: "#F6921E", second: "#FBBF24", ink: "#1C1917", light: "#FFFFFF" };

function roles(c: ClipColors): Record<Role, string> {
  return {
    m: c.main,
    md: mix(c.main, "#000000", 0.24),
    s: c.second,
    sd: mix(c.second, "#000000", 0.2),
    i: c.ink,
    l: c.light,
    lg: mix(c.light, c.ink, 0.12),
    g: "#008751",
    gd: "#00603A",
    r: "#D9480F",
    sh: c.ink,
  };
}

/* ───────────── the drawer ───────────── */

const pathCache = new Map<string, Path2D>();
const p2d = (d: string) => {
  let p = pathCache.get(d);
  if (!p) pathCache.set(d, (p = new Path2D(d)));
  return p;
};

function drawer(ctx: Ctx, col: Record<Role, string>): Draw {
  const finish = (f: Role, line = true, path?: Path2D) => {
    ctx.save();
    if (f === "sh") ctx.globalAlpha *= 0.16;
    ctx.fillStyle = col[f];
    if (path) ctx.fill(path);
    else ctx.fill();
    ctx.restore();
    if (line && f !== "sh") {
      ctx.strokeStyle = col.i;
      ctx.lineWidth = OUT;
      if (path) ctx.stroke(path);
      else ctx.stroke();
    }
  };
  const d: Draw = {
    rect(x, y, w, h, r, f, line = true) {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
      finish(f, line);
    },
    circ(cx, cy, r, f, line = true) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      finish(f, line);
    },
    ell(cx, cy, rx, ry, f, line = true, rot = 0) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, rot * D2R, 0, Math.PI * 2);
      finish(f, line);
    },
    poly(pts, f, line = true) {
      ctx.beginPath();
      for (let i = 0; i < pts.length; i += 2) (i ? ctx.lineTo : ctx.moveTo).call(ctx, pts[i], pts[i + 1]);
      ctx.closePath();
      finish(f, line);
    },
    path(dd, f, line = true) {
      finish(f, line, p2d(dd));
    },
    stroke(pts, c, w = OUT) {
      ctx.strokeStyle = col[c];
      ctx.lineWidth = w;
      if (typeof pts === "string") ctx.stroke(p2d(pts));
      else {
        ctx.beginPath();
        for (let i = 0; i < pts.length; i += 2) (i ? ctx.lineTo : ctx.moveTo).call(ctx, pts[i], pts[i + 1]);
        ctx.stroke();
      }
    },
    arc(cx, cy, r, a0, a1, c, w = OUT) {
      ctx.strokeStyle = col[c];
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.arc(cx, cy, r, a0 * D2R, a1 * D2R);
      ctx.stroke();
    },
    star(cx, cy, ro, ri, n, f, line = true, rot = -90) {
      ctx.beginPath();
      for (let k = 0; k < n * 2; k++) {
        const a = (rot + (k * 180) / n) * D2R;
        const r = k % 2 ? ri : ro;
        (k ? ctx.lineTo : ctx.moveTo).call(ctx, cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      }
      ctx.closePath();
      finish(f, line);
    },
    text(s, x, y, size, f) {
      ctx.fillStyle = col[f];
      ctx.font = `800 ${size}px "StudioDisplay", system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      (ctx as unknown as { letterSpacing: string }).letterSpacing = "0px";
      ctx.fillText(s, x, y);
    },
    rot(deg, cx, cy, fn) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(deg * D2R);
      ctx.translate(-cx, -cy);
      fn();
      ctx.restore();
    },
  };
  return d;
}

/** Draws clip art `name` into the size × size box at (x, y). */
export function drawClip(ctx: Ctx, name: string, x: number, y: number, size: number, colors?: Partial<ClipColors>, flip = false) {
  const clip = clipByName(name);
  if (!clip) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 100, size / 100);
  if (flip) {
    ctx.translate(100, 0);
    ctx.scale(-1, 1);
  }
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  clip.draw(drawer(ctx, roles({ ...CLIP_DEFAULTS, ...colors })));
  ctx.restore();
}

/* ───────────── shared bits ───────────── */

const shadow = (d: Draw, cx = 50, cy = 93, rx = 36) => d.ell(cx, cy, rx, 4.5, "sh", false);
const check = (d: Draw, cx: number, cy: number, s: number, c: Role = "l", w = 4) => d.stroke([cx - s, cy, cx - s * 0.3, cy + s * 0.7, cx + s, cy - s * 0.7], c, w);
const sparkle = (d: Draw, cx: number, cy: number, r: number, f: Role = "s") => d.star(cx, cy, r, r * 0.32, 4, f, true);
const naira = (d: Draw, cx: number, cy: number, size: number, f: Role) => d.text("₦", cx, cy + size * 0.04, size, f);

/* ───────────── the library ───────────── */

export const CLIPS: Clip[] = [
  {
    name: "store",
    label: "Storefront",
    tags: ["store", "shop", "online", "business", "brand", "start", "open", "link", "vendor"],
    draw: (d) => {
      shadow(d);
      d.rect(14, 40, 72, 51, 2, "l");
      d.rect(9, 18, 82, 16, 4, "m");
      d.rect(26, 22.5, 48, 7, 3.5, "l", false);
      for (let k = 0; k < 8; k++) {
        const f: Role = k % 2 ? "l" : "md";
        d.rect(10 + k * 10, 34, 10, 9, 0, f);
        d.path(`M${10 + k * 10} 43 A5 5 0 0 0 ${20 + k * 10} 43Z`, f);
      }
      d.rect(22, 56, 26, 20, 2, "lg");
      d.stroke([27, 70, 33, 61], "l", 2.4);
      d.stroke([33, 72, 40, 61], "l", 2.4);
      d.rect(56, 56, 20, 35, 2, "s");
      d.circ(60.5, 74, 1.6, "i", false);
      d.rect(58.5, 62, 15, 7, 1.5, "l");
      d.rect(18, 76, 34, 5, 1.5, "md");
    },
  },
  {
    name: "stall",
    label: "Market stall",
    tags: ["market", "oja", "naija", "store", "shop", "sell", "vendor", "food", "local"],
    draw: (d) => {
      shadow(d);
      d.rect(48, 34, 4, 56, 1, "i", false);
      const xs = [8, 24.4, 41.6, 58.4, 75.6, 92];
      for (let k = 0; k < 5; k++) d.poly([50, 10, xs[k], 40, xs[k + 1], 40], k % 2 ? "l" : "m");
      for (let k = 0; k < 5; k++) {
        const a = xs[k], b = xs[k + 1];
        d.path(`M${a} 40 A${(b - a) / 2} ${(b - a) / 2.6} 0 0 0 ${b} 40Z`, k % 2 ? "l" : "m");
      }
      d.circ(50, 10, 3, "s");
      d.rect(14, 66, 72, 9, 2, "md");
      d.rect(18, 75, 4, 16, 1, "i", false);
      d.rect(78, 75, 4, 16, 1, "i", false);
      d.circ(24, 61, 6, "r");
      d.circ(34, 60, 7, "s");
      d.circ(45, 61, 6, "g");
      d.ell(60, 61, 8, 5.5, "s");
      d.circ(73, 60, 7, "m");
      d.stroke([45, 55, 46, 52], "gd", 2);
    },
  },
  {
    name: "bag",
    label: "Shopping bag",
    tags: ["shop", "order", "buy", "sale", "fashion", "customer", "bag", "sell"],
    draw: (d) => {
      shadow(d);
      d.arc(39, 34, 10, 180, 360, "i", 4);
      d.arc(61, 34, 10, 180, 360, "i", 4);
      d.poly([20, 34, 80, 34, 86, 90, 14, 90], "m");
      d.poly([20, 34, 80, 34, 81, 42, 19, 42], "md");
      d.circ(39, 34, 2.2, "i", false);
      d.circ(61, 34, 2.2, "i", false);
      d.circ(50, 64, 13, "l");
      check(d, 50, 64, 6.5, "g", 4);
    },
  },
  {
    name: "cart",
    label: "Shopping cart",
    tags: ["cart", "order", "checkout", "buy", "shop", "abandoned", "reminder"],
    draw: (d) => {
      shadow(d, 54, 92, 34);
      d.rect(30, 16, 17, 18, 2, "m");
      d.rect(46, 8, 18, 26, 2, "s");
      d.rect(62, 20, 16, 14, 2, "md");
      d.stroke([6, 18, 17, 18, 29, 70, 80, 70], "i", 4.5);
      d.poly([21, 30, 89, 30, 81, 60, 27, 60], "l");
      for (const x of [37, 51, 65]) d.stroke([x, 32, x - 1, 58], "lg", 2.2);
      d.stroke([25, 45, 84, 45], "lg", 2.2);
      d.circ(36, 82, 7, "i");
      d.circ(36, 82, 2.6, "lg", false);
      d.circ(74, 82, 7, "i");
      d.circ(74, 82, 2.6, "lg", false);
    },
  },
  {
    name: "phone",
    label: "Store on a phone",
    tags: ["phone", "mobile", "store", "app", "online", "link", "shop", "customer"],
    draw: (d) => {
      shadow(d, 50, 94, 26);
      d.rect(27, 5, 46, 88, 9, "i");
      d.rect(31, 11, 38, 76, 5, "l", false);
      d.rect(31, 11, 38, 13, 5, "m", false);
      d.rect(31, 18, 38, 6, 0, "m", false);
      d.rect(35, 14.5, 18, 4, 2, "l", false);
      d.rect(35, 28, 14, 14, 2.5, "s");
      d.rect(51, 28, 14, 14, 2.5, "m");
      d.rect(35, 46, 14, 14, 2.5, "g");
      d.rect(51, 46, 14, 14, 2.5, "s");
      d.rect(35, 64, 30, 3, 1.5, "lg", false);
      d.rect(35, 70, 30, 9, 4.5, "m");
      d.rect(43, 7.5, 14, 2.6, 1.3, "lg", false);
      d.circ(80, 24, 11, "g");
      check(d, 80, 24, 5, "l", 3.6);
    },
  },
  {
    name: "okada",
    label: "Delivery bike",
    tags: ["delivery", "deliver", "dispatch", "ship", "rider", "okada", "fast", "order", "logistics"],
    draw: (d) => {
      shadow(d, 50, 92, 40);
      d.stroke([2, 44, 12, 44], "m", 3.5);
      d.stroke([5, 52, 12, 52], "m", 3.5);
      d.rect(12, 26, 30, 26, 3, "m");
      d.rect(12, 34, 30, 5, 0, "md");
      d.circ(24, 75, 13, "i");
      d.circ(24, 75, 6, "lg");
      d.circ(80, 75, 13, "i");
      d.circ(80, 75, 6, "lg");
      d.stroke([24, 75, 40, 56, 66, 56], "i", 5);
      d.path("M34 56 C38 46 70 46 74 60 L72 66 L40 66 Z", "s");
      d.rect(38, 46, 26, 7, 3.5, "i");
      d.stroke([80, 75, 70, 34], "i", 4.5);
      d.stroke([62, 33, 77, 31], "i", 4.5);
      d.circ(74, 44, 4, "l");
      d.ell(52, 70, 9, 6, "md");
    },
  },
  {
    name: "van",
    label: "Delivery van",
    tags: ["delivery", "deliver", "ship", "logistics", "order", "dispatch", "nationwide"],
    draw: (d) => {
      shadow(d, 50, 90, 44);
      d.rect(5, 30, 62, 46, 4, "l");
      d.rect(5, 54, 62, 8, 0, "m");
      d.rect(14, 38, 26, 9, 4.5, "s");
      d.poly([67, 42, 84, 42, 95, 58, 95, 76, 67, 76], "m");
      d.poly([71, 46, 82, 46, 89, 57, 71, 57], "lg");
      d.rect(88, 66, 7, 4, 1, "s", false);
      d.circ(26, 78, 9.5, "i");
      d.circ(26, 78, 4, "lg", false);
      d.circ(80, 78, 9.5, "i");
      d.circ(80, 78, 4, "lg", false);
    },
  },
  {
    name: "box",
    label: "Parcel",
    tags: ["parcel", "package", "delivery", "order", "ship", "stock", "inventory", "product"],
    draw: (d) => {
      shadow(d, 52, 92, 36);
      d.poly([16, 38, 50, 26, 86, 36, 52, 48], "s");
      d.poly([16, 38, 52, 48, 52, 90, 16, 78], "m");
      d.poly([52, 48, 86, 36, 86, 76, 52, 90], "md");
      d.poly([32, 32.5, 68, 42.5, 72, 41, 36, 31], "lg", false);
      d.poly([22, 56, 40, 61, 40, 72, 22, 67], "l");
      d.stroke([26, 61, 36, 64], "lg", 2);
      d.stroke([26, 65.5, 33, 67.5], "lg", 2);
    },
  },
  {
    name: "money",
    label: "Naira notes",
    tags: ["money", "naira", "cash", "pay", "payment", "payout", "income", "sales", "revenue", "profit", "price"],
    draw: (d) => {
      shadow(d, 50, 92, 40);
      d.rot(-10, 44, 52, () => {
        d.rect(8, 34, 68, 38, 4, "gd");
        d.rect(12, 30, 68, 38, 4, "g");
        d.rect(17, 35, 58, 28, 2, "g", false);
        d.stroke([17, 35, 75, 35, 75, 63, 17, 63, 17, 35], "l", 1.4);
        d.circ(46, 49, 10, "l");
        naira(d, 46, 49, 15, "g");
      });
      for (const [y, top] of [[84, false], [77, false], [70, true]] as const) {
        d.ell(76, y, 15, 6, "sd");
        if (top) {
          d.ell(76, y - 2, 15, 6, "s");
          naira(d, 76, y - 2, 8.5, "sd");
        } else d.rect(61, y - 4, 30, 4, 0, "sd", false);
      }
    },
  },
  {
    name: "card",
    label: "Card payment",
    tags: ["card", "pay", "payment", "checkout", "duka pay", "paystack", "secure", "transfer"],
    draw: (d) => {
      shadow(d, 50, 92, 40);
      d.rot(-12, 36, 50, () => {
        d.rect(6, 30, 62, 40, 5, "m");
        d.rect(6, 38, 62, 7, 0, "i", false);
        d.rect(12, 51, 11, 8, 2, "s");
        d.rect(12, 62, 28, 3, 1.5, "l", false);
      });
      d.rect(56, 18, 32, 62, 7, "i");
      d.rect(59.5, 24, 25, 50, 3, "l", false);
      d.circ(72, 46, 9, "g");
      check(d, 72, 46, 4.5, "l", 3.4);
      d.rect(63, 62, 18, 4, 2, "lg", false);
      d.arc(48, 16, 6, 210, 330, "m", 2.6);
      d.arc(48, 16, 11, 215, 325, "m", 2.6);
    },
  },
  {
    name: "wallet",
    label: "Wallet",
    tags: ["wallet", "money", "payout", "income", "pay", "save", "profit", "bank"],
    draw: (d) => {
      shadow(d);
      d.rot(-8, 40, 30, () => d.rect(22, 16, 46, 26, 3, "g"));
      d.rect(12, 30, 74, 56, 8, "m");
      d.rect(12, 30, 74, 10, 5, "md");
      d.rect(56, 48, 34, 22, 6, "md");
      d.circ(66, 59, 4.5, "s");
    },
  },
  {
    name: "bank",
    label: "Bank",
    tags: ["bank", "payout", "transfer", "money", "account", "secure", "trust"],
    draw: (d) => {
      shadow(d);
      d.poly([50, 8, 90, 30, 10, 30], "m");
      d.rect(12, 30, 76, 7, 1, "md");
      for (const x of [18, 36, 54, 72]) d.rect(x, 40, 10, 36, 1, "l");
      d.rect(10, 76, 80, 7, 1, "md");
      d.rect(6, 83, 88, 7, 1.5, "m");
      d.circ(50, 21, 6, "s");
      naira(d, 50, 21, 8, "md");
    },
  },
  {
    name: "receipt",
    label: "Receipt",
    tags: ["receipt", "order", "invoice", "proof", "payment", "confirm", "sale"],
    draw: (d) => {
      shadow(d, 50, 94, 28);
      let zig = "M22 8 L78 8 L78 88";
      for (let k = 0; k < 7; k++) zig += ` L${78 - k * 8 - 4} ${k % 2 ? 88 : 83} L${78 - (k + 1) * 8} 88`;
      d.path(`${zig} Z`, "l");
      d.rect(32, 18, 36, 6, 3, "m", false);
      for (const [y, w] of [[34, 36], [42, 28], [50, 32]] as const) d.rect(30, y, w, 3, 1.5, "lg", false);
      d.stroke([30, 60, 70, 60], "lg", 1.8);
      d.rect(30, 65, 16, 5, 2.5, "i", false);
      d.rect(54, 65, 16, 5, 2.5, "m", false);
      d.circ(74, 76, 11, "g");
      check(d, 74, 76, 5.5, "l", 3.6);
    },
  },
  {
    name: "chat",
    label: "WhatsApp chat",
    tags: ["whatsapp", "chat", "dm", "message", "customer", "bot", "reply", "conversation", "order"],
    draw: (d) => {
      shadow(d, 50, 93, 34);
      d.path("M14 12 L62 12 Q70 12 70 20 L70 40 Q70 48 62 48 L26 48 L14 56 L16 47 Q8 46 8 38 L8 20 Q8 12 14 12 Z", "l");
      d.rect(17, 23, 40, 4, 2, "lg", false);
      d.rect(17, 32, 28, 4, 2, "lg", false);
      d.path("M40 52 L84 52 Q92 52 92 60 L92 78 Q92 86 84 86 L84 94 L74 86 L40 86 Q32 86 32 78 L32 60 Q32 52 40 52 Z", "g");
      d.rect(41, 62, 40, 4, 2, "l", false);
      d.rect(41, 71, 24, 4, 2, "l", false);
      d.stroke([70, 80, 72.5, 82.5, 77, 77], "s", 2.2);
      d.stroke([75, 80, 77.5, 82.5, 82, 77], "s", 2.2);
    },
  },
  {
    name: "bot",
    label: "Shop bot",
    tags: ["bot", "ai", "automation", "whatsapp", "24/7", "auto", "smart", "assistant"],
    draw: (d) => {
      shadow(d, 50, 94, 30);
      d.stroke([50, 22, 50, 12], "i", 3);
      d.circ(50, 10, 4.5, "m");
      d.rect(22, 22, 56, 44, 14, "l");
      d.rect(29, 31, 42, 24, 10, "i");
      d.circ(41, 43, 5, "s", false);
      d.circ(59, 43, 5, "s", false);
      d.rect(14, 36, 8, 16, 4, "m");
      d.rect(78, 36, 8, 16, 4, "m");
      d.rect(32, 70, 36, 22, 8, "m");
      d.circ(50, 81, 5, "s");
    },
  },
  {
    name: "megaphone",
    label: "Megaphone",
    tags: ["announce", "promo", "marketing", "launch", "news", "promote", "advert", "loud", "share"],
    draw: (d) => {
      d.poly([28, 62, 40, 62, 36, 82, 26, 82], "i");
      d.poly([20, 42, 64, 20, 64, 80, 20, 58], "m");
      d.ell(64, 50, 9, 30, "md");
      d.ell(64, 50, 4, 20, "i", false);
      d.rect(10, 40, 12, 20, 3, "s");
      d.arc(70, 50, 16, -40, 40, "s", 4);
      d.arc(70, 50, 26, -35, 35, "s", 4);
      sparkle(d, 86, 16, 6, "s");
    },
  },
  {
    name: "rocket",
    label: "Rocket",
    tags: ["launch", "grow", "growth", "fast", "start", "boost", "scale", "new"],
    draw: (d) => {
      d.path("M41 68 Q50 100 59 68 Z", "s");
      d.path("M45 68 Q50 88 55 68 Z", "m", false);
      d.poly([36, 48, 20, 70, 36, 66], "m");
      d.poly([64, 48, 80, 70, 64, 66], "m");
      d.path("M50 6 C66 20 70 44 65 68 L35 68 C30 44 34 20 50 6 Z", "l");
      d.path("M50 6 C57 12 61 18 63 26 L37 26 C39 18 43 12 50 6 Z", "m");
      d.circ(50, 42, 8.5, "s");
      d.circ(50, 42, 4.5, "lg", false);
      d.rect(46, 56, 8, 14, 3, "md");
      sparkle(d, 16, 22, 5, "s");
      sparkle(d, 84, 36, 4, "m");
    },
  },
  {
    name: "chart",
    label: "Growth chart",
    tags: ["growth", "grow", "sales", "analytics", "dashboard", "revenue", "numbers", "data", "profit"],
    draw: (d) => {
      d.stroke([30, 76, 24, 93], "i", 4);
      d.stroke([70, 76, 76, 93], "i", 4);
      d.rect(8, 12, 84, 64, 5, "l");
      d.rect(20, 54, 10, 14, 1.5, "s");
      d.rect(36, 44, 10, 24, 1.5, "m");
      d.rect(52, 36, 10, 32, 1.5, "s");
      d.rect(68, 26, 10, 42, 1.5, "m");
      d.stroke([18, 46, 40, 34, 56, 38, 80, 16], "g", 4.5);
      d.poly([82, 11, 84, 24, 72, 16], "g");
    },
  },
  {
    name: "laptop",
    label: "Dashboard",
    tags: ["dashboard", "laptop", "analytics", "manage", "orders", "admin", "website", "data"],
    draw: (d) => {
      shadow(d, 50, 86, 44);
      d.rect(15, 14, 70, 48, 4, "i");
      d.rect(19, 18, 62, 40, 2, "l", false);
      d.rect(19, 18, 62, 7, 2, "m", false);
      d.rect(23, 30, 16, 10, 2, "s", false);
      d.rect(42, 30, 16, 10, 2, "lg", false);
      d.rect(61, 30, 16, 10, 2, "lg", false);
      d.stroke([24, 52, 34, 47, 44, 50, 56, 43, 66, 46, 76, 40], "m", 2.6);
      d.poly([6, 62, 94, 62, 88, 74, 12, 74], "lg");
      d.rect(42, 64.5, 16, 3, 1.5, "i", false);
    },
  },
  {
    name: "bell",
    label: "Order alert",
    tags: ["alert", "notification", "order", "new order", "bell", "remind", "reminder", "update", "low stock"],
    draw: (d) => {
      shadow(d, 50, 93, 26);
      d.circ(50, 12, 4.5, "s");
      d.path("M50 14 C34 14 28 28 28 44 L28 60 L19 71 L81 71 L72 60 L72 44 C72 28 66 14 50 14 Z", "s");
      d.path("M33 40 C33 30 38 22 46 20", "s", false);
      d.stroke("M33 40 C33 30 38 22 46 20", "l", 3);
      d.circ(50, 78, 7, "md");
      d.circ(74, 22, 12, "m");
      d.text("1", 74, 22.5, 14, "l");
      d.arc(50, 44, 40, 200, 225, "m", 3.5);
      d.arc(50, 44, 40, 315, 340, "m", 3.5);
    },
  },
  {
    name: "gift",
    label: "Gift box",
    tags: ["gift", "festive", "christmas", "december", "valentine", "celebrate", "offer", "reward", "season", "sallah"],
    draw: (d) => {
      shadow(d);
      d.ell(38, 26, 13, 8, "s", true, -25);
      d.ell(62, 26, 13, 8, "s", true, 25);
      d.rect(18, 46, 64, 44, 3, "m");
      d.rect(12, 32, 76, 16, 3, "md");
      d.rect(44, 32, 12, 58, 0, "s");
      d.circ(50, 30, 5.5, "s");
    },
  },
  {
    name: "tag",
    label: "Price tag",
    tags: ["price", "sale", "discount", "offer", "deal", "promo", "tag", "coupon", "pricing"],
    draw: (d) => {
      d.stroke("M28 32 C16 18 10 30 18 36", "i", 2.6);
      d.rot(-25, 50, 50, () => {
        d.poly([18, 32, 62, 32, 88, 54, 62, 76, 18, 76], "m");
        d.circ(30, 54, 5, "l");
        d.text("%", 52, 55, 26, "l");
      });
      sparkle(d, 84, 18, 6, "s");
    },
  },
  {
    name: "coupon",
    label: "Coupon",
    tags: ["coupon", "discount", "code", "offer", "promo", "deal", "pro"],
    draw: (d) => {
      shadow(d, 50, 84, 40);
      d.rot(-8, 50, 50, () => {
        d.path("M10 28 L90 28 L90 42 A8 8 0 0 0 90 58 L90 72 L10 72 L10 58 A8 8 0 0 0 10 42 Z", "s");
        d.stroke([64, 32, 64, 68], "sd", 2);
        d.text("%", 37, 51, 26, "md");
        d.star(77, 50, 7, 3, 5, "m", true);
      });
    },
  },
  {
    name: "trophy",
    label: "Trophy",
    tags: ["win", "success", "best", "award", "goal", "achieve", "top", "champion"],
    draw: (d) => {
      shadow(d, 50, 93, 26);
      d.arc(28, 28, 10, 90, 270, "sd", 5);
      d.arc(72, 28, 10, -90, 90, "sd", 5);
      d.path("M28 12 L72 12 L70 38 C68 54 60 60 50 60 C40 60 32 54 30 38 Z", "s");
      d.rect(45, 58, 10, 14, 1, "sd");
      d.rect(31, 72, 38, 10, 3, "m");
      d.rect(37, 82, 26, 8, 2, "i");
      d.star(50, 34, 10, 4.4, 5, "l", true);
    },
  },
  {
    name: "bulb",
    label: "Idea bulb",
    tags: ["tip", "idea", "learn", "smart", "hack", "advice", "know", "think", "ai"],
    draw: (d) => {
      for (const a of [-150, -115, -65, -30, 0, 180]) {
        const r1 = 34, r2 = 42, c = Math.cos(a * D2R), s = Math.sin(a * D2R);
        d.stroke([50 + c * r1, 42 + s * r1, 50 + c * r2, 42 + s * r2], "m", 4);
      }
      d.path("M50 14 C34 14 24 26 24 40 C24 50 30 56 36 62 L38 68 L62 68 L64 62 C70 56 76 50 76 40 C76 26 66 14 50 14 Z", "s");
      d.stroke("M44 60 L44 50 C44 44 56 44 56 50 L56 60", "md", 2.6);
      d.stroke("M34 36 C35 28 40 23 46 22", "l", 3);
      d.rect(38, 68, 24, 7, 2, "lg");
      d.rect(40, 75, 20, 7, 2, "lg");
      d.rect(45, 82, 10, 5, 2, "i");
    },
  },
  {
    name: "target",
    label: "Target",
    tags: ["goal", "target", "customers", "focus", "reach", "audience", "aim", "marketing"],
    draw: (d) => {
      shadow(d, 46, 93, 30);
      d.circ(46, 54, 36, "l");
      d.circ(46, 54, 27, "m");
      d.circ(46, 54, 18, "l");
      d.circ(46, 54, 9, "m");
      d.stroke([46, 54, 86, 14], "i", 4);
      d.poly([86, 14, 94, 12, 90, 20, 82, 22, 84, 16], "s");
      d.poly([78, 12, 86, 14, 84, 6], "s");
    },
  },
  {
    name: "calendar",
    label: "Calendar",
    tags: ["date", "calendar", "plan", "schedule", "booking", "event", "season", "day", "service"],
    draw: (d) => {
      shadow(d);
      d.rect(12, 18, 76, 72, 7, "l");
      d.path("M19 18 L81 18 Q88 18 88 25 L88 38 L12 38 L12 25 Q12 18 19 18 Z", "m");
      d.rect(28, 10, 7, 16, 3.5, "i");
      d.rect(65, 10, 7, 16, 3.5, "i");
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
        const on = r === 1 && c === 2;
        d.rect(20 + c * 16, 45 + r * 14, 12, 10, 2.5, on ? "g" : "lg", on);
      }
      check(d, 58, 64, 3.2, "l", 2.6);
    },
  },
  {
    name: "clock",
    label: "24/7 clock",
    tags: ["24/7", "time", "fast", "quick", "hours", "anytime", "sleep", "minutes", "today"],
    draw: (d) => {
      shadow(d, 50, 93, 30);
      d.circ(26, 16, 9, "m");
      d.circ(74, 16, 9, "m");
      d.circ(50, 52, 38, "s");
      d.circ(50, 52, 30, "l");
      for (let k = 0; k < 12; k++) {
        const a = k * 30 * D2R;
        d.stroke([50 + Math.cos(a) * 25, 52 + Math.sin(a) * 25, 50 + Math.cos(a) * 28, 52 + Math.sin(a) * 28], "i", k % 3 ? 1.6 : 3);
      }
      d.stroke([50, 52, 50, 32], "i", 4);
      d.stroke([50, 52, 64, 60], "m", 4);
      d.circ(50, 52, 3.5, "i", false);
    },
  },
  {
    name: "moon",
    label: "Sells while you sleep",
    tags: ["sleep", "night", "24/7", "while you sleep", "anytime", "automation", "auto"],
    draw: (d) => {
      d.path("M56 10 C34 14 22 34 26 56 C30 78 52 92 74 86 C82 84 88 80 92 74 C72 80 50 68 46 48 C43 32 48 18 56 10 Z", "s");
      d.circ(48, 66, 4, "sd", false);
      d.circ(40, 40, 3, "sd", false);
      sparkle(d, 72, 24, 8, "l");
      sparkle(d, 86, 46, 5, "m");
      sparkle(d, 16, 20, 5, "l");
      d.text("z", 64, 46, 14, "m");
      d.text("z", 76, 36, 10, "m");
    },
  },
  {
    name: "shield",
    label: "Secure",
    tags: ["secure", "safe", "trust", "paystack", "protect", "verified", "fraud", "scam", "duka pay"],
    draw: (d) => {
      shadow(d, 50, 94, 26);
      d.path("M50 6 L86 18 L86 46 C86 68 70 84 50 92 C30 84 14 68 14 46 L14 18 Z", "g");
      d.path("M50 16 L76 25 L76 46 C76 63 65 75 50 82 C35 75 24 63 24 46 L24 25 Z", "gd", false);
      check(d, 50, 50, 14, "l", 7);
    },
  },
  {
    name: "seal",
    label: "Verified seal",
    tags: ["verified", "trust", "badge", "quality", "approved", "official", "seller"],
    draw: (d) => {
      d.poly([34, 62, 26, 94, 40, 86, 46, 96, 50, 66], "md");
      d.poly([66, 62, 74, 94, 60, 86, 54, 96, 50, 66], "md");
      d.star(50, 42, 38, 32, 16, "m", true, 0);
      d.circ(50, 42, 25, "l");
      check(d, 50, 42, 12, "g", 6);
    },
  },
  {
    name: "globe",
    label: "Own .com",
    tags: ["domain", ".com", "website", "web", "online", "pro", "brand", "link", "google", "search"],
    draw: (d) => {
      d.circ(46, 44, 36, "s");
      d.stroke("M46 8 C28 20 28 68 46 80 M46 8 C64 20 64 68 46 80 M46 8 L46 80", "i", 2.2);
      d.stroke([10, 44, 82, 44], "i", 2.2);
      d.stroke("M16 26 Q46 34 76 26 M16 62 Q46 54 76 62", "i", 2.2);
      d.rect(44, 70, 50, 22, 11, "m");
      d.text(".com", 69, 81.5, 14, "l");
    },
  },
  {
    name: "search",
    label: "Search",
    tags: ["google", "search", "found", "discover", "find", "seo", "visible", "customers"],
    draw: (d) => {
      d.rect(58, 60, 12, 34, 6, "i", true);
      d.rot(-45, 64, 77, () => d.rect(58, 60, 12, 34, 6, "m"));
      d.circ(42, 40, 30, "i");
      d.circ(42, 40, 23, "l", false);
      d.stroke("M28 34 C30 26 36 21 44 20", "lg", 4);
      d.star(42, 42, 9, 4, 5, "s", true);
    },
  },
  {
    name: "pin",
    label: "Location pin",
    tags: ["location", "nigeria", "lagos", "city", "local", "nationwide", "near", "map", "naija", "abuja"],
    draw: (d) => {
      d.ell(50, 92, 18, 4, "sh", false);
      d.path("M50 90 C50 90 20 60 20 38 C20 21 33 8 50 8 C67 8 80 21 80 38 C80 60 50 90 50 90 Z", "m");
      d.circ(50, 38, 16, "l");
      d.poly([38, 38, 50, 28, 62, 38], "g");
      d.rect(41, 37, 18, 12, 1, "g");
      d.rect(47.5, 41, 5, 8, 1, "l", false);
    },
  },
  {
    name: "naija",
    label: "Naija flag",
    tags: ["naija", "nigeria", "proudly", "made in nigeria", "independence", "local", "october"],
    draw: (d) => {
      d.rect(14, 8, 5, 86, 2, "i");
      d.path("M19 14 C40 8 56 24 86 16 L86 62 C56 70 40 54 19 60 Z", "l", false);
      d.path("M19 14 C26 12 32 12 38 13 L38 56.5 C32 56 26 57.5 19 60 Z", "g", false);
      d.path("M67 18.5 C73 18 79 17.5 86 16 L86 62 C79 64 73 64.5 67 64.6 Z", "g", false);
      d.stroke("M19 14 C40 8 56 24 86 16 L86 62 C56 70 40 54 19 60 Z", "i", OUT);
      d.circ(16.5, 8, 4, "s");
    },
  },
  {
    name: "gear",
    label: "Setup",
    tags: ["setup", "settings", "set up", "automation", "manage", "tools", "auto", "configure"],
    draw: (d) => {
      const gear = (cx: number, cy: number, r: number, teeth: number, f: Role) => {
        let p = "";
        for (let k = 0; k < teeth * 4; k++) {
          const a = ((k * 360) / (teeth * 4) - 90 + 360 / teeth / 8) * D2R;
          const rr = k % 4 < 2 ? r : r * 0.8;
          p += `${k ? "L" : "M"}${(cx + Math.cos(a) * rr).toFixed(2)} ${(cy + Math.sin(a) * rr).toFixed(2)} `;
        }
        d.path(`${p}Z`, f);
        d.circ(cx, cy, r * 0.36, "l");
      };
      gear(40, 56, 32, 9, "m");
      gear(76, 26, 17, 7, "s");
    },
  },
  {
    name: "clipboard",
    label: "Checklist",
    tags: ["checklist", "steps", "list", "plan", "how to", "guide", "todo", "tasks", "onboarding"],
    draw: (d) => {
      shadow(d, 50, 94, 30);
      d.rect(18, 12, 64, 80, 7, "md");
      d.rect(25, 20, 50, 66, 3, "l");
      d.rect(37, 6, 26, 13, 5, "i");
      for (let k = 0; k < 3; k++) {
        const y = 30 + k * 17;
        d.rect(31, y, 10, 10, 2.5, k < 2 ? "g" : "l");
        if (k < 2) check(d, 36, y + 5, 3, "l", 2.6);
        d.rect(46, y + 3, k === 1 ? 18 : 23, 4, 2, "lg", false);
      }
    },
  },
  {
    name: "sparkles",
    label: "Sparkles",
    tags: ["new", "magic", "ai", "easy", "beautiful", "shine", "special", "fresh"],
    draw: (d) => {
      sparkle(d, 42, 54, 34, "s");
      sparkle(d, 76, 22, 15, "m");
      sparkle(d, 80, 76, 10, "l");
      d.circ(18, 20, 4, "m");
    },
  },
  {
    name: "heart",
    label: "Heart",
    tags: ["love", "valentine", "customers", "loyal", "favourite", "like", "care", "thank"],
    draw: (d) => {
      shadow(d, 50, 94, 26);
      d.path("M50 86 C20 66 8 50 8 34 C8 20 18 10 31 10 C40 10 46 15 50 22 C54 15 60 10 69 10 C82 10 92 20 92 34 C92 50 80 66 50 86 Z", "m");
      d.stroke("M20 32 C20 25 25 20 31 20", "l", 4);
      sparkle(d, 84, 12, 6, "s");
    },
  },
  {
    name: "qr",
    label: "QR code",
    tags: ["qr", "scan", "link", "flyer", "print", "share", "offline"],
    draw: (d) => {
      shadow(d, 50, 94, 30);
      d.rect(12, 8, 76, 80, 9, "l");
      const finder = (x: number, y: number) => {
        d.rect(x, y, 20, 20, 3, "i", false);
        d.rect(x + 4, y + 4, 12, 12, 2, "l", false);
        d.rect(x + 7, y + 7, 6, 6, 1, "i", false);
      };
      finder(20, 16);
      finder(60, 16);
      finder(20, 60);
      const bits = [44, 16, 44, 24, 52, 20, 44, 40, 56, 44, 64, 44, 72, 44, 44, 52, 52, 56, 60, 60, 68, 64, 76, 60, 60, 72, 72, 72, 48, 64, 20, 44, 28, 48, 36, 44];
      for (let k = 0; k < bits.length; k += 2) d.rect(bits[k], bits[k + 1], 6, 6, 1, k % 6 ? "i" : "m", false);
    },
  },
  {
    name: "dress",
    label: "Fashion",
    tags: ["fashion", "clothes", "dress", "ankara", "boutique", "wear", "style", "aso ebi"],
    draw: (d) => {
      d.stroke("M50 4 C56 4 56 11 50 12 L50 16 M24 30 L50 16 L76 30", "i", 3);
      d.path("M38 16 L62 16 L60 32 L80 90 L20 90 L40 32 Z", "m");
      d.path("M42 16 C44 24 56 24 58 16", "l");
      d.rect(39, 32, 22, 6, 2, "s");
      for (const [x, y] of [[44, 52], [56, 56], [40, 70], [60, 74], [50, 82], [30, 84], [70, 84]]) d.circ(x, y, 3.2, "s", false);
      for (const [x, y] of [[50, 62], [36, 80], [64, 64]]) d.circ(x, y, 2.4, "g", false);
    },
  },
  {
    name: "sneaker",
    label: "Shoes",
    tags: ["shoes", "sneakers", "footwear", "fashion", "slides", "wear", "style"],
    draw: (d) => {
      shadow(d, 50, 86, 44);
      d.path("M8 70 L12 38 C22 42 32 40 40 32 L58 52 C72 56 86 58 92 66 L92 72 L8 72 Z", "m");
      d.path("M8 70 L12 38 C18 40 22 40 26 40 L24 70 Z", "s");
      d.stroke([44, 40, 52, 36, 48, 46, 56, 42, 52, 51, 60, 48], "l", 2.6);
      d.rect(6, 70, 88, 10, 5, "l");
      d.stroke([64, 62, 84, 64], "md", 3);
    },
  },
  {
    name: "headphones",
    label: "Gadgets",
    tags: ["gadgets", "electronics", "phones", "accessories", "tech", "headphones", "music"],
    draw: (d) => {
      d.arc(50, 54, 33, 180, 360, "i", 7);
      d.arc(50, 54, 33, 200, 340, "md", 2.5);
      d.rect(10, 48, 20, 34, 9, "m");
      d.rect(70, 48, 20, 34, 9, "m");
      d.rect(26, 54, 8, 22, 4, "i");
      d.rect(66, 54, 8, 22, 4, "i");
      d.rect(14, 54, 6, 10, 3, "s", false);
    },
  },
  {
    name: "beauty",
    label: "Beauty",
    tags: ["beauty", "skincare", "cosmetics", "perfume", "makeup", "hair", "salon", "glow"],
    draw: (d) => {
      shadow(d, 50, 93, 36);
      d.rect(36, 12, 24, 18, 4, "s");
      d.rect(42, 28, 12, 12, 2, "i");
      d.rect(24, 38, 48, 52, 10, "lg");
      d.rect(28, 56, 40, 30, 7, "m", false);
      d.rect(32, 62, 32, 12, 3, "l");
      d.rect(75, 60, 13, 30, 3, "i");
      d.path("M76 60 L76 46 L87 40 L87 60 Z", "r");
      sparkle(d, 18, 26, 6, "s");
    },
  },
  {
    name: "jollof",
    label: "Food",
    tags: ["food", "jollof", "rice", "restaurant", "kitchen", "chops", "catering", "small chops", "eat"],
    draw: (d) => {
      shadow(d, 50, 90, 38);
      d.stroke("M36 30 C32 24 40 20 36 12 M50 28 C46 22 54 18 50 10 M64 30 C60 24 68 20 64 12", "lg", 3);
      d.path("M18 50 C22 34 78 34 82 50 Z", "r");
      for (const [x, y, f] of [[34, 44, "g"], [46, 40, "s"], [58, 43, "g"], [68, 46, "s"], [40, 48, "s"], [52, 47, "g"]] as const) d.circ(x, y, 2.6, f, false);
      d.path("M10 50 L90 50 C88 72 72 86 50 86 C28 86 12 72 10 50 Z", "l");
      d.path("M16 60 L84 60", "l");
      d.stroke([17, 60, 83, 60], "m", 4);
    },
  },
  {
    name: "cake",
    label: "Cakes & pastries",
    tags: ["cake", "bakery", "pastries", "celebrate", "birthday", "food", "treats"],
    draw: (d) => {
      d.ell(50, 88, 40, 6, "lg");
      d.rect(22, 54, 56, 32, 4, "md");
      d.path("M20 54 C20 46 80 46 80 54 L80 62 C74 66 70 58 64 62 C58 66 54 58 48 62 C42 66 38 58 32 62 C26 66 22 60 20 62 Z", "l");
      d.rect(46, 30, 8, 20, 2, "s");
      d.path("M50 14 C56 22 56 28 50 28 C44 28 44 22 50 14 Z", "m");
      d.circ(34, 72, 3, "s", false);
      d.circ(50, 76, 3, "s", false);
      d.circ(66, 72, 3, "s", false);
    },
  },
  {
    name: "plant",
    label: "Home & living",
    tags: ["home", "decor", "plants", "furniture", "interior", "living", "household"],
    draw: (d) => {
      shadow(d, 50, 93, 24);
      d.stroke([50, 60, 50, 30], "gd", 3);
      d.ell(36, 38, 15, 7, "g", true, -35);
      d.ell(64, 32, 15, 7, "g", true, 30);
      d.ell(42, 18, 12, 6, "g", true, -70);
      d.ell(62, 50, 11, 5.5, "gd", true, 20);
      d.poly([32, 62, 68, 62, 63, 90, 37, 90], "m");
      d.rect(28, 56, 44, 9, 3, "md");
    },
  },
  {
    name: "service",
    label: "Services",
    tags: ["service", "booking", "appointment", "barber", "hair", "salon", "tailor", "repairs", "book"],
    draw: (d) => {
      d.circ(30, 72, 12, "m");
      d.circ(30, 72, 5, "l");
      d.circ(70, 72, 12, "m");
      d.circ(70, 72, 5, "l");
      d.stroke([38, 63, 62, 22], "i", 5);
      d.stroke([62, 63, 38, 22], "i", 5);
      d.stroke([38, 63, 62, 22], "lg", 2);
      d.stroke([62, 63, 38, 22], "lg", 2);
      d.circ(50, 43, 3, "s");
      sparkle(d, 84, 20, 6, "s");
    },
  },
  {
    name: "piggy",
    label: "Savings",
    tags: ["save", "savings", "free", "budget", "cost", "cheap", "money", "₦0", "profit"],
    draw: (d) => {
      shadow(d, 48, 93, 32);
      d.circ(50, 18, 9, "s");
      naira(d, 50, 18, 11, "sd");
      d.rect(26, 72, 10, 16, 3, "md");
      d.rect(58, 72, 10, 16, 3, "md");
      d.poly([30, 40, 34, 26, 44, 36], "md");
      d.ell(48, 58, 36, 26, "m");
      d.ell(84, 58, 7, 9, "md");
      d.circ(82, 56, 1.5, "i", false);
      d.circ(86, 60, 1.5, "i", false);
      d.circ(66, 50, 2.6, "i", false);
      d.rect(40, 34, 18, 4, 2, "i", false);
      d.stroke("M12 56 C6 52 8 46 12 48", "md", 3);
    },
  },
  {
    name: "people",
    label: "Customers",
    tags: ["customers", "people", "community", "audience", "followers", "team", "staff", "vendors"],
    draw: (d) => {
      shadow(d, 50, 92, 40);
      d.path("M8 90 C8 72 18 62 30 62 C42 62 52 72 52 90 Z", "s");
      d.circ(30, 46, 12, "sd");
      d.path("M48 90 C48 68 60 56 72 56 C84 56 94 68 94 90 Z", "m");
      d.circ(72, 38, 14, "md");
      d.path("M58 34 C58 22 86 20 86 34 C80 28 66 28 58 34 Z", "i");
      d.path("M18 44 C18 32 42 32 42 44 C36 38 24 38 18 44 Z", "i");
    },
  },
  {
    name: "star",
    label: "Star",
    tags: ["best", "quality", "top", "favourite", "star", "special", "featured"],
    draw: (d) => {
      shadow(d, 50, 92, 26);
      d.star(50, 50, 42, 18, 5, "s", true);
      d.star(50, 50, 30, 13, 5, "sd", false);
      d.star(50, 52, 22, 9.5, 5, "s", false);
      d.circ(42, 46, 2.6, "i", false);
      d.circ(58, 46, 2.6, "i", false);
      d.stroke("M43 56 Q50 62 57 56", "i", 2.6);
    },
  },
];

const byName = new Map(CLIPS.map((c) => [c.name, c]));
export const clipByName = (name: string) => byName.get(name);
export const CLIP_NAMES = CLIPS.map((c) => c.name);

/** Clip art that suits some copy, best match first (by tag words). */
export function clipsFor(text: string, fallback: string[] = ["store", "phone", "bag"]): string[] {
  const t = ` ${text.toLowerCase().replace(/\*/g, "")} `;
  const scored = CLIPS.map((c) => ({ c, s: c.tags.reduce((n, tag) => n + (t.includes(tag) ? (tag.length > 5 ? 2 : 1) : 0), 0) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .map((x) => x.c.name);
  return scored.length ? scored : fallback;
}
