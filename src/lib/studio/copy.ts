// AI copywriting for Studio templates: the prompt and a strict parser.
// The model only writes words for the template's fields; layouts stay ours.
// It's given a short list of true facts about Duka and told not to invent
// numbers, prices or testimonials.

import { ICON_NAMES } from "./icons";
import type { ChatMsg, Content, Step } from "./presets";
import type { Template } from "./templates";

/** What Duka does, in plain words. Keep this list true. */
export const DUKA_FACTS = [
  "Duka (dukanigeria.com) is online store software (SaaS) for Nigerian businesses, not a shop: it lets vendors create their own online store for free, with their own store link (storename.dukanigeria.com).",
  "Vendors add products with photos, prices and stock, and can also sell bookable services.",
  "Customers browse the store, order and pay in one place. Vendors see orders in their dashboard and can chat with customers on WhatsApp.",
  "Payments: Duka Pay (online payments, confirmed automatically) or bank transfer (the vendor confirms it).",
  "Stores can use ready-made themes so they look professional on any phone.",
  "Vendors manage everything from the website or the Duka Vendors mobile app.",
  "Duka is built for small businesses: fashion, food, beauty, gadgets, home goods, services and more.",
  "Checkout takes card, bank transfer, USSD and pay on delivery. Duka Pay is secured by Paystack, so vendors don't chase \"proof of payment\".",
  "Duka Pay payouts go to the vendor's bank account the next working day.",
  "Automations: abandoned-cart reminders, order updates (confirmed, shipped, delivered), receipts for every order, and low-stock alerts.",
  "The WhatsApp shop bot lets customers browse, add to cart and check out inside WhatsApp, 24/7. Product links shared on WhatsApp and Instagram show a picture card with the price.",
  "The vendor dashboard shows live orders and revenue, and stock updates itself as orders come in.",
  "Products can show on Google, stores are listed on Duka Discover, and vendors can earn a verified-seller badge.",
  "AI helps set up a store's categories.",
  "Plans: Free (your own store link for ₦0, no card needed), Pro (your own .com, discount codes, cart reminders and analytics), Business (room for a big catalogue and staff accounts for packers, cashiers and managers).",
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
const WRITABLE: (keyof Content)[] = ["eyebrow", "headline", "body", "points", "stat", "statLabel", "quote", "author", "badge", "cta", "steps", "lines", "cons", "titleA", "titleB", "product", "price", "oldPrice", "chat", "icon"];

export function copyPrompt(t: Template, brief: string, audience: Audience, goal: Goal): { system: string; prompt: string } {
  const fields = t.fields.filter((f) => WRITABLE.includes(f.key));
  const shape = fields
    .map((f) => {
      const limit = f.max ? ` (max ${f.max} characters${f.kind === "list" ? " each" : ""})` : "";
      if (f.kind === "list") return `"${f.key}": string[] // ${f.label}, up to ${f.items ?? 4} items${limit}`;
      if (f.kind === "steps")
        return f.icons
          ? `"${f.key}": {"title": string, "text": string, "icon": string}[] // ${f.label}: up to ${f.items ?? 8}; title max 30, text max 80 characters; icon is one of: ${ICON_NAMES.join(", ")}`
          : `"${f.key}": {"title": string, "text": string}[] // ${f.label}: up to ${f.items ?? 8}; title max 50, text max 80 characters`;
      if (f.kind === "chat") return `"${f.key}": {"from": "customer" | "vendor", "text": string}[] // ${f.label}: 4–7 short, realistic WhatsApp messages (max 60 characters each), light Nigerian Pidgin is welcome`;
      if (f.kind === "icon") return `"${f.key}": string // one of: ${ICON_NAMES.join(", ")}`;
      return `"${f.key}": string // ${f.label}${limit}`;
    })
    .join("\n");

  const system = [
    "You write short, punchy marketing copy for Duka, a Nigerian online store builder.",
    "Write for Nigerian readers in clear, simple English. Warm and confident, never hypey.",
    "Use ONLY these facts about Duka. Never invent prices, discounts, user counts, statistics, awards, quotes or testimonials:",
    ...DUKA_FACTS.map((f) => `- ${f}`),
    "Sell the solution, not features: open on a real headache the vendor has (in their own words), name the outcome they want, then point to Duka as the way there. Never lead with a feature list.",
    "In headlines, wrap the one or two most important words in *stars* (they get highlighted).",
    "Sound Nigerian: local references (Lagos, Aba, Kano, owambe, ember months, Detty December) and a light touch of Pidgin are welcome where they fit. Amounts are in naira (₦).",
    "Example prices in product cards or notifications are fine, but never claim results, customer numbers or discounts.",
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
      if (Array.isArray(v)) (out as Record<string, unknown>)[f.key] = v.map((x) => clip(x, f.max ?? 80)).filter(Boolean).slice(0, f.items ?? 4);
    } else if (f.kind === "steps") {
      if (Array.isArray(v)) {
        out.steps = v
          .map((s): Step => {
            const icon = clip((s as Step)?.icon, 20);
            return { title: clip((s as Step)?.title, 60), text: clip((s as Step)?.text, 120), ...(f.icons ? { icon: (ICON_NAMES as string[]).includes(icon) ? icon : "sparkles" } : {}) };
          })
          .filter((s) => s.title)
          .slice(0, f.items ?? 8);
      }
    } else if (f.kind === "chat") {
      if (Array.isArray(v)) {
        out.chat = v
          .map((m): ChatMsg => ({ from: (m as ChatMsg)?.from === "vendor" ? "vendor" : "customer", text: clip((m as ChatMsg)?.text, 90) }))
          .filter((m) => m.text)
          .slice(0, 8);
      }
    } else if (f.kind === "icon") {
      const icon = clip(v, 20);
      if ((ICON_NAMES as string[]).includes(icon)) out.icon = icon;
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
