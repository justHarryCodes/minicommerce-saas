// Video formats ("recipes") and the script builder. A recipe is a list of
// beats (hook, points, steps, countdown, end card); the builder fills them
// with posts from the checked content bank, so every video stays true to
// Duka (see DUKA_FACTS in copy.ts). Pure and seeded: the same seed always
// gives the same script.

import { CTAS, POSTS, categoryById, type CategoryId, type Post, type Shape } from "../posts";
import { EMPTY_CONTENT, type Content } from "../presets";
import { FLOWS } from "./flows";
import { storiesOf, type StoryKind, type StoryScript } from "./stories";

export type RecipeId = "tips" | "problem" | "howto" | "countdown" | "promo" | "walk" | StoryKind;

/**
 * What a beat shows: a kinetic hook, a poster layout, one app step, a
 * countdown number, a phone tapping through the app ("flow"), the vendor's
 * phone filling with alerts ("storm") or the end card
 */
export type ShotKind = "kinetic" | "poster" | "step" | "count" | "flow" | "storm" | "end";

export interface Beat {
  role: "hook" | "point" | "step" | "count" | "demo" | "cta";
  shot: ShotKind;
  /** The poster shape (decides which layouts fit a "poster" beat) */
  shape: Shape;
  content: Content;
  /** The post it came from (missing for hooks and end cards written here) */
  postId?: string;
  /** The voice-over line, as written on screen (₦, 24/7…) */
  vo: string;
}

export interface Script {
  recipe: RecipeId;
  cat: CategoryId;
  /** A working title (also the YouTube/Reels caption's first line) */
  title: string;
  beats: Beat[];
}

export interface Recipe {
  id: RecipeId;
  name: string;
  blurb: string;
  /** Rough length, for the picker */
  seconds: string;
  /** Categories with enough posts for this recipe */
  cats: CategoryId[];
  /** The same scripts for every category (counted once for variety) */
  shared?: boolean;
  build: (cat: CategoryId, r: () => number) => Script;
}

/* ───────────── helpers ───────────── */

const pick = <T>(r: () => number, xs: T[]): T => xs[Math.floor(r() * xs.length) % xs.length];
const shuffle = <T>(r: () => number, xs: T[]): T[] => [...xs].sort(() => r() - 0.5);
const plain = (s: string) => s.replace(/\*/g, "").trim();
const sentence = (s: string) => {
  const t = plain(s);
  return t && !/[.!?…]$/.test(t) ? `${t}.` : t;
};

const of = (cat: CategoryId, shapes: Shape[]) => POSTS.filter((p) => p.cat === cat && shapes.includes(p.shape));
const anyOf = (cats: CategoryId[], shapes: Shape[]) => POSTS.filter((p) => cats.includes(p.cat) && shapes.includes(p.shape));

function content(p: Partial<Content>): Content {
  return { ...EMPTY_CONTENT, link: "dukanigeria.com", ...p } as Content;
}

/** A post as a mid-video poster: no button (the end card asks), but its words intact */
function postBeat(p: Post, role: Beat["role"] = "point"): Beat {
  const c = content({ ...p, steps: p.steps ?? [], points: p.points ?? [], cons: p.cons ?? [], cta: "" } as Partial<Content>);
  const vo = [p.shape === "stat" ? `${p.stat} ${p.statLabel ?? ""}` : p.headline ?? "", p.body ?? ""].map(sentence).filter(Boolean).join(" ");
  return { role, shot: "poster", shape: p.shape, content: c, postId: p.id, vo };
}

function hook(headline: string, eyebrow = ""): Beat {
  return { role: "hook", shot: "kinetic", shape: "hero", content: content({ headline, eyebrow }), vo: sentence(headline) };
}

const END_LINES = ["Start selling online *today*", "Open your *free* store", "Your online store. *Free.* Today.", "Ready to sell *online*?", "Get your store *link* today"];

function endBeat(r: () => number): Beat {
  const headline = pick(r, END_LINES);
  const cta = pick(r, CTAS);
  return { role: "cta", shot: "end", shape: "hero", content: content({ headline, cta }), vo: `${sentence(headline)} Open your free Duka store at dukanigeria.com.` };
}

/* ───────────── hooks ───────────── */

const TIP_HOOKS: Partial<Record<CategoryId, string[]>> = {
  tips: ["3 *selling tips* that work", "Selling online? *Save this.*", "3 tips for *more orders*", "Small changes, *more sales*", "Vendors, *try these 3 things*"],
  learn: ["Selling online 101: *3 quick lessons*", "3 things every *online seller* should know", "New to selling online? *Start here.*"],
  biz: ["3 *business lessons* for vendors", "Run your business *smarter*: 3 lessons", "3 money habits every *business* needs"],
  founder: ["3 lessons for *new entrepreneurs*", "Starting a business? *Watch this.*", "3 things I'd tell every *new founder*"],
  culture: ["3 habits of businesses people *trust*", "How to build a business people *love*", "3 ways to win *customer trust*"],
  sales: ["3 ways to run a better *sale*", "Planning a sale? *Do these 3 things.*", "Sell more this season: *3 tips*"],
  marketing: ["3 reasons to take your shop *online*", "Still selling only in DMs? *Watch this.*", "3 ways to look *legit* online"],
  seasonal: ["Get your store ready for the *busy season*", "Festive season checklist for *vendors*", "3 ways to sell more this *season*"],
  onboarding: ["New on Duka? *3 quick tips*", "Get your store ready in *3 moves*", "3 things to do on *day one*"],
};
const GENERIC_HOOKS = ["Small business owner? *Watch this.*", "Stop scrolling if you *sell online*", "3 quick wins for your *business*"];

/* ───────────── recipes ───────────── */

const TIP_CATS: CategoryId[] = ["tips", "learn", "biz", "founder", "culture", "sales", "marketing", "onboarding", "seasonal"];
const PROBLEM_CATS: CategoryId[] = ["relatable", "marketing", "awareness", "ads", "features"];
const HOWTO_CATS: CategoryId[] = ["demo", "onboarding", "founder"];
const PROMO_CATS: CategoryId[] = ["promo", "ads", "products", "powered", "sales", "awareness", "seasonal", "niches"];
const WALK_CATS: CategoryId[] = ["demo", "features", "onboarding", "products", "powered", "awareness"];
const WALK_HOOKS = ["See how *Duka* works", "This is what selling on *Duka* looks like", "From *link* to *paid*", "Your online store, *in action*", "Watch a customer *buy*"];
const STORM = {
  heads: ["Know the moment you *sell*", "Every order, *as it lands*", "Your phone, *on a good day*"],
  vo: "See new orders and payments as they come in. Stock updates itself.",
};
const listCats = (): CategoryId[] => [...new Set(POSTS.filter((p) => p.shape === "list" && (p.points?.length ?? 0) >= 3).map((p) => p.cat))];

export const RECIPES: Recipe[] = [
  {
    id: "tips",
    name: "Hook + 3 tips",
    blurb: "A hook, three tips or lessons, then the ask",
    seconds: "20–30 s",
    cats: TIP_CATS,
    build(cat, r) {
      const pool = shuffle(r, of(cat, ["tip", "hero"]));
      const hooks = TIP_HOOKS[cat] ?? GENERIC_HOOKS;
      const title = pick(r, hooks);
      return { recipe: "tips", cat, title: plain(title), beats: [hook(title, categoryById(cat).name), ...pool.slice(0, 3).map((p) => postBeat(p)), endBeat(r)] };
    },
  },
  {
    id: "problem",
    name: "Problem → Duka",
    blurb: "A real seller headache, the old way vs Duka, then the fix",
    seconds: "15–25 s",
    cats: PROBLEM_CATS,
    build(cat, r) {
      const hooks = of(cat, ["hero", "question"]).filter((p) => (p.headline ?? "").length < 70);
      const h = pick(r, hooks);
      const versus = pick(r, POSTS.filter((p) => p.shape === "versus"));
      const fix = pick(r, shuffle(r, anyOf(["features", "products"], ["hero"])));
      return { recipe: "problem", cat, title: plain(h.headline ?? ""), beats: [hook(h.headline ?? "", h.eyebrow ?? ""), postBeat(versus), postBeat(fix), endBeat(r)] };
    },
  },
  {
    id: "howto",
    name: "How-to demo",
    blurb: "Step by step inside the app, one step per scene",
    seconds: "20–35 s",
    cats: HOWTO_CATS,
    build(cat, r) {
      const p = pick(r, of(cat, ["steps"]));
      const steps = (p.steps ?? []).slice(0, 4);
      const beats: Beat[] = steps.map((s, i) => ({
        role: "step",
        shot: "step",
        shape: "hero",
        content: content({ eyebrow: `Step ${i + 1} of ${steps.length}`, headline: s.title, body: s.text, stat: String(i + 1), icon: s.icon ?? "store" }),
        postId: p.id,
        vo: `Step ${i + 1}. ${sentence(s.title)} ${sentence(s.text)}`,
      }));
      return { recipe: "howto", cat, title: plain(p.headline ?? ""), beats: [hook(p.headline ?? "", p.eyebrow ?? "How it works"), ...beats, endBeat(r)] };
    },
  },
  {
    id: "countdown",
    name: "Countdown list",
    blurb: "“4 things…”, counted down one per scene",
    seconds: "20–30 s",
    cats: listCats(),
    build(cat, r) {
      const p = pick(r, of(cat, ["list"]).filter((x) => (x.points?.length ?? 0) >= 3));
      const pts = (p.points ?? []).slice(0, 5);
      const beats: Beat[] = pts.map((pt, i) => {
        const n = pts.length - i;
        return { role: "count", shot: "count", shape: "hero", content: content({ headline: pt, stat: String(n) }), postId: p.id, vo: `Number ${n}. ${sentence(pt)}` };
      });
      // "A great product listing has" reads as a lead-in: give it a colon
      const head = /\b(has|have|needs|need|means|is|are|includes)$/i.test(plain(p.headline ?? "")) ? `${p.headline}:` : p.headline ?? "";
      return { recipe: "countdown", cat, title: plain(head), beats: [hook(head, p.eyebrow ?? ""), ...beats, endBeat(r)] };
    },
  },
  {
    id: "promo",
    name: "Quick promo",
    blurb: "A punchy hook, one offer, the ask: short and loopable",
    seconds: "8–14 s",
    cats: PROMO_CATS,
    build(cat, r) {
      const pool = shuffle(r, of(cat, ["hero", "promo", "stat"]));
      const [a, b] = pool;
      return { recipe: "promo", cat, title: plain(a.headline ?? a.stat ?? ""), beats: [hook(a.headline ?? `${a.stat} ${a.statLabel ?? ""}`), postBeat(b ?? a), endBeat(r)] };
    },
  },
];

RECIPES.push({
  id: "walk",
  name: "App walkthrough",
  blurb: "A phone tapping through Duka: shopping, sharing, selling",
  seconds: "18–30 s",
  cats: WALK_CATS,
  shared: true,
  build(cat, r) {
    const title = pick(r, WALK_HOOKS);
    const flows = shuffle(r, FLOWS).slice(0, 2);
    const demo = (headline: string, icon: string, vo: string, shot: ShotKind): Beat => ({ role: "demo", shot, shape: "hero", content: content({ headline, icon }), vo });
    const beats = flows.map((f) => demo(pick(r, f.heads), f.id, f.vo, "flow"));
    // Half the videos end the demo on the vendor's phone lighting up
    if (r() < 0.5) beats.push(demo(pick(r, STORM.heads), "bell", STORM.vo, "storm"));
    return { recipe: "walk", cat, title: plain(title), beats: [hook(title, "Duka"), ...beats, endBeat(r)] };
  },
});

/** A hand-written script (stories.ts) as beats */
function storyScript(st: StoryScript, cat: CategoryId, r: () => number): Script {
  const h = pick(r, st.hooks);
  const eyebrow = st.kind === "start" ? "Get started" : st.kind === "feature" ? "Duka" : "";
  const steps = st.beats.filter((b) => b.shot === "step").length;
  let n = 0;
  const beats: Beat[] = st.beats.map((b) => {
    switch (b.shot) {
      case "kinetic":
        return { role: "point", shot: "kinetic", shape: "hero", content: content({ headline: b.head, eyebrow: b.eyebrow ?? "" }), vo: b.vo };
      case "flow":
        return { role: "demo", shot: "flow", shape: "hero", content: content({ headline: b.head, icon: b.flow }), vo: b.vo };
      case "storm":
        return { role: "demo", shot: "storm", shape: "hero", content: content({ headline: b.head, icon: "bell" }), vo: b.vo };
      case "step":
        n++;
        return { role: "step", shot: "step", shape: "hero", content: content({ eyebrow: `Step ${n} of ${steps}`, headline: b.head, body: b.text, stat: String(n), icon: b.icon }), vo: b.vo };
    }
  });
  return { recipe: st.kind, cat, title: plain(h.head), beats: [{ ...hook(h.head, eyebrow), vo: h.vo }, ...beats, endBeat(r)] };
}

const STORY_RECIPES: { id: StoryKind; name: string; blurb: string; seconds: string; cats: CategoryId[] }[] = [
  { id: "story", name: "Vendor story", blurb: "A seller headache you know, then how Duka fixes it", seconds: "20–30 s", cats: ["relatable", "marketing", "awareness", "founder", "biz", "ads"] },
  { id: "feature", name: "Product demo", blurb: "One Duka feature, shown on the phone", seconds: "18–28 s", cats: ["features", "demo", "products", "powered"] },
  { id: "start", name: "Get started", blurb: "Step-by-step: open a store, get paid, your first order, plans", seconds: "20–30 s", cats: ["onboarding", "demo", "promo", "learn"] },
];
for (const sr of STORY_RECIPES) RECIPES.push({ ...sr, shared: true, build: (cat, r) => storyScript(pick(r, storiesOf(sr.id)), cat, r) });

export const recipeById = (id: RecipeId) => RECIPES.find((x) => x.id === id) ?? RECIPES[0];

/** A recipe's script, with an end card that doesn't repeat a line already in the video */
export function buildScript(id: RecipeId, cat: CategoryId, r: () => number): Script {
  const script = recipeById(id).build(cat, r);
  const end = script.beats[script.beats.length - 1];
  const key = (t: string) => plain(t).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const used = new Set(script.beats.slice(0, -1).map((b) => key(b.content.headline)));
  if (end.role === "cta" && used.has(key(end.content.headline))) {
    const headline = END_LINES.find((l) => !used.has(key(l))) ?? END_LINES[0];
    script.beats[script.beats.length - 1] = { ...end, content: { ...end.content, headline }, vo: `${sentence(headline)} Open your free Duka store at dukanigeria.com.` };
  }
  return script;
}

/** Every category that at least one recipe can make videos for */
export const VIDEO_CATS: CategoryId[] = [...new Set(RECIPES.flatMap((x) => x.cats))];

/** How many different scripts a recipe can write for a category (before looks and shots) */
export function scriptCount(recipe: Recipe, cat: CategoryId): number {
  const choose = (n: number, k: number) => (n < k ? 0 : Array.from({ length: k }, (_, i) => (n - i) / (i + 1)).reduce((a, b) => a * b, 1));
  switch (recipe.id) {
    case "tips":
      return Math.round(choose(of(cat, ["tip", "hero"]).length, 3) * 6) * (TIP_HOOKS[cat] ?? GENERIC_HOOKS).length * END_LINES.length;
    case "problem":
      return of(cat, ["hero", "question"]).filter((p) => (p.headline ?? "").length < 70).length * POSTS.filter((p) => p.shape === "versus").length * anyOf(["features", "products"], ["hero"]).length * END_LINES.length;
    case "howto":
      return of(cat, ["steps"]).length * END_LINES.length * CTAS.length;
    case "countdown":
      return of(cat, ["list"]).filter((x) => (x.points?.length ?? 0) >= 3).length * END_LINES.length * CTAS.length;
    case "promo": {
      const n = of(cat, ["hero", "promo", "stat"]).length;
      return n * Math.max(0, n - 1) * END_LINES.length;
    }
    case "story":
    case "feature":
    case "start":
      return storiesOf(recipe.id).reduce((n, st) => n + st.hooks.length, 0) * END_LINES.length * CTAS.length;
    case "walk": {
      // Ordered pairs of flows with their headlines, with or without the alerts
      const heads = FLOWS.map((f) => f.heads.length);
      let pairs = 0;
      heads.forEach((a, i) => heads.forEach((b, j) => i !== j && (pairs += a * b)));
      return WALK_HOOKS.length * pairs * (1 + STORM.heads.length) * END_LINES.length;
    }
  }
}
