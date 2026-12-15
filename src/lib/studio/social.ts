// Ready-to-paste post copy for each platform, written from a design's words.
// Hashtags are picked by topic from a pool that Nigerian sellers search.

import type { Content } from "./presets";

export type Platform = "instagram" | "tiktok" | "x" | "whatsapp";
export const PLATFORMS: { id: Platform; name: string; limit?: number }[] = [
  { id: "instagram", name: "Instagram", limit: 2200 },
  { id: "tiktok", name: "TikTok", limit: 2200 },
  { id: "x", name: "X", limit: 280 },
  { id: "whatsapp", name: "WhatsApp status" },
];

const BASE = ["#DukaNigeria", "#SmallBusinessNigeria", "#NigerianBusiness", "#SellOnline", "#OnlineStoreNigeria"];
const TOPICS: [RegExp, string[]][] = [
  [/pay|naira|₦|checkout|transfer|ussd|paystack/i, ["#DukaPay", "#PaymentsNigeria"]],
  [/whatsapp|dm|chat/i, ["#WhatsAppBusiness", "#StopSellingInDMs"]],
  [/fashion|ankara|adire|dress|aso|style|bag|shoe|slides/i, ["#LagosFashion", "#AnkaraStyles", "#NaijaFashion"]],
  [/food|chop|jollof|snack|cake|kitchen/i, ["#LagosFoodVendor", "#NaijaFood"]],
  [/beauty|skin|hair|wig|makeup|shea/i, ["#NaijaBeauty", "#SkincareNigeria"]],
  [/gadget|phone|laptop|accessor/i, ["#GadgetsNigeria"]],
  [/december|christmas|detty|festive|ember/i, ["#DettyDecember", "#ChristmasSales"]],
  [/sallah|eid|ramadan/i, ["#SallahSales"]],
  [/lagos|abuja|kano|port harcourt|ibadan|enugu|naija|nigeria/i, ["#Naija", "#MadeInNigeria"]],
  [/tip|how to|ways|myth|learn/i, ["#BusinessTips", "#VendorTips"]],
  [/google|found|discover|search/i, ["#SEONigeria"]],
];

const plain = (s: string) => s.replace(/\*/g, "").replace(/\s+/g, " ").trim();
const url = (link: string) => (link.trim() ? (link.startsWith("http") ? link.trim() : `https://${link.trim()}`) : "https://dukanigeria.com");

export function hashtags(c: Content, max = 10): string[] {
  const all = [c.headline, c.body, c.eyebrow, ...c.points, ...c.lines, ...c.steps.map((s) => `${s.title} ${s.text}`), c.product].join(" ");
  const tags = [...BASE];
  for (const [re, t] of TOPICS) if (re.test(all)) tags.push(...t);
  return [...new Set(tags)].slice(0, max);
}

/** The opening line: the headline, or the first kinetic line, or the stat */
function hook(c: Content): string {
  return plain(c.headline || c.lines.find((l) => l.trim()) || [c.stat, c.statLabel].filter(Boolean).join(" ") || c.quote || "Your store, online today");
}

function detail(c: Content): string[] {
  const out: string[] = [];
  if (c.body.trim() && plain(c.body) !== hook(c)) out.push(plain(c.body));
  const list = c.points.filter((p) => p.trim()).length ? c.points : c.steps.map((s) => (s.text ? `${s.title}: ${s.text}` : s.title));
  out.push(...list.filter((p) => p.trim()).slice(0, 6).map((p) => `✅ ${plain(p)}`));
  if (!out.length && c.lines.length > 1) out.push(...c.lines.slice(1).map(plain).filter(Boolean));
  return out;
}

export function socialPost(c: Content, p: Platform): string {
  const h = hook(c);
  const cta = plain(c.cta) || "Start free";
  const link = url(c.link);
  const d = detail(c);
  const tags = hashtags(c);
  switch (p) {
    case "instagram":
      return [h, "", ...d, "", `👉 ${cta}: link in bio (${link.replace(/^https?:\/\//, "")})`, "", tags.join(" ")].join("\n");
    case "tiktok":
      return [`${h} 🛍️`, d[0] ?? "", `${cta} 👉 link in bio`, tags.slice(0, 6).concat("#TikTokNaija", "#fyp").join(" ")].filter(Boolean).join("\n");
    case "x": {
      const end = `\n\n${cta} 👉 ${link}\n\n#DukaNigeria #SmallBusinessNigeria`;
      let body = d.slice(0, 3).join("\n");
      let post = `${h}${body ? `\n\n${body}` : ""}${end}`;
      while (post.length > 280 && body) {
        body = body.split("\n").slice(0, -1).join("\n");
        post = `${h}${body ? `\n\n${body}` : ""}${end}`;
      }
      return post.length > 280 ? `${h.slice(0, 280 - end.length - 1)}…${end}` : post;
    }
    case "whatsapp":
      return `${h}\n${cta} 👉 ${link}`;
  }
}
