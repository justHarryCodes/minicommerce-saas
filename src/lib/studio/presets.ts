// Formats (canvas sizes), colour palettes, the photo library and the copy
// fields every template reads.

export interface Format {
  id: string;
  name: string;
  hint: string;
  width: number;
  height: number;
}

export const FORMATS: Format[] = [
  { id: "square", name: "Square post", hint: "Instagram, Facebook, WhatsApp", width: 1080, height: 1080 },
  { id: "portrait", name: "Portrait post", hint: "Instagram & Facebook feed", width: 1080, height: 1350 },
  { id: "story", name: "Story / Reel", hint: "Status, Stories, Reels, TikTok", width: 1080, height: 1920 },
  { id: "landscape", name: "Landscape", hint: "YouTube, X, LinkedIn, website", width: 1920, height: 1080 },
  { id: "x", name: "X / Twitter post", hint: "Fills the X timeline (16:9)", width: 1600, height: 900 },
  { id: "flyer", name: "Printable flyer", hint: "A5 / A4 print (portrait)", width: 1240, height: 1754 },
];

export interface Palette {
  id: string;
  name: string;
  bg: string;
  bg2: string;
  ink: string;
  muted: string;
  /** Fills: buttons, shapes */
  accent: string;
  /** Text and icons on `accent` */
  onAccent: string;
  /** Highlighted words on `bg` */
  accentInk: string;
  card: string;
  cardInk: string;
  dark: boolean;
  /** Extra colours for confetti and stickers */
  pops: string[];
}

// The first five follow the official brand kit (duka-brand/colors): Duka
// Orange #F6921E, Market Gold #FBBF24, Ink #09090B, Cream #FFF7ED, Ember #B45309.
export const PALETTES: Palette[] = [
  { id: "white", name: "White & orange (brand)", bg: "#FFFFFF", bg2: "#FFF4E8", ink: "#09090B", muted: "#52525B", accent: "#F6921E", onAccent: "#09090B", accentInk: "#F27F0C", card: "#FFFFFF", cardInk: "#09090B", dark: false, pops: ["#F6921E", "#09090B", "#FBBF24"] },
  { id: "ink", name: "Duka ink (brand)", bg: "#09090B", bg2: "#18181B", ink: "#ffffff", muted: "#A1A1AA", accent: "#F6921E", onAccent: "#09090B", accentInk: "#F6921E", card: "#18181B", cardInk: "#ffffff", dark: true, pops: ["#F6921E", "#FBBF24", "#ffffff"] },
  { id: "sunrise", name: "Sunrise (brand)", bg: "#FBBF24", bg2: "#F6921E", ink: "#09090B", muted: "#3b2506", accent: "#09090B", onAccent: "#ffffff", accentInk: "#ffffff", card: "#ffffff", cardInk: "#09090B", dark: false, pops: ["#09090B", "#ffffff", "#B45309"] },
  { id: "cream", name: "Cream (brand)", bg: "#FFF7ED", bg2: "#FDEBD7", ink: "#09090B", muted: "#3F3F46", accent: "#F6921E", onAccent: "#09090B", accentInk: "#B45309", card: "#ffffff", cardInk: "#09090B", dark: false, pops: ["#F6921E", "#09090B", "#FBBF24"] },
  { id: "naija", name: "Naija green", bg: "#00543A", bg2: "#008751", ink: "#ffffff", muted: "#BFE3D0", accent: "#F6921E", onAccent: "#09090B", accentInk: "#FBBF24", card: "#003D2A", cardInk: "#ffffff", dark: true, pops: ["#F6921E", "#ffffff", "#FBBF24"] },
  { id: "ember", name: "Ember", bg: "#5D370B", bg2: "#B45309", ink: "#ffffff", muted: "#FCD6AA", accent: "#FBBF24", onAccent: "#09090B", accentInk: "#FBBF24", card: "#753f0b", cardInk: "#ffffff", dark: true, pops: ["#FBBF24", "#F6921E", "#ffffff"] },
  { id: "night", name: "Duka night", bg: "#0F172A", bg2: "#1E293B", ink: "#ffffff", muted: "#94A3B8", accent: "#e9a107", onAccent: "#0F172A", accentInk: "#fbbf24", card: "#1E293B", cardInk: "#ffffff", dark: true, pops: ["#e9a107", "#ffffff", "#f97316"] },
  { id: "day", name: "Duka day", bg: "#FFFBF2", bg2: "#FEF0CC", ink: "#0F172A", muted: "#475569", accent: "#e9a107", onAccent: "#0F172A", accentInk: "#c27803", card: "#ffffff", cardInk: "#0F172A", dark: false, pops: ["#e9a107", "#0F172A", "#f97316"] },
  { id: "amber", name: "Bold amber", bg: "#f2ae12", bg2: "#e08e00", ink: "#0F172A", muted: "#3f2d06", accent: "#0F172A", onAccent: "#ffffff", accentInk: "#ffffff", card: "#ffffff", cardInk: "#0F172A", dark: false, pops: ["#0F172A", "#ffffff", "#c2410c"] },
  { id: "forest", name: "Forest", bg: "#062c29", bg2: "#0b4f47", ink: "#ffffff", muted: "#a7c4bf", accent: "#f6c453", onAccent: "#062c29", accentInk: "#f6c453", card: "#0b3d38", cardInk: "#ffffff", dark: true, pops: ["#f6c453", "#5eead4", "#ffffff"] },
  { id: "berry", name: "Celebrate", bg: "#2a0e3d", bg2: "#4a1766", ink: "#ffffff", muted: "#d6c3e4", accent: "#ffb020", onAccent: "#2a0e3d", accentInk: "#ffb020", card: "#3b1554", cardInk: "#ffffff", dark: true, pops: ["#ffb020", "#f472b6", "#ffffff"] },
];

/** Duka's own photos (safe to use in ads). Uploads are added at runtime. */
export const PHOTOS: { src: string; label: string }[] = [
  { src: "/enterprenuer.jpg", label: "Entrepreneur" },
  { src: "/grant.jpg", label: "Grant winner" },
  { src: "/hero-poster.jpg", label: "Vendor at work" },
  { src: "/campaign/addfirstproduct.jpg", label: "Adding a product" },
  { src: "/campaign/brand.jpg", label: "Brand" },
  { src: "/campaign/celebrate.jpg", label: "Celebrate" },
  { src: "/campaign/dukapay.jpg", label: "Duka Pay" },
  { src: "/campaign/festive.jpg", label: "Festive" },
  { src: "/campaign/growth.jpg", label: "Growth" },
  { src: "/campaign/money.jpg", label: "Money" },
  { src: "/campaign/owndomain.jpg", label: "Own domain" },
  { src: "/campaign/search.jpg", label: "Search" },
  { src: "/campaign/sharelink.jpg", label: "Share link" },
  { src: "/campaign/subscription.jpg", label: "Subscription" },
  { src: "/campaign/trophy.jpg", label: "Trophy" },
  { src: "/campaign/whatsapp.jpg", label: "WhatsApp" },
];

/** Social icons in /public, for "follow us" end cards */
export const SOCIAL_ICONS = { instagram: "/instagram.png", tiktok: "/tiktok.png", x: "/x.png", whatsapp: "/whatsapp.png", facebook: "/facebook.png" } as const;

export interface Step {
  title: string;
  text: string;
  /** An icon name from icons.ts (infographics) */
  icon?: string;
}

export interface ChatMsg {
  from: "customer" | "vendor";
  text: string;
}

/** Duka brand stickers (from the brand kit) */
export const STICKERS: { src: string; label: string; aspect: number }[] = [
  { src: "/studio/stickers/made-in-naija.png", label: "Proudly Naija", aspect: 1.0 },
  { src: "/studio/stickers/shop-on-duka.png", label: "Shop on Duka", aspect: 3.556 },
  { src: "/studio/stickers/pay-on-delivery.png", label: "Pay on delivery", aspect: 3.875 },
  { src: "/studio/stickers/verified-store.png", label: "Verified store", aspect: 1.0 },
  { src: "/studio/stickers/new-drop.png", label: "New drop", aspect: 1.0 },
  { src: "/studio/stickers/sale.png", label: "Sale", aspect: 1.647 },
  { src: "/studio/stickers/free-delivery.png", label: "Free delivery", aspect: 2.067 },
  { src: "/studio/stickers/limited-stock.png", label: "Limited stock", aspect: 1.0 },
  { src: "/studio/stickers/chat-to-order.png", label: "Chat to order", aspect: 2.385 },
  { src: "/studio/stickers/link-in-bio.png", label: "Link in bio", aspect: 3.5 },
  { src: "/studio/stickers/sold-out.png", label: "Sold out", aspect: 2.0 },
  { src: "/studio/stickers/powered-by-duka-dark.png", label: "Powered by Duka (dark)", aspect: 4.333 },
  { src: "/studio/stickers/powered-by-duka-light.png", label: "Powered by Duka (light)", aspect: 4.333 },
];

/** Width ÷ height of a sticker (1 when unknown) */
export const stickerAspect = (src: string) => STICKERS.find((x) => x.src === src)?.aspect ?? 1;

export type ScreenKind = "store" | "checkout" | "orders" | "chat" | "product" | "paid" | "grid" | "cart" | "track" | "add";

/** Everything a template can show. Templates use the fields they need. */
export interface Content {
  eyebrow: string;
  /** Wrap words in *stars* to colour them */
  headline: string;
  body: string;
  points: string[];
  stat: string;
  statLabel: string;
  quote: string;
  author: string;
  badge: string;
  cta: string;
  link: string;
  photo: string | null;
  steps: Step[];
  /** Short lines: kinetic words, city names… */
  lines: string[];
  /** The "old way" column of a comparison */
  cons: string[];
  titleA: string;
  titleB: string;
  /** Store name shown on phone mockups */
  store: string;
  product: string;
  price: string;
  oldPrice: string;
  sticker: string | null;
  /** An icon name from icons.ts */
  icon: string;
  screen: ScreenKind;
  chat: ChatMsg[];
  /** Per-scene voice-over overrides (empty = written for you) */
  voiceover: string[];
}

export const EMPTY_CONTENT: Content = {
  eyebrow: "",
  headline: "",
  body: "",
  points: [],
  stat: "",
  statLabel: "",
  quote: "",
  author: "",
  badge: "",
  cta: "",
  link: "dukanigeria.com",
  photo: null,
  steps: [],
  lines: [],
  cons: [],
  titleA: "",
  titleB: "",
  store: "Adaeze Styles",
  product: "",
  price: "",
  oldPrice: "",
  sticker: null,
  icon: "sparkles",
  screen: "store",
  chat: [],
  voiceover: [],
};

export const formatById = (id: string) => FORMATS.find((f) => f.id === id) ?? FORMATS[0];
export const paletteById = (id: string) => PALETTES.find((p) => p.id === id) ?? PALETTES[0];
