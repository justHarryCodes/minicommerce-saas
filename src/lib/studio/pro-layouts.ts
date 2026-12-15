// Premium "app ad" layouts for the poster generator: real-looking phones
// with Duka screens, floating UI cards, 3D stickers (Microsoft Fluent Emoji,
// MIT licence, in /public/studio/3d) and product cut-outs from Duka's own
// shop photos. The numbers on screens and cards are sample shop data, shown
// the way any app ad shows its UI: never claims about Duka.

import { storeUrl } from "./kit";
import { onColor } from "./render";
import { column, ctaIn, luma, scene, words, type G } from "./generator";
import type { Background, El, PhoneItem, PhoneScreen, PropKind, TextEl, UiEl } from "./types";
import { flowById, stepHops, timeFlow } from "./video/flows";

export type ProLayoutId = "showcase" | "tilt" | "duo" | "giant" | "stack" | "orbit" | "trio" | "features" | "people" | "desk" | "float";

export const PRO_LAYOUTS: { id: ProLayoutId; name: string }[] = [
  { id: "showcase", name: "App showcase" },
  { id: "tilt", name: "Tilted phone" },
  { id: "duo", name: "Two phones" },
  { id: "giant", name: "Giant type" },
  { id: "stack", name: "Feature stack" },
  { id: "orbit", name: "Product orbit" },
  { id: "trio", name: "Three phones" },
  { id: "features", name: "Phone + feature cards" },
  { id: "people", name: "Person + cards" },
  { id: "desk", name: "Dashboard on a laptop" },
  { id: "float", name: "Floating 3D props" },
];

/* ───────────── assets ───────────── */

export const D3 = (name: string) => `/studio/3d/${name}.png`;

/** Clip art name → the 3D sticker that means the same thing */
const CLIP_3D: Record<string, string> = {
  store: "store", stall: "store", bag: "bags", cart: "cart", phone: "phone", okada: "scooter", van: "truck", box: "package",
  money: "coin", card: "card", wallet: "coin", bank: "coin", piggy: "coin", receipt: "receipt", chat: "chat", bot: "robot",
  megaphone: "megaphone", rocket: "rocket", chart: "chart", laptop: "laptop", bell: "bell", gift: "gift", tag: "label",
  coupon: "label", trophy: "trophy", bulb: "bulb", target: "target", calendar: "calendar", clock: "clock", moon: "moon",
  shield: "shield", seal: "check", search: "search", pin: "pin", gear: "gear", clipboard: "receipt", sparkles: "sparkles",
  heart: "heart", dress: "dress", sneaker: "shoe", headphones: "headphones", beauty: "lipstick", jollof: "pot", cake: "cake",
  plant: "plant", service: "gear", people: "wave", star: "star", globe: "link", qr: "phone", naija: "star-glow",
};
export const STICKERS_3D = [...new Set(Object.values(CLIP_3D)), "sparkles", "fire", "party", "heart-eyes", "thumbs-up", "clap", "hundred", "bolt", "crown", "gem", "handbag", "watch", "balloon", "xmas", "envelope", "love-letter", "lock", "hourglass", "eyes", "thought", "puzzle", "bars", "star-glow"];

/** The post's 3D stickers: its own art first, then lively fillers */
function stickers(g: G): string[] {
  const own = [g.clip, ...g.clips].map((c) => CLIP_3D[c]).filter(Boolean);
  const mood = g.shape === "promo" ? ["party", "fire", "gift"] : g.shape === "question" ? ["thought", "eyes"] : ["sparkles", "star-glow", "heart-eyes", "thumbs-up"];
  return [...new Set([...own, ...mood, "sparkles", "star-glow", "heart-eyes"])];
}

type Item = PhoneItem & { cut?: string };
interface Shop {
  store: string;
  items: Item[];
  cutouts: string[];
}

const PR = (n: string) => `/studio/products/${n}.webp`;
const CUT = (n: string) => `/studio/cutouts/${n}.png`;

/** Sample shops. Each has more products than a screen shows, so posters rarely repeat. */
const SHOP_POOLS: { store: string; items: Item[] }[] = [
  {
    store: "Adaeze Styles",
    items: [
      { name: "Quilted handbag", price: "₦28,500", img: "/banners/cat-bags.webp", cut: CUT("bags") },
      { name: "Oxford shirt set", price: "₦21,000", img: "/banners/cat-fashion.webp", cut: CUT("fashion") },
      { name: "Street sneakers", price: "₦34,000", img: "/banners/cat-shoes.webp" },
      { name: "Two-tone sneakers", price: "₦38,500", img: PR("sneakers-mono") },
      { name: "Steel chronograph", price: "₦45,000", img: "/banners/cat-watches.webp" },
      { name: "Layered gold necklace", price: "₦15,000", img: "/banners/cat-jewelry.webp" },
    ],
  },
  {
    store: "Tunde Gadgets",
    items: [
      { name: "Smartphone 128GB", price: "₦310,000", img: "/banners/cat-phones.webp" },
      { name: "Ultrabook laptop", price: "₦650,000", img: "/banners/cat-laptops.webp" },
      { name: "Fitness smartwatch", price: "₦32,000", img: PR("smartwatch"), cut: CUT("smartwatch") },
      { name: "Wireless earbuds", price: "₦18,500", img: PR("earbuds"), cut: CUT("earbuds") },
      { name: "30,000mAh power bank", price: "₦27,000", img: PR("powerbank"), cut: CUT("powerbank") },
      { name: "Gadget bundle", price: "₦95,000", img: "/banners/cat-electronics.webp" },
    ],
  },
  {
    store: "Amaka Hair",
    items: [
      { name: "Body wave frontal wig", price: "₦180,000", img: PR("wig-body-wave") },
      { name: "Kinky curly wig", price: "₦145,000", img: PR("wig-kinky-curly") },
      { name: "Burgundy deep curl wig", price: "₦165,000", img: PR("wig-burgundy-curly") },
      { name: "Ash blonde body wave", price: "₦210,000", img: PR("wig-ash-blonde") },
    ],
  },
  {
    store: "Zainab Gold",
    items: [
      { name: "Layered gold necklace", price: "₦15,000", img: "/banners/cat-jewelry.webp" },
      { name: "Quilted handbag", price: "₦28,500", img: "/banners/cat-bags.webp", cut: CUT("bags") },
      { name: "Steel chronograph", price: "₦45,000", img: "/banners/cat-watches.webp" },
      { name: "Oxford shirt set", price: "₦21,000", img: "/banners/cat-fashion.webp" },
    ],
  },
  {
    store: "Kemi's Kitchen",
    items: [
      { name: "Pounded yam & egusi", price: "₦4,500", img: "/banners/cat-food.webp" },
      { name: "Cookware set", price: "₦58,000", img: "/banners/cat-home.webp" },
      { name: "Party pack", price: "₦12,000", img: "/banners/cat-food.webp" },
      { name: "Small chops tray", price: "₦9,500", img: "/banners/cat-home.webp" },
    ],
  },
];

/** A shop with its products shuffled for this poster */
function dealShop(g: G, i: number): Shop {
  const pool = SHOP_POOLS[i];
  const items = [...pool.items].map((it) => ({ it, r: g.r() })).sort((a, b) => a.r - b.r).map((x) => x.it);
  return { store: pool.store, items, cutouts: items.map((it) => it.cut).filter((c): c is string => !!c) };
}

const SHOP_RULES: [RegExp, number][] = [
  [/hair|wig|salon|beauty/, 2],
  [/food|kitchen|jollof|cake|chops|restaurant|bake/, 4],
  [/gadget|phone|laptop|electronic|headphone/, 1],
  [/jewel|gold/, 3],
  [/fashion|cloth|wear|outfit|shoe|sneaker|bag|style|boutique/, 0],
];

/** The headline decides the shop; the body and art only break ties */
function shopFor(g: G): Shop {
  for (const text of [[g.c.headline, g.c.eyebrow], [g.c.body, ...g.clips]].map((t) => t.join(" ").toLowerCase())) {
    const hit = SHOP_RULES.find(([re]) => re.test(text));
    if (hit) return dealShop(g, hit[1]);
  }
  const r = g.r();
  return dealShop(g, r < 0.45 ? 0 : r < 0.75 ? 1 : r < 0.9 ? 2 : 3);
}

function screenFor(g: G): PhoneScreen {
  const text = [g.c.headline, g.c.body, g.c.eyebrow, ...g.c.points, ...g.clips.slice(0, 3)].join(" ").toLowerCase();
  if (/whatsapp|dm|chat|reply|message|bot/.test(text)) return g.pick(["chat", "chat", "store"]);
  if (/pay|paid|paystack|transfer|money|card|wallet|ussd|checkout|receipt/.test(text)) return g.pick(["checkout", "paid"]);
  if (/deliver|dispatch|ship|track|okada|rider/.test(text)) return g.pick(["track", "track", "orders"]);
  if (/cart|abandon|basket/.test(text)) return "cart";
  if (/order|dashboard|sales|stock|analytics|chart/.test(text)) return g.pick(["orders", "orders", "product"]);
  // Duka is software for sellers: show the seller's side as often as the shop
  return g.pick(["store", "grid", "orders", "orders", "add", "product"]);
}

const ICON_WORDS: [RegExp, string][] = [
  [/link|url|domain|\.com|web/, "link"], [/pay|paid|card|naira|₦|money|price/, "card"], [/deliver|ship|dispatch|okada/, "truck"],
  [/chat|whatsapp|dm|message|reply/, "chat"], [/order|cart|checkout/, "cart"], [/stock|product|catalog|item/, "box"],
  [/receipt|invoice/, "receipt"], [/search|google|found|discover/, "search"], [/secure|safe|trust|verified/, "shield"],
  [/photo|picture|image/, "sparkles"], [/alert|notif/, "bell"], [/sales|grow|chart|analytics/, "trend"],
  [/time|hour|24|night|day/, "clock"], [/store|shop/, "store"], [/customer|people|team/, "users"], [/free|gift|promo|discount/, "gift"],
];
const iconFor = (t: string) => ICON_WORDS.find(([re]) => re.test(t.toLowerCase()))?.[1] ?? "check";
const plain = (t: string) => t.replace(/\*/g, "");

/* ───────────── building blocks ───────────── */

function proBg(g: G): Background {
  const { P, brand } = g.k;
  if (P.dark) return { color: P.bg, to: P.bg2, angle: 160, glow: [brand, P.pops[1] ?? brand] };
  if (luma(P.bg) < 0.75) return { color: P.bg, to: P.bg2, angle: 150, glow: ["#FFFFFF"] };
  return { color: "#FFFFFF", to: P.bg, angle: 165, glow: [brand] };
}

/** Text that's not on a bold colour can take a pill or gradient highlight */
type HeadStyle = "pill" | "gradient" | "plain";
function headStyle(g: G): HeadStyle {
  const bold = !g.k.P.dark && luma(g.k.P.bg) < 0.75;
  return g.pick<HeadStyle>(bold ? ["pill", "plain"] : ["pill", "gradient", "gradient", "plain"]);
}
function styleHead(g: G, els: El[], style: HeadStyle): El[] {
  const { P } = g.k;
  return els.map((e) => {
    if (e.type !== "text" || e.font !== "display" || !e.accent || !e.text.includes("*")) return e;
    if (style === "pill") return { ...e, accent: P.onAccent, accentBg: P.accent } as TextEl;
    if (style === "gradient") return { ...e, accent: P.dark ? "#F6921E" : P.accentInk, accentTo: P.dark ? "#FDE68A" : "#F6921E" } as TextEl;
    return e;
  });
}

function textBlock(
  g: G,
  x: number,
  w: number,
  top: number,
  bottom: number,
  align: "left" | "center",
  o: { head?: number; lines?: number; points?: boolean; cta?: boolean; valign?: number; style?: HeadStyle; noBody?: boolean } = {},
): El[] {
  const els = column(
    g,
    x,
    w,
    top,
    bottom,
    (st, s) => {
      const ws = words(g, st, align, s, { head: o.head ?? 92, lines: o.lines ?? 3, points: o.points, noBody: o.noBody });
      const out = [...ws, o.cta === false ? null : ctaIn(g, st, align)];
      if (g.k.shape === "wide" && g.c.link.trim())
        out.push(st.text({ text: g.c.link, size: 24 * g.k.u, font: "body", weight: 700, color: g.k.P.muted, align, gap: 0, motion: g.k.m("fade") }));
      return out;
    },
    o.valign ?? 0.5,
  );
  return styleHead(g, els, o.style ?? headStyle(g));
}

function sticker(g: G, name: string, cx: number, cy: number, size: number, rotate = 0, at = 0.7): El {
  return {
    type: "image",
    src: D3(name),
    x: cx - size / 2,
    y: cy - size / 2,
    w: size,
    h: size,
    radius: 0,
    fit: "contain",
    drop: true,
    rotate,
    motion: g.k.animated ? { enter: "pop", at, dur: 0.8, loop: "float" } : undefined,
  };
}

const BADGES = ["seal", "hangtag", "pinbadge", "ribbon"] as const;
const BADGE_BOX: Record<(typeof BADGES)[number], [number, number]> = { seal: [1.15, 1.15], hangtag: [0.95, 1.45], pinbadge: [1.1, 1.2], ribbon: [1.7, 1] };

/** A post's badge ("FREE", "₦0", "PRO"…) drawn as a sale badge; otherwise the 3D sticker */
function mark(g: G, name: string, cx: number, cy: number, size: number, rotate = 0, at = 0.7): El {
  const badge = g.c.badge?.trim();
  if (!badge) return sticker(g, name, cx, cy, size, rotate, at);
  const kind = BADGES[Math.floor(g.r() * BADGES.length)];
  const [bw, bh] = BADGE_BOX[kind];
  const s = size * 1.25;
  const dark = g.k.P.dark;
  return {
    type: "deco",
    kind,
    x: cx - (s * bw) / 2,
    y: cy - (s * bh) / 2,
    w: s * bw,
    h: s * bh,
    color: g.k.brand,
    color2: dark ? "#FFFFFF" : "#09090B",
    ink: onColor(g.k.brand),
    text: badge,
    text2: g.c.statLabel?.trim() || undefined,
    rotate: kind === "hangtag" ? rotate * 0.8 : rotate * 0.6,
    motion: g.k.animated ? { enter: "pop", at, dur: 0.8, loop: "float" } : undefined,
  };
}

function cutout(g: G, src: string, cx: number, cy: number, size: number, rotate = 0, at = 0.6): El {
  return { ...(sticker(g, "x", cx, cy, size, rotate, at) as Extract<El, { type: "image" }>), src };
}

function phone(g: G, x: number, y: number, w: number, screen: PhoneScreen, shop: Shop, extra: Partial<Extract<El, { type: "phone" }>> = {}): El {
  return {
    type: "phone",
    x,
    y,
    w,
    screen,
    accent: g.k.brand,
    store: shop.store,
    items: shop.items,
    frame: g.pick(["titanium", "titanium", "black"] as const),
    motion: g.k.animated ? { enter: "rise", at: 0.15, dur: 1.1, loop: "float" } : undefined,
    ...extra,
  };
}

function card(g: G, kind: UiEl["kind"], x: number, y: number, w: number, extra: Partial<UiEl> = {}, at?: number): El {
  return {
    type: "ui",
    kind,
    x,
    y,
    w,
    accent: g.k.brand,
    dark: false,
    ...extra,
    motion: g.k.animated ? { enter: "pop", at: at ?? 0.9, dur: 0.7, loop: "float" } : undefined,
  };
}

/** Two floating cards that suit the phone screen */
function cardsFor(g: G, screen: PhoneScreen, shop: Shop): { kind: UiEl["kind"]; extra: Partial<UiEl> }[] {
  const [a, b] = shop.items;
  const store = shop.store;
  const order = { kind: "notify" as const, extra: { title: "New order", sub: `${a.name} · ${a.price}` } };
  const paid = { kind: "paid" as const, extra: { value: b.price } };
  const link = { kind: "link" as const, extra: { title: storeUrl(store) } };
  const cart = { kind: "cart" as const, extra: { title: b.name, value: b.price, img: b.img } };
  const search = { kind: "search" as const, extra: {} };
  const ship = { kind: "delivery" as const, extra: {} };
  const stat = { kind: "stat" as const, extra: { title: "Sales this week", value: "₦186,500" } };
  const published = { kind: "notify" as const, extra: { title: "Product published", sub: `${a.name} is live in your store`, icon: "check" } };
  const low = { kind: "notify" as const, extra: { title: "Low stock", sub: `2 left: ${b.name}`, icon: "bell" } };
  const payout = { kind: "notify" as const, extra: { title: "Payout on its way", sub: "Duka Pay · next working day", icon: "bank" } };
  const text = [g.c.headline, g.c.body, ...g.c.points].join(" ").toLowerCase();
  if (/instagram|tiktok|whatsapp|social|bio|share|followers/.test(text)) return [{ kind: "social" as const, extra: {} }, screen === "chat" ? paid : order];
  switch (screen) {
    case "store":
      return g.pick([[cart, link], [search, order], [link, order], [cart, order]]);
    case "product":
      return g.pick([[order, ship], [search, paid], [link, order]]);
    case "checkout":
      return g.pick([[paid, ship], [paid, order]]);
    case "paid":
      return g.pick([[ship, order], [link, ship]]);
    case "orders":
      return g.pick([[stat, order], [order, paid]]);
    case "chat":
      return g.pick([[order, paid], [link, paid]]);
    case "grid":
      return g.pick([[cart, order], [search, link], [cart, link]]);
    case "cart":
      return g.pick([[paid, ship], [search, paid]]);
    case "track":
      return g.pick([[paid, order], [link, paid]]);
    case "add":
      return g.pick([[published, link], [published, order], [low, stat], [order, payout]]);
  }
}

function header(g: G, center = false): El[] {
  const { k, c } = g;
  const { W, u, pad } = k;
  if (center) return [k.logo(W / 2, pad * 0.9, "center")];
  if (k.shape === "wide") return [k.logo(pad, pad * 0.9)];
  const link = c.link.trim()
    ? ({ type: "text", x: W / 2, y: pad * 0.9 + 12 * u, w: W / 2 - pad, text: c.link, size: 26 * u, font: "body", weight: 700, color: k.P.ink, align: "right", motion: k.m("fade") } as El)
    : null;
  return [k.logo(pad, pad * 0.9), ...(link ? [link] : [])];
}

const tidy = (xs: (El | null | undefined | false)[]): El[] => xs.filter((x): x is El => Boolean(x));

/** What Duka does, in short card form (all real features) */
const FEATURES: { title: string; icon: string; points: string[] }[] = [
  { title: "Your store", icon: "store", points: ["Free store link", "Products and stock", "Ready-made themes"] },
  { title: "Get paid", icon: "card", points: ["Card, transfer & USSD", "Pay on delivery", "Next-day payouts"] },
  { title: "Orders", icon: "box", points: ["Live dashboard", "Automatic receipts", "Low-stock alerts"] },
  { title: "Sell everywhere", icon: "chat", points: ["WhatsApp shop bot", "Instagram & TikTok", "Your own .com"] },
];

/** Three screens that tell one story, left to right */
const TRIOS: PhoneScreen[][] = [
  ["grid", "product", "cart"],
  ["store", "checkout", "track"],
  ["orders", "chat", "paid"],
  ["grid", "cart", "paid"],
  ["add", "store", "orders"],
  ["add", "grid", "orders"],
];

/** Cut-out people, photographed at the bottom edge: they stand on the poster's bottom-right corner */
type Person = {
  src: string;
  ratio: number;
  /** Share of the poster's height the picture takes (people are photographed from different distances) */
  scale?: number;
  /** A phone in the photo whose screen gets a Duka screen (corners as fractions of the picture) */
  screen?: { tl: [number, number]; tr: [number, number]; bl: [number, number] };
};
const PEOPLE: Record<"rider" | "shopper" | "coat" | "beanbag" | "pointer" | "hand", Person> = {
  rider: { src: "/studio/people/rider.png", ratio: 577 / 834 },
  shopper: { src: "/studio/people/shopper.png", ratio: 597 / 725 },
  coat: { src: "/studio/people/coat.png", ratio: 674 / 830 },
  beanbag: { src: "/studio/people/beanbag.png", ratio: 551 / 585, scale: 0.9 },
  pointer: { src: "/studio/people/pointer.png", ratio: 429 / 462, screen: { tl: [0.549, 0.185], tr: [0.862, 0.194], bl: [0.52, 0.823] } },
  hand: { src: "/studio/people/hand.png", ratio: 677 / 1134, scale: 1.12, screen: { tl: [0.1567, 0.0169], tr: [0.5948, 0.0314], bl: [0.2456, 0.7905] } },
};

/** Harry, the storyteller in "Meet Harry" videos: one cut-out per pose (the sofa is cut at the photo's left edge) */
const HARRY: Record<string, Person & { flushLeft?: boolean }> = {
  hello: { src: "/studio/people/harry/hello.webp", ratio: 710 / 1100 },
  phone: { src: "/studio/people/harry/phone.webp", ratio: 632 / 1100 },
  sad: { src: "/studio/people/harry/sad.webp", ratio: 579 / 1100 },
  shocked: { src: "/studio/people/harry/shocked.webp", ratio: 635 / 1100 },
  cheer: { src: "/studio/people/harry/cheer.webp", ratio: 671 / 1100 },
  box: { src: "/studio/people/harry/box.webp", ratio: 690 / 1100 },
  unbox: { src: "/studio/people/harry/unbox.webp", ratio: 796 / 1100, scale: 0.92 },
  sofa: { src: "/studio/people/harry/sofa.webp", ratio: 798 / 1100, flushLeft: true },
};

/* ───────────── layouts ───────────── */

export const PRO_LAYOUT_FNS: Record<ProLayoutId, (g: G) => ReturnType<typeof scene>> = {
  /** A tilted phone with 3D props floating around it: bags, parcels, a card, gifts, badges */
  float(g) {
    const { k } = g;
    const { W, H, u, pad, shape } = k;
    const shop = shopFor(g);
    const wide = shape === "wide";
    const tall = shape === "tall";
    const textBottom = wide ? H - pad : H * (tall ? 0.36 : shape === "portrait" ? 0.38 : 0.42);
    const pw = wide ? H * 0.3 : W * (tall ? 0.36 : 0.26);
    const phh = pw * 2.04;
    const cx = wide ? W * 0.7 : W / 2;
    const py = wide ? H * 0.14 : textBottom + 30 * u;
    const px = cx - pw / 2;
    const tint = (kind: PropKind) => ({ kind, white: g.r() < 0.4 });
    const pool = [tint("bag"), tint("bag"), tint("box"), tint("box"), tint("card"), tint("gift"), tint("cartbadge"), tint("shield"), tint("bubble")].sort(() => g.r() - 0.5);
    // Slots around the phone: [x in phone widths from its left, y in phone heights from its top, size in phone widths, tilt]
    const slots: [number, number, number, number][] = [
      [-0.95, 0.02, 0.62, -12],
      [1.2, -0.02, 0.58, 14],
      [-1.05, 0.36, 0.78, 8],
      [1.25, 0.32, 0.72, -10],
      [0.62, 0.55, 0.6, 0],
      [-0.55, -0.12, 0.42, 6],
    ];
    const props: El[] = slots.map(([sx, sy, sz, rot], i) => {
      const p = pool[i];
      const s = pw * sz;
      return {
        type: "deco",
        kind: "prop",
        prop: p.kind,
        x: px + pw * sx,
        y: py + phh * sy,
        w: s,
        h: s,
        color: k.brand,
        color2: p.white ? "white" : undefined,
        rotate: rot,
        motion: k.animated ? { enter: "pop", at: 0.3 + i * 0.08, dur: 0.6, loop: "float" } : undefined,
      } as El;
    });
    const spheres: El[] = [[-0.3, 0.55, 0.14], [1.05, 0.62, 0.11], [0.9, -0.1, 0.09], [-0.7, 0.75, 0.1]].map(([sx, sy, sz]) => ({
      type: "deco",
      kind: "prop",
      prop: "sphere",
      x: px + pw * sx,
      y: py + phh * sy,
      w: pw * sz,
      h: pw * sz,
      color: k.brand,
      color2: g.r() < 0.6 ? "gold" : undefined,
    }) as El);
    const back = props.slice(0, 4);
    const front = props.slice(4);
    return scene(g, proBg(g), tidy([
      { type: "deco", kind: "blob", x: cx - pw * 1.3, y: py + phh * 0.05, w: pw * 2.6, h: pw * 2.2, color: alphaOf(k.brand, 0.16), seed: 7 },
      ...back,
      phone(g, px, py, pw, g.pick<PhoneScreen>(["store", "grid", "cart", "product", "paid"]), shop, { rotate: g.pick([-8, 8, -5]) }),
      ...front,
      ...spheres,
      ...header(g, !wide),
      ...(wide
        ? textBlock(g, pad, W * 0.4, pad + 110 * u, H - pad, "left", { head: 96, lines: 4 })
        : textBlock(g, pad, W - pad * 2, pad + 110 * u, textBottom, "center", { head: tall ? 116 : 100, lines: 3, noBody: shape === "square" })),
    ]));
  },

  /** The SaaS hero: the vendor dashboard on a laptop, the store on a phone in front */
  desk(g) {
    const { k } = g;
    const { W, H, u, pad, shape } = k;
    const shop = shopFor(g);
    const [s1] = stickers(g);
    const wide = shape === "wide";
    const tall = shape === "tall";
    const vendorCards = [
      { kind: "notify" as const, extra: { title: "New order", sub: `${shop.items[0].name} · ${shop.items[0].price}` } },
      { kind: "paid" as const, extra: { value: shop.items[1].price } },
      { kind: "notify" as const, extra: { title: "Payout on its way", sub: "Duka Pay · next working day", icon: "bank" } },
      { kind: "notify" as const, extra: { title: "Low stock", sub: `2 left: ${shop.items[1].name}`, icon: "bell" } },
      { kind: "link" as const, extra: { title: storeUrl(shop.store) } },
    ].sort(() => g.r() - 0.5);
    const screen = g.pick<PhoneScreen>(["store", "grid", "add", "orders"]);
    if (wide) {
      const lw = W * 0.5;
      const lx = W - pad - lw;
      const ly = H * 0.22;
      const pw = lw * 0.24;
      return scene(g, proBg(g), tidy([
        { type: "deco", kind: "blob", x: lx + lw * 0.1, y: ly - lw * 0.05, w: lw * 0.8, h: lw * 0.7, color: alphaOf(k.brand, 0.16), seed: 9 },
        card(g, "laptop", lx, ly, lw, { title: shop.store }, 0.4),
        phone(g, lx + lw * 0.82, ly + lw * 0.22, pw, screen, shop),
        card(g, vendorCards[0].kind, lx - lw * 0.1, ly + lw * 0.5, lw * 0.4, vendorCards[0].extra, 0.9),
        ...header(g),
        ...textBlock(g, pad, W * 0.36, pad + 110 * u, H - pad, "left", { head: 92, lines: 4 }),
      ]));
    }
    const textBottom = H * (tall ? 0.36 : shape === "portrait" ? 0.38 : 0.4);
    const lw = W * (tall ? 0.92 : 0.8);
    const lx = (W - lw) / 2 - (tall ? 0 : W * 0.04);
    const ly = textBottom + 30 * u;
    const pw = lw * (tall ? 0.26 : 0.22);
    const px = lx + lw - pw * 0.55;
    const py = ly + lw * 0.2;
    const cw = W * (tall ? 0.5 : 0.4);
    return scene(g, proBg(g), tidy([
      { type: "deco", kind: "glowline", x: W * 0.2, y: ly - 20 * u, w: W * 0.6, h: 8 * u, color: k.brand, line: 3 * u },
      card(g, "laptop", lx, ly, lw, { title: shop.store }, 0.4),
      phone(g, Math.min(px, W - pw - pad * 0.3), py, pw, screen, shop),
      card(g, vendorCards[0].kind, pad * 0.4, ly + lw * (tall ? 0.66 : 0.5), cw, vendorCards[0].extra, 0.9),
      tall ? card(g, vendorCards[1].kind, pad * 0.4, ly + lw * 0.66 + cw * 0.5, cw, vendorCards[1].extra, 1.1) : null,
      mark(g, s1, W - pad - 60 * u, ly - 40 * u, 120 * u, 10, 1),
      ...header(g, true),
      ...textBlock(g, pad, W - pad * 2, pad + 110 * u, textBottom, "center", { head: tall ? 110 : 96, lines: 3, noBody: shape === "square" }),
    ]));
  },

  /** A real person (a rider or a shopper) with app cards floating beside them */
  people(g) {
    const { k } = g;
    const { W, H, u, pad, shape } = k;
    const shop = shopFor(g);
    // Only the words: clip art is dealt at random, so it says little about the post
    const text = [g.c.eyebrow, g.c.headline, g.c.body].join(" ").toLowerCase();
    const isRider = /\b(deliver|delivery|delivered|dispatch|shipping|shipped|rider|okada|track|tracking|logistics?|truck)\b/.test(text);
    const relaxed = /sleep|24\/7|automat|while you|relax|celebrat|first sale|payout|paid|win/.test(text);
    const who = isRider
      ? PEOPLE.rider
      : relaxed && g.r() < 0.6
        ? PEOPLE.beanbag
        : g.pick([PEOPLE.shopper, PEOPLE.coat, PEOPLE.pointer, PEOPLE.pointer, PEOPLE.hand, PEOPLE.hand, PEOPLE.beanbag]);
    const cards = isRider ? [{ kind: "delivery" as const, extra: {} }, ...cardsFor(g, "track", shop)] : cardsFor(g, "cart", shop);
    const [s1] = stickers(g);
    const wide = shape === "wide";
    const tall = shape === "tall";
    const ph = Math.min(H * (wide ? 0.9 : tall ? 0.5 : shape === "portrait" ? 0.56 : 0.6) * (who.scale ?? 1), (W * (tall ? 0.8 : 0.62)) / who.ratio);
    const pw = ph * who.ratio;
    // The hand is cropped at the right edge of its photo, so it sits flush with the poster's edge
    const px = W - pw + (who === PEOPLE.hand ? 0 : wide ? -W * 0.04 : pw * 0.04);
    const py = H - ph;
    const screen = who.screen
      ? { ...who.screen, phone: { screen: g.pick<PhoneScreen>(["store", "grid", "orders", "paid", "add", "product"]), accent: k.brand, store: shop.store, items: shop.items } }
      : undefined;
    const person: El = { type: "image", src: who.src, x: px, y: py, w: pw, h: ph, radius: 0, fit: "contain", drop: Boolean(screen), screen, motion: k.animated ? { enter: "rise", at: 0.3, dur: 0.9 } : undefined };
    const halo: El = { type: "deco", kind: "blob", x: px - pw * 0.08, y: py + ph * 0.08, w: pw * 1.15, h: pw * 1.15, color: k.brand, seed: 3 };
    if (wide) {
      const cw = W * 0.21;
      return scene(g, proBg(g), tidy([
        halo,
        person,
        card(g, cards[0].kind, px - cw * 0.45, H * 0.3, cw, cards[0].extra, 0.8),
        card(g, cards[1].kind, px - cw * 0.3, H * 0.62, cw, cards[1].extra, 1),
        mark(g, s1, px + pw * 0.9, H * 0.18, 110 * u, 10, 1),
        ...header(g),
        ...textBlock(g, pad, W * 0.36, pad + 110 * u, H - pad, "left", { head: 96, lines: 4 }),
      ]));
    }
    const textBottom = H - ph + (tall ? 0 : ph * 0.12);
    const cw = W * (tall ? 0.46 : 0.42);
    // Keep both cards inside the poster when the person is short (the beanbag)
    const cy = Math.min(py + ph * (tall ? 0.22 : 0.3), H - pad * 0.5 - cw * 1.05);
    return scene(g, proBg(g), tidy([
      halo,
      person,
      card(g, cards[0].kind, pad * 0.6, cy, cw, cards[0].extra, 0.8),
      card(g, cards[1].kind, pad * 0.6, cy + cw * 0.62, cw, cards[1].extra, 1),
      // On the corner of the top card, clear of the person's head
      mark(g, s1, pad * 0.6 + cw * 0.95, cy - 20 * u, 110 * u, 10, 1),
      ...header(g),
      ...textBlock(g, pad, tall ? W - pad * 2 : W * 0.58, pad + 110 * u, textBottom, "left", { head: tall ? 120 : 100, lines: 4, noBody: shape === "square" }),
    ]));
  },

  /** Three phones in a row: browse, pick, pay */
  trio(g) {
    const { k } = g;
    const { W, H, u, pad, shape } = k;
    const shop = shopFor(g);
    const screens = g.pick(TRIOS);
    const [s1] = stickers(g);
    const wide = shape === "wide";
    const tall = shape === "tall";
    const pw = wide ? H * 0.34 : W * (tall ? 0.36 : shape === "portrait" ? 0.3 : 0.27);
    const side = pw * 0.9;
    const textBottom = wide ? H - pad : H * (tall ? 0.36 : shape === "portrait" ? 0.4 : 0.46);
    const cx = wide ? W * 0.7 : W / 2;
    const py = wide ? H * 0.16 : textBottom + 40 * u;
    const gap = pw * 0.98;
    return scene(g, proBg(g), tidy([
      { type: "deco", kind: "blob", x: cx - pw * 1.6, y: py + pw * 0.2, w: pw * 3.2, h: pw * 2, color: alphaOf(k.brand, 0.14), seed: 5 },
      phone(g, cx - gap - side / 2, py + pw * 0.25, side, screens[0], shop, { frame: "light", shadow: true }),
      phone(g, cx + gap - side / 2, py + pw * 0.25, side, screens[2], shop, { frame: "light", shadow: true }),
      phone(g, cx - pw / 2, py, pw, screens[1], shop, { frame: "titanium" }),
      mark(g, s1, cx + gap + side * 0.35, py - 10 * u, (wide ? 120 : 140) * u, 10, 1),
      ...header(g, !wide),
      ...textBlock(g, pad, wide ? W * 0.34 : W - pad * 2, pad + 110 * u, textBottom, wide ? "left" : "center", { head: wide ? 92 : tall ? 108 : 96, lines: 3, noBody: shape === "square" }),
    ]));
  },

  /** A phone in the middle with Duka's features on cards around it */
  features(g) {
    const { k } = g;
    const { W, H, u, pad, shape } = k;
    const shop = shopFor(g);
    const wide = shape === "wide";
    const tall = shape === "tall";
    const feats = [...FEATURES].sort(() => g.r() - 0.5);
    const info = (f: (typeof FEATURES)[number], x: number, y: number, w: number, at: number) => card(g, "info", x, y, w, { title: f.title, icon: f.icon, points: f.points }, at);
    if (wide) {
      const pw = H * 0.4;
      const px = W * 0.66 - pw / 2;
      const py = H * 0.2;
      const cw = W * 0.2;
      return scene(g, proBg(g), tidy([
        phone(g, px, py, pw, g.pick(["grid", "store"]), shop),
        info(feats[0], px - cw * 0.85, py + pw * 0.25, cw, 0.8),
        info(feats[1], px + pw * 0.75, py + pw * 0.1, cw, 1),
        info(feats[2], px + pw * 0.7, py + pw * 1.05, cw, 1.2),
        ...header(g),
        ...textBlock(g, pad, W * 0.32, pad + 110 * u, H - pad, "left", { head: 88, lines: 4 }),
      ]));
    }
    const textBottom = H * (tall ? 0.34 : shape === "portrait" ? 0.36 : 0.4);
    const pw = W * (tall ? 0.42 : shape === "portrait" ? 0.34 : 0.3);
    const px = W / 2 - pw / 2;
    const py = textBottom + 50 * u;
    const cw = W * (tall ? 0.4 : 0.33);
    const n = tall || shape === "portrait" ? 4 : 3;
    const spots: [number, number][] = [
      [pad * 0.45, py + pw * 0.15],
      [W - pad * 0.45 - cw, py + pw * 0.45],
      [pad * 0.45, py + pw * (tall ? 1.15 : 0.95)],
      [W - pad * 0.45 - cw, py + pw * (tall ? 1.45 : 1.25)],
    ];
    return scene(g, proBg(g), tidy([
      { type: "deco", kind: "glowline", x: W * 0.25, y: py - 30 * u, w: W * 0.5, h: 8 * u, color: k.brand, line: 3 * u },
      phone(g, px, py, pw, g.pick(["grid", "store", "product"]), shop),
      ...feats.slice(0, n).map((f, i) => info(f, spots[i][0], spots[i][1], cw, 0.8 + i * 0.15)),
      ...header(g, true),
      ...textBlock(g, pad, W - pad * 2, pad + 110 * u, textBottom, "center", { head: tall ? 110 : 96, lines: 3, noBody: shape === "square" }),
    ]));
  },

  /** Headline over a big phone that runs off the bottom edge, cards either side */
  showcase(g) {
    const { k } = g;
    const { W, H, u, pad, shape } = k;
    const shop = shopFor(g);
    const screen = screenFor(g);
    const [s1, s2, s3] = stickers(g);
    const list = g.shape === "list" && g.c.points.filter((p) => p.trim()).length >= 2;
    const cards = cardsFor(g, screen, shop);
    if (shape === "wide") {
      const pw = H * 0.4;
      const px = W * 0.74 - pw / 2;
      const py = H * 0.14;
      return scene(g, proBg(g), [
        { type: "deco", kind: "orbit", x: px - pw * 0.9, y: py + pw * 0.45, w: pw * 2.8, h: pw * 1.1, color: k.brand, color2: k.P.pops[1], line: 6 * u },
        phone(g, px, py, pw, screen, shop),
        ...(list
          ? g.c.points.filter((p) => p.trim()).slice(0, 4).map((p, i) => card(g, "callout", i % 2 ? Math.min(px + pw * 0.7, W - pw * 1.05 - 24 * u) : px - pw * 0.75, py + pw * (0.35 + i * 0.42), pw * 1.05, { title: plain(p), icon: iconFor(p) }, 0.9 + i * 0.15))
          : [card(g, cards[0].kind, px - pw * 0.7, py + pw * 1.3, pw * 1.15, cards[0].extra), card(g, cards[1].kind, Math.min(px + pw * 0.6, W - pw * 1.1 - 24 * u), py + pw * 0.45, pw * 1.1, cards[1].extra, 1.1)]),
        mark(g, s1, px + pw * 1.25, py + pw * 0.2, 170 * u, 8),
        sticker(g, s2, px - pw * 0.6, py + pw * 0.3, 130 * u, -10, 0.9),
        ...header(g),
        ...textBlock(g, pad, W * 0.4, pad + 110 * u, H - pad, "left", { head: 96, lines: 4 }),
      ]);
    }
    const tall = shape === "tall";
    const textBottom = H * (tall ? 0.4 : shape === "portrait" ? 0.42 : 0.47);
    const pw = W * (tall ? 0.58 : shape === "portrait" ? 0.44 : 0.36);
    const px = W / 2 - pw / 2;
    const py = textBottom + (tall ? 70 : 34) * u;
    const cw = W * (tall ? 0.42 : 0.36);
    const pts = g.c.points.filter((p) => p.trim()).slice(0, 4);
    return scene(g, proBg(g), [
      { type: "deco", kind: "orbit", x: W * 0.02, y: py + pw * 0.35, w: W * 0.96, h: pw * 0.9, color: k.brand, color2: k.P.pops[1], line: 6 * u },
      phone(g, px, py, pw, screen, shop),
      ...(list
        ? pts.map((p, i) =>
            card(g, "callout", i % 2 ? W - pad * 0.55 - cw * 0.92 : pad * 0.55, py + pw * (0.28 + Math.floor(i / 2) * 0.62) + (i % 2) * pw * 0.26, cw * 0.92, { title: plain(p), icon: iconFor(p) }, 0.9 + i * 0.15),
          )
        : [card(g, cards[0].kind, pad * 0.55, py + pw * 0.42, cw, cards[0].extra), card(g, cards[1].kind, W - pad * 0.55 - cw, py + pw * 0.98, cw, cards[1].extra, 1.1)]),
      mark(g, s1, W - pad - 60 * u, py + 40 * u, (tall ? 190 : 150) * u, 10),
      sticker(g, s2, pad + 70 * u, H - (tall ? 200 : 110) * u, (tall ? 200 : 150) * u, -12, 0.9),
      tall ? sticker(g, s3, W - pad - 40 * u, H - 330 * u, 140 * u, 6, 1) : null,
      ...header(g),
      ...textBlock(g, pad, W - pad * 2, pad + 100 * u, textBottom, "center", { head: tall ? 110 : 96, lines: 3, noBody: shape === "square" }),
    ]);
  },

  /** Big text on one side, a tilted phone and a ribbon on the other */
  tilt(g) {
    const { k } = g;
    const { W, H, u, pad, shape } = k;
    const shop = shopFor(g);
    const screen = screenFor(g);
    const [s1, s2] = stickers(g);
    const cards = cardsFor(g, screen, shop);
    const rot = g.pick([10, 12, -10]);
    if (shape === "tall" || shape === "portrait") {
      const tall = shape === "tall";
      const textBottom = H * (tall ? 0.5 : 0.52);
      const pw = W * (tall ? 0.5 : 0.4);
      const px = W * 0.56 - pw / 2 + (rot < 0 ? -W * 0.06 : W * 0.06);
      const py = textBottom + 20 * u;
      return scene(g, proBg(g), [
        { type: "deco", kind: "swoosh", x: -W * 0.05, y: py - 40 * u, w: W * 1.1, h: H - py, color: k.brand, color2: k.P.pops[1], line: 34 * u },
        phone(g, px, py, pw, screen, shop, { rotate: rot }),
        card(g, cards[0].kind, pad * 0.6, py + pw * 0.75, W * 0.42, cards[0].extra),
        mark(g, s1, W - pad - 50 * u, py + 10 * u, 170 * u, 10),
        sticker(g, s2, pad + 80 * u, py + pw * 0.2, 130 * u, -8, 0.9),
        ...header(g),
        ...textBlock(g, pad, W - pad * 2, pad + 120 * u, textBottom, "left", { head: tall ? 128 : 112, lines: 4 }),
      ]);
    }
    const wide = shape === "wide";
    const pw = wide ? H * 0.42 : W * 0.33;
    const px = W * (wide ? 0.74 : 0.77) - pw / 2;
    const py = (H - pw * 2.04) / 2 + (wide ? 20 : 40) * u;
    return scene(g, proBg(g), [
      { type: "deco", kind: "swoosh", x: W * 0.4, y: H * 0.05, w: W * 0.65, h: H * 0.9, color: k.brand, color2: k.P.pops[1], line: 30 * u },
      phone(g, px, py, pw, screen, shop, { rotate: rot }),
      card(g, cards[0].kind, Math.max(px - pw * 0.35, W * 0.5), py + pw * 1.55, pw * 1.25, cards[0].extra),
      mark(g, s1, px + pw * 0.95, py + pw * 0.1, 150 * u, 10),
      sticker(g, s2, px - pw * 0.25, py + pw * 0.15, 110 * u, -10, 0.9),
      ...header(g),
      ...textBlock(g, pad, W * (wide ? 0.44 : 0.46), pad + 110 * u, H - pad, "left", { head: wide ? 104 : 92, lines: 4 }),
    ]);
  },

  /** Two phones (one tipped over) under a centred headline */
  duo(g) {
    const { k } = g;
    const { W, H, u, pad, shape } = k;
    const shop = shopFor(g);
    const main = screenFor(g);
    const other: PhoneScreen = main === "orders" ? "store" : main === "store" ? "orders" : "store";
    const [s1] = stickers(g);
    if (shape === "wide") {
      const pw = H * 0.36;
      return scene(g, proBg(g), [
        { type: "deco", kind: "slabs", x: W * 0.62, y: H * 0.3, w: W * 0.38, h: H * 0.6, color: k.brand, color2: k.P.pops[1] },
        phone(g, W * 0.56, H * 0.24, pw, other, shop, { rotate: -24, frame: "light" }),
        phone(g, W * 0.76, H * 0.12, pw, main, shop, { frame: "titanium" }),
        mark(g, s1, W - pad - 40 * u, H * 0.18, 130 * u, 10),
        ...header(g),
        ...textBlock(g, pad, W * 0.4, pad + 110 * u, H - pad, "left", { head: 96, lines: 4 }),
      ]);
    }
    const tall = shape === "tall";
    const textBottom = H * (tall ? 0.38 : shape === "portrait" ? 0.42 : 0.46);
    const pw = W * (tall ? 0.46 : shape === "portrait" ? 0.38 : 0.32);
    const py = textBottom + 50 * u;
    return scene(g, proBg(g), [
      { type: "deco", kind: "slabs", x: W * 0.55, y: py + pw * 0.3, w: W * 0.45, h: pw * 1.3, color: k.brand, color2: k.P.pops[1] },
      phone(g, W * 0.12, py + pw * 0.22, pw, other, shop, { rotate: -22, frame: "light" }),
      phone(g, W * 0.52, py, pw, main, shop, { frame: "titanium" }),
      mark(g, s1, W - pad - 30 * u, py - 10 * u, (tall ? 170 : 130) * u, 10),
      ...header(g, true),
      ...textBlock(g, pad, W - pad * 2, pad + 110 * u, textBottom, "center", { head: tall ? 110 : 96, lines: 3, noBody: shape === "square" }),
    ]);
  },

  /** Huge stacked words; a small phone and stickers play around them */
  giant(g) {
    const { k } = g;
    const { W, H, u, pad, shape } = k;
    const shop = shopFor(g);
    const screen = screenFor(g);
    const [s1, s2] = stickers(g);
    const wide = shape === "wide";
    const pw = wide ? H * 0.3 : W * (shape === "tall" ? 0.5 : 0.26);
    // Giant words must still fit: the longest word sets a ceiling on the size
    const tw = wide ? W * 0.6 : W - pad * 2 - (shape === "tall" ? 0 : pw * 1.05);
    const longest = Math.max(...plain(g.shape === "stat" ? g.c.statLabel || g.c.headline : g.c.headline).split(/\s+/).map((w) => k.measure(w, '800 100px "StudioDisplay", system-ui, sans-serif')));
    const maxHead = longest > 0 ? (100 * tw * 0.96) / longest / u : 999;
    const px = shape === "tall" ? W * 0.58 - pw / 2 : W - pad - pw + (wide ? 0 : 20 * u);
    const py = wide ? H * 0.2 : shape === "tall" ? H * 0.5 : H * 0.36;
    return scene(g, proBg(g), [
      { type: "deco", kind: "blob", x: px - pw * 0.4, y: py - pw * 0.2, w: pw * 1.8, h: pw * 1.8, color: g.k.P.dark ? "rgba(255,255,255,0.05)" : "rgba(246,146,30,0.12)", seed: 3 },
      phone(g, px, py, pw, screen, shop, { rotate: 14 }),
      wide || shape === "tall" ? mark(g, s1, wide ? px - pw * 0.4 : pad + 90 * u, wide ? py + pw * 1.7 : H - 260 * u, (wide ? 140 : 190) * u, -10) : null,
      sticker(g, s2, px + pw * 0.95, py + pw * 1.5, 120 * u, 12, 0.9),
      ...header(g),
      ...textBlock(g, pad, tw, pad + 120 * u, wide ? H - pad : shape === "tall" ? H * 0.5 : H - pad, "left", {
        head: Math.min(wide ? 150 : shape === "tall" ? 190 : 170, maxHead),
        lines: 5,
        valign: wide ? 0.5 : 0.35,
        style: g.pick<HeadStyle>(["gradient", "gradient", "plain"]),
      }),
    ]);
  },

  /** Chunky feature cards stacked at an angle (lists, steps and features) */
  stack(g) {
    const { k, c } = g;
    const { W, H, u, pad, shape } = k;
    const items = (c.points.filter((p) => p.trim()).length ? c.points : c.steps.map((s) => s.title)).filter((p) => p && p.trim()).slice(0, 4);
    const list = items.length >= 3 ? items : ["Your own store link", "Pay on delivery", "Duka Pay checkout", "WhatsApp orders"];
    const [s1] = stickers(g);
    const wide = shape === "wide";
    const cw = wide ? W * 0.36 : W * (shape === "tall" ? 0.72 : 0.6);
    const step = cw * (shape === "square" ? 0.215 : shape === "tall" ? 0.33 : 0.25);
    const x0 = wide ? W * 0.56 : (W - cw) / 2 + 30 * u;
    const top = wide ? H * 0.18 : shape === "tall" ? H * 0.4 : H * 0.47;
    const cards = list.map((p, i) => card(g, "feature", x0 - i * cw * 0.02, top + i * step, cw, { title: plain(p).replace(/^✓\s*/, ""), icon: iconFor(p), accent: k.brand }, 0.7 + i * 0.12));
    const rotated = cards.map((e) => ({ ...e, rotate: -6 }));
    return scene(g, { ...proBg(g), glow: [k.brand] }, [
      { type: "deco", kind: "glowline", x: wide ? pad : W * 0.15, y: wide ? H * 0.68 : top - 70 * u, w: wide ? W * 0.4 : W * 0.7, h: 10 * u, color: k.brand, line: 4 * u },
      ...rotated,
      mark(g, s1, wide ? W * 0.5 : pad + 60 * u, wide ? H - 140 * u : H - 130 * u, 170 * u, -10, 0.5),
      ...header(g),
      ...textBlock(g, pad, wide ? W * 0.44 : W - pad * 2, pad + 110 * u, wide ? H * 0.64 : top - 100 * u, wide ? "left" : "center", { head: wide ? 100 : 92, lines: 3, noBody: !wide }),
    ].filter(Boolean) as El[]);
  },

  /** A product page on a phone, ringed by an orbit with products floating off it */
  orbit(g) {
    const { k } = g;
    const { W, H, u, pad, shape } = k;
    // Needs a shop with products to float: the post's own shop if it has them
    const own = shopFor(g);
    const shop = own.cutouts.length >= 2 ? own : dealShop(g, g.r() < 0.5 ? 1 : 0);
    const onPhone = shop.items.find((it) => !it.cut) ?? shop.items[0];
    const rest = shop.items.filter((it) => it !== onPhone);
    const featured = rest.find((it) => !it.cut) ?? rest[0];
    const [s1, s2] = stickers(g);
    const wide = shape === "wide";
    const tall = shape === "tall";
    const textBottom = wide ? H - pad : H * (tall ? 0.38 : shape === "portrait" ? 0.4 : 0.44);
    const pw = wide ? H * 0.38 : W * (tall ? 0.5 : shape === "portrait" ? 0.4 : 0.32);
    const px = wide ? W * 0.75 - pw / 2 : W / 2 - pw / 2;
    const py = wide ? H * 0.14 : textBottom + 40 * u;
    const cut = (i: number) => shop.cutouts[i % shop.cutouts.length];
    const big = g.r() < 0.5;
    return scene(g, proBg(g), tidy([
      { type: "deco", kind: "orbit", x: px - pw * 0.95, y: py + pw * 0.4, w: pw * 2.9, h: pw * 1.25, color: k.brand, color2: k.P.pops[1], line: 9 * u },
      phone(g, px, py, pw, "product", shop, { items: [onPhone, ...rest] }),
      big ? null : cutout(g, cut(0), px - pw * 0.42, py + pw * 0.55, pw * 0.66, -12),
      cutout(g, cut(1), px + pw * 1.4, py + pw * 0.85, pw * 0.6, 10, 0.8),
      big
        ? card(g, "product", wide ? px - pw * 1.25 : pad * 0.45, py + pw * (wide ? 0.25 : 0.3), wide ? pw * 1.05 : W * (tall ? 0.36 : 0.3), { title: featured.name, value: featured.price, img: featured.img, points: ["Pay on delivery", "Duka Pay"] })
        : card(g, "cart", wide ? px - pw * 0.85 : pad * 0.55, py + pw * (wide ? 1.25 : tall ? 1.45 : 1.08), wide ? pw * 1.2 : W * 0.4, { title: featured.name, value: featured.price, img: featured.img }),
      sticker(g, s1 ?? "sparkles", px + pw * 1.35, py + pw * 0.2, 110 * u, 10, 1),
      !wide ? sticker(g, s2, W - pad - 70 * u, H - (tall ? 230 : 120) * u, 140 * u, -8, 1.1) : null,
      ...header(g),
      ...textBlock(g, pad, wide ? W * 0.38 : W - pad * 2, pad + 110 * u, textBottom, wide ? "left" : "center", { head: wide ? 96 : tall ? 110 : 96, lines: 3, style: "pill", noBody: shape === "square" }),
    ]));
  },
};

function alphaOf(hex: string, a: number) {
  const n = parseInt(hex.replace("#", "").slice(0, 6), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/* ───────────── video shots ───────────── */
// Scenes that only make sense in a video: a kinetic hook, one app step, a
// countdown number and an end card. They share the poster building blocks,
// so they look like the rest of the Studio.

/** Floating props scattered through a box (x, y, w, h), for video scenes */
function propCloud(g: G, x: number, y: number, w: number, h: number, n: number, size: number): El[] {
  const kinds: PropKind[] = ["bag", "box", "card", "gift", "cartbadge", "shield", "bubble", "bag", "box"];
  const deck = [...kinds].sort(() => g.r() - 0.5);
  const spots = [[0.05, 0.1], [0.75, 0.05], [0.4, 0.55], [0.1, 0.6], [0.8, 0.55], [0.45, 0.0]].sort(() => g.r() - 0.5);
  return spots.slice(0, n).map(([fx, fy], i) => {
    const sz = size * (0.75 + g.r() * 0.45);
    return {
      type: "deco",
      kind: "prop",
      prop: deck[i],
      x: x + fx * (w - sz),
      y: y + fy * (h - sz),
      w: sz,
      h: sz,
      color: g.k.brand,
      color2: g.r() < 0.35 ? "white" : undefined,
      rotate: (g.r() - 0.5) * 30,
      motion: g.k.animated ? { enter: "pop", at: 0.35 + i * 0.12, dur: 0.6, loop: "float" } : undefined,
    } as El;
  });
}

/** Big words that land one at a time: the scroll-stopping hook */
function kineticText(els: El[], at = 0.15): El[] {
  return els.map((e) => (e.type === "text" && e.font === "display" ? ({ ...e, motion: { enter: "words", at, dur: Math.min(1.6, 0.25 * e.text.split(/\s+/).length + 0.4) } } as El) : e));
}

const STEP_SCREENS: Record<string, PhoneScreen> = {
  bag: "add", tag: "add", sparkles: "add", palette: "store", star: "store", check: "orders", card: "paid", shield: "paid", bank: "paid",
  receipt: "paid", cart: "cart", truck: "track", home: "track", whatsapp: "chat", chat: "chat", search: "grid", link: "store", send: "store",
  phone: "store", users: "orders", lock: "orders", box: "orders", bell: "orders", chart: "orders", percent: "cart", calendar: "orders", clock: "orders", store: "grid",
};

export const VIDEO_SHOTS = {
  /**
   * A story's character: their cut-out photo rising into frame over a soft
   * halo, a few words above. On a photo with a phone in hand, the phone
   * shows a Duka screen (content.statLabel).
   */
  meet(g: G) {
    const { k } = g;
    const { W, H, u, pad, shape } = k;
    const tall = shape === "tall";
    const wide = shape === "wide";
    const pose = g.c.icon.startsWith("harry:") ? HARRY[g.c.icon.slice(6)] : undefined;
    const who: Person & { flushLeft?: boolean } = pose ?? PEOPLE[(g.c.icon in PEOPLE ? g.c.icon : "pointer") as keyof typeof PEOPLE];
    const shop = shopFor(g);
    const ph = Math.min(H * (wide ? 0.86 : tall ? 0.56 : 0.6) * (who.scale ?? 1), (W * (wide ? 0.46 : 0.86)) / who.ratio);
    const pw = ph * who.ratio;
    // A little off-centre, side picked per scene, so cuts between poses feel like new shots
    const side = g.r() < 0.5 ? -1 : 1;
    const px = who.flushLeft ? (wide ? W * 0.42 : 0) : wide ? W * 0.62 - pw / 2 : Math.max(0, Math.min(W - pw, (W - pw) / 2 + side * W * 0.06));
    const py = H - ph;
    const screen = who.screen ? { ...who.screen, phone: { screen: (g.c.statLabel || "store") as PhoneScreen, accent: k.brand, store: shop.store, items: shop.items } } : undefined;
    const person: El = { type: "image", src: who.src, x: px, y: py, w: pw, h: ph, radius: 0, fit: "contain", drop: Boolean(screen), screen, depth: 0.1, motion: k.animated ? { enter: "rise", at: 0.05, dur: 1.1 } : undefined };
    const halo: El = { type: "deco", kind: "blob", x: px + pw / 2 - pw * 0.62, y: py + ph * 0.04, w: pw * 1.24, h: pw * 1.24, color: alphaOf(k.brand, 0.24), seed: 5, depth: -0.3 };
    const ring: El = { type: "deco", kind: "rings", x: px + pw / 2 - pw * 0.7, y: py - pw * 0.05, w: pw * 1.4, h: pw * 1.4, color: alphaOf(k.brand, 0.35), depth: -0.4, motion: k.animated ? { enter: "zoom", at: 0.2, dur: 1, loop: "pulse" } : undefined };
    const textBottom = wide ? H - pad : Math.max(pad + 300 * u, py + ph * 0.06);
    const text = kineticText(textBlock(g, pad, wide ? W * 0.44 : W - pad * 2, pad + 110 * u, textBottom, wide ? "left" : "center", { head: tall ? 100 : wide ? 80 : 88, lines: 3, cta: false, noBody: !g.c.body.trim() }));
    return scene(g, proBg(g), tidy([
      halo,
      ring,
      ...propCloud(g, wide ? W * 0.05 : W * 0.02, wide ? H * 0.55 : py + ph * 0.25, wide ? W * 0.3 : W * 0.96, wide ? H * 0.35 : ph * 0.5, 3, W * (wide ? 0.08 : 0.14)),
      person,
      ...header(g, true),
      ...text,
    ]));
  },

  /** The hook: the headline lands word by word over a few floating props */
  kinetic(g: G) {
    const { k } = g;
    const { W, H, u, pad, shape } = k;
    const tall = shape === "tall";
    const wide = shape === "wide";
    const top = pad + 110 * u;
    const bottom = H * (tall ? 0.6 : wide ? 0.72 : 0.64);
    const text = kineticText(textBlock(g, pad, W - pad * 2, top, bottom, "center", { head: tall ? 108 : wide ? 90 : 96, lines: 4, cta: false, noBody: !g.c.body.trim() }));
    const area = tall ? [W * 0.06, H * 0.62, W * 0.88, H * 0.2] : [W * 0.06, H * 0.66, W * 0.88, H * 0.3];
    return scene(g, proBg(g), tidy([
      { type: "deco", kind: "blob", x: W * 0.15, y: H * (tall ? 0.6 : 0.6), w: W * 0.7, h: W * 0.5, color: alphaOf(k.brand, 0.14), seed: 4 },
      ...propCloud(g, area[0], area[1], area[2], area[3], tall ? 5 : 4, W * (tall ? 0.2 : 0.15)),
      ...header(g, true),
      ...text,
    ]));
  },

  /** One step of a how-to: the step number, its words, and the phone screen that matches */
  step(g: G) {
    const { k } = g;
    const { W, H, u, pad, shape } = k;
    const shop = shopFor(g);
    const tall = shape === "tall";
    const wide = shape === "wide";
    const screen = STEP_SCREENS[g.c.icon] ?? "store";
    const [c1] = cardsFor(g, screen, shop);
    // In a video the finger taps through to the next screen
    const flow = k.animated ? timeFlow(stepHops(screen), 3.6) : undefined;
    const n = g.c.stat || "1";
    const badge = (cx: number, cy: number, r: number): El => ({ type: "badge", cx, cy, r, text: n, bg: k.brand, color: onColor(k.brand), shape: "circle", motion: k.animated ? { enter: "pop", at: 0.1, dur: 0.6 } : undefined });
    if (tall) {
      const pw = W * 0.44;
      const py = H * 0.47;
      return scene(g, proBg(g), tidy([
        { type: "deco", kind: "blob", x: W * 0.12, y: py - pw * 0.1, w: W * 0.76, h: W * 0.7, color: alphaOf(k.brand, 0.15), seed: 6 },
        phone(g, (W - pw) / 2, py, pw, screen, shop, { flow }),
        card(g, c1.kind, pad * 0.5, py + pw * 0.75, W * 0.46, c1.extra, 0.8),
        badge(W / 2 + pw * 0.5, py + pw * 0.05, 64 * u),
        ...header(g, true),
        ...textBlock(g, pad, W - pad * 2, pad + 110 * u, py - 40 * u, "center", { head: 80, lines: 3, cta: false }),
      ]));
    }
    const pw = wide ? H * 0.36 : W * 0.32;
    const px = W * (wide ? 0.66 : 0.6);
    const py = H * (wide ? 0.14 : 0.2);
    return scene(g, proBg(g), tidy([
      { type: "deco", kind: "blob", x: px - pw * 0.5, y: py, w: pw * 2, h: pw * 1.8, color: alphaOf(k.brand, 0.15), seed: 6 },
      phone(g, px, py, pw, screen, shop, { flow }),
      card(g, c1.kind, px - pw * 0.7, py + pw * 1.3, pw * 1.25, c1.extra, 0.8),
      badge(px, py + pw * 0.1, 56 * u),
      ...header(g),
      ...textBlock(g, pad, px - pad * 1.6, pad + 110 * u, H - pad, "left", { head: wide ? 72 : 68, lines: 4, cta: false }),
    ]));
  },

  /** A phone tapping through the app (the flow's id is in the content's icon) */
  flow(g: G) {
    const { k } = g;
    const { W, H, u, pad, shape } = k;
    const shop = shopFor(g);
    const tall = shape === "tall";
    const wide = shape === "wide";
    const f = flowById(g.c.icon) ?? flowById("shop")!;
    // Timed for a typical scene; the video re-times it to the real length
    const flow = timeFlow(f.hops, 6);
    const ph = (extra: Partial<Extract<El, { type: "phone" }>>, x: number, y: number, w: number) =>
      phone(g, x, y, w, f.hops[0].screen, shop, { flow, frame: "titanium", motion: { enter: "rise", at: 0.1, dur: 0.9 }, ...extra });
    if (tall) {
      const pw = W * 0.54;
      const py = H * 0.29;
      return scene(g, proBg(g), tidy([
        { type: "deco", kind: "blob", x: W * 0.08, y: py + pw * 0.2, w: W * 0.84, h: W * 0.9, color: alphaOf(k.brand, 0.15), seed: 3 },
        ...propCloud(g, W * 0.02, py + pw * 0.9, W * 0.96, pw * 0.7, 2, W * 0.17),
        ph({}, (W - pw) / 2, py, pw),
        ...header(g, true),
        ...kineticText(textBlock(g, pad, W - pad * 2, pad + 100 * u, py - 30 * u, "center", { head: 72, lines: 2, cta: false, noBody: true })),
      ]));
    }
    const pw = wide ? H * 0.38 : W * 0.36;
    const px = W * (wide ? 0.62 : 0.56);
    const py = H * (wide ? 0.1 : 0.16);
    return scene(g, proBg(g), tidy([
      { type: "deco", kind: "blob", x: px - pw * 0.4, y: py + pw * 0.2, w: pw * 1.8, h: pw * 1.7, color: alphaOf(k.brand, 0.15), seed: 3 },
      ph({}, px, py, pw),
      ...header(g),
      ...kineticText(textBlock(g, pad, px - pad * 1.8, pad + 110 * u, H - pad, "left", { head: wide ? 70 : 66, lines: 4, cta: false, noBody: true })),
    ]));
  },

  /** The vendor's phone lighting up: orders, payments and alerts landing one after another */
  storm(g: G) {
    const { k } = g;
    const { W, H, u, pad, shape } = k;
    const shop = shopFor(g);
    const tall = shape === "tall";
    const wide = shape === "wide";
    const [a, b] = shop.items;
    const alerts = [
      { icon: "bag", title: "New order", sub: `${a.name} · ${a.price}` },
      { icon: "card", title: "Payment received", sub: `${b.price} · Duka Pay` },
      { icon: "truck", title: "Order shipped", sub: "Your customer got an update" },
      { icon: "bell", title: "Low stock", sub: `${a.name}: 2 left` },
      { icon: "bag", title: "New order", sub: `${b.name} · ${b.price}` },
    ].sort(() => g.r() - 0.5).slice(0, tall ? 4 : 3);
    // The first alert is always an order
    alerts.sort((x, y) => (x.title === "New order" ? -1 : y.title === "New order" ? 1 : 0));
    const toasts = (x: number, y: number, w: number): El[] =>
      alerts.map((al, i) => ({
        type: "toast",
        x,
        y: y + i * (w * 0.24 + 16 * u),
        w,
        icon: al.icon,
        title: al.title,
        sub: al.sub,
        time: i === 0 ? "now" : `${i * 2}m ago`,
        accent: k.brand,
        motion: { enter: "drop", at: 0.8 + i * 0.6, dur: 0.45 },
      }));
    if (tall) {
      const pw = W * 0.52;
      const py = H * 0.3;
      return scene(g, proBg(g), tidy([
        { type: "deco", kind: "blob", x: W * 0.08, y: py, w: W * 0.84, h: W * 0.9, color: alphaOf(k.brand, 0.15), seed: 5 },
        phone(g, (W - pw) / 2, py, pw, "orders", shop, { motion: { enter: "rise", at: 0.1, dur: 0.8 } }),
        ...toasts(W * 0.07, py + pw * 0.25, W * 0.8),
        ...header(g, true),
        ...kineticText(textBlock(g, pad, W - pad * 2, pad + 100 * u, py - 30 * u, "center", { head: 72, lines: 2, cta: false, noBody: true })),
      ]));
    }
    const pw = wide ? H * 0.38 : W * 0.34;
    const px = W * (wide ? 0.6 : 0.56);
    const py = H * (wide ? 0.1 : 0.2);
    const tw = Math.min(W * 0.42, W - px + pw * 0.1 - pad);
    return scene(g, proBg(g), tidy([
      { type: "deco", kind: "blob", x: px - pw * 0.4, y: py, w: pw * 1.8, h: pw * 1.7, color: alphaOf(k.brand, 0.15), seed: 5 },
      phone(g, px, py, pw, "orders", shop, { motion: { enter: "rise", at: 0.1, dur: 0.8 } }),
      ...toasts(px - pw * 0.25, py + pw * 0.3, tw),
      ...header(g),
      ...kineticText(textBlock(g, pad, px - pad * 1.8, pad + 110 * u, H - pad, "left", { head: wide ? 70 : 66, lines: 4, cta: false, noBody: true })),
    ]));
  },

  /** The hook again, with the props bursting out from behind the words */
  burst(g: G) {
    const base = VIDEO_SHOTS.kinetic(g);
    const { W, H } = g.k;
    const cx = W / 2, cy = H * 0.42;
    let n = 0;
    return {
      ...base,
      elements: base.elements.map((e) => {
        if (e.type !== "deco" || e.kind !== "prop") return e;
        const i = n++;
        return { ...e, motion: { enter: "fly", at: 0.2 + i * 0.07, dur: 0.85, loop: "float", from: [cx - (e.x + e.w / 2), cy - (e.y + e.h / 2)] } } as El;
      }),
    };
  },

  /** A countdown item: a huge number and one point */
  count(g: G) {
    const { k } = g;
    const { W, H, u, pad, shape } = k;
    const tall = shape === "tall";
    const wide = shape === "wide";
    const size = (tall ? 520 : wide ? 420 : 380) * u;
    const numY = tall ? H * 0.13 : wide ? H * 0.12 : H * 0.1;
    const num: El = {
      type: "text",
      x: wide ? pad : pad,
      y: numY,
      w: wide ? W * 0.32 : W - pad * 2,
      text: g.c.stat || "1",
      size,
      font: "display",
      weight: 800,
      color: k.brand,
      align: "center",
      lineHeight: 1,
      motion: k.animated ? { enter: "zoom", at: 0.05, dur: 0.6 } : undefined,
    };
    const textTop = wide ? H * 0.2 : numY + size * 1.02;
    const textBottom = wide ? H - pad : H * (tall ? 0.66 : 0.72);
    const tx = wide ? W * 0.4 : pad;
    const tw = wide ? W * 0.55 : W - pad * 2;
    const area = tall ? [W * 0.06, H * 0.66, W * 0.88, H * 0.16] : wide ? [W * 0.05, H * 0.62, W * 0.3, H * 0.32] : [W * 0.06, H * 0.72, W * 0.88, H * 0.24];
    return scene(g, proBg(g), tidy([
      { type: "deco", kind: "blob", x: W * 0.2, y: numY, w: W * 0.6, h: size * 1.1, color: alphaOf(k.brand, 0.12), seed: 2 },
      ...propCloud(g, area[0], area[1], area[2], area[3], 3, W * (tall ? 0.18 : 0.12)),
      num,
      ...header(g, !wide),
      ...textBlock(g, tx, tw, textTop, textBottom, wide ? "left" : "center", { head: tall ? 80 : 72, lines: 4, cta: false }),
    ]));
  },

  /** The end card: logo, the ask, the button and the address, over the store on a phone */
  end(g: G) {
    const { k, c } = g;
    const { W, H, u, pad, shape } = k;
    const shop = shopFor(g);
    const tall = shape === "tall";
    const wide = shape === "wide";
    const logoH = (tall ? 96 : 80) * u;
    const top = pad + logoH + 70 * u;
    const textBottom = H * (tall ? 0.5 : wide ? 0.86 : 0.58);
    const link: El = { type: "text", x: pad, y: 0, w: wide ? W * 0.45 : W - pad * 2, text: c.link || "dukanigeria.com", size: 34 * u, font: "body", weight: 800, color: k.P.ink, align: wide ? "left" : "center", motion: k.m("fade") };
    const words = textBlock(g, pad, wide ? W * 0.45 : W - pad * 2, top, textBottom, wide ? "left" : "center", { head: tall ? 88 : 76, lines: 3, noBody: true });
    // The address sits under the button
    const lastY = Math.max(...words.map((e) => ("y" in e ? (e.y as number) : 0)));
    const linkEl = { ...link, y: lastY + 100 * u } as El;
    const pw = wide ? H * 0.38 : W * (tall ? 0.5 : 0.34);
    const px = wide ? W * 0.66 : (W - pw) / 2;
    const py = wide ? H * 0.12 : textBottom + 60 * u;
    return scene(g, proBg(g), tidy([
      { type: "deco", kind: "blob", x: px - pw * 0.4, y: py - pw * 0.1, w: pw * 1.8, h: pw * 1.6, color: alphaOf(k.brand, 0.16), seed: 8 },
      ...propCloud(g, px - pw * 0.9, py - pw * 0.15, pw * 2.8, pw * 1.1, 4, pw * 0.42),
      phone(g, px, py, pw, g.pick<PhoneScreen>(["store", "grid", "paid"]), shop),
      k.logo(wide ? pad : W / 2, pad, wide ? "left" : "center", logoH),
      ...words,
      linkEl,
    ]));
  },
};
