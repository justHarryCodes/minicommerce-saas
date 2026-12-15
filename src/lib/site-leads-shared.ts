// The landing-page welcome guide: a few one-tap questions (one per pop-up,
// about 10 seconds apart) that help a visitor see how Duka fits their
// business, then offer a free setup plan on WhatsApp. Browser-safe: the
// pop-up and the API validate against the same lists.

export type LeadStep = "offer" | "what" | "channel" | "pain" | "contact";
export const LEAD_STEPS: LeadStep[] = ["offer", "what", "channel", "pain", "contact"];

export interface LeadOption {
  id: string;
  emoji: string;
  label: string;
}

export const OFFER_OPTIONS: LeadOption[] = [
  { id: "products", emoji: "🛍️", label: "I sell products" },
  { id: "services", emoji: "💇", label: "I offer a service" },
  { id: "both", emoji: "🔁", label: "Both" },
  { id: "looking", emoji: "👀", label: "Just looking around" },
];

export const PRODUCT_OPTIONS: LeadOption[] = [
  { id: "fashion", emoji: "👗", label: "Fashion & fabrics" },
  { id: "food", emoji: "🍲", label: "Food & drinks" },
  { id: "beauty", emoji: "💄", label: "Beauty & hair" },
  { id: "gadgets", emoji: "📱", label: "Phones & gadgets" },
  { id: "market", emoji: "🛒", label: "Foodstuff & groceries" },
  { id: "perfume", emoji: "🌸", label: "Perfume" },
  { id: "home", emoji: "🛋️", label: "Home & interior" },
  { id: "other", emoji: "✨", label: "Something else" },
];

export const SERVICE_OPTIONS: LeadOption[] = [
  { id: "salon", emoji: "💅", label: "Hair, nails & beauty" },
  { id: "catering", emoji: "🍽️", label: "Catering & events" },
  { id: "repairs", emoji: "🔧", label: "Repairs & installs" },
  { id: "classes", emoji: "🎓", label: "Classes & coaching" },
  { id: "consulting", emoji: "💼", label: "Consulting & pro services" },
  { id: "other", emoji: "✨", label: "Something else" },
];

export const CHANNEL_OPTIONS: LeadOption[] = [
  { id: "whatsapp", emoji: "💬", label: "On WhatsApp" },
  { id: "social", emoji: "📸", label: "Instagram or TikTok" },
  { id: "shop", emoji: "🏪", label: "My shop or market stall" },
  { id: "starting", emoji: "🌱", label: "I'm just starting out" },
];

export const PAIN_OPTIONS: LeadOption[] = [
  { id: "customers", emoji: "📣", label: "Getting more customers" },
  { id: "payments", emoji: "💳", label: "Getting paid safely" },
  { id: "dms", emoji: "⏱️", label: "Less back-and-forth in DMs" },
  { id: "delivery", emoji: "🚚", label: "Sorting out delivery" },
  { id: "orders", emoji: "📒", label: "Keeping track of orders" },
];

export interface LeadAnswers {
  offer?: string;
  what?: string;
  channel?: string;
  pain?: string;
  contact?: string;
}

/** The question for a step, worded from the answers so far. */
export function questionFor(step: LeadStep, a: LeadAnswers): { kicker: string; title: string; options?: LeadOption[] } {
  switch (step) {
    case "offer":
      return { kicker: "Welcome to Duka Nigeria 👋", title: "Do you sell products or provide a service?", options: OFFER_OPTIONS };
    case "what":
      return a.offer === "services"
        ? { kicker: "Great, let's find your fit", title: "What service do you offer?", options: SERVICE_OPTIONS }
        : { kicker: "Nice! Quick one", title: "What do you sell?", options: PRODUCT_OPTIONS };
    case "channel":
      return { kicker: "Got it", title: "Where do most of your customers find you today?", options: CHANNEL_OPTIONS };
    case "pain":
      return { kicker: "Almost there", title: "What would help your business most right now?", options: PAIN_OPTIONS };
    case "contact":
      return { kicker: "Your free setup plan", title: `Want a step-by-step plan for your ${kindLabel(a).toLowerCase()} business?` };
  }
}

export function optionsFor(step: LeadStep, a: LeadAnswers): LeadOption[] {
  if (step === "offer") return OFFER_OPTIONS;
  if (step === "what") return a.offer === "services" ? SERVICE_OPTIONS : PRODUCT_OPTIONS;
  if (step === "channel") return CHANNEL_OPTIONS;
  if (step === "pain") return PAIN_OPTIONS;
  return [];
}

/** Is this answer one of the offered choices? (contact is checked separately) */
export function validChoice(step: LeadStep, value: string, a: LeadAnswers): boolean {
  if (step === "what") return [...PRODUCT_OPTIONS, ...SERVICE_OPTIONS].some((o) => o.id === value);
  return optionsFor(step, a).some((o) => o.id === value);
}

export function kindLabel(a: LeadAnswers): string {
  const o = [...PRODUCT_OPTIONS, ...SERVICE_OPTIONS].find((x) => x.id === a.what);
  return o && o.id !== "other" ? o.label.split(" & ")[0].split(",")[0] : "growing";
}

/** A short, useful answer to what they said they need (shown before the contact question). */
export const PAIN_HELP: Record<string, string> = {
  customers: "Every Duka product becomes a picture card you can post on WhatsApp Status, Instagram and TikTok, and your store shows up on Google and Duka Discover.",
  payments: "Customers pay by card, transfer or USSD through Duka Pay, and the money is confirmed for you. No more checking fake alert screenshots.",
  dms: "Your store answers the price, size and delivery questions for you. Customers pick, pay and you get the order with everything filled in.",
  delivery: "Set your delivery areas and fees once. Customers see the right price at checkout, or choose pickup or pay on delivery.",
  orders: "Every order lands in one list with who paid, what's packed and what's on the way, on your phone or laptop.",
};

/** The store theme we'd suggest for what they do (see /themes). */
export function suggestedTheme(a: LeadAnswers): string {
  const map: Record<string, string> = {
    fashion: "ankara", food: "quick-bites", beauty: "crown-hair", gadgets: "phone-plug", market: "mama-market",
    perfume: "oud-house", home: "nest-interiors", salon: "salon", catering: "home-kitchen", repairs: "consult",
    classes: "studio", consulting: "consult",
  };
  return map[a.what ?? ""] ?? "classic";
}

/** WhatsApp number (Nigerian) or email. Returns the cleaned value and its kind, or null. */
export function parseContact(raw: string): { value: string; kind: "whatsapp" | "email" } | null {
  const v = raw.trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) && v.length <= 160) return { value: v.toLowerCase(), kind: "email" };
  const digits = v.replace(/[^\d+]/g, "");
  const d = digits.replace(/^\+/, "");
  if (/^0[789][01]\d{8}$/.test(d)) return { value: `234${d.slice(1)}`, kind: "whatsapp" };
  if (/^234[789][01]\d{8}$/.test(d)) return { value: d, kind: "whatsapp" };
  if (/^\d{10,15}$/.test(d) && digits.startsWith("+")) return { value: d, kind: "whatsapp" };
  return null;
}
