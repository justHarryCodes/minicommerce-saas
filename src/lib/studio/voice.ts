// Voice-over for Studio animations. Every scene carries a line (scene.vo);
// from those this builds:
//  - an ElevenLabs-ready script, with <break> pauses so the read lines up
//    with the scenes,
//  - a timed script for the team (what's on screen + what's said),
//  - SRT captions that match the burned-in captions,
//  - exact scene lengths from an ElevenLabs "with timestamps" response.
// Pure: no browser APIs, so it's tested in node.

import { WORDS_PER_SECOND, wordCount } from "./kit";
import { captionChunks } from "./render";
import type { Design } from "./types";
import { LINE_GAP, LINE_LEAD } from "./brand-voice";
import { fitLength } from "./video/timeline";
import type { Beat } from "./video/recipes";

/** On-screen copy → words a voice reads naturally ("₦18,500" → "18,500 naira"). */
export function speakable(s: string): string {
  return s
    .replace(/\*/g, "")
    .replace(/₦\s?([\d,]+(?:\.\d+)?)(?:\s?(k|m)\b)?/gi, (_, n: string, k?: string) => `${n}${k ? (k.toLowerCase() === "k" ? " thousand" : " million") : ""} naira`)
    .replace(/\b24\/7\b/g, "twenty-four seven")
    .replace(/\b([a-z0-9-]+)\.dukanigeria\.com\b/gi, "$1 dot duka nigeria dot com")
    .replace(/\bdukanigeria\.com(?:\/([a-z-]+))?/gi, (_, p?: string) => `duka nigeria dot com${p ? ` slash ${p}` : ""}`)
    .replace(/\.com\b/gi, " dot com")
    .replace(/\bUSSD\b/g, "U.S.S.D.")
    .replace(/\bDMs\b/g, "D.M.s")
    .replace(/\bDM\b/g, "D.M.")
    .replace(/\s*&\s*/g, " and ")
    .replace(/\s+·\s+/g, ", ")
    .replace(/[→←↓↑👇👉]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

export interface VoLine {
  scene: number;
  start: number;
  end: number;
  /** As written (₦, 24/7…) */
  text: string;
  /** As spoken */
  speak: string;
  words: number;
  /** Estimated seconds to say it */
  seconds: number;
  /** Fits inside its scene at a normal pace */
  fits: boolean;
}

export function voLines(d: Design): VoLine[] {
  let t = 0;
  return d.scenes.map((s, scene) => {
    const start = t;
    t += s.duration;
    const text = (s.vo ?? "").replace(/\*/g, "").trim();
    const words = wordCount(text);
    const seconds = words / WORDS_PER_SECOND;
    return { scene, start, end: t, text, speak: speakable(text), words, seconds, fits: seconds <= s.duration - 0.3 };
  });
}

/**
 * What the brand voice is sent: the whole video as one read, the way Eleven v3 reads
 * best. One read flows naturally from line to line (no clips stitched
 * together), and v3 is steadier on longer text. Each line keeps its
 * delivery cue ([sighs], [warmly]…); pauses come from the punctuation
 * ("...", full stops), since v3 doesn't read <break> tags.
 */
export interface VoiceScript {
  text: string;
  /** Where each scene's line sits in `text`: from its cue (`from`), its words (`words`) to its end (`to`) */
  lines: { scene: number; from: number; words: number; to: number }[];
}

export function voiceScript(d: Design): VoiceScript {
  let text = "";
  const lines: VoiceScript["lines"] = [];
  d.scenes.forEach((sc, scene) => {
    const say = speakable(sc.vo ?? "");
    if (!say) return;
    if (text) text += " ";
    const from = text.length;
    if (sc.voTag) text += `[${sc.voTag}] `;
    const words = text.length;
    text += /[.!?…]$/.test(say) ? say : `${say}.`;
    lines.push({ scene, from, words, to: text.length });
  });
  return { text, lines };
}

/** Paste into ElevenLabs (Text to Speech, Eleven v3): the same read the Studio sends */
export function elevenLabsScript(d: Design): string {
  return voiceScript(d).text;
}

export interface VoiceTiming {
  /** The part of the read for each scene (seconds into the clip), or null for a silent scene */
  segments: ([number, number] | null)[];
  /** Each scene's length: its line, a breath after it, and room for the app to play */
  durations: number[];
  /** When each caption word is spoken, in seconds into its scene */
  words: (number[] | undefined)[];
  total: number;
}

/**
 * Splits one ElevenLabs read into scenes using its character timings: each
 * scene gets its own stretch of audio (cue included, so a sigh stays with
 * its line), a length that fits it, and caption timing to the word.
 * `roles` lets demo scenes take any extra time when a video runs short.
 */
export function voiceTiming(d: Design, vs: VoiceScript, a: Alignment, clipSeconds: number, roles: Beat["role"][]): VoiceTiming {
  const S = a.character_start_times_seconds, E = a.character_end_times_seconds;
  const at = (arr: number[], i: number) => arr[Math.max(0, Math.min(arr.length - 1, i))] ?? 0;
  const segments: VoiceTiming["segments"] = d.scenes.map(() => null);
  const words: VoiceTiming["words"] = d.scenes.map(() => undefined);
  vs.lines.forEach((l, n) => {
    const next = vs.lines[n + 1];
    const start = Math.max(0, at(S, l.from) - 0.03);
    const end = Math.min(clipSeconds, at(E, l.to - 1) + 0.25, next ? at(S, next.from) - 0.01 : clipSeconds);
    segments[l.scene] = [start, Math.max(start + 0.2, end)];
    // Word starts inside the line's words (the cue itself is never captioned)
    const spoken: number[] = [];
    for (let i = l.words; i < l.to; i++) if (!/\s/.test(a.characters[i] ?? " ") && (i === l.words || /\s/.test(a.characters[i - 1] ?? " "))) spoken.push(at(S, i) - start);
    words[l.scene] = captionWordTimes(d.scenes[l.scene].vo ?? "", spoken, LINE_LEAD);
  });
  const last = d.scenes.length - 1;
  let durations = d.scenes.map((sc, i) => {
    const seg = segments[i];
    if (!seg) return sc.duration;
    return Math.max(i === 0 ? 1.8 : 2.4, LINE_LEAD + (seg[1] - seg[0]) + LINE_GAP + (i === last ? 1.2 : 0));
  });
  durations = fitLength(durations, roles.map((role) => ({ role })));
  return { segments, durations, words, total: durations.reduce((x, y) => x + y, 0) };
}

/** Every text element of a scene/** Every text element of a scene, for the team's script */
function onScreen(d: Design, scene: number): string[] {
  return d.scenes[scene].elements
    .flatMap((el) => {
      switch (el.type) {
        case "text":
        case "pill":
          return [el.text];
        case "toast":
          return [`[alert] ${el.title}: ${el.sub}`];
        case "bubble":
          return [`[chat] ${el.text}`];
        case "phone":
          return [`[phone: ${el.screen}]`];
        case "product":
          return [`[product] ${el.name} ${el.price}`];
        default:
          return [];
      }
    })
    .map((s) => s.replace(/\*/g, "").replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

const clock = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;

/** A readable shooting script: timing, on-screen copy and the read, per scene. */
export function teamScript(d: Design, title: string): string {
  const lines = voLines(d);
  const total = lines.at(-1)?.end ?? 0;
  const out = [`${title} · ${d.width}×${d.height} · ${total.toFixed(1)}s`, ""];
  for (const l of lines) {
    out.push(`SCENE ${l.scene + 1}  (${clock(l.start)} – ${clock(l.end)})`);
    out.push(`On screen: ${onScreen(d, l.scene).join(" / ") || "–"}`);
    out.push(`Voice: ${l.text || "(no voice)"}${l.text && !l.fits ? "   ⚠ long for this scene: shorten it or turn on “Fit scenes to the voice”" : ""}`);
    out.push("");
  }
  out.push("Voice direction: warm, confident Nigerian English. Friendly, not shouty; smile in the voice. Pause briefly at each scene change.");
  return out.join("\n");
}

const srtTime = (s: number) => {
  const ms = Math.max(0, Math.round(s * 1000));
  const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000), sec = Math.floor((ms % 60000) / 1000);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")},${String(ms % 1000).padStart(3, "0")}`;
};

/** SRT captions, timed exactly like the burned-in captions (for TikTok/YouTube uploads). */
export function srt(d: Design): string {
  const cues: string[] = [];
  for (const l of voLines(d)) {
    const chunks = captionChunks(l.text);
    const n = chunks.reduce((a, c) => a + c.length, 0);
    if (!n) continue;
    const s0 = l.start + 0.25, s1 = l.start + Math.max(0.85, l.end - l.start - 0.45);
    const per = (s1 - s0) / n;
    // The voice's own word timing when known, else spread evenly
    const words = d.scenes[l.scene].words;
    const at = (w: number) => (words && words.length === n ? l.start + words[w] : s0 + w * per);
    let w = 0;
    for (const c of chunks) {
      const a = at(w);
      w += c.length;
      const b = c === chunks.at(-1) ? l.end - 0.05 : at(w);
      cues.push(`${cues.length + 1}\n${srtTime(a)} --> ${srtTime(b)}\n${c.join(" ")}\n`);
    }
  }
  return cues.join("\n");
}

export interface Alignment {
  characters: string[];
  character_start_times_seconds: number[];
  character_end_times_seconds: number[];
}

/**
 * Scene lengths that match a generated voice track: each scene starts when
 * its line starts being spoken. `speak` is each scene's spoken line (empty
 * for silent scenes, which keep `fallback`). Returns null when the lines
 * can't be found in the alignment.
 */
export function durationsFromAlignment(speak: string[], al: Alignment, audioSeconds: number, fallback: number[]): number[] | null {
  // A normalised copy of the spoken characters, with a map back to their times
  const idx: number[] = [];
  let norm = "";
  al.characters.forEach((ch, i) => {
    const c = ch.toLowerCase();
    if (/[a-z0-9]/.test(c)) {
      norm += c;
      idx.push(i);
    }
  });
  const starts: (number | null)[] = [];
  let from = 0;
  for (const line of speak) {
    const key = line.toLowerCase().replace(/<[^>]+>/g, "").replace(/[^a-z0-9]/g, "").slice(0, 18);
    if (!key) {
      starts.push(null);
      continue;
    }
    const at = norm.indexOf(key, from);
    if (at < 0) return null;
    starts.push(al.character_start_times_seconds[idx[at]] ?? 0);
    from = at + key.length;
  }
  const spoken = starts.map((s, i) => ({ s, i })).filter((x): x is { s: number; i: number } => x.s !== null);
  if (!spoken.length) return null;
  spoken[0].s = 0; // the first spoken scene starts with the video
  const out = [...fallback];
  spoken.forEach(({ s, i }, n) => {
    const next = spoken[n + 1];
    out[i] = next ? Math.max(1.2, next.s - s) : Math.max(1.2, audioSeconds - s + 1.2);
  });
  return out;
}

/** Settings that suit Duka's ads in ElevenLabs */
export const VOICE_TIPS = [
  "Model: Eleven v3. The script is one read with delivery cues like [sighs] and [warmly]; pauses come from the punctuation.",
  "Voice: browse the Voice Library for a Nigerian English accent: warm, mid-pace, conversational.",
  "Settings: Stability 45–55%, Similarity 75%, Style 15–30%, Speaker boost on.",
  "Download MP3, then upload it here: the video stretches to the voice and the export includes the audio.",
];


/** Per-character timing, as ElevenLabs returns it with the audio */
export interface Alignment {
  characters: string[];
  character_start_times_seconds: number[];
  character_end_times_seconds: number[];
}

/** The read's timings at another speed (the clip time-stretched by `speed`) */
export function scaleAlignment(a: Alignment, speed: number): Alignment {
  return {
    characters: a.characters,
    character_start_times_seconds: a.character_start_times_seconds.map((t) => t / speed),
    character_end_times_seconds: a.character_end_times_seconds.map((t) => t / speed),
  };
}

/** When each spoken word starts, in seconds into the clip */
export function spokenWordStarts(a: Alignment): number[] {
  const out: number[] = [];
  let inWord = false;
  a.characters.forEach((c, i) => {
    const space = /\s/.test(c);
    if (!space && !inWord) out.push(a.character_start_times_seconds[i] ?? 0);
    inWord = !space;
  });
  return out;
}

/**
 * When each caption word of a scene is spoken, in seconds into the scene.
 * The read can have a different word count from the caption (a link read
 * as "duka nigeria dot com"), so caption words map across proportionally.
 */
export function captionWordTimes(vo: string, spoken: number[], offset: number): number[] | undefined {
  const n = captionChunks(vo).flat().length;
  const m = spoken.length;
  if (!n || !m) return undefined;
  return Array.from({ length: n }, (_, i) => offset + spoken[n === m ? i : Math.min(m - 1, Math.floor((i * m) / n))]);
}
