import { describe, expect, it } from "vitest";
import { approxMeasure } from "@/lib/studio/layout";
import { formatById } from "@/lib/studio/presets";
import { CAPTION_STYLES } from "@/lib/studio/types";
import { VOICE_SPEED, stretchSamples } from "@/lib/studio/video/audio";
import { generateVideos, renderVideo } from "@/lib/studio/video/generator";
import { scaleAlignment } from "@/lib/studio/voice";

const SR = 44100;
const tone = (hz: number, seconds: number) => Float32Array.from({ length: SR * seconds }, (_, i) => Math.sin((2 * Math.PI * hz * i) / SR));
/** Upward zero crossings per second: the pitch of a pure tone */
const pitch = (d: Float32Array) => {
  let n = 0;
  for (let i = SR * 0.1; i < d.length - SR * 0.1; i++) if (d[i - 1] < 0 && d[i] >= 0) n++;
  return n / (d.length / SR - 0.2);
};

describe("voice speed", () => {
  it("defaults to 1.3× and lets admins pick 0.8–1.6×", () => {
    expect(VOICE_SPEED.def).toBe(1.3);
    expect(VOICE_SPEED.min).toBeLessThan(1);
    expect(VOICE_SPEED.max).toBeGreaterThan(1.3);
  });

  it("shortens the read by the speed without raising the pitch", () => {
    const [out] = stretchSamples([tone(220, 2)], SR, 1.3);
    expect(out.length / SR).toBeGreaterThan(2 / 1.3 - 0.06);
    expect(out.length / SR).toBeLessThan(2 / 1.3 + 0.06);
    expect(Math.abs(pitch(out) - 220)).toBeLessThan(6);
    // No clipping or gaps from the overlap-add
    const peak = out.slice(SR * 0.1, -SR * 0.1).reduce((m, x) => Math.max(m, Math.abs(x)), 0);
    expect(peak).toBeGreaterThan(0.85);
    expect(peak).toBeLessThan(1.15);
  });

  it("moves word timings with the speed, so captions stay in sync", () => {
    const a = { characters: ["H", "i"], character_start_times_seconds: [1.3, 2.6], character_end_times_seconds: [2.6, 3.9] };
    expect(scaleAlignment(a, 1.3).character_start_times_seconds).toEqual([1, 2]);
  });
});

describe("caption styles", () => {
  it("carry the admin's style, size and height into the video", () => {
    const [v] = generateVideos("pain", "story", 3, 1);
    for (const { id } of CAPTION_STYLES) {
      const d = renderVideo(v, { format: formatById("story"), measure: approxMeasure, captions: true, captionLook: { style: id, scale: 1.2, y: 0.5 } });
      expect(d.captions).toMatchObject({ style: id, scale: 1.2, y: 0.5 });
    }
    const plain = renderVideo(v, { format: formatById("story"), measure: approxMeasure, captions: true });
    expect(plain.captions?.style).toBe("box");
  });
});
