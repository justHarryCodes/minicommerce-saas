// Self-serve promotions in the Duka app. Client-safe: the vendor's Promote
// page, the admin page and the server all price and describe from here, so
// what a vendor sees is exactly what Paystack charges.

export type PromoKind = "featured_store" | "promoted_products" | "home_banner";

export interface PromoProduct {
  kind: PromoKind;
  label: string;
  pitch: string;
  /** Where it shows in the app */
  where: string;
  /** Naira per day */
  dailyPrice: number;
  /** How many of this kind can run at the same time (keeps sponsored spots scarce) */
  capacity: number;
  /** Banners are checked by the Duka team before they show */
  needsReview: boolean;
}

export const PROMOS: Record<PromoKind, PromoProduct> = {
  featured_store: {
    kind: "featured_store",
    label: "Featured store",
    pitch: "Your store first in Trending stores on the app's Home, with your newest products.",
    where: "Home → Trending stores",
    dailyPrice: 1500,
    capacity: 8,
    needsReview: false,
  },
  promoted_products: {
    kind: "promoted_products",
    label: "Promoted products",
    pitch: "Up to 4 of your products in Sponsored picks on Home, and first in matching searches.",
    where: "Home → Sponsored picks, and search",
    dailyPrice: 1000,
    capacity: 24,
    needsReview: false,
  },
  home_banner: {
    kind: "home_banner",
    label: "Home banner",
    pitch: "Your own banner in the big carousel at the top of the app's Home.",
    where: "Home → top carousel",
    dailyPrice: 3000,
    capacity: 3,
    needsReview: true,
  },
};

export const PROMO_KINDS = Object.keys(PROMOS) as PromoKind[];
export const PROMO_DAYS = [3, 7, 14, 30] as const;
export const MAX_PROMO_PRODUCTS = 4;
/** How far ahead a promotion can start */
export const MAX_START_DAYS_AHEAD = 30;
/** Plan perk: promotions cost this much less on plans with "promo_discount" */
export const PLAN_PROMO_DISCOUNT = 20;

export function isPromoKind(v: unknown): v is PromoKind {
  return typeof v === "string" && v in PROMOS;
}

export function promoPrice(kind: PromoKind, days: number, planDiscount: boolean): { list: number; discount: number; total: number } {
  const list = PROMOS[kind].dailyPrice * days;
  const discount = planDiscount ? Math.round((list * PLAN_PROMO_DISCOUNT) / 100) : 0;
  return { list, discount, total: list - discount };
}

export type PromoStatus = "pending_payment" | "in_review" | "scheduled" | "rejected" | "cancelled";

export interface PromoBannerContent {
  title: string;
  subtitle: string | null;
  cta_label: string | null;
  image_url: string | null;
  bg_color: string;
  text_tone: "light" | "dark";
}

export interface Promotion {
  id: string;
  store_id: string;
  kind: PromoKind;
  product_ids: string[];
  banner: PromoBannerContent | null;
  /** null = all of Nigeria */
  target_state: string | null;
  days: number;
  starts_at: string;
  ends_at: string;
  amount: number;
  list_amount: number;
  status: PromoStatus;
  review_note: string | null;
  created_at: string;
  paid_at: string | null;
}

/** What the vendor sees: paid and booked promotions also show whether they're running. */
export type PromoPhase = "awaiting_payment" | "in_review" | "upcoming" | "live" | "ended" | "rejected" | "cancelled";

export function promoPhase(p: Pick<Promotion, "status" | "starts_at" | "ends_at">, now = Date.now()): PromoPhase {
  if (p.status === "pending_payment") return "awaiting_payment";
  if (p.status === "in_review") return "in_review";
  if (p.status === "rejected") return "rejected";
  if (p.status === "cancelled") return "cancelled";
  if (new Date(p.ends_at).getTime() <= now) return "ended";
  if (new Date(p.starts_at).getTime() > now) return "upcoming";
  return "live";
}

export const PHASE_LABEL: Record<PromoPhase, string> = {
  awaiting_payment: "Awaiting payment",
  in_review: "In review",
  upcoming: "Starts soon",
  live: "Live",
  ended: "Ended",
  rejected: "Not approved",
  cancelled: "Cancelled",
};
