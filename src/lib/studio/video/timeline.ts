// Scene timing for videos: how long each beat stays on screen, how scenes
// hand over (transitions) and how the camera drifts. Lengths come from the
// voice-over (exact, when ElevenLabs timed it; estimated otherwise) and are
// kept between 30 seconds and a minute.

import { speakSeconds } from "../kit";
import { MAX_SECONDS, MIN_SECONDS, type Camera, type Transition } from "../types";
import type { Beat } from "./recipes";

/** The least time each kind of beat needs to be read, even without a voice */
const MIN: Record<Beat["role"], number> = { hook: 2.4, point: 3.6, step: 3.6, count: 2.8, demo: 5, cta: 3.6 };
/** Hooks and countdown numbers should feel quick */
const MAX: Record<Beat["role"], number> = { hook: 4, point: 8, step: 6, count: 5, demo: 8, cta: 6 };

export function beatSeconds(beats: Beat[], exact?: number[] | null): number[] {
  let out = exact && exact.length === beats.length ? exact.map((d) => Math.max(1.2, d)) : beats.map((b) => Math.min(MAX[b.role], Math.max(MIN[b.role], speakSeconds(b.vo))));
  out = fitLength(out, beats);
  return out.map((d) => Math.round(d * 100) / 100);
}

/**
 * Keeps a video between MIN_SECONDS and MAX_SECONDS. Too short: the extra
 * time goes to the scenes that show the app (more time to watch the taps),
 * then to the rest. Too long: everything shrinks evenly.
 */
export function fitLength(lengths: number[], beats: Pick<Beat, "role">[]): number[] {
  let out = [...lengths];
  const total = out.reduce((a, b) => a + b, 0);
  if (total > MAX_SECONDS) return out.map((d) => Math.max(1.2, (d * MAX_SECONDS) / total));
  if (total < MIN_SECONDS) {
    const short = MIN_SECONDS - total;
    const roomy = beats.map((b) => b.role === "demo" || b.role === "step");
    const n = roomy.filter(Boolean).length;
    // Up to 3 more seconds on each demo, the rest spread over every scene
    const each = n ? Math.min(3, short / n) : 0;
    out = out.map((d, i) => d + (roomy[i] ? each : 0));
    const left = MIN_SECONDS - out.reduce((a, b) => a + b, 0);
    if (left > 0) out = out.map((d) => d + left / out.length);
  }
  return out;
}

// The smooth, cinematic cuts (focus pull, whip pan) come up most often
const CUTS: Transition[] = ["blur", "whip", "blur", "whip", "slide", "push", "zoom", "circle", "wipe", "fade"];
const MOVES: (Camera | undefined)[] = ["in", "in", "out", "left", "right", undefined];

/** A transition and a camera move per beat; the video keeps one "editing style" with a little variety */
export function editing(beats: Beat[], r: () => number): { transition: Transition; camera?: Camera }[] {
  const main = CUTS[Math.floor(r() * CUTS.length)];
  return beats.map((b, i) => ({
    // Mostly the house cut, sometimes a different one; the hook always hands over with energy
    transition: i === 0 ? (main === "fade" ? "blur" : main) : r() < 0.7 ? main : CUTS[Math.floor(r() * CUTS.length)],
    camera: b.role === "count" ? "in" : b.role === "demo" ? (r() < 0.5 ? "in" : undefined) : MOVES[Math.floor(r() * MOVES.length)],
  }));
}
