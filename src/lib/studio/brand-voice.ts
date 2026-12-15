// Duka's one voice. Every voice-over in the Studio is read by the same
// ElevenLabs voice, with the same model, settings and seed, so all videos
// sound like one brand. Change it here (and only here) if the brand voice
// ever changes; saved clips are keyed on these, so a change means new clips.
//
// The sound-effect pack is made once with ElevenLabs Sound Effects, saved,
// and reused by every video (see audio-library.ts).

export const BRAND_VOICE = {
  /** Shown in the Studio ("Read by …") */
  name: "Duka's brand voice",
  /** The ElevenLabs voice ID chosen for Duka */
  id: "c6SfcYrb2t09NHXiT80T",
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

/**
 * ElevenLabs plans cap how many requests run at once (2 on the current
 * plan), so the Studio never sends more than this together.
 */
export const ELEVEN_PARALLEL = 2;

/** Runs `fn` over the items, at most `n` at a time, keeping their order */
export async function inTurns<T, R>(items: T[], n: number, fn: (item: T, i: number) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i], i);
    }
  };
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, worker));
  return out;
}

/**
 * Calls ElevenLabs, waiting and trying again (up to 3 more times) when it
 * says too many requests are running at once. A used-up quota is not retried.
 */
export async function elevenFetch(url: string, init: RequestInit): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, init);
    if (res.status !== 429 || attempt >= 3) return res;
    const body = await res.clone().text().catch(() => "");
    if (!/concurrent|too_many|system_busy/i.test(body)) return res;
    await new Promise((r) => setTimeout(r, 1200 * (attempt + 1)));
  }
}
