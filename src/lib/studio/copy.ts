// AI copywriting for Studio templates: the prompt and a strict parser.
// The model only writes words for the template's fields; layouts stay ours.
// It's given a short list of true facts about Duka and told not to invent
// numbers, prices or testimonials.

import type { Content, Step } from "./presets";
import type { Template } from "./templates";

/** What Duka does, in plain words. Keep this list true. */
export const DUKA_FACTS = [
  "Duka (dukanigeria.com) lets Nigerian vendors create an online store for free, with their own store link (storename.dukanigeria.com).",
  "Vendors add products with photos, prices and stock, and can also sell bookable services.",
  "Customers browse the store, order and pay in one place. Vendors see orders in their dashboard and can chat with customers on WhatsApp.",
  "Payments: Duka Pay (online payments, confirmed automatically) or bank transfer (the vendor confirms it).",
  "Stores can use ready-made themes so they look professional on any phone.",
  "Vendors manage everything from the website or the Duka Vendors mobile app.",
  "Duka is built for small businesses: fashion, food, beauty, gadgets, home goods, services and more.",
];

export const AUDIENCES = {
  vendors: "Nigerian small business owners and online sellers who could open a Duka store",
  shoppers: "Nigerian shoppers who buy from Duka stores",
  general: "the general public in Nigeria, to build awareness of Duka",
} as const;
export type Audience = keyof typeof AUDIENCES;

export const GOALS = {
  awareness: "make people aware of Duka and what it does",
  signups: "get vendors to sign up and open a store (lead generation)",
  education: "teach something useful about selling online with Duka",
  promo: "promote an offer, event or new feature",
} as const;
export type Goal = keyof typeof GOALS;

/** Fields the AI may fill (never the photo or link). */
const WRITABLE: (keyof Content)[] = ["eyebrow", "headline", "body", "points", "stat", "statLabel", "quote", "author", "badge", "cta", "steps"];

export function copyPrompt(t: Template, brief: string, audience: Audience, goal: Goal): { system: string; prompt: string } {
  const fields = t.fields.filter((f) => WRITABLE.includes(f.key));
  const shape = fields
    .map((f) => {
      const limit = f.max ? ` (max ${f.max} characters${f.kind === "list" ? " each" : ""})` : "";
      if (f.kind === "list") return `"${f.key}": string[] // ${f.label}${limit}`;
      if (f.kind === "steps") return `"${f.key}": {"title": string, "text": string}[] // ${f.label}: title max 30, text max 80 characters`;
      return `"${f.key}": string // ${f.label}${limit}`;
    })
    .join("\n");

  const system = [
    "You write short, punchy marketing copy for Duka, a Nigerian online store builder.",
    "Write for Nigerian readers in clear, simple English. Warm and confident, never hypey.",
    "Use ONLY these facts about Duka. Never invent prices, discounts, user counts, statistics, awards, quotes or testimonials:",
    ...DUKA_FACTS.map((f) => `- ${f}`),
    "In headlines, wrap the one or two most important words in *stars* (they get highlighted).",
    "No emoji, no hashtags, no markdown except the *stars*.",
  ].join("\n");

  const prompt = [
    `Template: ${t.name}: ${t.description}`,
    `Audience: ${AUDIENCES[audience]}`,
    `Goal: ${GOALS[goal]}`,
    `Brief from the marketing team: ${brief.trim() || "(none, use your judgement)"}`,
    "",
    "Respond with ONLY minified JSON with these keys:",
    shape,
    t.id === "quote" ? 'For "quote" and "author", return empty strings: real quotes are added by hand.' : "",
  ]
    .filter(Boolean)
    .join("\n");

  return { system, prompt };
}

const clip = (s: unknown, max = 200) => (typeof s === "string" ? s.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** Pulls the JSON out of the model's reply and keeps only valid, trimmed fields. */
export function parseCopy(raw: string, t: Template): Partial<Content> {
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) throw new Error("The AI didn't return any copy. Try again.");
  let obj: Record<string, unknown>;
  try {
    obj = JSON.parse(match[0]);
  } catch {
    throw new Error("The AI's reply couldn't be read. Try again.");
  }
  const out: Partial<Content> = {};
  for (const f of t.fields) {
    if (!WRITABLE.includes(f.key) || !(f.key in obj)) continue;
    const v = obj[f.key];
    if (f.kind === "list") {
      if (Array.isArray(v)) (out as Record<string, unknown>)[f.key] = v.map((x) => clip(x, f.max ?? 80)).filter(Boolean).slice(0, 4);
    } else if (f.kind === "steps") {
      if (Array.isArray(v)) {
        out.steps = v
          .map((s): Step => ({ title: clip((s as Step)?.title, 40), text: clip((s as Step)?.text, 120) }))
          .filter((s) => s.title)
          .slice(0, 8);
      }
    } else {
      (out as Record<string, unknown>)[f.key] = clip(v, f.max ?? 200);
    }
  }
  // Never let the model put words in a real person's mouth
  if (t.id === "quote") {
    delete out.quote;
    delete out.author;
  }
  return out;
}
