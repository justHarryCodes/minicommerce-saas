// Marketplace banners: shared by the server, the admin page and (copied) the
// Duka mobile app. Each placement shows Duka's built-in default banners until
// a super admin customises it; "Reset to default" deletes the custom ones.

export const BANNER_PLACEMENTS = [
  { id: "home_hero", label: "Home: main carousel", hint: "Big sliding banners at the top of the app's Discover home.", ratio: 2 },
  { id: "home_mid", label: "Home: between sections", hint: "Wide banners placed between the product rows.", ratio: 20 / 7 },
  { id: "marketplace", label: "Marketplace (stores tab)", hint: "Carousel at the top of the Marketplace tab.", ratio: 20 / 7 },
  { id: "cart", label: "Cart", hint: "Under the cart and on the empty cart.", ratio: 20 / 7 },
] as const;

export type BannerPlacement = (typeof BANNER_PLACEMENTS)[number]["id"];
export const PLACEMENT_IDS = BANNER_PLACEMENTS.map((p) => p.id) as BannerPlacement[];

export type BannerLinkType = "none" | "category" | "store" | "product" | "url" | "app";

/** Screens in the Duka app a banner can open (link_type "app") */
export const APP_SCREENS = [
  { id: "marketplace", label: "All stores (Marketplace tab)" },
  { id: "nearby", label: "Stores near you" },
  { id: "reels", label: "Reels" },
  { id: "following", label: "Stores the shopper follows" },
  { id: "saved", label: "Saved items" },
  { id: "location", label: "Set my location" },
] as const;
export type AppScreen = (typeof APP_SCREENS)[number]["id"];
export const APP_SCREEN_IDS = APP_SCREENS.map((s) => s.id) as AppScreen[];

export interface Banner {
  id: string;
  placement: BannerPlacement;
  badge: string | null;
  title: string | null;
  subtitle: string | null;
  cta_label: string | null;
  /** Artwork: keep the left ~half clear when using a title (the caption sits there) */
  image_url: string | null;
  bg_color: string;
  /** Caption colour: light text for dark art, dark text for light art */
  text_tone: "light" | "dark";
  link_type: BannerLinkType;
  /** category name, store slug, "storeSlug/productId", https URL, or an app screen (APP_SCREENS) */
  link_value: string | null;
  sort_order: number;
  is_active: boolean;
  starts_at: string | null;
  ends_at: string | null;
  /** Set on built-in banners: the app has the same artwork bundled under this key */
  default_key?: string | null;
}

const d = (b: Omit<Banner, "id" | "is_active" | "starts_at" | "ends_at" | "sort_order" | "image_url"> & { default_key: string }, i: number): Banner => ({
  ...b,
  id: `default-${b.placement}-${b.default_key}`,
  image_url: `/banners/${b.default_key}.webp`,
  sort_order: i,
  is_active: true,
  starts_at: null,
  ends_at: null,
});

/** Duka's built-in banners: they win new businesses for Duka (open a store),
 * linking to sign-up tagged with the banner. Only vendors' paid banners
 * (Dashboard -> Promote) advertise stores. Artwork in public/banners, made by
 * scripts/banner-art/make_duka.py. */
export const SIGNUP_URL = "https://dukanigeria.com/auth/signup";
/** Sign-up link tagged so sign-ups from each banner can be counted */
export const signupFrom = (key: string) => `${SIGNUP_URL}?utm_source=duka_app&utm_medium=banner&utm_campaign=${key}`;
export const DEFAULT_BANNERS: Banner[] = [
  ...[
    { default_key: "duka-welcome", badge: "OPEN YOUR STORE", title: "Your business deserves its own online store", subtitle: "Get a free Duka store with your own link in minutes.", cta_label: "Start for free", bg_color: "#09090B", text_tone: "light" as const, link_type: "url" as const, link_value: signupFrom("duka-welcome") },
    { default_key: "duka-nearby", badge: "GET FOUND NEARBY", title: "Let shoppers near you find your shop", subtitle: "Duka shows your store to buyers in your area.", cta_label: "List my business", bg_color: "#FFF7ED", text_tone: "dark" as const, link_type: "url" as const, link_value: signupFrom("duka-nearby") },
    { default_key: "duka-reels", badge: "SELL WITH VIDEO", title: "Turn your videos into sales", subtitle: "Post reels on Duka and let buyers shop what they see.", cta_label: "Start selling", bg_color: "#09090B", text_tone: "light" as const, link_type: "url" as const, link_value: signupFrom("duka-reels") },
    { default_key: "duka-verified", badge: "BUILD TRUST", title: "Get the blue tick for your business", subtitle: "Verified Duka stores stand out to shoppers.", cta_label: "Join Duka", bg_color: "#F6921E", text_tone: "light" as const, link_type: "url" as const, link_value: signupFrom("duka-verified") },
    { default_key: "duka-naija", badge: "PROUDLY NAIJA", title: "Built for Nigerian businesses", subtitle: "Take orders, get paid and deliver, all in one place.", cta_label: "Join Duka", bg_color: "#18181B", text_tone: "light" as const, link_type: "url" as const, link_value: signupFrom("duka-naija") },
  ].map((b, i) => d({ ...b, placement: "home_hero" }, i)),
  ...[
    { default_key: "duka-follow", badge: "GROW YOUR FOLLOWING", title: "Let customers follow your store", subtitle: "Followers see your new products first.", cta_label: "Open my store", bg_color: "#FBBF24", text_tone: "dark" as const, link_type: "url" as const, link_value: signupFrom("duka-follow") },
    { default_key: "mid-sell", badge: "FOR SELLERS", title: "Own a business? Sell on Duka", subtitle: "Open your free online store in minutes.", cta_label: "Open my store", bg_color: "#F6921E", text_tone: "light" as const, link_type: "url" as const, link_value: signupFrom("mid-sell") },
    { default_key: "duka-saved", badge: "BUYERS COME BACK", title: "Shoppers save what they love", subtitle: "They save your products and come back to buy.", cta_label: "Start selling", bg_color: "#FFF7ED", text_tone: "dark" as const, link_type: "url" as const, link_value: signupFrom("duka-saved") },
    { default_key: "market-stores", badge: "JOIN THE MARKET", title: "Put your shop where buyers look", subtitle: "Shoppers browse Duka every day for stores like yours.", cta_label: "Open my store", bg_color: "#18181B", text_tone: "light" as const, link_type: "url" as const, link_value: signupFrom("market-stores") },
  ].map((b, i) => d({ ...b, placement: "home_mid" }, i)),
  ...[
    { default_key: "duka-nearby", badge: "YOUR STORE HERE", title: "Your store could be on this list", subtitle: "Open a free Duka store and get listed for shoppers.", cta_label: "List my business", bg_color: "#FFF7ED", text_tone: "dark" as const, link_type: "url" as const, link_value: signupFrom("duka-nearby") },
    { default_key: "mid-sell", badge: "FOR SELLERS", title: "Your shop, online today", subtitle: "Join the vendors selling on Duka.", cta_label: "Start selling", bg_color: "#F6921E", text_tone: "light" as const, link_type: "url" as const, link_value: signupFrom("mid-sell") },
  ].map((b, i) => d({ ...b, placement: "marketplace" }, i)),
  ...[
    { default_key: "mid-sell", badge: "SELL ON DUKA", title: "Sell things like these?", subtitle: "Open your free Duka store in minutes.", cta_label: "Start selling", bg_color: "#F6921E", text_tone: "light" as const, link_type: "url" as const, link_value: signupFrom("mid-sell") },
  ].map((b, i) => d({ ...b, placement: "cart" }, i)),
];

export interface PlacementBanners {
  /** "default": nothing customised, these are Duka's built-in banners */
  source: "default" | "custom";
  banners: Banner[];
}

/** Showing now: active and inside its schedule. */
export function isLive(b: Pick<Banner, "is_active" | "starts_at" | "ends_at">, now = Date.now()): boolean {
  if (!b.is_active) return false;
  if (b.starts_at && new Date(b.starts_at).getTime() > now) return false;
  if (b.ends_at && new Date(b.ends_at).getTime() <= now) return false;
  return true;
}
