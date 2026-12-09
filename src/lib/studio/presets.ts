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

export const PALETTES: Palette[] = [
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

export interface Step {
  title: string;
  text: string;
}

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
};

export const formatById = (id: string) => FORMATS.find((f) => f.id === id) ?? FORMATS[0];
export const paletteById = (id: string) => PALETTES.find((p) => p.id === id) ?? PALETTES[0];
