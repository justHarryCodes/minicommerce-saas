import { describe, expect, it } from "vitest";
import { approxMeasure } from "@/lib/studio/layout";
import { formatById } from "@/lib/studio/presets";
import { FLOW_TAP_LEAD } from "@/lib/studio/render";
import { totalDuration, type Design, type PhoneEl } from "@/lib/studio/types";
import { MOOD_IDS, MOODS, musicFor, sfxCues, snapToBeats } from "@/lib/studio/video/audio";
import { FLOWS, NEXT, retimeFlow, stepHops, timeFlow } from "@/lib/studio/video/flows";
import { generateVideos, renderVideo, scriptFor, videoCats, videoVariety } from "@/lib/studio/video/generator";
import { recipeById } from "@/lib/studio/video/recipes";

const story = { format: formatById("story"), measure: approxMeasure };
const phones = (d: Design) => d.scenes.flatMap((sc) => sc.elements.filter((e): e is PhoneEl => e.type === "phone" && Boolean(e.flow)).map((p) => ({ p, sc })));

describe("phone flows", () => {
  it("only tap where the screens have buttons", () => {
    for (const { tap } of Object.values(NEXT)) {
      expect(tap[0]).toBeGreaterThan(0);
      expect(tap[0]).toBeLessThan(100);
      expect(Math.abs(tap[1])).toBeLessThan(200);
    }
    for (const f of FLOWS) {
      expect(f.hops.length, f.id).toBeGreaterThanOrEqual(2);
      // Each hop's tap leads to the screen that follows it
      f.hops.slice(0, -1).forEach((h, i) => expect(NEXT[h.screen]?.to, `${f.id} ${h.screen}`).toBe(f.hops[i + 1].screen));
    }
  });

  it("fit every screen into the scene, in order, with time to see the last one", () => {
    for (const f of FLOWS)
      for (const d of [5, 6.5, 8]) {
        const steps = timeFlow(f.hops, d);
        expect(steps[0].at).toBe(0);
        steps.slice(1).forEach((s, i) => {
          expect(s.at, f.id).toBeGreaterThan(steps[i].at + 0.6);
          expect(s.tap, f.id).toBeDefined();
          expect(s.at - FLOW_TAP_LEAD, f.id).toBeGreaterThan(0);
        });
        expect(steps.at(-1)!.at, `${f.id} @${d}s`).toBeLessThanOrEqual(d - 1.3);
      }
  });

  it("re-time without losing their taps", () => {
    const steps = timeFlow(FLOWS[0].hops, 6);
    expect(retimeFlow(steps, 8).map((s) => [s.screen, s.tap])).toEqual(steps.map((s) => [s.screen, s.tap]));
    expect(stepHops("cart").map((h) => h.screen)).toEqual(["cart", "checkout"]);
    expect(stepHops("orders")).toHaveLength(1);
  });

  it("play inside the walkthrough and pain → fix videos, timed to each scene", () => {
    let seen = 0;
    for (const cat of videoCats("walk"))
      for (const v of [...generateVideos(cat, "walk", 3, 3), ...generateVideos(cat, "pain", 4, 2)]) {
        for (const { p, sc } of phones(renderVideo(v, story))) {
          seen++;
          expect(p.flow!.at(-1)!.at, v.key).toBeLessThanOrEqual(sc.duration - 1.2);
        }
      }
    expect(seen).toBeGreaterThan(20);
  });

  it("walkthroughs show two different flows and end on the ask", () => {
    for (const v of generateVideos("demo", "walk", 8, 12)) {
      const s = scriptFor(v);
      const flows = s.beats.filter((b) => b.shot === "flow").map((b) => b.content.icon);
      expect(new Set(flows).size, v.key).toBe(2);
      expect(s.beats.at(-1)!.role).toBe("cta");
    }
    expect(recipeById("walk").shared).toBe(true);
  });
});

describe("music and sound effects", () => {
  it("picks a mood that suits the video, at that mood's tempo, the same every time", () => {
    for (const recipe of ["pain", "story", "triple", "walk", "start"])
      for (let seed = 1; seed < 40; seed++) {
        const m = musicFor(recipe, "auto", seed);
        expect(MOOD_IDS).toContain(m.mood);
        expect(m.bpm).toBeGreaterThanOrEqual(MOODS[m.mood].bpm[0]);
        expect(m.bpm).toBeLessThanOrEqual(MOODS[m.mood].bpm[1]);
        expect(musicFor(recipe, "auto", seed)).toEqual(m);
      }
    expect(musicFor("tips", "chill", 5).mood).toBe("chill");
  });

  it("puts every cut on a beat, keeps scenes readable and the video under a minute", () => {
    for (const bpm of [86, 104, 112, 122]) {
      const beat = 60 / bpm;
      const lens = snapToBeats([2.6, 4.1, 5.3, 3.9, 4.4], bpm);
      let at = 0;
      for (const d of lens) {
        at += d;
        expect(Math.abs(at / beat - Math.round(at / beat)), `${bpm}`).toBeLessThan(1e-4);
        expect(d).toBeGreaterThanOrEqual(Math.max(1.2, 2 * beat) - 1e-6);
      }
      expect(snapToBeats(Array(20).fill(4), bpm).reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(60.001);
    }
  });

  it("snaps a whole video to its music, but follows a voice-over's timing exactly", () => {
    const [v] = generateVideos("tips", "pain", 6, 1);
    const d = renderVideo(v, { ...story, music: "afro", sfx: true });
    const beat = 60 / d.audio!.music!.bpm;
    let at = 0;
    for (const sc of d.scenes.slice(0, -1)) {
      at += sc.duration;
      expect(Math.abs(at / beat - Math.round(at / beat))).toBeLessThan(1e-3);
    }
    const exact = d.scenes.map((_, i) => 3 + i * 0.37);
    renderVideo(v, { ...story, music: "afro", durations: exact }).scenes.forEach((s, i) => expect(s.duration).toBeCloseTo(exact[i], 6));
    // No sound asked for: no soundtrack
    expect(renderVideo(v, story).audio).toBeUndefined();
    expect(renderVideo(v, { ...story, music: "off", sfx: false }).audio).toBeUndefined();
  });

  it("cues a whoosh on every cut, taps on taps and a ka-ching when a payment lands", () => {
    for (const v of generateVideos("demo", "walk", 2, 6)) {
      const d = renderVideo(v, { ...story, sfx: true });
      const cues = sfxCues(d);
      const total = totalDuration(d);
      expect(cues.length, v.key).toBeGreaterThan(0);
      cues.forEach((c, i) => {
        expect(c.at).toBeGreaterThanOrEqual(0);
        expect(c.at).toBeLessThan(total);
        expect(c.gain).toBeGreaterThan(0);
        expect(c.gain).toBeLessThanOrEqual(1);
        if (i) expect(c.at).toBeGreaterThanOrEqual(cues[i - 1].at);
      });
      const cuts = d.scenes.slice(0, -1).length;
      expect(cues.filter((c) => c.kind === "whoosh" || c.kind === "hit").length, v.key).toBe(cuts);
      const taps = phones(d).reduce((n, { p }) => n + p.flow!.filter((s) => s.tap).length, 0);
      expect(cues.filter((c) => c.kind === "tap").length, v.key).toBe(taps);
      const pays = phones(d).some(({ p }) => p.flow!.some((s) => s.screen === "paid" && s.at > 0));
      if (pays) expect(cues.some((c) => c.kind === "ching"), v.key).toBe(true);
    }
  });

  it("counts the music in the variety, and walkthroughs only once", () => {
    expect(videoVariety("walk")).toBeGreaterThan(10_000);
    expect(videoVariety()).toBeGreaterThan(videoVariety("walk"));
  });
});

describe("depth, transitions and moving backgrounds", () => {
  it("give a whole video one moving backdrop, phones that turn, and props at depth", () => {
    for (const v of generateVideos("demo", "walk", 5, 4).concat(generateVideos("tips", "pain", 5, 4))) {
      const d = renderVideo(v, story);
      const motions = new Set(d.scenes.map((s) => s.bg.motion));
      expect(motions.size, v.key).toBe(1);
      expect(["floor", "bokeh", "aurora", "waves", "rays", "rings", "sparkles", "stripes"]).toContain([...motions][0]);
      expect(d.fx?.grain).toBe(true);
      for (const sc of d.scenes) {
        const far = sc.elements.filter((e) => (e.depth ?? 0) <= -0.7);
        expect(far.length).toBe(2);
        // Far props stay at the edges, clear of the words
        for (const e of far) if (e.type === "deco") expect(e.x + e.w / 2 < d.width * 0.15 || e.x + e.w / 2 > d.width * 0.85, v.key).toBe(true);
        for (const e of sc.elements) if (e.type === "phone" && e.motion) expect(e.motion.loop).toBe("tilt");
      }
    }
  });

  it("use the smooth cuts most, and end on a fade", () => {
    const counts: Record<string, number> = {};
    for (const cat of videoCats())
      for (const v of generateVideos(cat, "any", 17, 4)) {
        const d = renderVideo(v, story);
        expect(d.scenes.at(-1)!.transition).toBe("fade");
        for (const sc of d.scenes.slice(0, -1)) counts[sc.transition ?? "none"] = (counts[sc.transition ?? "none"] ?? 0) + 1;
      }
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    expect(((counts.blur ?? 0) + (counts.whip ?? 0)) / total).toBeGreaterThan(0.2);
  });
});
