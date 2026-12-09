import { describe, expect, it } from "vitest";
import { copyPrompt, parseCopy } from "@/lib/studio/copy";
import { approxMeasure, layoutText } from "@/lib/studio/layout";
import { FORMATS, PALETTES } from "@/lib/studio/presets";
import { TEMPLATES, buildDesign, sampleContent, templateById } from "@/lib/studio/templates";
import { MAX_SECONDS, totalDuration, type El } from "@/lib/studio/types";

const base = { palette: PALETTES[0], pace: 1, easing: "smooth" as const, measure: approxMeasure };

/** The element's left/top/right edges (where they're known without a canvas). */
function edges(el: El): { l: number; t: number; r: number } | null {
  switch (el.type) {
    case "text":
    case "rect":
    case "image":
      return { l: el.x, t: el.y, r: el.x + el.w };
    case "qr":
      return { l: el.x, t: el.y, r: el.x + el.size };
    case "badge":
      return { l: el.cx - el.r, t: el.cy - el.r, r: el.cx + el.r };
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
