import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { approxMeasure } from "@/lib/studio/layout";
import { formatById } from "@/lib/studio/presets";
import { MAX_SECONDS, MIN_SECONDS, totalDuration } from "@/lib/studio/types";
import { voLines } from "@/lib/studio/voice";
import { fingerprint, generateVideos, recipesFor, renderVideo, rerollVideo, scriptFor, videoCats, videoVariety } from "@/lib/studio/video/generator";
import { RECIPES } from "@/lib/studio/video/recipes";
import { unsafeText } from "@/lib/studio/video/safezones";
import { beatSeconds } from "@/lib/studio/video/timeline";

const opts = (f: string) => ({ format: formatById(f), measure: approxMeasure });
const every = () => videoCats().flatMap((cat) => generateVideos(cat, "any", 11, 8));

describe("video scripts", () => {
  it("every recipe can make videos for its categories", () => {
    for (const r of RECIPES) {
      const cats = videoCats(r.id);
      expect(cats.length, r.id).toBeGreaterThan(0);
      for (const cat of cats) expect(recipesFor(cat).some((x) => x.id === r.id)).toBe(true);
    }
  });

  it("doesn't repeat a script within a batch while there are fresh ones", () => {
    for (const cat of videoCats()) {
      const prints = generateVideos(cat, "any", 13, 6).map((v) => fingerprint(scriptFor(v)));
      expect(new Set(prints).size, `${cat}: ${prints.join(" ‖ ")}`).toBe(prints.length);
    }
  });

  it("is repeatable from a seed", () => {
    const [a] = generateVideos("tips", "any", 5, 1);
    expect(scriptFor(a)).toEqual(scriptFor(a));
    expect(renderVideo(a, opts("story"))).toEqual(renderVideo(a, opts("story")));
    expect(generateVideos("tips", "any", 5, 3)).toEqual(generateVideos("tips", "any", 5, 3));
  });

  it("opens with a hook and ends on the end card, with a voice line for every scene", () => {
    for (const v of every()) {
      const s = scriptFor(v);
      expect(s.beats[0].role, v.key).toBe("hook");
      expect(s.beats.at(-1)?.role, v.key).toBe("cta");
      expect(s.beats.length, v.key).toBeGreaterThanOrEqual(3);
      for (const b of s.beats) expect(b.vo.trim(), v.key).not.toBe("");
    }
  });

  it("never says the same line twice in one video", () => {
    for (const v of every()) {
      const heads = scriptFor(v).beats.map((b) => b.content.headline.replace(/\*/g, "").toLowerCase().trim()).filter(Boolean);
      expect(new Set(heads).size, `${v.key}: ${heads.join(" | ")}`).toBe(heads.length);
    }
  });

  it("never promises numbers or discounts Duka hasn't got", () => {
    const text = JSON.stringify(every().map(scriptFor));
    expect(text).not.toMatch(/\d+,?\d*\+?\s*(vendors|sellers|stores|customers)/i);
    expect(text).not.toMatch(/\d+%\s*off/i);
  });

  it("re-rolls one part at a time", () => {
    const [v] = generateVideos("biz", "pain", 3, 1);
    const words = rerollVideo(v, "script", 9);
    expect(words.shotSeed).toBe(v.shotSeed);
    expect(words.paletteId).toBe(v.paletteId);
    expect(words.scriptSeed).not.toBe(v.scriptSeed);
    const shots = rerollVideo(v, "shots", 9);
    expect(scriptFor(shots)).toEqual(scriptFor(v));
    expect(rerollVideo(v, "palette", 9).paletteId).not.toBe(v.paletteId);
  });

  it("can make well over 10,000 different videos per size", () => {
    expect(videoVariety()).toBeGreaterThanOrEqual(10_000);
  });
});

describe("video timing and layout", () => {
  it("scenes are long enough to read and every video runs 30 to 60 seconds", () => {
    for (const v of every()) {
      const d = renderVideo(v, opts("story"));
      expect(totalDuration(d), v.key).toBeLessThanOrEqual(MAX_SECONDS + 0.01);
      expect(totalDuration(d), v.key).toBeGreaterThanOrEqual(MIN_SECONDS - 0.01);
      expect(d.scenes.length).toBe(scriptFor(v).beats.length);
      for (const sc of d.scenes) expect(sc.duration).toBeGreaterThanOrEqual(1.2);
      // Voice lines carry through, so captions, SRT and ElevenLabs timing work
      expect(voLines(d).length, v.key).toBe(d.scenes.length);
    }
  });

  it("takes exact scene lengths from a timed voice-over", () => {
    const [v] = generateVideos("tips", "pain", 4, 1);
    const n = scriptFor(v).beats.length;
    const exact = Array.from({ length: n }, (_, i) => 4 + i * 0.5);
    expect(renderVideo(v, { ...opts("story"), durations: exact }).scenes.map((s) => s.duration)).toEqual(exact);
    expect(beatSeconds(scriptFor(v).beats, [1, 2]).length).toBe(n); // wrong length: estimated instead
  });

  it("keeps words and buttons clear of the Reels/TikTok/Shorts buttons", () => {
    for (const v of every()) {
      const d = renderVideo(v, opts("story"));
      for (const [i, sc] of d.scenes.entries()) expect(unsafeText(sc, d.width, d.height, approxMeasure), `${v.key} scene ${i + 1}`).toEqual([]);
    }
  });

  it("keeps every word on the canvas, in every size", () => {
    for (const f of ["story", "portrait", "square"])
      for (const v of every().slice(0, 60)) {
        const d = renderVideo(v, opts(f));
        for (const sc of d.scenes)
          for (const el of sc.elements)
            if (el.type === "text") {
              expect(el.x, `${v.key} ${f} "${el.text}"`).toBeGreaterThanOrEqual(-1);
              expect(el.x + el.w, `${v.key} ${f} "${el.text}"`).toBeLessThanOrEqual(d.width + 1);
              expect(el.y, `${v.key} ${f} "${el.text}"`).toBeLessThan(d.height);
            }
      }
  });

  it("only uses pictures that are in /public", () => {
    const srcs = new Set<string>();
    for (const v of every().slice(0, 80)) JSON.stringify(renderVideo(v, opts("story"))).replace(/"(\/(?:studio|banners)\/[^"]+\.(?:png|webp|jpg))"/g, (_, s: string) => (srcs.add(s), ""));
    expect(srcs.size).toBeGreaterThan(0);
    for (const s of srcs) expect(existsSync(join(process.cwd(), "public", s)), s).toBe(true);
  });
});
