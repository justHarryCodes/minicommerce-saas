// Video formats ("recipes") and the script builder. Every format sells the
// solution, not features: it opens on a seller headache (pains.ts), shows
// what it costs, names the outcome the vendor wants, then shows Duka doing
// it and points them to their own store. 30 to 60 seconds each.
//
// On screen: a few big words per scene. The brand voice carries the rest.
// Everything is true to Duka (DUKA_FACTS in copy.ts). Pure and seeded: the
// same seed always gives the same script.

import { CTAS, type CategoryId, type Shape } from "../posts";
import { EMPTY_CONTENT, type Content } from "../presets";
import { HARRY, OBJECTIONS, PAINS, storyOf, tell, type Line, type Pain, type Pose, type ShowBeat, type VoiceTag } from "../pains";
import { storiesOf, type StoryScript } from "./stories";

export type RecipeId = "pain" | "story" | "triple" | "walk" | "start";

/**
 * What a beat shows: big kinetic words, a poster layout, one app step, a
 * countdown number, a phone tapping through the app ("flow"), the vendor's
 * phone filling with alerts ("storm"), a story's character ("meet") or the end card
 */
export type ShotKind = "kinetic" | "poster" | "step" | "count" | "flow" | "storm" | "end" | "meet";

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
  /** How the voice delivers it (an Eleven v3 cue, never shown) */
  tag?: VoiceTag;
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
  /** Categories this recipe makes videos for */
  cats: CategoryId[];
  /** The same scripts for every category (counted once for variety) */
  shared?: boolean;
  build: (cat: CategoryId, r: () => number) => Script;
}

/* ───────────── helpers ───────────── */

const pick = <T>(r: () => number, xs: T[]): T => xs[Math.floor(r() * xs.length) % xs.length];
const shuffle = <T>(r: () => number, xs: T[]): T[] => [...xs].sort(() => r() - 0.5);
const plain = (s: string) => s.replace(/\*/g, "").trim();

function content(p: Partial<Content>): Content {
  return { ...EMPTY_CONTENT, link: "dukanigeria.com", ...p } as Content;
}

/** Big words on screen, the line said under them */
function words(l: Line, role: Beat["role"] = "point"): Beat {
  return { role, shot: "kinetic", shape: "hero", content: content({ headline: l.head, eyebrow: l.eyebrow ?? "" }), vo: l.vo, tag: l.tag };
}

/** Harry in one pose (his cut-out photo) with a few words */
function meet(pose: Pose, l: Line, role: Beat["role"] = "point"): Beat {
  return { role, shot: "meet", shape: "hero", content: content({ headline: l.head, body: l.eyebrow ? `Sells ${l.eyebrow}` : "", icon: `harry:${pose}` }), vo: l.vo, tag: l.tag };
}

/** Duka doing it, on the phone */
function show(s: ShowBeat): Beat {
  if (s.shot === "kinetic") return words(s);
  return { role: "demo", shot: s.shot, shape: "hero", content: content({ headline: s.head, icon: s.shot === "flow" ? s.flow : "bell" }), vo: s.vo, tag: s.tag };
}

const END_LINES = ["Start selling *smarter*", "Open your *free* store", "Your store. *Your rules.*", "Sell *without the stress*", "Get your store *link*"];

/** The ask: one short line on screen, and where to go */
function endBeat(r: () => number): Beat {
  const headline = pick(r, END_LINES);
  const cta = pick(r, CTAS);
  return { role: "cta", shot: "end", shape: "hero", content: content({ headline, cta }), vo: "Open your free Duka store today, at dukanigeria.com.", tag: "warmly" };
}

/** Pains that suit a category first, then the rest */
function painsFor(cat: CategoryId, r: () => number): Pain[] {
  const fit = PAINS.filter((p) => p.cats.includes(cat));
  return [...shuffle(r, fit), ...shuffle(r, PAINS.filter((p) => !fit.includes(p)))];
}

/** A reassurance that doesn't repeat what the video just showed */
function objection(r: () => number, used: string): Beat {
  const fresh = OBJECTIONS.filter((o) => !used.toLowerCase().includes(plain(o.head).toLowerCase().split(" ").at(-1)!));
  return words(pick(r, fresh.length ? fresh : OBJECTIONS));
}

const said = (beats: Beat[]) => beats.map((b) => `${b.content.headline} ${b.vo}`).join(" ");

/** Extra phone demos for walkthroughs, when a pain's own two use the same screens */
const WALK_FLOWS: ShowBeat[] = [
  { shot: "flow", flow: "shop", head: "From link to *paid*", vo: "Customers tap your link, pick a product and pay, all in one place." },
  { shot: "flow", flow: "link", head: "Share *one link*", vo: "Share your store link anywhere: WhatsApp, Instagram or TikTok." },
  { shot: "flow", flow: "add", head: "New stock, *live*", vo: "New stock? Add a photo, a price and how many you have, and it's live." },
  { shot: "flow", flow: "track", head: "Customers *kept posted*", vo: "Customers get updates as their order is confirmed, shipped and delivered." },
];

/* ───────────── recipes ───────────── */

/** Every category; pains pick the best fit for each */
const ALL_CATS: CategoryId[] = ["pain", "relatable", "marketing", "ads", "awareness", "features", "products", "tips", "learn", "biz", "founder", "culture", "sales", "promo", "powered", "niches", "demo", "onboarding", "seasonal"];

export const RECIPES: Recipe[] = [
  {
    id: "pain",
    name: "Pain → fix",
    blurb: "A seller headache, what it costs, then Duka fixing it",
    seconds: "30–40 s",
    cats: ALL_CATS,
    shared: true,
    build(cat, r) {
      const p = painsFor(cat, r)[0];
      const h = pick(r, p.hooks);
      const beats = [words(h, "hook"), words(p.cost[0]), words(p.cost[1]), words(p.turn), show(p.show[0]), show(p.show[1])];
      return { recipe: "pain", cat, title: plain(h.head), beats: [...beats, objection(r, said(beats)), endBeat(r)] };
    },
  },
  {
    id: "story",
    name: "Meet Harry",
    blurb: "“Meet Harry. He's tired of posting on status… because he hasn't set up his Duka store.”",
    seconds: "40–55 s",
    cats: ALL_CATS,
    shared: true,
    build(cat, r) {
      const p = painsFor(cat, r)[0];
      const v = HARRY;
      const st = storyOf(p, v);
      const t = (text: string) => tell(text, v);
      // Harry acts the story out: hello, fed up, the penny drops, he sets up, then the happy ending
      const beats: Beat[] = [
        meet("hello", { head: `Meet *${v.name}*`, vo: t(`Meet {name}. {He} sells ${v.sells}, straight from {his} phone.`), eyebrow: v.sells }, "hook"),
        meet("sad", st.problem),
        words({ head: "No *Duka store* yet", vo: t("Why? Because {he} hasn't set up {his} Duka store."), tag: "curious" }),
        meet("shocked", st.cost),
        meet("phone", { head: t("{name} gets a *Duka store*"), vo: t("So {he} opens a free Duka store."), tag: "warmly" }),
        show(p.show[0]),
        show(p.show[1]),
        meet(st.pose, st.after),
      ];
      return { recipe: "story", cat, title: t(`Meet {name}`), beats: [...beats, endBeat(r)] };
    },
  },
  {
    id: "triple",
    name: "3 headaches, fixed",
    blurb: "Three seller headaches, one quick fix each",
    seconds: "35–50 s",
    cats: ALL_CATS,
    shared: true,
    build(cat, r) {
      const three = painsFor(cat, r).slice(0, 3);
      const hooks: Line[] = [
        { head: "3 selling *headaches*, fixed", vo: "Three selling headaches every vendor knows... and how to fix them." },
        { head: "Sound *familiar*?", vo: "If you sell online, these three will sound familiar.", tag: "curious" },
      ];
      const h = pick(r, hooks);
      const beats: Beat[] = [words(h, "hook")];
      three.forEach((p) => {
        beats.push(words({ ...pick(r, p.hooks), tag: undefined }), { ...show(p.show[0]), vo: p.fix.vo, content: { ...show(p.show[0]).content, headline: p.fix.head } });
      });
      return { recipe: "triple", cat, title: plain(h.head), beats: [...beats, objection(r, said(beats)), endBeat(r)] };
    },
  },
  {
    id: "walk",
    name: "Watch it work",
    blurb: "One headache, then Duka on the phone from link to paid",
    seconds: "30–45 s",
    cats: ALL_CATS,
    shared: true,
    build(cat, r) {
      const [p, q] = painsFor(cat, r);
      const h = pick(r, p.hooks);
      // The fix for this pain, then another pain's fix on the phone, then the vendor's alerts
      const flows = [...p.show, ...q.show].filter((s) => s.shot === "flow");
      const seen = new Set<string>();
      const demos = [...flows, ...shuffle(r, WALK_FLOWS)].filter((s) => (s.shot === "flow" && !seen.has(s.flow) ? (seen.add(s.flow), true) : false)).slice(0, 2);
      const storm = [...p.show, ...q.show].find((s) => s.shot === "storm") ?? { shot: "storm" as const, head: "Every order, *as it lands*", vo: "New orders and payments show up the moment they happen." };
      const beats = [words(h, "hook"), words(p.cost[0]), words(p.turn), ...demos.map(show), show(storm)];
      return { recipe: "walk", cat, title: plain(h.head), beats: [...beats, objection(r, said(beats)), endBeat(r)] };
    },
  },
];

/** A hand-written "get started" script (stories.ts) as beats */
function startScript(st: StoryScript, cat: CategoryId, r: () => number): Script {
  const h = pick(r, st.hooks);
  const steps = st.beats.filter((b) => b.shot === "step").length;
  let n = 0;
  const beats: Beat[] = st.beats.map((b) => {
    switch (b.shot) {
      case "kinetic":
        return words({ head: b.head, vo: b.vo, eyebrow: b.eyebrow });
      case "flow":
        return show({ shot: "flow", flow: b.flow, head: b.head, vo: b.vo });
      case "storm":
        return show({ shot: "storm", head: b.head, vo: b.vo });
      case "step":
        n++;
        return { role: "step", shot: "step", shape: "hero", content: content({ eyebrow: `Step ${n} of ${steps}`, headline: b.head, body: b.text, stat: String(n), icon: b.icon }), vo: b.vo };
    }
  });
  return { recipe: "start", cat, title: plain(h.head), beats: [words({ head: h.head, vo: h.vo, tag: h.tag }, "hook"), ...beats, endBeat(r)] };
}

RECIPES.push({
  id: "start",
  name: "Get started",
  blurb: "A worry about starting, then the steps that fix it",
  seconds: "30–40 s",
  cats: ["onboarding", "demo", "promo", "learn", "founder"],
  shared: true,
  build: (cat, r) => startScript(pick(r, storiesOf("start")), cat, r),
});

export const recipeById = (id: RecipeId) => RECIPES.find((x) => x.id === id) ?? RECIPES[0];

/** A recipe's script, with an end card that doesn't repeat a line already in the video */
export function buildScript(id: RecipeId, cat: CategoryId, r: () => number): Script {
  const script = recipeById(id).build(cat, r);
  const end = script.beats[script.beats.length - 1];
  const key = (t: string) => plain(t).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const used = new Set(script.beats.slice(0, -1).map((b) => key(b.content.headline)));
  if (end.role === "cta" && used.has(key(end.content.headline))) {
    const headline = END_LINES.find((l) => !used.has(key(l))) ?? END_LINES[0];
    script.beats[script.beats.length - 1] = { ...end, content: { ...end.content, headline } };
  }
  return script;
}

/** Every category that at least one recipe can make videos for */
export const VIDEO_CATS: CategoryId[] = [...new Set(RECIPES.flatMap((x) => x.cats))];

/** How many different scripts a recipe can write (before looks and shots) */
export function scriptCount(recipe: Recipe, _cat: CategoryId): number {
  const ends = END_LINES.length * CTAS.length;
  const hooks = PAINS.reduce((n, p) => n + p.hooks.length, 0);
  switch (recipe.id) {
    case "pain":
      return hooks * OBJECTIONS.length * ends;
    case "story":
      return PAINS.length * ends;
    case "triple": {
      const n = PAINS.length;
      return 2 * n * (n - 1) * (n - 2) * 8 * OBJECTIONS.length * ends;
    }
    case "walk":
      return hooks * (PAINS.length - 1) * OBJECTIONS.length * ends;
    case "start":
      return storiesOf("start").reduce((n, st) => n + st.hooks.length, 0) * ends;
  }
}
