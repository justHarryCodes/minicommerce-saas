import { describe, expect, it } from "vitest";
import { copyPrompt, parseCopy } from "@/lib/studio/copy";
import { approxMeasure, layoutText } from "@/lib/studio/layout";
import { FORMATS, PALETTES } from "@/lib/studio/presets";
import { TEMPLATES, buildDesign, sampleContent, speakSeconds, templateById } from "@/lib/studio/templates";
import { MAX_SECONDS, totalDuration, type El } from "@/lib/studio/types";
import { ICON_NAMES, iconPath } from "@/lib/studio/icons";
import { IDEAS } from "@/lib/studio/ideas";
import { PRODUCT_RATIO, TOAST_RATIO, captionChunks, countText } from "@/lib/studio/render";
import { PLATFORMS, hashtags, socialPost } from "@/lib/studio/social";
import { durationsFromAlignment, elevenLabsScript, speakable, srt, teamScript, voLines } from "@/lib/studio/voice";

const base = { palette: PALETTES[0], pace: 1, easing: "smooth" as const, measure: approxMeasure };

/** The element's left/top/right edges (where they're known without a canvas). */
function edges(el: El): { l: number; t: number; r: number; b?: number } | null {
  switch (el.type) {
    case "text":
    case "rect":
    case "image":
      return { l: el.x, t: el.y, r: el.x + el.w };
    case "qr":
      return { l: el.x, t: el.y, r: el.x + el.size };
    case "badge":
    case "ring":
      return { l: el.cx - el.r, t: el.cy - el.r, r: el.cx + el.r };
    case "phone":
    case "bubble":
    case "bars":
      return { l: el.x, t: el.y, r: el.x + el.w };
    case "toast":
      return { l: el.x, t: el.y, r: el.x + el.w, b: el.y + el.w * TOAST_RATIO };
    case "product":
      return { l: el.x, t: el.y, r: el.x + el.w, b: el.y + el.w * PRODUCT_RATIO };
    case "icon": {
      const s = el.bg ? el.size * (el.pad ?? 1.9) : el.size;
      return { l: el.cx - s / 2, t: el.cy - s / 2, r: el.cx + s / 2, b: el.cy + s / 2 };
    }
    default:
      return null;
  }
}

describe("studio templates", () => {
  for (const t of TEMPLATES) {
    for (const f of FORMATS) {
      for (const animated of [false, true]) {
        it(`${t.id} · ${f.id} · ${animated ? "animation" : "poster"} lays out inside the canvas`, () => {
          const d = buildDesign(t.id, { ...base, format: f, content: sampleContent(t), animated });
          expect(d.width).toBe(f.width);
          expect(d.scenes.length).toBeGreaterThan(0);
          for (const scene of d.scenes) {
            expect(scene.duration).toBeGreaterThan(0);
            for (const el of scene.elements) {
              if (el.type === "text" && !el.text) continue;
              const e = edges(el);
              if (!e) continue;
              expect(e.l, `${el.type} left`).toBeGreaterThanOrEqual(-f.width * 0.05);
              expect(e.r, `${el.type} right`).toBeLessThanOrEqual(f.width * 1.02);
              expect(e.t, `${el.type} top`).toBeGreaterThanOrEqual(-f.height * 0.05);
              expect(e.t, `${el.type} top`).toBeLessThan(f.height);
              if (e.b !== undefined) expect(e.b, `${el.type} bottom`).toBeLessThanOrEqual(f.height * 1.02);
              if (!animated) expect(el.motion).toBeUndefined();
            }
          }
        });
      }
    }
  }

  it("story templates make one scene per step plus an intro and an outro", () => {
    const t = templateById("steps");
    const d = buildDesign("steps", { ...base, format: FORMATS[0], content: sampleContent(t), animated: true });
    expect(d.scenes).toHaveLength(sampleContent(t).steps.length + 2);
  });

  it("animations never run past 60 seconds", () => {
    const t = templateById("steps");
    const long = { ...sampleContent(t), steps: Array.from({ length: 8 }, (_, i) => ({ title: `Step ${i} with a fairly long title`, text: "A long sentence that explains this step in a good amount of detail for the viewer." })) };
    const d = buildDesign("steps", { ...base, pace: 1.5, format: FORMATS[2], content: long, animated: true });
    expect(totalDuration(d)).toBeLessThanOrEqual(MAX_SECONDS + 0.001);
  });
});

describe("studio text layout", () => {
  it("colours words wrapped in stars and wraps to the width", () => {
    const l = layoutText({ text: "Your shop, *online* today", size: 50, font: "display", weight: 800, w: 400 }, approxMeasure);
    const toks = l.lines.flatMap((x) => x.toks);
    expect(toks.find((x) => x.text === "online")?.accent).toBe(true);
    expect(toks.find((x) => x.text === "today")?.accent).toBe(false);
    for (const line of l.lines) expect(line.w).toBeLessThanOrEqual(400 + 1);
  });

  it("keeps punctuation tight against a highlighted word", () => {
    const l = layoutText({ text: "Sell *smarter*, not harder", size: 50, font: "display", weight: 800, w: 2000 }, approxMeasure);
    const toks = l.lines[0].toks;
    expect(toks.map((t) => t.text)).toEqual(["Sell", "smarter", ",", "not", "harder"]);
    expect(toks[2].glue).toBe(true);
    expect(toks[1].glue).toBeFalsy();
    expect(toks[3].glue).toBeFalsy();
  });

  it("cuts to maxLines with an ellipsis", () => {
    const l = layoutText({ text: "one two three four five six seven eight nine ten eleven twelve", size: 40, font: "body", weight: 500, w: 200, maxLines: 2 }, approxMeasure);
    expect(l.lines).toHaveLength(2);
    expect(l.lines[1].toks.at(-1)?.text.endsWith("…")).toBe(true);
  });
});

describe("studio AI copy", () => {
  it("asks only for the template's writable fields and lists the facts", () => {
    const { system, prompt } = copyPrompt(templateById("points"), "fashion sellers", "vendors", "signups");
    expect(prompt).toContain('"points": string[]');
    expect(prompt).not.toContain('"photo"');
    expect(system).toMatch(/Never invent/);
  });

  it("keeps valid fields, trims them and drops the rest", () => {
    const out = parseCopy('Sure! {"headline":"  Sell *more*  ","points":["a","b","c","d","e"],"photo":"http://x","stat":"99%"}', templateById("points"));
    expect(out.headline).toBe("Sell *more*");
    expect(out.points).toEqual(["a", "b", "c", "d"]);
    expect(out).not.toHaveProperty("photo");
    expect(out).not.toHaveProperty("stat"); // not a field of this template
  });

  it("never writes quotes for testimonials", () => {
    const out = parseCopy('{"quote":"Duka changed my life","author":"Ada","cta":"Join"}', templateById("quote"));
    expect(out.quote).toBeUndefined();
    expect(out.author).toBeUndefined();
    expect(out.cta).toBe("Join");
  });

  it("throws a readable error on junk", () => {
    expect(() => parseCopy("no json here", templateById("stat"))).toThrow(/AI/);
  });
});

describe("studio templates: new pieces", () => {
  it("every template gives every scene a voice-over line", () => {
    for (const t of TEMPLATES) {
      const d = buildDesign(t.id, { ...base, format: FORMATS[2], content: sampleContent(t), animated: true });
      for (const [i, sc] of d.scenes.entries()) expect(sc.vo?.trim(), `${t.id} scene ${i + 1}`).toBeTruthy();
    }
  });

  it("every palette builds every template", () => {
    for (const p of PALETTES)
      for (const t of TEMPLATES) expect(buildDesign(t.id, { ...base, palette: p, format: FORMATS[1], content: sampleContent(t), animated: true }).scenes.length).toBeGreaterThan(0);
  });

  it("templates group into the four groups and use known icons", () => {
    for (const t of TEMPLATES) {
      expect(["Posters", "Infographics", "Phone & UI", "Reels & stories"]).toContain(t.group);
      for (const st of sampleContent(t).steps) if (st.icon) expect(ICON_NAMES, `${t.id}: ${st.icon}`).toContain(st.icon);
    }
    expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(TEMPLATES.length);
    for (const n of ICON_NAMES) expect(iconPath(n)).toMatch(/^M/);
  });

  it("own voice-over lines replace the written ones", () => {
    const t = templateById("kinetic");
    const d = buildDesign("kinetic", { ...base, format: FORMATS[2], content: { ...sampleContent(t), voiceover: ["", "My own line"] }, animated: true });
    expect(d.scenes[1].vo).toBe("My own line");
    expect(d.scenes[0].vo).toContain("DM for price");
  });

  it("fits scenes to the voice, takes exact timings and adds captions", () => {
    const t = templateById("spotlight");
    const long = { ...sampleContent(t), voiceover: [Array.from({ length: 40 }, () => "word").join(" ")] };
    const fit = buildDesign("spotlight", { ...base, format: FORMATS[0], content: long, animated: true, voiceFit: true });
    expect(fit.scenes[0].duration).toBeGreaterThanOrEqual(speakSeconds(long.voiceover[0]) - 0.001);
    const timed = buildDesign("steps", { ...base, format: FORMATS[0], content: sampleContent(templateById("steps")), animated: true, durations: [2, 3, 3, 3, 3, 4], captions: true });
    expect(timed.scenes.map((x) => x.duration)).toEqual([2, 3, 3, 3, 3, 4]);
    expect(timed.captions).toBeDefined();
    expect(buildDesign("steps", { ...base, format: FORMATS[0], content: sampleContent(templateById("steps")), animated: false, captions: true }).captions).toBeUndefined();
  });

  it("every campaign idea points at a real template and builds", () => {
    expect(IDEAS.length).toBeGreaterThanOrEqual(30);
    expect(new Set(IDEAS.map((i) => i.id)).size).toBe(IDEAS.length);
    for (const idea of IDEAS) {
      const t = templateById(idea.template);
      expect(t.id, idea.id).toBe(idea.template);
      if (idea.palette) expect(PALETTES.map((p) => p.id), idea.id).toContain(idea.palette);
      if (idea.format) expect(FORMATS.map((f) => f.id), idea.id).toContain(idea.format);
      const format = FORMATS.find((f) => f.id === idea.format) ?? FORMATS[0];
      const d = buildDesign(t.id, { ...base, format, content: { ...sampleContent(t), ...idea.content }, animated: true });
      expect(totalDuration(d)).toBeLessThanOrEqual(MAX_SECONDS + 0.001);
    }
  });
});

describe("studio voice-over", () => {
  const steps = () => buildDesign("steps", { ...base, format: FORMATS[2], content: sampleContent(templateById("steps")), animated: true });

  it("speaks naira, links and shorthand", () => {
    expect(speakable("Only *₦18,500* today")).toBe("Only 18,500 naira today");
    expect(speakable("Open 24/7 at dukanigeria.com")).toBe("Open twenty-four seven at duka nigeria dot com");
    expect(speakable("adaezestyles.dukanigeria.com")).toBe("adaezestyles dot duka nigeria dot com");
    expect(speakable("dukanigeria.com/pricing")).toBe("duka nigeria dot com slash pricing");
    expect(speakable("Card, transfer & USSD · no DMs")).toBe("Card, transfer and U.S.S.D., no D.M.s");
  });

  it("writes an Eleven v3 script: one read, paused by punctuation, no break tags", () => {
    const d = steps();
    const script = elevenLabsScript(d);
    expect(script).not.toContain("<break");
    expect(script.split(/[.!?]/).length).toBeGreaterThanOrEqual(d.scenes.length);
    expect(script).not.toContain("*");
    expect(script).toContain("duka nigeria dot com");
  });

  it("writes a team script and SRT captions that stay inside the video", () => {
    const d = steps();
    expect(teamScript(d, "How it works")).toContain("SCENE 1");
    const cues = srt(d).trim().split(/\n\n/);
    expect(cues.length).toBeGreaterThan(d.scenes.length);
    const last = cues.at(-1)!.split("\n")[1].split(" --> ")[1];
    const [h, m, rest] = last.split(":");
    const end = Number(h) * 3600 + Number(m) * 60 + Number(rest.replace(",", "."));
    expect(end).toBeLessThanOrEqual(totalDuration(d));
  });

  it("splits captions into short chunks at punctuation", () => {
    expect(captionChunks("Hello there. Your store is open every single day")).toEqual([["Hello", "there."], ["Your", "store", "is", "open"], ["every", "single", "day"]]);
  });

  it("starts each scene when its line is spoken", () => {
    const speak = ["Hello there.", "Second line here.", ""];
    const text = "Hello there. <break/> Second line here.";
    const chars = [...text];
    const al = { characters: chars, character_start_times_seconds: chars.map((_, i) => i * 0.1), character_end_times_seconds: chars.map((_, i) => i * 0.1 + 0.1) };
    const out = durationsFromAlignment(speak, al, 5, [3, 3, 4])!;
    const second = text.indexOf("Second") * 0.1;
    expect(out[0]).toBeCloseTo(second, 5);
    expect(out[1]).toBeCloseTo(5 - second + 1.2, 5);
    expect(out[2]).toBe(4);
    expect(durationsFromAlignment(["Not in the audio"], al, 5, [3])).toBeNull();
  });

  it("estimates when a line is too long for its scene", () => {
    const d = buildDesign("spotlight", { ...base, format: FORMATS[0], content: { ...sampleContent(templateById("spotlight")), voiceover: [Array.from({ length: 60 }, () => "word").join(" ")] }, animated: true });
    expect(voLines(d)[0].fits).toBe(false);
  });

  it("counts numbers up", () => {
    expect(countText("₦186,000", 0.5)).toBe("₦93,000");
    expect(countText("24/7", 1)).toBe("24/7");
  });
});

describe("studio social posts", () => {
  const c = { ...sampleContent(templateById("compare")) };
  it("keeps X posts under 280 characters", () => {
    const long = { ...c, headline: "A very long headline ".repeat(6), points: Array.from({ length: 6 }, () => "A long benefit line that takes space") };
    expect(socialPost(long, "x").length).toBeLessThanOrEqual(280);
  });
  it("writes every platform with the link and Duka hashtags", () => {
    for (const p of PLATFORMS) {
      const post = socialPost(c, p.id);
      expect(post).toContain("Selling in DMs vs selling on Duka");
      expect(post).not.toContain("*");
    }
    expect(socialPost(c, "instagram")).toContain("#DukaNigeria");
    expect(hashtags(c)).toContain("#StopSellingInDMs");
  });
});

describe("studio copy: new fields", () => {
  it("asks for chats and icons and keeps only valid ones", () => {
    const { prompt } = copyPrompt(templateById("chat"), "", "vendors", "signups");
    expect(prompt).toContain('"chat"');
    const out = parseCopy(JSON.stringify({ chat: [{ from: "vendor", text: "Hi" }, { from: "bot", text: "Hello" }, { text: "" }] }), templateById("chat"));
    expect(out.chat).toEqual([{ from: "vendor", text: "Hi" }, { from: "customer", text: "Hello" }]);
    const feats = parseCopy(JSON.stringify({ steps: [{ title: "A", text: "b", icon: "card" }, { title: "B", text: "c", icon: "nope" }] }), templateById("features"));
    expect(feats.steps?.map((x) => x.icon)).toEqual(["card", "sparkles"]);
    const lines = parseCopy(JSON.stringify({ lines: Array.from({ length: 14 }, (_, i) => `Line ${i}`) }), templateById("kinetic"));
    expect(lines.lines).toHaveLength(10);
  });
});
