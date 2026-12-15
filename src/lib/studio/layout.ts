// Text layout shared by the renderer and the templates. Pure: it takes a
// `measure` function, so templates can size text the same way the canvas
// will draw it (and tests can use an approximate measure without a canvas).

import type { TextEl } from "./types";

export type Measure = (text: string, font: string, tracking?: number) => number;

export const FAMILY = { display: '"StudioDisplay"', body: '"StudioBody"' } as const;

export const fontFor = (el: Pick<TextEl, "font" | "weight" | "size">) =>
  `${el.weight} ${Math.round(el.size)}px ${FAMILY[el.font]}, system-ui, sans-serif`;

export interface Tok {
  text: string;
  accent: boolean;
  w: number;
  /** Drawn right after the previous token, with no space */
  glue?: boolean;
}

export interface TextLayout {
  lines: { toks: Tok[]; w: number }[];
  lineH: number;
  space: number;
  height: number;
}

/**
 * "Sell *more* online" → words, each flagged when it sits inside stars.
 * `glue` marks a word that touches the previous one ("*smarter*," → the
 * comma), so no space goes between them and they never split across lines.
 */
function words(text: string): { text: string; accent: boolean; br: boolean; glue: boolean }[] {
  const out: { text: string; accent: boolean; br: boolean; glue: boolean }[] = [];
  let accent = false;
  let prevEndsWord = false;
  for (const [i, part] of text.split("*").entries()) {
    if (i > 0) accent = !accent;
    for (const [j, line] of part.split("\n").entries()) {
      if (j > 0) out.push({ text: "", accent, br: true, glue: false });
      const startsTight = j === 0 && i > 0 && prevEndsWord && /^\S/.test(line);
      line.split(/\s+/).filter(Boolean).forEach((w, k) => out.push({ text: w, accent, br: false, glue: k === 0 && startsTight }));
    }
    if (part.length) prevEndsWord = /\S$/.test(part);
  }
  return out;
}

export function layoutText(el: Pick<TextEl, "text" | "size" | "font" | "weight" | "w" | "lineHeight" | "maxLines" | "upper" | "tracking">, measure: Measure): TextLayout {
  const font = fontFor(el);
  const src = el.upper ? el.text.toUpperCase() : el.text;
  const space = measure(" ", font, el.tracking);
  const lineH = el.size * (el.lineHeight ?? (el.font === "display" ? 1.08 : 1.35));
  const lines: { toks: Tok[]; w: number }[] = [{ toks: [], w: 0 }];

  for (const wd of words(src)) {
    let line = lines[lines.length - 1];
    if (wd.br) {
      lines.push({ toks: [], w: 0 });
      continue;
    }
    const w = measure(wd.text, font, el.tracking);
    const gap = line.toks.length && !wd.glue ? space : 0;
    if (line.toks.length && !wd.glue && line.w + gap + w > el.w) {
      line = { toks: [], w: 0 };
      lines.push(line);
    }
    line.w += (line.toks.length && !wd.glue ? space : 0) + w;
    line.toks.push({ text: wd.text, accent: wd.accent, w, glue: wd.glue && line.toks.length > 0 });
  }

  // Too many lines: keep the first maxLines and end with "…"
  if (el.maxLines && lines.length > el.maxLines) {
    lines.length = el.maxLines;
    const last = lines[lines.length - 1];
    const tail = last.toks[last.toks.length - 1];
    if (tail) {
      tail.text = `${tail.text.replace(/[.,;:!?]+$/, "")}…`;
      const nw = measure(tail.text, font, el.tracking);
      last.w += nw - tail.w;
      tail.w = nw;
    }
  }
  const used = lines.filter((l, i) => l.toks.length || i < lines.length - 1);
  return { lines: used, lineH, space, height: used.length ? lineH * used.length : 0 };
}

/** Rough measure for tests and server-side checks (no canvas). */
export const approxMeasure: Measure = (text, font, tracking = 0) => {
  const size = Number(/(\d+)px/.exec(font)?.[1] ?? 16);
  return text.length * size * 0.56 + text.length * tracking;
};

/**
 * Stacks text blocks top to bottom in a column, measuring each one, so a
 * template can say "headline, then 24px, then the body" in any format.
 */
export class Stack {
  constructor(
    public x: number,
    public y: number,
    public w: number,
    private measure: Measure,
  ) {}

  text(p: Omit<TextEl, "type" | "x" | "y" | "w"> & { w?: number; gap?: number }): TextEl {
    const { gap = 0, ...rest } = p;
    const el: TextEl = { type: "text", x: this.x, y: this.y, w: p.w ?? this.w, ...rest };
    if (!el.text.trim()) return { ...el, text: "" };
    this.y += layoutText(el, this.measure).height + gap;
    return el;
  }

  space(px: number) {
    this.y += px;
    return this;
  }
}

/**
 * Shrinks a font size until the text fits within `maxLines` lines and no
 * single word is wider than the box (a long word like "Screenshots" in big
 * type would otherwise run off the edge). A too-wide word may shrink the
 * text further than `min`, down to 40% of the base.
 */
export function fitSize(text: string, base: number, w: number, maxLines: number, font: TextEl["font"], weight: TextEl["weight"], measure: Measure, min = base * 0.55): number {
  let size = base;
  const floor = Math.min(min, base * 0.4);
  while (size > floor) {
    const l = layoutText({ text, size, font, weight, w }, measure);
    const fitsWide = l.lines.every((x) => x.w <= w + 0.5);
    if (fitsWide && l.lines.length <= maxLines) return size;
    if (fitsWide && size <= min) return min;
    size *= 0.92;
  }
  return Math.max(floor, size);
}
