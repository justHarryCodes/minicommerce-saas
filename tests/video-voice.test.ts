import { describe, expect, it } from "vitest";
import { approxMeasure } from "@/lib/studio/layout";
import { formatById } from "@/lib/studio/presets";
import { captionWordTimes, speakable, spokenWordStarts, srt, voiceScript, voiceTiming } from "@/lib/studio/voice";
import { BRAND_VOICE, inTurns, LINE_LEAD, SFX_PACK, sfxSpec } from "@/lib/studio/brand-voice";
import { CUE_SAMPLE } from "@/lib/studio/video/audio";
import { generateVideos, renderVideo, scriptFor, videoCats, videoVariety } from "@/lib/studio/video/generator";
import { RECIPES } from "@/lib/studio/video/recipes";
import { PAINS } from "@/lib/studio/pains";
import { POSTS } from "@/lib/studio/posts";
import { MIN_SECONDS } from "@/lib/studio/types";
import { STORIES } from "@/lib/studio/video/stories";

const story = { format: formatById("story"), measure: approxMeasure };

describe("brand voice and sound pack", () => {
  it("is one fixed voice, with fixed settings and seed", () => {
    expect(BRAND_VOICE.id).toBe("c6SfcYrb2t09NHXiT80T");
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

  it("make every format for every category, opening on a headache and ending on the ask", () => {
    for (const rec of RECIPES) {
      expect(rec.shared, rec.id).toBe(true);
      for (const cat of rec.cats.slice(0, 6))
        for (const v of generateVideos(cat, rec.id, 9, 2)) {
          const s = scriptFor(v);
          expect(s.recipe).toBe(rec.id);
          expect(s.beats[0].role).toBe("hook");
          expect(s.beats.at(-1)!.role).toBe("cta");
          // It points to Duka, and shows it working
          expect(s.beats.some((b) => /Duka/.test(b.vo)), v.key).toBe(true);
          expect(renderVideo(v, story).scenes.length).toBe(s.beats.length);
        }
      expect(videoVariety(rec.id), rec.id).toBeGreaterThan(1000);
    }
  });
});

describe("pain-point selling", () => {
  it("every pain runs hook → cost → outcome → Duka, with true, short words on screen", () => {
    for (const p of PAINS) {
      expect(p.hooks.length, p.id).toBeGreaterThanOrEqual(2);
      const lines = [...p.hooks, ...p.cost, p.turn, ...p.show, p.fix];
      for (const l of lines) {
        // Screens stay clean: the voice carries the detail
        expect(l.head.replace(/\*/g, "").split(/\s+/).length, `${p.id}: ${l.head}`).toBeLessThanOrEqual(6);
        expect(l.vo).not.toMatch(/\d+%|\b\d{2,}\s*(vendors|sellers|stores|customers|orders)/i);
        expect(l.vo).not.toMatch(/\[|\]/); // delivery cues live in `tag`, never in the words
      }
      // The fix points to Duka
      expect(p.show.some((s) => /Duka/.test(s.vo)), p.id).toBe(true);
      expect(p.poster.headline.replace(/\*/g, "").split(/\s+/).length).toBeLessThanOrEqual(6);
    }
  });

  it("keeps on-screen words short in every video", () => {
    for (const rec of RECIPES)
      for (const v of generateVideos("pain", rec.id, 4, 3))
        for (const b of scriptFor(v).beats) {
          if (b.shot === "step" || b.shot === "end") continue;
          // A character's intro may say what they sell under their name
          if (b.shot === "meet") {
            expect(b.content.body ?? "").toMatch(/^(Sells .+)?$/);
            continue;
          }
          expect(b.content.headline.replace(/\*/g, "").split(/\s+/).length, `${v.key}: ${b.content.headline}`).toBeLessThanOrEqual(7);
          expect(b.content.body ?? "").toBe("");
        }
  });

  it("adds Pain → fix posters from the same pain bank", () => {
    expect(POSTS.filter((p) => p.cat === "pain").length).toBe(PAINS.length * 2);
  });
});

describe("the voice-over as one ElevenLabs read", () => {
  it("joins every line with its delivery cue, and splits the read back into scenes", () => {
    const [v] = generateVideos("pain", "pain", 2, 1);
    const plain = renderVideo(v, story);
    const vs = voiceScript(plain);
    expect(vs.lines).toHaveLength(plain.scenes.filter((s) => s.vo).length);
    expect(vs.text).not.toContain("<break");
    for (const l of vs.lines) {
      const tag = plain.scenes[l.scene].voTag;
      if (tag) expect(vs.text.slice(l.from, l.words)).toBe(`[${tag}] `);
      expect(vs.text.slice(l.words, l.to)).toBe(vs.text.slice(l.words, l.to).trim());
    }
    // A fake read: 0.06 s per character
    const a = { characters: [...vs.text], character_start_times_seconds: [...vs.text].map((_, i) => i * 0.06), character_end_times_seconds: [...vs.text].map((_, i) => (i + 1) * 0.06) };
    const t = voiceTiming(plain, vs, a, vs.text.length * 0.06, scriptFor(v).beats.map((b) => b.role));
    expect(t.total).toBeGreaterThanOrEqual(MIN_SECONDS - 0.01);
    vs.lines.forEach((l, n) => {
      const seg = t.segments[l.scene]!;
      // The segment starts at the line's cue and fits in its scene
      expect(seg[0]).toBeCloseTo(Math.max(0, l.from * 0.06 - 0.03), 5);
      expect(seg[1] - seg[0] + LINE_LEAD).toBeLessThanOrEqual(t.durations[l.scene]);
      if (vs.lines[n + 1]) expect(seg[1]).toBeLessThanOrEqual(vs.lines[n + 1].from * 0.06);
      // Captions start with the first real word, not the cue
      expect(t.words[l.scene]![0]).toBeCloseTo(LINE_LEAD + l.words * 0.06 - seg[0], 5);
    });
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

describe("ElevenLabs requests", () => {
  it("run at most two at a time, results in order", async () => {
    let running = 0, most = 0;
    const out = await inTurns([5, 1, 4, 2, 3], 2, async (x) => {
      running++;
      most = Math.max(most, running);
      await new Promise((r) => setTimeout(r, x * 3));
      running--;
      return x * 10;
    });
    expect(most).toBe(2);
    expect(out).toEqual([50, 10, 40, 20, 30]);
  });
});

describe("Meet Harry stories", () => {
  it("star Harry in his poses, say why (no Duka store yet), then show the fix and the happy ending", () => {
    for (let seed = 1; seed < 40; seed++) {
      const [v] = generateVideos("pain", "story", seed, 1);
      const s = scriptFor(v);
      expect(s.beats[0].shot).toBe("meet");
      expect(s.beats[0].vo).toMatch(/^Meet [A-Z][a-z]+\. (He|She) sells /);
      expect(s.beats.some((b) => /hasn't set up (his|her) Duka store/.test(b.vo))).toBe(true);
      expect(s.beats[0].vo).toMatch(/^Meet Harry\. He sells sneakers/);
      const poses = s.beats.filter((b) => b.shot === "meet").map((b) => b.content.icon);
      expect(poses.slice(0, 4)).toEqual(["harry:hello", "harry:sad", "harry:shocked", "harry:phone"]);
      expect(poses).toHaveLength(5);
      expect(s.beats.at(-1)!.role).toBe("cta");
      // No pronoun placeholders left behind
      for (const b of s.beats) expect(`${b.vo} ${b.content.headline}`).not.toMatch(/[{}]/);
      const d = renderVideo(v, story);
      expect(d.scenes[0].camera).toBe("in");
      expect(d.scenes[0].elements.some((e) => e.type === "image" && e.src === "/studio/people/harry/hello.webp")).toBe(true);
    }
  });
});
