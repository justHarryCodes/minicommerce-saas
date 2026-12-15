import { describe, expect, it } from "vitest";
import { approxMeasure } from "@/lib/studio/layout";
import { formatById } from "@/lib/studio/presets";
import { captionWordTimes, speakable, spokenWordStarts, srt } from "@/lib/studio/voice";
import { BRAND_VOICE, SFX_PACK, sfxSpec } from "@/lib/studio/brand-voice";
import { CUE_SAMPLE } from "@/lib/studio/video/audio";
import { generateVideos, renderVideo, scriptFor, videoCats, videoVariety } from "@/lib/studio/video/generator";
import { RECIPES } from "@/lib/studio/video/recipes";
import { STORIES } from "@/lib/studio/video/stories";

const story = { format: formatById("story"), measure: approxMeasure };

describe("brand voice and sound pack", () => {
  it("is one fixed voice: Liam, with fixed settings and seed", () => {
    expect(BRAND_VOICE.name).toBe("Liam");
    expect(BRAND_VOICE.id).toMatch(/^[A-Za-z0-9]{20}$/);
    expect(BRAND_VOICE.seed).toBeTypeOf("number");
    expect(BRAND_VOICE.settings.stability).toBeGreaterThanOrEqual(0.5);
  });

  it("has a recorded sound for every kind of cue", () => {
    expect(new Set(SFX_PACK.map((s) => s.id)).size).toBe(SFX_PACK.length);
    for (const id of Object.values(CUE_SAMPLE)) expect(sfxSpec(id), id).toBeDefined();
    for (const s of SFX_PACK) {
      expect(s.seconds).toBeGreaterThanOrEqual(0.5);
      expect(s.seconds).toBeLessThanOrEqual(22);
      expect(s.prompt).toMatch(/no music/);
    }
  });
});

describe("hand-written scripts", () => {
  const all = JSON.stringify(STORIES);

  it("claim nothing Duka can't back up", () => {
    expect(all).not.toMatch(/\d+\s*%/);
    expect(all).not.toMatch(/\d[\d,]*\+?\s*(vendors|sellers|stores|customers|businesses|users)/i);
    expect(all).not.toMatch(/\b\d+(st|nd|rd|th)\b/);
    expect(all).not.toMatch(/\b(best|#1|number one|guarantee)/i);
  });

  it("present made-up people as examples, not customers", () => {
    for (const st of STORIES)
      for (const b of st.beats)
        if (/\b(Ada|Tunde|Chioma)\b/.test(b.vo) && b.shot === "kinetic") expect(b.vo.startsWith("Imagine"), `${st.id}: ${b.vo}`).toBe(true);
  });

  it("give every script at least two hooks and a voice line for every scene", () => {
    for (const st of STORIES) {
      expect(st.hooks.length, st.id).toBeGreaterThanOrEqual(2);
      expect(st.beats.length, st.id).toBeGreaterThanOrEqual(3);
      for (const b of st.beats) expect(b.vo.trim(), st.id).not.toBe("");
    }
  });

  it("read naturally out loud (no symbols left for the voice to stumble on)", () => {
    for (const st of STORIES)
      for (const line of [...st.hooks.map((h) => h.vo), ...st.beats.map((b) => b.vo)]) {
        const said = speakable(line);
        expect(said, line).not.toMatch(/[₦*]|\.com\b|\bUSSD\b/);
      }
  });

  it("make vendor-story, product-demo and get-started videos in their categories", () => {
    for (const id of ["story", "feature", "start"] as const) {
      const rec = RECIPES.find((r) => r.id === id)!;
      expect(rec.shared).toBe(true);
      expect(videoCats(id).length, id).toBeGreaterThan(0);
      for (const cat of rec.cats)
        for (const v of generateVideos(cat, id, 9, 3)) {
          const s = scriptFor(v);
          expect(s.recipe).toBe(id);
          expect(s.beats[0].role).toBe("hook");
          expect(s.beats.at(-1)!.role).toBe("cta");
          const d = renderVideo(v, story);
          expect(d.scenes.length).toBe(s.beats.length);
        }
      expect(videoVariety(id), id).toBeGreaterThan(1000);
    }
  });
});

describe("captions follow the ElevenLabs timing", () => {
  const align = (text: string, perChar = 0.06) => ({
    characters: [...text],
    character_start_times_seconds: [...text].map((_, i) => i * perChar),
    character_end_times_seconds: [...text].map((_, i) => (i + 1) * perChar),
  });

  it("finds when each spoken word starts", () => {
    expect(spokenWordStarts(align("Sell on WhatsApp"))).toEqual([0, 5 * 0.06, 8 * 0.06]);
  });

  it("maps caption words onto spoken words, even when the read has more words", () => {
    const same = captionWordTimes("Sell on WhatsApp", [0, 0.3, 0.5], 0.15)!;
    [0.15, 0.45, 0.65].forEach((x, i) => expect(same[i]).toBeCloseTo(x, 6));
    // "dukanigeria.com" is read as four words
    const more = captionWordTimes("Visit dukanigeria.com today", [0, 0.4, 0.7, 0.9, 1.1, 1.5], 0)!;
    expect(more).toHaveLength(3);
    for (let i = 1; i < more.length; i++) expect(more[i]).toBeGreaterThan(more[i - 1]);
  });

  it("are carried into the scenes and the subtitle file", () => {
    const v = generateVideos("demo", "walk", 3, 1)[0];
    const plain = renderVideo(v, { format: formatById("story"), measure: (t, f) => t.length * (parseInt(f.match(/(\d+)px/)?.[1] ?? "40") * 0.5) });
    const words = plain.scenes.map((s) => captionWordTimes(s.vo ?? "", (s.vo ?? "").split(/\s+/).map((_, i) => 0.5 + i * 0.2), 0.15));
    const d = renderVideo(v, { format: formatById("story"), measure: (t, f) => t.length * (parseInt(f.match(/(\d+)px/)?.[1] ?? "40") * 0.5), words });
    expect(d.scenes[0].words).toEqual(words[0]);
    const first = srt(d).split("\n")[1];
    expect(first.startsWith("00:00:00,650")).toBe(true);
  });
});
