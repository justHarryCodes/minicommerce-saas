// Vendor side of promotions: quote a booking, then book and pay.
import { z } from "zod";
import { queryOne } from "./db";
import { hasFeature } from "./plan";
import { isAllowedImageUrl } from "./safe-image-url";
import { normalizeState } from "./nigeria";
import { startPayment, targets } from "./payments";
import {
  MAX_PROMO_PRODUCTS,
  PROMO_DAYS,
  PROMO_KINDS,
  PROMOS,
  createPromotion,
  overlapsOwn,
  promoPrice,
  promoWindow,
  spotsLeft,
  type PromoKind,
} from "./promotions";

export const BookingSchema = z.object({
  kind: z.enum(PROMO_KINDS as [PromoKind, ...PromoKind[]]),
  days: z.number().int().refine((d) => (PROMO_DAYS as readonly number[]).includes(d), "Pick a length"),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  state: z.string().max(40).nullish(),
  productIds: z.array(z.string().uuid()).max(MAX_PROMO_PRODUCTS).default([]),
  banner: z
    .object({
      title: z.string().trim().min(3).max(60),
      subtitle: z.string().trim().max(110).nullish(),
      cta_label: z.string().trim().max(20).nullish(),
      image_url: z.string().url().max(500).nullish(),
      bg_color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#09090B"),
      text_tone: z.enum(["light", "dark"]).default("light"),
    })
    .nullish(),
});
export type BookingInput = z.infer<typeof BookingSchema>;

export interface Quote {
  list: number;
  discount: number;
  total: number;
  planDiscount: boolean;
  spotsLeft: number;
  starts: string;
  ends: string;
}

export async function quote(storeId: string, input: Pick<BookingInput, "kind" | "days" | "startDate" | "state">): Promise<Quote | { error: string }> {
  const win = promoWindow(input.startDate, input.days);
  if (!win) return { error: "Pick a start date from today to 30 days ahead." };
  const state = input.state ? normalizeState(input.state) : null;
  if (input.state && !state) return { error: "Unknown state" };
  const planDiscount = await hasFeature(storeId, "promo_discount");
  const price = promoPrice(input.kind, input.days, planDiscount);
  const spots = await spotsLeft(input.kind, win.start, win.end, state);
  return { ...price, planDiscount, spotsLeft: spots, starts: win.start.toISOString(), ends: win.end.toISOString() };
}

/** Check, save and open the Paystack checkout. */
export async function book(store: { id: string; name: string }, email: string, input: BookingInput) {
  const win = promoWindow(input.startDate, input.days);
  if (!win) return { error: "Pick a start date from today to 30 days ahead.", status: 400 };
  const state = input.state ? normalizeState(input.state) : null;
  if (input.state && !state) return { error: "Unknown state", status: 400 };

  let productIds: string[] = [];
  if (input.kind === "promoted_products") {
    productIds = [...new Set(input.productIds)];
    if (!productIds.length) return { error: "Choose at least one product to promote.", status: 400 };
    const ok = await queryOne<{ n: number }>(
      "SELECT COUNT(*)::int AS n FROM products WHERE store_id = $1 AND id = ANY($2::uuid[]) AND is_active = true AND image_url IS NOT NULL",
      [store.id, productIds],
    );
    if ((ok?.n ?? 0) !== productIds.length) return { error: "Promoted products must be your own active products with a photo.", status: 400 };
  }

  let banner = null;
  if (input.kind === "home_banner") {
    if (!input.banner) return { error: "Add your banner's title and picture.", status: 400 };
    if (!input.banner.image_url || !isAllowedImageUrl(input.banner.image_url)) return { error: "Upload a banner picture.", status: 400 };
    banner = {
      title: input.banner.title,
      subtitle: input.banner.subtitle || null,
      cta_label: input.banner.cta_label || null,
      image_url: input.banner.image_url,
      bg_color: input.banner.bg_color,
      text_tone: input.banner.text_tone,
    };
  } else if (input.kind === "featured_store") {
    const listable = await queryOne<{ n: number }>(
      "SELECT COUNT(*)::int AS n FROM products WHERE store_id = $1 AND is_active = true AND image_url IS NOT NULL AND stock_quantity > 0",
      [store.id],
    );
    if ((listable?.n ?? 0) < 3) return { error: "Add at least 3 in-stock products with photos first, so your featured store has something to show.", status: 400 };
  }

  if (await overlapsOwn(store.id, input.kind, win.start, win.end))
    return { error: `You already have a ${PROMOS[input.kind].label.toLowerCase()} booked for some of these days.`, status: 409 };
  if ((await spotsLeft(input.kind, win.start, win.end, state)) < 1)
    return { error: "Those days are fully booked. Try another start date or a shorter run.", status: 409 };

  const price = promoPrice(input.kind, input.days, await hasFeature(store.id, "promo_discount"));
  const promo = await createPromotion({
    storeId: store.id,
    kind: input.kind,
    productIds,
    banner,
    targetState: state,
    days: input.days,
    start: win.start,
    end: win.end,
    amount: price.total,
    listAmount: price.list,
  });
  return pay(store, email, promo.id, price.total, input.kind);
}

export async function pay(store: { id: string; name: string }, email: string, promotionId: string, amount: number, kind: PromoKind) {
  const started = await startPayment({
    kind: "promotion",
    storeId: store.id,
    targetId: targets.promotion(promotionId),
    amount,
    email,
    referencePrefix: "PROMO",
    metadata: { store_id: store.id, store_name: store.name, promotion_id: promotionId, promotion_kind: kind, type: "promotion" },
  });
  if (!started.ok) return { error: started.error, status: started.status };
  if ("alreadyPaid" in started) return { alreadyPaid: true as const, id: promotionId };
  return { authorization_url: started.authorizationUrl, id: promotionId };
}
