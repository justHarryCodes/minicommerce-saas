import { describe, expect, it } from "vitest";
import { CLIPS, CLIP_NAMES, clipByName, clipsFor } from "@/lib/studio/clipart";
import { LAYOUTS, generateBatch, isPro, posterVariety, layoutsFor, renderChoice, reroll, fromContent, type GenChoice } from "@/lib/studio/generator";
import { ICON_NAMES } from "@/lib/studio/icons";
import { approxMeasure, layoutText } from "@/lib/studio/layout";
import { CATEGORIES, POSTS, postById } from "@/lib/studio/posts";
import { EMPTY_CONTENT, FORMATS, PALETTES } from "@/lib/studio/presets";
import { socialPost } from "@/lib/studio/social";
import type { El } from "@/lib/studio/types";
import { zipFiles } from "@/lib/studio/zip";

type Box = { l: number; t: number; r: number; b: number };

function box(el: El): Box | null {
  if (el.type === "text") {
    if (!el.text.trim()) return null;
    const h = layoutText(el, approxMeasure).height;
    return { l: el.x, t: el.y, r: el.x + el.w, b: el.y + h };
  }
  if (el.type === "clip") return { l: el.cx - el.size / 2, t: el.cy - el.size / 2, r: el.cx + el.size / 2, b: el.cy + el.size / 2 };
  return null;
}

const overlap = (a: Box, b: Box, pad = 0) => a.l + pad < b.r && b.l + pad < a.r && a.t + pad < b.b && b.t + pad < a.b;

/** Every post in every layout it fits, in every format */
function* all(): Generator<GenChoice> {
  for (const post of POSTS) {
    const base = generateBatch(post.cat, 1, 1)[0];
    for (const layout of layoutsFor(post.shape, { ...EMPTY_CONTENT, ...post } as never)) {
      const c = reroll({ ...base, postId: post.id }, "copy", 5);
      const fixed: GenChoice = { ...c, postId: post.id, shape: post.shape, layout, content: { ...c.content, ...post, steps: post.steps ?? [], points: post.points ?? [], cons: post.cons ?? [] } as never };
      yield fixed;
    }
  }
}

describe("clip art", () => {
  it("has unique names, labels and tags", () => {
    expect(new Set(CLIP_NAMES).size).toBe(CLIPS.length);
    expect(CLIPS.length).toBeGreaterThanOrEqual(40);
    for (const c of CLIPS) {
      expect(c.label.length).toBeGreaterThan(1);
      expect(c.tags.length).toBeGreaterThan(2);
    }
  });
  it("matches copy to art", () => {
    expect(clipsFor("Get paid with Duka Pay")[0]).toBeDefined();
    expect(clipsFor("Fast delivery to your customers")).toContain("okada");
    expect(clipsFor("Chat on WhatsApp")).toContain("chat");
    expect(clipsFor("zzz qqq", ["store"])).toEqual(["store"]);
  });
});

describe("posts", () => {
  it("can make well over 10,000 different posters per size", () => {
    expect(posterVariety()).toBeGreaterThanOrEqual(10_000);
    for (const c of CATEGORIES) expect(posterVariety(c.id), c.id).toBeGreaterThanOrEqual(500);
  });
  it("covers every category with plenty of posts", () => {
    for (const c of CATEGORIES) expect(POSTS.filter((p) => p.cat === c.id).length, c.id).toBeGreaterThanOrEqual(10);
    expect(new Set(POSTS.map((p) => p.id)).size).toBe(POSTS.length);
  });
  it("only uses real clip art and icons", () => {
    for (const p of POSTS) {
      for (const c of p.clips) expect(clipByName(c), `${p.id} clip ${c}`).toBeDefined();
      for (const s of p.steps ?? []) if (s.icon) expect(ICON_NAMES, `${p.id} icon ${s.icon}`).toContain(s.icon);
    }
  });
  it("gives each shape what it needs", () => {
    for (const p of POSTS) {
      if (p.shape === "stat") expect(p.stat, p.id).toBeTruthy();
      else expect(p.headline, p.id).toBeTruthy();
      if (p.shape === "steps") expect(p.steps?.length, p.id).toBeGreaterThanOrEqual(3);
      if (p.shape === "list") expect(p.points?.length, p.id).toBeGreaterThanOrEqual(3);
      if (p.shape === "versus") expect(p.titleA && p.titleB, p.id).toBeTruthy();
    }
  });
  it("never promises numbers Duka hasn't got", () => {
    const text = JSON.stringify(POSTS);
    expect(text).not.toMatch(/\d+,?\d*\+?\s*(vendors|sellers|stores|customers)/i);
    expect(text).not.toMatch(/\d+%\s*off/i);
  });
});

describe("generator", () => {
  it("makes varied batches", () => {
    const b = generateBatch("all", 42, 24);
    expect(b).toHaveLength(24);
    expect(new Set(b.map((x) => x.postId)).size).toBe(24);
    expect(new Set(b.map((x) => x.layout)).size).toBeGreaterThanOrEqual(8);
    expect(new Set(b.map((x) => x.paletteId)).size).toBeGreaterThanOrEqual(4);
    expect(new Set(b.map((x) => x.key)).size).toBe(24);
  });
  it("is repeatable from a seed", () => {
    expect(generateBatch("tips", 7, 6)).toEqual(generateBatch("tips", 7, 6));
    expect(generateBatch("tips", 7, 6)).not.toEqual(generateBatch("tips", 8, 6));
  });
  it("re-rolls one part at a time", () => {
    const g = generateBatch("marketing", 3, 1)[0];
    expect(reroll(g, "palette", 9).paletteId).not.toBe(g.paletteId);
    const l = reroll(g, "layout", 9);
    expect(l.content).toEqual(g.content);
    if (layoutsFor(g.shape).length > 1) expect(l.layout).not.toBe(g.layout);
    const c = reroll(g, "copy", 9);
    expect(c.postId).not.toBe(g.postId);
    expect(c.paletteId).toBe(g.paletteId);
    expect(postById(c.postId)?.cat).toBe("marketing");
  });
  it("builds posters from written copy", () => {
    const g = fromContent("tips", "tip", { ...EMPTY_CONTENT, headline: "Deliver *fast*", body: "Customers love quick delivery." }, 4);
    expect(g.clips).toContain("okada");
    const d = renderChoice(g, { format: FORMATS[0], measure: approxMeasure });
    expect(d.scenes[0].elements.length).toBeGreaterThan(3);
  });
  it("knows every layout", () => {
    const used = new Set(POSTS.flatMap((p) => layoutsFor(p.shape, { ...EMPTY_CONTENT, ...p } as never)));
    for (const l of LAYOUTS) expect(used.has(l.id), l.id).toBe(true);
  });
  it("writes a caption for every post", () => {
    for (const g of generateBatch("all", 11, 30)) for (const p of ["instagram", "tiktok", "x", "whatsapp"] as const) expect(socialPost(g.content, p).length).toBeGreaterThan(10);
  });
});

describe("generator layouts", () => {
  const formats = FORMATS;
  const issues: string[] = [];
  for (const g of all()) {
    for (const f of formats) {
      for (const animated of [false, true]) {
        const d = renderChoice({ ...g, paletteId: PALETTES[(g.seed + f.width) % PALETTES.length].id }, { format: f, measure: approxMeasure, animated });
        const els = d.scenes[0].elements;
        const texts: Box[] = [];
        for (const el of els) {
          const b = box(el);
          if (!b) continue;
          const tag = `${g.postId} · ${g.layout} · ${f.id} · ${el.type}${el.type === "text" ? ` “${el.text.slice(0, 20)}”` : ""}`;
          if (el.type === "text") {
            if (b.l < -1 || b.r > f.width + 1 || b.t < -1 || b.b > f.height * 1.005) issues.push(`${tag} outside the canvas`);
            for (const o of texts) if (overlap(b, o, 4)) issues.push(`${tag} overlaps other text`);
            texts.push(b);
          } else {
            const cx = (b.l + b.r) / 2, cy = (b.t + b.b) / 2;
            if (cx < 0 || cx > f.width || cy < 0 || cy > f.height) issues.push(`${tag} centre off the canvas`);
          }
        }
        // Clip art shouldn't sit on top of words (allow a little overlap at the edges)
        for (const el of els) {
          if (el.type !== "clip") continue;
          const b = box(el)!;
          const core = { l: b.l + el.size * 0.2, r: b.r - el.size * 0.2, t: b.t + el.size * 0.2, b: b.b - el.size * 0.2 };
          for (const t of texts) if (overlap(core, t)) issues.push(`${g.postId} · ${g.layout} · ${f.id} · clip ${el.name} covers text`);
        }
      }
    }
  }
  it("keep words on the canvas, apart, and clear of clip art", () => {
    const sum = new Map<string, number>();
    for (const i of new Set(issues)) { const p = i.split(" · "); const key = `${p[1]} · ${p[2]} · ${p[3].replace(/“.*”/, "").replace(/clip \S+/, "clip")}`; sum.set(key, (sum.get(key) ?? 0) + 1); }
    expect([...sum].map(([k, v]) => `${k}: ${v}`)).toEqual([]);
  });
});

describe("zip", () => {
  it("stores files a zip reader can find", async () => {
    const blob = zipFiles([
      { name: "a.txt", data: new TextEncoder().encode("hello") },
      { name: "b.txt", data: new TextEncoder().encode("duka") },
    ]);
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const text = new TextDecoder("latin1").decode(bytes);
    expect(text.startsWith("PK\u0003\u0004")).toBe(true);
    expect(text).toContain("a.txt");
    expect(text).toContain("hello");
    // End of central directory: 2 entries
    const eocd = text.lastIndexOf("PK\u0005\u0006");
    expect(eocd).toBeGreaterThan(0);
    expect(bytes[eocd + 10]).toBe(2);
  });
});

describe("app-ad layouts", () => {
  it("every 3D sticker and cut-out they draw is in /public", async () => {
    const { existsSync } = await import("node:fs");
    const { STICKERS_3D, D3 } = await import("../src/lib/studio/pro-layouts");
    for (const n of STICKERS_3D) expect(existsSync(`public${D3(n)}`), n).toBe(true);
    for (const f of ["bags", "fashion"]) expect(existsSync(`public/studio/cutouts/${f}.png`)).toBe(true);
    expect(existsSync("public/studio/3d/LICENSE-fluent-emoji.txt")).toBe(true);
  });

  it("every product photo and cut-out drawn in a poster is in /public", async () => {
    const { existsSync } = await import("node:fs");
    const files = new Set<string>();
    const walk = (v: unknown) => {
      if (typeof v === "string" && /^\/(studio|banners)\/.+\.(png|webp)$/.test(v)) files.add(v);
      else if (v && typeof v === "object") Object.values(v).forEach(walk);
    };
    for (const g of generateBatch("all", 11, 300).filter((g) => isPro(g.layout))) walk(renderChoice(g, { format: FORMATS[0], measure: approxMeasure }));
    expect([...files].some((f) => f.includes("/studio/products/"))).toBe(true);
    for (const f of files) expect(existsSync(`public${f}`), f).toBe(true);
  });
});
