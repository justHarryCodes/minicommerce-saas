// The "app ad" look: floating UI cards, metal phone rims, ribbons and orbit
// rings. Everything is drawn in vectors on the canvas, so it stays sharp at
// any size and every colour follows the poster's palette.

import { cover, drawIcon, label, onColor, withAlpha, type Assets, type Ctx } from "./render";
import type { DecoEl, UiEl, UiKind } from "./types";

const TAU = Math.PI * 2;

/** Card height ÷ width, per kind */
export const UI_RATIO: Record<UiKind, number> = {
  search: 0.17,
  cart: 0.4,
  paid: 0.36,
  link: 0.18,
  callout: 0.3,
  stat: 0.58,
  delivery: 0.42,
  feature: 0.22,
  notify: 0.24,
  social: 0.22,
  product: 1.22,
  info: 0.66,
};

/** The soft, wide shadow premium UI mockups use */
export function softShadow(ctx: Ctx, u: number, k = 1) {
  ctx.shadowColor = `rgba(15,15,25,${0.18 * k})`;
  ctx.shadowBlur = 60 * u * k;
  ctx.shadowOffsetY = 26 * u * k;
  ctx.shadowOffsetX = 0;
}
function noShadow(ctx: Ctx) {
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
}
function rr(ctx: Ctx, x: number, y: number, w: number, h: number, r: number | number[]) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** Splits text into at most `lines` lines that fit `maxW` */
function wrap(ctx: Ctx, text: string, font: string, maxW: number, lines: number): string[] {
  ctx.font = font;
  const out: string[] = [];
  let cur = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = cur ? `${cur} ${word}` : word;
    if (ctx.measureText(next).width > maxW && cur) {
      out.push(cur);
      cur = word;
    } else cur = next;
  }
  if (cur) out.push(cur);
  if (out.length > lines) {
    const head = out.slice(0, lines);
    head[lines - 1] = `${head[lines - 1]}…`;
    return head;
  }
  return out;
}

export function drawUi(ctx: Ctx, el: UiEl, assets: Assets, u: number) {
  const { x, y, w, accent } = el;
  const h = w * UI_RATIO[el.kind];
  const dark = Boolean(el.dark);
  const card = dark ? "#18181B" : "#FFFFFF";
  const ink = dark ? "#FAFAFA" : "#09090B";
  const muted = dark ? "#A1A1AA" : "#71717A";
  const line = dark ? "rgba(255,255,255,0.08)" : "rgba(9,9,11,0.06)";
  const on = onColor(accent);
  const s = w / 100; // a 100-unit grid across the card
  const T = (text: string, vx: number, vy: number, size: number, weight: 500 | 600 | 700 | 800, color: string, align: "left" | "center" | "right" = "left", maxW = 100, font: "display" | "body" = "body") =>
    label(ctx, text, x + vx * s, y + vy * s, size * s, weight, font, color, align, maxW * s);
  const I = (name: string, vx: number, vy: number, size: number, color: string) => drawIcon(ctx, name, x + vx * s, y + vy * s, size * s, color);
  const tile = (vx: number, vy: number, size: number, fill: string, icon: string, color: string, round = 0.3) => {
    rr(ctx, x + vx * s, y + vy * s, size * s, size * s, size * s * round);
    ctx.fillStyle = fill;
    ctx.fill();
    I(icon, vx + size / 2, vy + size / 2, size * 0.52, color);
  };

  // The card itself
  if (el.kind === "feature") {
    // A chunky key-cap card with a darker edge underneath
    ctx.fillStyle = withAlpha("#000000", 0.35);
    rr(ctx, x, y + h * 0.16, w, h, h * 0.22);
    ctx.fill();
    softShadow(ctx, u, 0.8);
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, accent);
    g.addColorStop(1, withAlpha(accent, 0.92));
    ctx.fillStyle = g;
    rr(ctx, x, y, w, h, h * 0.22);
    ctx.fill();
    noShadow(ctx);
    ctx.fillStyle = "rgba(255,255,255,0.28)";
    rr(ctx, x + h * 0.08, y + h * 0.06, w - h * 0.16, h * 0.08, h * 0.04);
    ctx.fill();
    I(el.icon ?? "check", 11, UI_RATIO.feature * 50, 9, on);
    ctx.fillStyle = withAlpha(on, 0.35);
    ctx.fillRect(x + 21 * s, y + h * 0.24, Math.max(1, 0.5 * s), h * 0.52);
    const lines = wrap(ctx, (el.title ?? "").toUpperCase(), `800 ${6.2 * s}px "StudioBody", system-ui, sans-serif`, 72 * s, 2);
    lines.forEach((ln, i) => T(ln, 26, UI_RATIO.feature * 50 + (i - (lines.length - 1) / 2) * 7.4, 6.2, 800, on, "left", 72));
    return;
  }

  if (el.kind === "social") {
    // Glossy app-style tiles for the places Duka stores get shared
    const tiles: [string, string | [string, string, string], string][] = [
      ["whatsapp", "#25D366", "#ffffff"],
      ["instagram", ["#FEDA75", "#D62976", "#4F5BD5"], "#ffffff"],
      ["tiktok", "#111111", "#ffffff"],
      ["facebook", "#1877F2", "#ffffff"],
      ["x", "#000000", "#ffffff"],
    ];
    const n = tiles.length;
    const size = h * 0.86, gap = (w - size * n) / (n - 1);
    tiles.forEach(([name, bg, fg], i) => {
      const tx0 = x + i * (size + gap), ty0 = y + (h - size) / 2 + (i % 2 ? h * 0.06 : -h * 0.04);
      softShadow(ctx, u, 0.7);
      if (Array.isArray(bg)) {
        const g = ctx.createLinearGradient(tx0, ty0 + size, tx0 + size, ty0);
        g.addColorStop(0, bg[0]);
        g.addColorStop(0.5, bg[1]);
        g.addColorStop(1, bg[2]);
        ctx.fillStyle = g;
      } else ctx.fillStyle = bg;
      rr(ctx, tx0, ty0, size, size, size * 0.26);
      ctx.fill();
      noShadow(ctx);
      const gl = ctx.createLinearGradient(0, ty0, 0, ty0 + size * 0.5);
      gl.addColorStop(0, "rgba(255,255,255,0.35)");
      gl.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = gl;
      rr(ctx, tx0 + size * 0.06, ty0 + size * 0.05, size * 0.88, size * 0.45, size * 0.2);
      ctx.fill();
      const cx = tx0 + size / 2, cy = ty0 + size / 2;
      ctx.strokeStyle = fg;
      ctx.fillStyle = fg;
      ctx.lineWidth = size * 0.075;
      switch (name) {
        case "whatsapp":
          drawIcon(ctx, "whatsapp", cx, cy, size * 0.58, fg);
          break;
        case "instagram":
          rr(ctx, cx - size * 0.24, cy - size * 0.24, size * 0.48, size * 0.48, size * 0.14);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(cx, cy, size * 0.11, 0, TAU);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(cx + size * 0.15, cy - size * 0.15, size * 0.03, 0, TAU);
          ctx.fill();
          break;
        case "tiktok":
          label(ctx, "♪", cx + size * 0.03, cy + size * 0.03, size * 0.62, 800, "display", "#25F4EE", "center");
          label(ctx, "♪", cx - size * 0.01, cy, size * 0.62, 800, "display", "#FE2C55", "center");
          label(ctx, "♪", cx + size * 0.01, cy + size * 0.015, size * 0.62, 800, "display", fg, "center");
          break;
        case "facebook":
          label(ctx, "f", cx + size * 0.02, cy + size * 0.06, size * 0.7, 800, "display", fg, "center");
          break;
        case "x":
          label(ctx, "X", cx, cy + size * 0.02, size * 0.52, 700, "body", fg, "center");
          break;
      }
    });
    return;
  }

  softShadow(ctx, u, el.kind === "search" || el.kind === "link" ? 0.7 : 1);
  ctx.fillStyle = card;
  rr(ctx, x, y, w, h, el.kind === "search" ? h / 2 : Math.min(h * 0.22, 7 * s));
  ctx.fill();
  noShadow(ctx);
  ctx.strokeStyle = line;
  ctx.lineWidth = Math.max(1, 0.35 * s);
  ctx.stroke();

  const H = h / s; // card height in grid units
  switch (el.kind) {
    case "search": {
      I("search", 9, H / 2, 6, muted);
      T(el.title ?? "Search products…", 17, H / 2, 5.4, 600, muted, "left", 62);
      ctx.beginPath();
      ctx.arc(x + (100 - H / 2) * s, y + h / 2, h * 0.36, 0, TAU);
      ctx.fillStyle = accent;
      ctx.fill();
      I("search", 100 - H / 2, H / 2, 5.4, on);
      break;
    }
    case "cart": {
      const ph = H - 8;
      ctx.save();
      rr(ctx, x + 4 * s, y + 4 * s, ph * s, ph * s, 4 * s);
      ctx.fillStyle = dark ? "#27272A" : "#F4F4F5";
      ctx.fill();
      ctx.clip();
      const img = el.img ? assets.get(el.img) : undefined;
      if (img) cover(ctx, img, x + 4 * s, y + 4 * s, ph * s, ph * s, el.img);
      else I(el.icon ?? "bag", 4 + ph / 2, 4 + ph / 2, ph * 0.45, muted);
      ctx.restore();
      const tx = ph + 10;
      T(el.title ?? "Quilted handbag", tx, 10, 5.6, 800, ink, "left", 96 - tx);
      T(el.value ?? "₦28,500", tx, 19, 6.4, 800, accent === "#09090B" ? ink : accent, "left", 96 - tx, "display");
      rr(ctx, x + tx * s, y + 25 * s, 36 * s, 9 * s, 4.5 * s);
      ctx.fillStyle = accent;
      ctx.fill();
      T(el.sub ?? "Add to cart", tx + 18, 29.6, 4.2, 800, on, "center", 34);
      break;
    }
    case "paid": {
      ctx.beginPath();
      ctx.arc(x + 15 * s, y + H / 2 * s, 9 * s, 0, TAU);
      ctx.fillStyle = "#16A34A";
      ctx.fill();
      I("check", 15, H / 2, 9, "#ffffff");
      T(el.title ?? "Payment received", 30, H / 2 - 8.5, 5.2, 700, muted, "left", 66);
      T(el.value ?? "₦24,000", 30, H / 2 + 0.5, 9.5, 800, ink, "left", 66, "display");
      T(el.sub ?? "Duka Pay · just now", 30, H / 2 + 9.5, 4.4, 600, "#16A34A", "left", 66);
      break;
    }
    case "link": {
      tile(4, 3, H - 6, withAlpha(accent, 0.14), el.icon ?? "globe", accent === "#09090B" ? ink : accent, 0.5);
      T(el.title ?? "yourbrand.dukanigeria.com", H + 3, H / 2, 5.2, 800, ink, "left", 96 - H - 22);
      rr(ctx, x + 79 * s, y + (H / 2 - 4.5) * s, 17 * s, 9 * s, 4.5 * s);
      ctx.fillStyle = dark ? "#27272A" : "#F4F4F5";
      ctx.fill();
      T(el.sub ?? "Copy", 87.5, H / 2, 4, 800, ink, "center", 16);
      break;
    }
    case "callout": {
      tile(6, H / 2 - 9, 18, accent, el.icon ?? "check", on);
      const lines = wrap(ctx, el.title ?? "", `800 ${6.6 * s}px "StudioBody", system-ui, sans-serif`, 66 * s, 2);
      lines.forEach((ln, i) => T(ln, 30, H / 2 + (i - (lines.length - 1) / 2) * 8, 6.6, 800, ink, "left", 66));
      break;
    }
    case "stat": {
      T(el.title ?? "This week", 7, 10, 4.8, 700, muted, "left", 60);
      T(el.value ?? "₦186,500", 7, 21, 10, 800, ink, "left", 86, "display");
      if (el.sub) {
        ctx.font = `800 ${4 * s}px "StudioBody", system-ui, sans-serif`;
        const pw = ctx.measureText(el.sub).width / s + 7;
        rr(ctx, x + (93 - pw) * s, y + 6 * s, pw * s, 8 * s, 4 * s);
        ctx.fillStyle = withAlpha("#16A34A", 0.12);
        ctx.fill();
        T(el.sub, 93 - pw / 2, 10, 4, 800, "#16A34A", "center", pw);
      }
      // Sparkline with a soft fill underneath
      const pts = [0.3, 0.42, 0.36, 0.55, 0.5, 0.7, 0.62, 0.86, 0.8, 1];
      const gx = 7, gw = 86, gy = 31, gh = H - 37;
      const P = pts.map((v, i) => [x + (gx + (i / (pts.length - 1)) * gw) * s, y + (gy + gh - v * gh) * s] as const);
      ctx.beginPath();
      P.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
      ctx.lineTo(x + (gx + gw) * s, y + (gy + gh) * s);
      ctx.lineTo(x + gx * s, y + (gy + gh) * s);
      const fill = ctx.createLinearGradient(0, y + gy * s, 0, y + (gy + gh) * s);
      fill.addColorStop(0, withAlpha(accent, 0.35));
      fill.addColorStop(1, withAlpha(accent, 0));
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.beginPath();
      P.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.6 * s;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.stroke();
      const [lx, ly] = P[P.length - 1];
      ctx.beginPath();
      ctx.arc(lx, ly, 2.4 * s, 0, TAU);
      ctx.fillStyle = card;
      ctx.fill();
      ctx.lineWidth = 1.4 * s;
      ctx.stroke();
      break;
    }
    case "delivery": {
      tile(5, 5, 14, withAlpha(accent, 0.14), "truck", accent === "#09090B" ? ink : accent, 0.35);
      T(el.title ?? "Order #1042", 24, 9.5, 5.4, 800, ink, "left", 50);
      T(el.sub ?? "Out for delivery", 24, 16.5, 4.4, 600, muted, "left", 50);
      T(el.value ?? "Today", 95, 9.5, 4.4, 800, "#16A34A", "right", 30);
      const by = 29, n = 4, done = 3;
      ctx.fillStyle = dark ? "#27272A" : "#F4F4F5";
      rr(ctx, x + 8 * s, y + (by - 1) * s, 84 * s, 2 * s, s);
      ctx.fill();
      ctx.fillStyle = accent;
      rr(ctx, x + 8 * s, y + (by - 1) * s, (84 * (done - 1)) / (n - 1) * s, 2 * s, s);
      ctx.fill();
      ["Paid", "Packed", "On the way", "Delivered"].forEach((stp, i) => {
        const cx = 8 + (84 * i) / (n - 1);
        ctx.beginPath();
        ctx.arc(x + cx * s, y + by * s, 3 * s, 0, TAU);
        ctx.fillStyle = i < done ? accent : dark ? "#3F3F46" : "#E4E4E7";
        ctx.fill();
        if (i < done) I("check", cx, by, 3.4, on);
        T(stp, cx, by + 7.5, 3.4, 700, i < done ? ink : muted, i === 0 ? "left" : i === n - 1 ? "right" : "center", 30);
      });
      break;
    }
    case "product": {
      // A big menu-style card: photo, price notch, name and chips
      const ih = 78;
      ctx.save();
      rr(ctx, x + 5 * s, y + 5 * s, 90 * s, ih * s, 6 * s);
      ctx.fillStyle = withAlpha(accent, 0.16);
      ctx.fill();
      ctx.clip();
      const img = el.img ? assets.get(el.img) : undefined;
      if (img) cover(ctx, img, x + 5 * s, y + 5 * s, 90 * s, ih * s, el.img);
      ctx.fillStyle = accent;
      ctx.fillRect(x + 5 * s, y + (5 + ih - 9) * s, 90 * s, 9 * s);
      ctx.restore();
      T(el.sub ?? "Free store link · order in minutes", 50, 5 + ih - 4.5, 3.8, 700, on, "center", 84);
      ctx.font = `800 ${7 * s}px "StudioDisplay", system-ui, sans-serif`;
      const pw = ctx.measureText(el.value ?? "").width / s + 10;
      rr(ctx, x + (100 - pw - 1) * s, y + 1 * s, (pw + 1) * s, 14 * s, [0, 7 * s, 0, 7 * s]);
      ctx.fillStyle = card;
      ctx.fill();
      T(el.value ?? "₦0", 100 - pw / 2 - 0.5, 8, 7, 800, ink, "center", pw, "display");
      T(el.title ?? "Product", 6, ih + 15, 7.2, 800, ink, "left", 58, "display");
      T("Order now ↗", 95, ih + 15, 4.6, 800, ink, "right", 34);
      ctx.fillStyle = ink;
      ctx.fillRect(x + 70 * s, y + (ih + 18.5) * s, 25 * s, 0.5 * s);
      let cx = 6;
      for (const chip of (el.points ?? []).slice(0, 4)) {
        ctx.font = `700 ${3.6 * s}px "StudioBody", system-ui, sans-serif`;
        const cw = ctx.measureText(chip).width / s + 7;
        if (cx + cw > 95) break;
        rr(ctx, x + cx * s, y + (ih + 24) * s, cw * s, 8 * s, 4 * s);
        ctx.fillStyle = withAlpha(accent, 0.18);
        ctx.fill();
        T(chip, cx + cw / 2, ih + 28, 3.6, 700, ink, "center", cw);
        cx += cw + 2.5;
      }
      break;
    }
    case "info": {
      tile(6, 7, 14, accent, el.icon ?? "check", on, 0.32);
      T(el.title ?? "", 24, 14, 8.2, 800, ink, "left", 72, "display");
      (el.points ?? []).slice(0, 3).forEach((pt, i) => {
        const vy = 31 + i * 10.5;
        ctx.beginPath();
        ctx.arc(x + 9 * s, y + vy * s, 1.6 * s, 0, TAU);
        ctx.fillStyle = accent;
        ctx.fill();
        T(pt, 14, vy, 5.6, 600, dark ? "#E4E4E7" : "#3F3F46", "left", 82);
      });
      break;
    }
    case "notify": {
      tile(4, 4, H - 8, accent, el.icon ?? "bag", on, 0.28);
      T(el.title ?? "New order", H + 1, H / 2 - 4, 5.4, 800, ink, "left", 70 - H);
      T(el.sub ?? "Adire two-piece · ₦24,000", H + 1, H / 2 + 4.5, 4.6, 600, muted, "left", 96 - H);
      T(el.value ?? "now", 96, H / 2 - 4, 4, 600, muted, "right", 20);
      break;
    }
  }
}

/** Ribbons, orbit rings, slabs and glowing lines */
export function drawProDeco(ctx: Ctx, el: DecoEl, u: number): boolean {
  const { x, y, w, h, color } = el;
  const c2 = el.color2 ?? color;
  const lw = el.line ?? Math.max(4 * u, Math.min(w, h) * 0.05);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  switch (el.kind) {
    case "swoosh": {
      // One long ribbon that sweeps across the box, with a thin echo
      const g = ctx.createLinearGradient(x, y + h, x + w, y);
      g.addColorStop(0, withAlpha(color, 0));
      g.addColorStop(0.35, color);
      g.addColorStop(1, c2);
      const path = (dy: number) => {
        ctx.beginPath();
        ctx.moveTo(x, y + h * 0.78 + dy);
        ctx.bezierCurveTo(x + w * 0.3, y + h * 1.05 + dy, x + w * 0.42, y + h * 0.1 + dy, x + w * 0.66, y + h * 0.3 + dy);
        ctx.bezierCurveTo(x + w * 0.84, y + h * 0.46 + dy, x + w * 0.9, y + h * 0.05 + dy, x + w, y + dy);
      };
      ctx.strokeStyle = g;
      ctx.lineWidth = lw;
      path(0);
      ctx.stroke();
      ctx.globalAlpha *= 0.45;
      ctx.lineWidth = lw * 0.22;
      path(lw * 1.6);
      ctx.stroke();
      return true;
    }
    case "orbit": {
      // A tilted ring that fades out at the back
      const cx = x + w / 2, cy = y + h / 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.28);
      const g = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
      g.addColorStop(0, withAlpha(color, 0.05));
      g.addColorStop(0.5, color);
      g.addColorStop(1, withAlpha(c2, 0.15));
      ctx.strokeStyle = g;
      ctx.lineWidth = lw;
      ctx.shadowColor = withAlpha(color, 0.6);
      ctx.shadowBlur = lw * 2.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, TAU);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.shadowColor = "transparent";
      ctx.fillStyle = color;
      [0.35, 2.6].forEach((a, i) => {
        ctx.beginPath();
        ctx.arc(Math.cos(a) * (w / 2), Math.sin(a) * (h / 2), lw * (i ? 0.9 : 1.4), 0, TAU);
        ctx.fill();
      });
      ctx.restore();
      return true;
    }
    case "slabs": {
      // Three slanted bars stepping down the box (a bold brand accent)
      const n = 3;
      for (let i = 0; i < n; i++) {
        const bh = h / (n * 1.6);
        const by = y + i * bh * 1.6;
        const sk = bh * 0.9;
        const bx = x + (i % 2) * w * 0.18;
        ctx.beginPath();
        ctx.moveTo(bx + sk, by);
        ctx.lineTo(x + w, by);
        ctx.lineTo(x + w, by + bh);
        ctx.lineTo(bx, by + bh);
        ctx.closePath();
        ctx.fillStyle = i === 1 ? c2 : color;
        ctx.fill();
      }
      return true;
    }
    case "seal":
    case "hangtag":
    case "pinbadge":
    case "ribbon":
      drawBadge(ctx, el, u);
      return true;
    case "glowline": {
      const g = ctx.createLinearGradient(x, 0, x + w, 0);
      g.addColorStop(0, withAlpha(color, 0));
      g.addColorStop(0.5, color);
      g.addColorStop(1, withAlpha(color, 0));
      ctx.strokeStyle = g;
      ctx.lineWidth = lw;
      ctx.shadowColor = color;
      ctx.shadowBlur = lw * 6;
      ctx.beginPath();
      ctx.moveTo(x, y + h / 2);
      ctx.lineTo(x + w, y + h / 2);
      ctx.stroke();
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.shadowColor = "transparent";
      return true;
    }
  }
  return false;
}

/** The biggest size (up to max) at which a word fits a width */
function fitSize(ctx: Ctx, text: string, max: number, width: number, weight = 800) {
  ctx.font = `${weight} 100px "StudioDisplay", system-ui, sans-serif`;
  const w = ctx.measureText(text).width || 1;
  return Math.min(max, (100 * width) / w);
}

/**
 * Sale badges, drawn so their words are always Duka's own: a zig-zag seal, a
 * swing tag on a string, a map-pin badge and a two-colour ribbon.
 */
function drawBadge(ctx: Ctx, el: DecoEl, u: number) {
  const { x, y, w, h, color } = el;
  const c2 = el.color2 ?? "#09090B";
  const ink = el.ink ?? onColor(color);
  const ink2 = el.ink2 ?? ink;
  const t1 = (el.text ?? "").toUpperCase();
  const t2 = (el.text2 ?? "").toUpperCase();
  const cx = x + w / 2;
  const shade = (c: string, top: number, bottom: number) => {
    const g = ctx.createLinearGradient(0, top, 0, bottom);
    g.addColorStop(0, c);
    g.addColorStop(1, mix(c, "#000000", 0.22));
    return g;
  };
  switch (el.kind) {
    case "seal": {
      const r = Math.min(w, h) / 2;
      const cy = y + h / 2;
      const n = 28;
      ctx.beginPath();
      for (let i = 0; i <= n * 2; i++) {
        const a = (i / (n * 2)) * TAU - Math.PI / 2;
        const rr2 = i % 2 ? r * 0.9 : r;
        ctx.lineTo(cx + Math.cos(a) * rr2, cy + Math.sin(a) * rr2);
      }
      ctx.closePath();
      softShadow(ctx, u, 0.8);
      ctx.fillStyle = shade(color, cy - r, cy + r);
      ctx.fill();
      noShadow(ctx);
      ctx.strokeStyle = withAlpha(ink, 0.85);
      ctx.lineWidth = Math.max(1.5, r * 0.018);
      ctx.setLineDash([r * 0.035, r * 0.035]);
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.76, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      const s1 = fitSize(ctx, t1, r * 0.62, r * 1.2);
      label(ctx, t1, cx, cy - (t2 ? r * 0.12 : 0), s1, 800, "display", el.ink2 ?? ink, "center");
      if (t2) label(ctx, t2, cx, cy + r * 0.38, fitSize(ctx, t2, r * 0.24, r * 1.05), 800, "display", ink, "center");
      return;
    }
    case "hangtag": {
      const tw = w * 0.78;
      const tx0 = cx - tw / 2;
      const top = y + h * 0.18;
      const bot = y + h;
      const notch = tw * 0.32;
      // the string
      ctx.strokeStyle = el.color2 ?? "#E11D48";
      ctx.lineWidth = Math.max(2, w * 0.022);
      ctx.beginPath();
      ctx.moveTo(cx, top + notch * 0.55);
      ctx.bezierCurveTo(cx - w * 0.05, y + h * 0.08, cx + w * 0.18, y, cx + w * 0.1, y - h * 0.02);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(tx0 + w * 0.04, top + notch);
      ctx.lineTo(cx, top);
      ctx.lineTo(tx0 + tw - w * 0.04, top + notch);
      ctx.lineTo(tx0 + tw, top + notch + w * 0.04);
      ctx.lineTo(tx0 + tw, bot - w * 0.05);
      ctx.quadraticCurveTo(tx0 + tw, bot, tx0 + tw - w * 0.05, bot);
      ctx.lineTo(tx0 + w * 0.05, bot);
      ctx.quadraticCurveTo(tx0, bot, tx0, bot - w * 0.05);
      ctx.lineTo(tx0, top + notch + w * 0.04);
      ctx.closePath();
      softShadow(ctx, u, 0.8);
      ctx.fillStyle = shade(color, top, bot);
      ctx.fill();
      noShadow(ctx);
      // stitching and the eyelet
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = withAlpha(ink, 0.6);
      ctx.lineWidth = Math.max(1.2, w * 0.01);
      ctx.setLineDash([w * 0.03, w * 0.025]);
      rr(ctx, tx0 + w * 0.045, top + notch * 0.55, tw - w * 0.09, bot - top - notch * 0.55 - w * 0.045, w * 0.04);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      ctx.beginPath();
      ctx.arc(cx, top + notch * 0.55, w * 0.05, 0, TAU);
      ctx.fillStyle = "#E4E4E7";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, top + notch * 0.55, w * 0.028, 0, TAU);
      ctx.fillStyle = mix(color, "#000000", 0.4);
      ctx.fill();
      const mid = top + notch + (bot - top - notch) / 2;
      label(ctx, t1, cx, mid - (t2 ? (bot - top) * 0.08 : 0), fitSize(ctx, t1, tw * 0.42, tw * 0.78), 800, "display", ink, "center");
      if (t2) label(ctx, t2, cx, mid + (bot - top) * 0.2, fitSize(ctx, t2, tw * 0.22, tw * 0.74), 800, "display", ink2, "center");
      return;
    }
    case "pinbadge": {
      const bh = h * 0.82;
      const r = w * 0.12;
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + bh - r);
      ctx.quadraticCurveTo(x + w, y + bh, x + w - r, y + bh);
      ctx.lineTo(cx + w * 0.12, y + bh);
      ctx.lineTo(cx, y + h);
      ctx.lineTo(cx - w * 0.12, y + bh);
      ctx.lineTo(x + r, y + bh);
      ctx.quadraticCurveTo(x, y + bh, x, y + bh - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
      softShadow(ctx, u, 1);
      ctx.fillStyle = shade(color, y, y + bh);
      ctx.fill();
      noShadow(ctx);
      // a contrasting strip across the top, like a label
      const sh = bh * 0.24;
      ctx.save();
      ctx.clip();
      ctx.fillStyle = c2;
      ctx.fillRect(x - w * 0.04, y + bh * 0.1, w * 0.9, sh);
      ctx.restore();
      const top = t2 || t1;
      const big = t2 ? t1 : "";
      label(ctx, top, x + w * 0.42, y + bh * 0.1 + sh / 2, fitSize(ctx, top, sh * 0.62, w * 0.76), 800, "display", onColor(c2), "center");
      if (big) label(ctx, big, cx, y + bh * 0.63, fitSize(ctx, big, bh * 0.42, w * 0.82), 800, "display", ink, "center");
      return;
    }
    case "ribbon": {
      // Two slanted slabs: the top one in the second colour, the bottom in the brand colour
      const sk = h * 0.12;
      const slab = (sx: number, sy: number, sw: number, shh: number, fill: string | CanvasGradient) => {
        ctx.beginPath();
        ctx.moveTo(sx + sk, sy);
        ctx.lineTo(sx + sw, sy);
        ctx.lineTo(sx + sw - sk, sy + shh);
        ctx.lineTo(sx, sy + shh);
        ctx.closePath();
        softShadow(ctx, u, 0.6);
        ctx.fillStyle = fill;
        ctx.fill();
        noShadow(ctx);
      };
      const h1 = h * 0.42;
      const h2 = h * 0.5;
      slab(x + w * 0.02, y, w * 0.8, h1, c2);
      slab(x + w * 0.12, y + h1 * 0.92, w * 0.86, h2, shade(color, y + h1, y + h));
      // the fold under the bottom slab
      ctx.beginPath();
      ctx.moveTo(x + w * 0.12, y + h1 * 0.92 + h2);
      ctx.lineTo(x + w * 0.2, y + h);
      ctx.lineTo(x + w * 0.26, y + h1 * 0.92 + h2);
      ctx.fillStyle = mix(color, "#000000", 0.35);
      ctx.fill();
      label(ctx, t2 ? t1 : "", x + w * 0.42, y + h1 / 2, fitSize(ctx, t1, h1 * 0.6, w * 0.66), 800, "display", onColor(c2), "center");
      label(ctx, t2 || t1, x + w * 0.55, y + h1 * 0.92 + h2 / 2, fitSize(ctx, t2 || t1, h2 * 0.62, w * 0.72), 800, "display", ink, "center");
      // little confetti dots
      ctx.fillStyle = c2;
      for (const [dx, dy, dr] of [[0.96, 0.08, 0.035], [1.02, 0.3, 0.02], [0.02, 0.98, 0.03]] as const) {
        ctx.beginPath();
        ctx.arc(x + w * dx, y + h * dy, w * dr, 0, TAU);
        ctx.fill();
      }
      return;
    }
  }
}

function mix(a: string, b: string, t: number) {
  const p = (c: string) => {
    const n = parseInt(c.replace("#", "").slice(0, 6), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  if (!a.startsWith("#")) return a;
  const [r1, g1, b1] = p(a);
  const [r2, g2, b2] = p(b);
  const m = (v1: number, v2: number) => Math.round(v1 + (v2 - v1) * t);
  return `rgb(${m(r1, r2)},${m(g1, g2)},${m(b1, b2)})`;
}
