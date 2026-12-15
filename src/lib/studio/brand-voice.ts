// Duka's one voice. Every voice-over in the Studio is read by the same
// ElevenLabs voice, with the same model, settings and seed, so all videos
// sound like one brand. Change it here (and only here) if the brand voice
// ever changes; saved clips are keyed on these, so a change means new clips.
//
// The sound-effect pack is made once with ElevenLabs Sound Effects, saved,
// and reused by every video (see audio-library.ts).

export const BRAND_VOICE = {
  name: "Liam",
  /** ElevenLabs' voice "Liam" */
  id: "TX3LPaxmHKxFdv7VOQHJ",
  /** Eleven v3: the most natural, conversational read (returns word timings too) */
  model: "eleven_v3",
  /**
   * v3 takes stability as 0 (Creative), 0.5 (Natural) or 1 (Robust).
   * Natural sounds like a person talking yet stays alike from clip to clip
   * (clips from different days sit side by side in one video). Speed a touch
   * slower than default so Nigerian viewers on phone speakers catch every word.
   */
  settings: { stability: 0.5, similarity_boost: 0.8, style: 0.15, use_speaker_boost: true, speed: 0.97 },
  /** Same seed every time: the same line always comes out the same way */
  seed: 2024,
} as const;

/** Silence after each line before the next scene (seconds) */
export const LINE_GAP = 0.4;
/** Silence before the first word of a scene */
export const LINE_LEAD = 0.15;

export type SfxId = "whoosh" | "drum" | "pop" | "tap" | "kaching" | "notify";

export interface SfxSpec {
  id: SfxId;
  name: string;
  /** The ElevenLabs Sound Effects prompt */
  prompt: string;
  seconds: number;
}

/** The brand's sound pack: made once, used in every video */
export const SFX_PACK: SfxSpec[] = [
  { id: "whoosh", name: "Whoosh (cuts)", prompt: "Fast clean airy whoosh transition, swoosh passing by, short, no music, no voice", seconds: 0.8 },
  { id: "drum", name: "Talking drum (hard cuts)", prompt: "Single Nigerian talking drum hit with a quick upward pitch bend, dry, punchy, short, no music", seconds: 0.7 },
  { id: "pop", name: "Pop (stickers)", prompt: "Soft bubbly user interface pop, clean bubble pop, very short, no music", seconds: 0.5 },
  { id: "tap", name: "Tap (phone taps)", prompt: "Light crisp phone touchscreen tap click, very short, close up, no music", seconds: 0.5 },
  { id: "kaching", name: "Ka-ching (payments)", prompt: "Cash register ka-ching with a bright bell ring, short, clean, no music", seconds: 1.2 },
  { id: "notify", name: "Notification (new orders)", prompt: "Pleasant soft two-note phone notification chime, short, clean, no music", seconds: 0.8 },
];

export const sfxSpec = (id: string) => SFX_PACK.find((s) => s.id === id);
