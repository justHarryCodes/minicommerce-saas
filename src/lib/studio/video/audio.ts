// The video soundtrack: original background music and sound effects, made
// in the browser with the Web Audio API, so there's nothing to license and
// no platform will mute it. The music is a seeded loop (drums, bass, chords,
// a hook) in one of four moods; the effects follow what's on screen
// (whoosh on cuts, pop on stickers, tap on taps, "ka-ching" on payments).
// Everything is mixed with the voice-over, ducking the music under it, into
// one AudioBuffer that the MP4 export takes as its sound.
//
// The planning half (moods, beats, cues) is pure and runs in tests; the
// synthesis half needs an OfflineAudioContext (browsers only).

import { FLOW_SLIDE, FLOW_TAP_LEAD, sceneLead } from "../render";
import { TRANSITION, totalDuration, type Design, type MusicMood, type Soundtrack } from "../types";

/* ───────────── moods ───────────── */

interface Mood {
  name: string;
  blurb: string;
  bpm: [number, number];
}

export const MOODS: Record<MusicMood, Mood> = {
  afro: { name: "Afrobeats", blurb: "Warm, bouncy, Lagos", bpm: [100, 108] },
  amapiano: { name: "Amapiano", blurb: "Log drums and shakers", bpm: [110, 114] },
  pop: { name: "Pop", blurb: "Bright four-on-the-floor", bpm: [118, 124] },
  chill: { name: "Chill", blurb: "Soft lo-fi keys", bpm: [84, 90] },
};
export const MOOD_IDS = Object.keys(MOODS) as MusicMood[];

/** Moods that suit each video type, most fitting first */
const RECIPE_MOODS: Record<string, MusicMood[]> = {
  pain: ["afro", "chill", "amapiano"],
  story: ["afro", "chill", "amapiano"],
  triple: ["amapiano", "pop", "afro"],
  walk: ["amapiano", "pop", "afro"],
  start: ["pop", "amapiano", "chill"],
};

const rand = (seed: number) => {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** The music for a video: a mood (picked for the video type when "auto") and its tempo */
export function musicFor(recipe: string, choice: MusicMood | "auto", seed: number): NonNullable<Soundtrack["music"]> {
  const r = rand(seed);
  const moods = RECIPE_MOODS[recipe] ?? MOOD_IDS;
  const mood = choice === "auto" ? moods[r() < 0.6 ? 0 : r() < 0.75 ? 1 : 2] : choice;
  const [lo, hi] = MOODS[mood].bpm;
  return { mood, seed, bpm: lo + Math.floor(r() * (hi - lo + 1)) };
}

/* ───────────── beat-synced cuts ───────────── */

/**
 * Moves every cut onto the nearest beat, so scenes change with the music.
 * Each scene keeps at least `min` seconds (and two beats); the total stays
 * within `max`.
 */
export function snapToBeats(lengths: number[], bpm: number, min = 1.2, max = 60): number[] {
  const beat = 60 / bpm;
  const out: number[] = [];
  let at = 0;
  let want = 0;
  for (const len of lengths) {
    want += len;
    let end = Math.round(want / beat) * beat;
    while (end - at < Math.max(min, beat * 2) - 1e-9) end += beat;
    while (end > max + 1e-9) end -= beat;
    out.push(end - at);
    at = end;
  }
  return out.map((d) => Math.round(d * 1e6) / 1e6);
}

/* ───────────── sound-effect cues ───────────── */

export type CueKind = "whoosh" | "hit" | "pop" | "tap" | "ching" | "notify";
export interface Cue {
  kind: CueKind;
  /** Seconds from the start of the video */
  at: number;
  /** 0–1 */
  gain: number;
}

/** Every sound effect the video needs, in time order */
export function sfxCues(design: Design): Cue[] {
  const cues: Cue[] = [];
  const total = totalDuration(design);
  let start = 0;
  design.scenes.forEach((sc, i) => {
    const last = i === design.scenes.length - 1;
    // Cuts: a whoosh that peaks as the next scene lands; a hard cut gets a hit
    if (!last) {
      if (sc.transition === "cut") cues.push({ kind: "hit", at: start + sc.duration, gain: 0.6 });
      else cues.push({ kind: "whoosh", at: start + sc.duration - TRANSITION, gain: 0.55 });
    }
    let pops = 0;
    // The scene's own clock starts as the cut into it begins
    const origin = start - sceneLead(design, i);
    for (const el of sc.elements) {
      const m = el.motion;
      const at = origin + (m?.at ?? 0);
      if (el.type === "phone" && el.flow) {
        for (const st of el.flow) {
          if (st.tap) cues.push({ kind: "tap", at: origin + st.at - FLOW_TAP_LEAD, gain: 0.7 });
          if (st.screen === "paid" && st.at > 0) cues.push({ kind: "ching", at: origin + st.at + FLOW_SLIDE * 0.6, gain: 0.75 });
        }
        continue;
      }
      if (!m?.enter) continue;
      if (el.type === "toast") {
        cues.push({ kind: /payment/i.test(el.title) ? "ching" : "notify", at: at + 0.1, gain: /payment/i.test(el.title) ? 0.6 : 0.5 });
        continue;
      }
      if (el.type === "ui" && el.kind === "paid") {
        cues.push({ kind: "ching", at: at + 0.15, gain: 0.55 });
        continue;
      }
      // Stickers, badges and props pop (a few per scene: more is noise)
      if ((m.enter === "pop" || m.enter === "fly") && (el.type === "deco" || el.type === "badge" || el.type === "ui") && pops < 4) {
        pops++;
        cues.push({ kind: "pop", at: at + (m.enter === "fly" ? 0.18 : 0.05), gain: 0.32 });
      }
    }
    start += sc.duration;
  });
  // In time order, inside the video, and never two of a kind on top of each other
  const sorted = cues.filter((c) => c.at >= 0 && c.at < total - 0.05).sort((a, b) => a.at - b.at);
  const out: Cue[] = [];
  for (const c of sorted) if (!out.some((o) => o.kind === c.kind && Math.abs(o.at - c.at) < 0.12)) out.push(c);
  return out;
}

/* ───────────── synthesis (browser only) ───────────── */

type Ctx = OfflineAudioContext;

/** Note number → Hz (A4 = 69) */
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);

/** Chord progressions as scale degrees (semitones from the key) */
const PROGRESSIONS = [
  [[9, 12, 16], [5, 9, 12], [0, 4, 7], [7, 11, 14]], // vi IV I V
  [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]], // I vi IV V
  [[2, 5, 9], [7, 11, 14], [0, 4, 7], [9, 12, 16]], // ii V I vi
  [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]], // I V vi IV
];
const PENTA = [0, 2, 4, 7, 9];

/** Hits per bar of 16 steps, per mood */
const GROOVES: Record<MusicMood, { kick: number[]; snare: number[]; hat: number[]; perc: number[]; bass: number[] }> = {
  afro: { kick: [0, 7, 10], snare: [4, 12], hat: [0, 2, 3, 4, 6, 8, 10, 11, 12, 14], perc: [3, 6, 11, 14], bass: [0, 3, 6, 10, 12] },
  amapiano: { kick: [0, 8], snare: [4, 12], hat: [...Array(16).keys()], perc: [2, 6, 10, 14], bass: [0, 3, 6, 10, 11, 14] },
  pop: { kick: [0, 4, 8, 12], snare: [4, 12], hat: [2, 6, 10, 14], perc: [], bass: [2, 6, 10, 14] },
  chill: { kick: [0, 7, 10], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14], perc: [], bass: [0, 8] },
};

function noiseBuffer(ctx: Ctx): AudioBuffer {
  const len = ctx.sampleRate;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  const r = rand(7);
  for (let i = 0; i < len; i++) d[i] = r() * 2 - 1;
  return buf;
}

/** A gain node shaped as a quick attack and exponential decay */
function env(ctx: Ctx, out: AudioNode, at: number, peak: number, attack: number, decay: number): GainNode {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
  g.connect(out);
  return g;
}

function osc(ctx: Ctx, type: OscillatorType, f: number, at: number, dur: number, to: AudioNode, detune = 0): OscillatorNode {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f, at);
  o.detune.value = detune;
  o.connect(to);
  o.start(at);
  o.stop(at + dur + 0.05);
  return o;
}

function noise(ctx: Ctx, nb: AudioBuffer, at: number, dur: number, to: AudioNode, filter: BiquadFilterType, f: number, q = 0.8): BiquadFilterNode {
  const s = ctx.createBufferSource();
  s.buffer = nb;
  const bq = ctx.createBiquadFilter();
  bq.type = filter;
  bq.frequency.setValueAtTime(f, at);
  bq.Q.value = q;
  s.connect(bq).connect(to);
  s.start(at, rand(Math.floor(at * 1000))() * 0.5);
  s.stop(at + dur + 0.05);
  return bq;
}

const kick = (ctx: Ctx, out: AudioNode, at: number, v: number) => {
  const o = osc(ctx, "sine", 150, at, 0.4, env(ctx, out, at, v, 0.004, 0.36));
  o.frequency.exponentialRampToValueAtTime(45, at + 0.12);
};

/** The amapiano "log drum": a pitched, gliding, woody bass hit */
const logDrum = (ctx: Ctx, out: AudioNode, at: number, f: number, v: number) => {
  const g = env(ctx, out, at, v, 0.005, 0.32);
  const o = osc(ctx, "sine", f * 2, at, 0.38, g);
  o.frequency.exponentialRampToValueAtTime(f, at + 0.07);
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 900;
  lp.connect(env(ctx, out, at, v * 0.35, 0.005, 0.18));
  osc(ctx, "sawtooth", f, at, 0.22, lp);
};

/** One mood's loop, written into `out` from 0 to `seconds` */
function music(ctx: Ctx, out: AudioNode, m: NonNullable<Soundtrack["music"]>, seconds: number, nb: AudioBuffer) {
  const r = rand(m.seed);
  const groove = GROOVES[m.mood];
  const step = 60 / m.bpm / 4;
  const bar = step * 16;
  const key = 45 + Math.floor(r() * 7); // A2…D#3: the bass's root
  const prog = PROGRESSIONS[Math.floor(r() * PROGRESSIONS.length)];
  const soft = m.mood === "chill";
  const swing = soft ? step * 0.18 : m.mood === "afro" ? step * 0.08 : 0;
  // A short hook (two bars of eighths, some rests) that repeats
  const hook = Array.from({ length: 16 }, () => (r() < 0.62 ? PENTA[Math.floor(r() * PENTA.length)] + (r() < 0.25 ? 12 : 0) : null));

  const drums = ctx.createGain();
  drums.gain.value = soft ? 0.7 : 0.9;
  drums.connect(out);
  const tonal = ctx.createGain();
  tonal.gain.value = 0.85;
  const warm = ctx.createBiquadFilter();
  warm.type = "lowpass";
  warm.frequency.value = soft ? 1600 : 3200;
  tonal.connect(warm).connect(out);

  const bars = Math.ceil(seconds / bar) + 1;
  for (let b = 0; b < bars; b++) {
    const t0 = b * bar;
    if (t0 > seconds) break;
    const chord = prog[b % prog.length];
    // Drums (the first bar builds in: no kick until the hook lands)
    for (let s = 0; s < 16; s++) {
      const at = t0 + s * step + (s % 2 ? swing : 0);
      if (at > seconds) break;
      if (groove.kick.includes(s) && !(b === 0 && s > 0 && s < 8)) kick(ctx, drums, at, m.mood === "amapiano" ? 0.55 : 0.8);
      if (groove.snare.includes(s)) {
        const g = env(ctx, drums, at, soft ? 0.16 : 0.28, 0.002, soft ? 0.12 : 0.16);
        noise(ctx, nb, at, 0.2, g, "bandpass", soft ? 1400 : 1900, 0.9);
        if (!soft) {
          // A clap: three quick bursts
          [0.012, 0.024].forEach((d) => noise(ctx, nb, at + d, 0.05, env(ctx, drums, at + d, 0.12, 0.001, 0.03), "bandpass", 1500, 1));
        }
      }
      if (groove.hat.includes(s)) {
        const accent = s % 4 === 2 ? 1 : 0.55;
        noise(ctx, nb, at, 0.06, env(ctx, drums, at, (soft ? 0.05 : 0.09) * accent, 0.001, m.mood === "amapiano" ? 0.05 : 0.035), "highpass", 7500, 0.7);
      }
      if (groove.perc.includes(s)) osc(ctx, "square", m.mood === "amapiano" ? 820 : 1250, at, 0.05, env(ctx, drums, at, 0.05, 0.001, 0.035));
      // Bass on the chord's root (and its fifth now and then)
      if (groove.bass.includes(s)) {
        const n = key + chord[0] - (chord[0] >= 7 ? 12 : 0) + (s === 6 || s === 14 ? 7 : 0);
        if (m.mood === "amapiano") logDrum(ctx, tonal, at, hz(n), 0.5);
        else {
          const len = m.mood === "chill" ? bar / 2 : step * 1.6;
          const lp = ctx.createBiquadFilter();
          lp.type = "lowpass";
          lp.frequency.value = 500;
          lp.connect(env(ctx, tonal, at, soft ? 0.28 : 0.34, 0.01, len));
          osc(ctx, "triangle", hz(n), at, len, lp);
          osc(ctx, "sine", hz(n), at, len, lp);
        }
      }
    }
    // Chords: a soft pad (or keys) for the whole bar
    for (const deg of chord) {
      const f = hz(key + 24 + deg);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(soft ? 0.05 : 0.035, t0 + (soft ? 0.05 : 0.25));
      g.gain.setValueAtTime(soft ? 0.05 : 0.035, t0 + bar - 0.2);
      g.gain.linearRampToValueAtTime(0.0001, t0 + bar + 0.1);
      g.connect(tonal);
      if (soft) {
        osc(ctx, "sine", f, t0, bar, g);
        osc(ctx, "triangle", f * 2, t0, bar, env(ctx, g, t0, 0.3, 0.01, 1.2));
      } else {
        osc(ctx, "sawtooth", f, t0, bar + 0.1, g, -7);
        osc(ctx, "sawtooth", f, t0, bar + 0.1, g, 7);
      }
    }
    // The hook, from the second bar
    if (b > 0) {
      for (let s = 0; s < 8; s++) {
        const deg = hook[(b % 2) * 8 + s];
        if (deg === null) continue;
        const at = t0 + s * step * 2 + (s % 2 ? swing : 0);
        if (at > seconds) break;
        const f = hz(key + 36 + deg);
        const g = env(ctx, tonal, at, soft ? 0.06 : 0.075, 0.005, soft ? 0.5 : 0.22);
        osc(ctx, soft ? "sine" : "triangle", f, at, 0.6, g);
        osc(ctx, "sine", f * 2, at, 0.3, env(ctx, tonal, at, 0.02, 0.003, 0.12));
      }
    }
  }
}

/** One sound effect */
function sfx(ctx: Ctx, out: AudioNode, c: Cue, nb: AudioBuffer) {
  const { at, gain: v } = c;
  switch (c.kind) {
    case "whoosh": {
      // Filtered noise that sweeps up and across, peaking as the cut lands
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(v * 0.5, at + TRANSITION * 0.85);
      g.gain.exponentialRampToValueAtTime(0.0001, at + TRANSITION + 0.25);
      const pan = ctx.createStereoPanner();
      pan.pan.setValueAtTime(-0.6, at);
      pan.pan.linearRampToValueAtTime(0.6, at + TRANSITION + 0.2);
      g.connect(pan).connect(out);
      const bq = noise(ctx, nb, at, TRANSITION + 0.3, g, "bandpass", 350, 1.4);
      bq.frequency.exponentialRampToValueAtTime(3200, at + TRANSITION * 0.85);
      bq.frequency.exponentialRampToValueAtTime(900, at + TRANSITION + 0.25);
      break;
    }
    case "hit": {
      const o = osc(ctx, "sine", 110, at, 0.3, env(ctx, out, at, v, 0.003, 0.25));
      o.frequency.exponentialRampToValueAtTime(48, at + 0.2);
      noise(ctx, nb, at, 0.08, env(ctx, out, at, v * 0.3, 0.001, 0.06), "lowpass", 2500);
      break;
    }
    case "pop": {
      const o = osc(ctx, "sine", 520, at, 0.14, env(ctx, out, at, v, 0.003, 0.11));
      o.frequency.exponentialRampToValueAtTime(1150, at + 0.05);
      break;
    }
    case "tap": {
      noise(ctx, nb, at, 0.03, env(ctx, out, at, v * 0.5, 0.001, 0.02), "highpass", 2500);
      osc(ctx, "sine", 1700, at, 0.04, env(ctx, out, at, v * 0.25, 0.001, 0.03));
      break;
    }
    case "notify": {
      osc(ctx, "sine", 1046.5, at, 0.3, env(ctx, out, at, v * 0.45, 0.004, 0.25));
      osc(ctx, "sine", 1568, at + 0.1, 0.4, env(ctx, out, at + 0.1, v * 0.45, 0.004, 0.35));
      break;
    }
    case "ching": {
      // "Ka-": a short mechanical click; "-ching": two bright bells
      noise(ctx, nb, at, 0.05, env(ctx, out, at, v * 0.4, 0.001, 0.04), "bandpass", 3000, 2);
      [2093, 2637].forEach((f, i) => {
        const t = at + 0.06 + i * 0.05;
        osc(ctx, "sine", f, t, 1, env(ctx, out, t, v * 0.32, 0.002, 0.9));
        osc(ctx, "sine", f * 2.76, t, 0.5, env(ctx, out, t, v * 0.1, 0.002, 0.4));
      });
      break;
    }
  }
}

/** Loudness of the voice over time (for ducking the music), in 50 ms windows */
function voiceEnvelope(voice: AudioBuffer, seconds: number): number[] {
  const win = Math.floor(voice.sampleRate * 0.05);
  const d = voice.getChannelData(0);
  const out: number[] = [];
  for (let i = 0; i * 0.05 < seconds; i++) {
    let sum = 0;
    const from = i * win;
    const to = Math.min(d.length, from + win);
    for (let k = from; k < to; k++) sum += d[k] * d[k];
    out.push(to > from ? Math.sqrt(sum / (to - from)) : 0);
  }
  return out;
}

export const SAMPLE_RATE = 44100;

/** Recorded sounds (the ElevenLabs brand pack) to use instead of the built-in ones */
export type SfxSamples = Partial<Record<CueKind, AudioBuffer>>;
/** Which pack sound plays each cue */
export const CUE_SAMPLE: Record<CueKind, string> = { whoosh: "whoosh", hit: "drum", pop: "pop", tap: "tap", ching: "kaching", notify: "notify" };

/** Seconds of near-silence at the start of a sound, and where it's loudest */
function shape(buf: AudioBuffer): { lead: number; peak: number } {
  const d = buf.getChannelData(0);
  let max = 0;
  let at = 0;
  for (let i = 0; i < d.length; i++) {
    const v = Math.abs(d[i]);
    if (v > max) [max, at] = [v, i];
  }
  let lead = 0;
  while (lead < d.length && Math.abs(d[lead]) < max * 0.05) lead++;
  return { lead: lead / buf.sampleRate, peak: at / buf.sampleRate };
}

/** One recorded effect: whooshes peak as the cut lands; the rest start on their cue */
function playSample(ctx: Ctx, out: AudioNode, c: Cue, buf: AudioBuffer) {
  const { lead, peak } = shape(buf);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const g = ctx.createGain();
  g.gain.value = c.gain * (c.kind === "whoosh" ? 0.8 : 1);
  src.connect(g).connect(out);
  const target = c.kind === "whoosh" ? c.at + TRANSITION * 0.85 - peak : c.at - lead;
  const when = Math.max(0, target);
  src.start(when, when - target);
}

/** Voice speed: the default (1.3× ElevenLabs' read) and the range admins can pick */
export const VOICE_SPEED = { def: 1.3, min: 0.8, max: 1.6, step: 0.05 };

/**
 * Speeds speech up (or slows it down) without changing its pitch: WSOLA.
 * 40 ms Hann frames are laid half a frame apart in the output, each taken
 * from where the input has got to at this speed, nudged (±12 ms) to the
 * spot that lines up best with the frame before, so the voice stays smooth.
 */
export function stretchSamples(channels: Float32Array[], sampleRate: number, speed: number): Float32Array[] {
  const len = channels[0]?.length ?? 0;
  if (!len || Math.abs(speed - 1) < 0.01) return channels.map((c) => c.slice());
  const N = Math.round(sampleRate * 0.04) & ~1;
  const Hs = N >> 1;
  const Ha = Hs * speed;
  const tol = Math.round(sampleRate * 0.012);
  // A mono copy for finding the best lining-up
  const mono = new Float32Array(len);
  for (const c of channels) for (let i = 0; i < len; i++) mono[i] += c[i] / channels.length;
  const win = new Float32Array(N);
  for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N);
  const outLen = Math.ceil(len / speed) + N;
  const out = channels.map(() => new Float32Array(outLen));
  const norm = new Float32Array(outLen);
  let prev = 0;
  let last = 0;
  for (let k = 0; ; k++) {
    const nominal = Math.round(k * Ha);
    if (nominal + N > len) break;
    let pos = nominal;
    if (k > 0) {
      // Where the previous frame would naturally carry on
      const target = prev + Hs;
      let best = -Infinity;
      const lo = Math.max(0, nominal - tol), hi = Math.min(len - N, nominal + tol);
      for (let c = lo; c <= hi; c += 2) {
        let xy = 0, yy = 1e-9;
        for (let j = 0; j < Hs && target + j < len; j += 4) {
          const y = mono[c + j];
          xy += mono[target + j] * y;
          yy += y * y;
        }
        const score = xy / Math.sqrt(yy);
        if (score > best) {
          best = score;
          pos = c;
        }
      }
    }
    const o = k * Hs;
    for (let ch = 0; ch < channels.length; ch++) {
      const src = channels[ch], dst = out[ch];
      for (let i = 0; i < N; i++) dst[o + i] += src[pos + i] * win[i];
    }
    for (let i = 0; i < N; i++) norm[o + i] += win[i];
    prev = pos;
    last = o + N;
  }
  const keep = Math.min(outLen, Math.max(last, 1));
  return out.map((d) => {
    for (let i = 0; i < keep; i++) d[i] = norm[i] > 1e-3 ? d[i] / norm[i] : 0;
    return d.slice(0, keep);
  });
}

/** An AudioBuffer at another speed, same pitch */
export function timeStretch(buf: AudioBuffer, speed: number): AudioBuffer {
  if (Math.abs(speed - 1) < 0.01) return buf;
  const chans = Array.from({ length: buf.numberOfChannels }, (_, c) => buf.getChannelData(c));
  const res = stretchSamples(chans, buf.sampleRate, speed);
  const out = new AudioBuffer({ length: res[0].length, numberOfChannels: res.length, sampleRate: buf.sampleRate });
  res.forEach((d, c) => out.copyToChannel(d as Float32Array<ArrayBuffer>, c));
  return out;
}

/** A stretch of a clip (seconds), as its own buffer */
export function sliceAudio(buf: AudioBuffer, from: number, to: number): AudioBuffer {
  const a = Math.max(0, Math.floor(from * buf.sampleRate));
  const b = Math.min(buf.length, Math.max(a + 1, Math.ceil(to * buf.sampleRate)));
  const out = new AudioBuffer({ length: b - a, numberOfChannels: buf.numberOfChannels, sampleRate: buf.sampleRate });
  for (let ch = 0; ch < buf.numberOfChannels; ch++) {
    const d = buf.getChannelData(ch).slice(a, b);
    // 10 ms fades so the cuts never click
    const f = Math.min(d.length >> 1, Math.round(buf.sampleRate * 0.01));
    for (let i = 0; i < f; i++) {
      d[i] *= i / f;
      d[d.length - 1 - i] *= i / f;
    }
    out.copyToChannel(d, ch);
  }
  return out;
}

/** Voice clips placed on the timeline (each at its scene's start), as one buffer */
export async function placeVoice(clips: { buffer: AudioBuffer; at: number }[], seconds: number): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(1, Math.ceil(seconds * SAMPLE_RATE), SAMPLE_RATE);
  for (const c of clips) {
    const src = ctx.createBufferSource();
    src.buffer = c.buffer;
    src.connect(ctx.destination);
    src.start(c.at);
  }
  return ctx.startRendering();
}

/**
 * Evens out loudness, so every video plays at about the same level on
 * Reels, TikTok and Shorts, without clipping.
 */
function level(buf: AudioBuffer) {
  let sum = 0;
  let n = 0;
  for (let ch = 0; ch < buf.numberOfChannels; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < d.length; i++) {
      sum += d[i] * d[i];
    }
    n += d.length;
  }
  const rms = Math.sqrt(sum / Math.max(1, n));
  if (rms < 1e-5) return;
  // Up to about -17 dBFS on average; the rare peaks above 0.8 are rounded
  // off softly (never past 0.98) instead of holding the whole mix down
  const gain = Math.min(0.14 / rms, 4);
  const knee = 0.8;
  const room = 0.18;
  for (let ch = 0; ch < buf.numberOfChannels; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < d.length; i++) {
      const v = d[i] * gain;
      const a = Math.abs(v);
      d[i] = a <= knee ? v : Math.sign(v) * (knee + room * Math.tanh((a - knee) / room));
    }
  }
}


/**
 * Mixes the video's soundtrack (music and effects from `design.audio`, plus
 * the voice-over if there is one) into one stereo buffer as long as the
 * video. Returns null when there's nothing to hear.
 */
export async function renderSoundtrack(design: Design, voice?: AudioBuffer | null, samples: SfxSamples = {}): Promise<AudioBuffer | null> {
  const a = design.audio;
  if (!a?.music && !a?.sfx && !voice) return null;
  const seconds = totalDuration(design);
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * SAMPLE_RATE), SAMPLE_RATE);
  const nb = noiseBuffer(ctx);

  // Master: gentle glue compression, then a short fade at the very end
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.ratio.value = 3;
  comp.attack.value = 0.01;
  comp.release.value = 0.2;
  const master = ctx.createGain();
  master.gain.setValueAtTime(1, 0);
  master.gain.setValueAtTime(1, Math.max(0, seconds - 0.6));
  master.gain.linearRampToValueAtTime(0.0001, seconds);
  comp.connect(master).connect(ctx.destination);

  if (a?.music) {
    const bus = ctx.createGain();
    const full = 0.5;
    const ducked = 0.16;
    bus.gain.setValueAtTime(full, 0);
    if (voice) {
      // Music dips while the voice talks and comes back up in the gaps
      const envl = voiceEnvelope(voice, seconds);
      const peak = Math.max(1e-6, ...envl);
      let talking = false;
      envl.forEach((v, i) => {
        const now = v / peak > 0.08;
        if (now !== talking) {
          talking = now;
          bus.gain.setTargetAtTime(now ? ducked : full, i * 0.05, now ? 0.04 : 0.35);
        }
      });
    }
    // The music fades out under the end card's last second and a half
    bus.gain.setTargetAtTime(0.0001, Math.max(0, seconds - 1.6), 0.5);
    bus.connect(comp);
    music(ctx, bus, a.music, seconds, nb);
  }
  if (a?.sfx) {
    const bus = ctx.createGain();
    bus.gain.value = 0.9;
    bus.connect(comp);
    for (const c of sfxCues(design)) {
      const rec = samples[c.kind];
      if (rec) playSample(ctx, bus, c, rec);
      else sfx(ctx, bus, c, nb);
    }
  }
  if (voice) {
    const src = ctx.createBufferSource();
    src.buffer = voice;
    const g = ctx.createGain();
    g.gain.value = 1;
    src.connect(g).connect(comp);
    src.start(0);
  }
  const out = await ctx.startRendering();
  level(out);
  return out;
}
