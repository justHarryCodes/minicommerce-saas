// Self-serve promotions (server). Vendors book a sponsored spot in the Duka
// app, pay through Paystack (lib/payments, kind "promotion"), and it runs for
// the days they chose. Banners wait for a Duka admin's approval first.
// See promotions-shared.ts for what can be booked and the prices.
import { query, queryOne } from "./db";
import { getOrSet, cacheDelPattern } from "./redis";
import { mobileProductImage, mobileStoreLogo } from "./cloudinary-transform";
import { cleanRail, LISTABLE, storeSelect, type RailStore } from "./home-stores";
import { ensureStoreLocation } from "./store-location";
import type { Banner } from "./banners-shared";
import type { NgState } from "./nigeria";
import {
  MAX_START_DAYS_AHEAD,
  PROMOS,
  type PromoBannerContent,
  type PromoKind,
  type Promotion,
} from "./promotions-shared";

export * from "./promotions-shared";

/* Keep in step with migrations/promotions.sql */
const STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS promotions (
     id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
     store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
     kind TEXT NOT NULL CHECK (kind IN ('featured_store', 'promoted_products', 'home_banner')),
     product_ids UUID[] NOT NULL DEFAULT '{}',
     banner JSONB,
     target_state TEXT,
     days INTEGER NOT NULL CHECK (days BETWEEN 1 AND 90),
     starts_at TIMESTAMPTZ NOT NULL,
     ends_at TIMESTAMPTZ NOT NULL,
     amount NUMERIC(12, 2) NOT NULL,
     list_amount NUMERIC(12, 2) NOT NULL,
     status TEXT NOT NULL DEFAULT 'pending_payment' CHECK (status IN ('pending_payment', 'in_review', 'scheduled', 'rejected', 'cancelled')),
     payment_reference TEXT,
     review_note TEXT,
     reviewed_by TEXT,
     reviewed_at TIMESTAMPTZ,
     paid_at TIMESTAMPTZ,
     created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
   )`,
  "CREATE INDEX IF NOT EXISTS idx_promotions_store ON promotions (store_id, created_at DESC)",
  "CREATE INDEX IF NOT EXISTS idx_promotions_running ON promotions (kind, starts_at, ends_at) WHERE status IN ('scheduled', 'in_review', 'pending_payment')",
  `CREATE TABLE IF NOT EXISTS promotion_daily (
     promotion_id UUID NOT NULL REFERENCES promotions(id) ON DELETE CASCADE,
     day DATE NOT NULL,
     views INTEGER NOT NULL DEFAULT 0,
     clicks INTEGER NOT NULL DEFAULT 0,
     PRIMARY KEY (promotion_id, day)
   )`,
];

let ready: Promise<void> | null = null;
export function ensurePromotions(): Promise<void> {
  ready ??= (async () => {
    for (const s of STATEMENTS) await query(s);
    // Payments learn the new kind (the original CHECK only knew order/subscription/theme)
    const def = await queryOne<{ def: string }>(
      `SELECT pg_get_constraintdef(oid) AS def FROM pg_constraint WHERE conrelid = 'payment_attempts'::regclass AND conname = 'payment_attempts_kind_check'`,
    );
    if (def && !def.def.includes("promotion")) {
      await query("ALTER TABLE payment_attempts DROP CONSTRAINT payment_attempts_kind_check");
      await query("ALTER TABLE payment_attempts ADD CONSTRAINT payment_attempts_kind_check CHECK (kind IN ('order', 'subscription', 'theme', 'promotion'))");
    }
  })().catch((e) => {
    ready = null;
    throw e;
  });
  return ready;
}

const COLS = `id, store_id, kind, product_ids, banner, target_state, days, starts_at, ends_at, amount::float AS amount,
  list_amount::float AS list_amount, status, review_note, created_at, paid_at`;

/** A booking holds its spot for this long while the vendor pays */
const HOLD_MINUTES = 30;
const DAY_MS = 86_400_000;

/** Midnight in Lagos (UTC+1, no daylight saving) for a YYYY-MM-DD date */
const lagosMidnight = (date: string) => new Date(`${date}T00:00:00+01:00`);
export const lagosToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" });

/** When a booking runs. Today starts now; a later date starts at midnight. */
export function promoWindow(startDate: string, days: number): { start: Date; end: Date } | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return null;
  const today = lagosToday();
  if (startDate < today) return null;
  const startMidnight = lagosMidnight(startDate);
  if (startMidnight.getTime() - lagosMidnight(today).getTime() > MAX_START_DAYS_AHEAD * DAY_MS) return null;
  const start = startDate === today ? new Date() : startMidnight;
  return { start, end: new Date(startMidnight.getTime() + days * DAY_MS) };
}

const HOLDING = `(p.status IN ('scheduled', 'in_review') OR (p.status = 'pending_payment' AND p.created_at > NOW() - INTERVAL '${HOLD_MINUTES} minutes'))`;

/**
 * Free spots for every day of a window. A state-only booking competes with
 * bookings for that state and all of Nigeria; an all-Nigeria booking with every booking.
 */
export async function spotsLeft(kind: PromoKind, start: Date, end: Date, state: string | null, excludeId?: string): Promise<number> {
  await ensurePromotions();
  const row = await queryOne<{ busiest: number }>(
    `SELECT COALESCE(MAX(n), 0)::int AS busiest FROM (
       SELECT d, (SELECT COUNT(*) FROM promotions p
                   WHERE p.kind = $1 AND ${HOLDING}
                     AND p.starts_at < d + INTERVAL '1 day' AND p.ends_at > d
                     AND ($4::text IS NULL OR p.target_state IS NULL OR p.target_state = $4)
                     AND ($5::uuid IS NULL OR p.id <> $5)) AS n
         FROM generate_series(date_trunc('day', $2::timestamptz), $3::timestamptz - INTERVAL '1 second', INTERVAL '1 day') d
     ) x`,
    [kind, start.toISOString(), end.toISOString(), state, excludeId ?? null],
  );
  return Math.max(0, PROMOS[kind].capacity - (row?.busiest ?? 0));
}

/** The store already has this kind booked for some of those days */
export async function overlapsOwn(storeId: string, kind: PromoKind, start: Date, end: Date): Promise<boolean> {
  const row = await queryOne(
    `SELECT 1 FROM promotions p WHERE p.store_id = $1 AND p.kind = $2 AND ${HOLDING} AND p.starts_at < $4 AND p.ends_at > $3 LIMIT 1`,
    [storeId, kind, start.toISOString(), end.toISOString()],
  );
  return !!row;
}

export async function createPromotion(input: {
  storeId: string;
  kind: PromoKind;
  productIds: string[];
  banner: PromoBannerContent | null;
  targetState: NgState | null;
  days: number;
  start: Date;
  end: Date;
  amount: number;
  listAmount: number;
}): Promise<Promotion> {
  await ensurePromotions();
  const row = await queryOne<Promotion>(
    `INSERT INTO promotions (store_id, kind, product_ids, banner, target_state, days, starts_at, ends_at, amount, list_amount)
     VALUES ($1, $2, $3::uuid[], $4, $5, $6, $7, $8, $9, $10) RETURNING ${COLS}`,
    [
      input.storeId,
      input.kind,
      input.productIds,
      input.banner ? JSON.stringify(input.banner) : null,
      input.targetState,
      input.days,
      input.start.toISOString(),
      input.end.toISOString(),
      input.amount,
      input.listAmount,
    ],
  );
  return row!;
}

export async function getPromotion(id: string, storeId?: string): Promise<Promotion | null> {
  await ensurePromotions();
  return queryOne<Promotion>(`SELECT ${COLS} FROM promotions WHERE id = $1 ${storeId ? "AND store_id = $2" : ""}`, storeId ? [id, storeId] : [id]);
}

/**
 * A confirmed payment (lib/payments). Banners go to review, the rest are
 * booked. Paid after the start date: the full number of days runs from now.
 * False if it was already paid.
 */
export async function fulfillPromotion(id: string, reference: string): Promise<boolean> {
  await ensurePromotions();
  const row = await queryOne<{ id: string; store_id: string }>(
    `UPDATE promotions SET
       status = CASE WHEN kind = 'home_banner' THEN 'in_review' ELSE 'scheduled' END,
       paid_at = NOW(), payment_reference = $2,
       starts_at = GREATEST(starts_at, NOW()),
       ends_at = CASE WHEN starts_at < NOW() THEN NOW() + (ends_at - starts_at) ELSE ends_at END
     WHERE id = $1 AND status IN ('pending_payment', 'cancelled') RETURNING id, store_id`,
    [id, reference],
  );
  if (row) await clearPromoCache();
  return !!row;
}

export async function cancelUnpaid(id: string, storeId: string): Promise<boolean> {
  await ensurePromotions();
  const row = await queryOne("UPDATE promotions SET status = 'cancelled' WHERE id = $1 AND store_id = $2 AND status = 'pending_payment' RETURNING id", [id, storeId]);
  return !!row;
}

export interface PromotionWithStats extends Promotion {
  views: number;
  clicks: number;
  store_name?: string;
  store_slug?: string;
  owner_email?: string | null;
}

export async function storePromotions(storeId: string): Promise<PromotionWithStats[]> {
  await ensurePromotions();
  return query<PromotionWithStats>(
    `SELECT p.id, p.store_id, p.kind, p.product_ids, p.banner, p.target_state, p.days, p.starts_at, p.ends_at, p.amount::float AS amount,
            p.list_amount::float AS list_amount, p.status, p.review_note, p.created_at, p.paid_at,
            COALESCE(SUM(d.views), 0)::int AS views, COALESCE(SUM(d.clicks), 0)::int AS clicks
       FROM promotions p LEFT JOIN promotion_daily d ON d.promotion_id = p.id
      WHERE p.store_id = $1 AND NOT (p.status = 'cancelled' AND p.paid_at IS NULL AND p.created_at < NOW() - INTERVAL '7 days')
      GROUP BY p.id ORDER BY p.created_at DESC LIMIT 100`,
    [storeId],
  );
}

/** For admins: banners waiting for review, and everything paid recently. */
export async function adminPromotions(): Promise<{ review: PromotionWithStats[]; recent: PromotionWithStats[] }> {
  await ensurePromotions();
  const rows = await query<PromotionWithStats>(
    `SELECT p.id, p.store_id, p.kind, p.product_ids, p.banner, p.target_state, p.days, p.starts_at, p.ends_at, p.amount::float AS amount,
            p.list_amount::float AS list_amount, p.status, p.review_note, p.created_at, p.paid_at,
            s.name AS store_name, s.slug AS store_slug, COALESCE(s.owner_email, s.email) AS owner_email,
            COALESCE((SELECT SUM(views) FROM promotion_daily d WHERE d.promotion_id = p.id), 0)::int AS views,
            COALESCE((SELECT SUM(clicks) FROM promotion_daily d WHERE d.promotion_id = p.id), 0)::int AS clicks
       FROM promotions p JOIN stores s ON s.id = p.store_id
      WHERE p.paid_at IS NOT NULL AND (p.status = 'in_review' OR p.paid_at > NOW() - INTERVAL '60 days')
      ORDER BY (p.status = 'in_review') DESC, p.paid_at DESC LIMIT 200`,
  );
  return { review: rows.filter((r) => r.status === "in_review"), recent: rows.filter((r) => r.status !== "in_review") };
}

/** Approve or turn down a banner. Turned down = refund due (done in Paystack). */
export async function reviewPromotion(id: string, approve: boolean, note: string | null, by: string) {
  await ensurePromotions();
  const row = await queryOne<{ id: string; store_id: string; amount: number; email: string | null; store_name: string; ends_at: string; starts_at: string }>(
    `UPDATE promotions p SET status = $2, review_note = $3, reviewed_by = $4, reviewed_at = NOW(),
       -- Approved late: it still gets every day it was paid for
       starts_at = CASE WHEN $2 = 'scheduled' AND p.starts_at < NOW() THEN NOW() ELSE p.starts_at END,
       ends_at = CASE WHEN $2 = 'scheduled' AND p.starts_at < NOW() THEN NOW() + (p.ends_at - p.starts_at) ELSE p.ends_at END
      FROM stores s
     WHERE p.id = $1 AND p.status = 'in_review' AND s.id = p.store_id
     RETURNING p.id, p.store_id, p.amount::float AS amount, COALESCE(s.owner_email, s.email) AS email, s.name AS store_name, p.starts_at, p.ends_at`,
    [id, approve ? "scheduled" : "rejected", note, by],
  );
  if (row) await clearPromoCache();
  return row;
}

/** An admin takes a running promotion down (e.g. a complaint). */
export async function stopPromotion(id: string, note: string, by: string) {
  await ensurePromotions();
  const row = await queryOne<{ id: string }>(
    `UPDATE promotions SET status = 'cancelled', review_note = $2, reviewed_by = $3, reviewed_at = NOW()
     WHERE id = $1 AND status IN ('scheduled', 'in_review') RETURNING id`,
    [id, note, by],
  );
  if (row) await clearPromoCache();
  return !!row;
}

/* ───────────── What shoppers see ───────────── */

export interface SponsoredProduct {
  promo_id: string;
  product_id: string;
  product_name: string;
  product_slug: string | null;
  price: number;
  compare_price: number | null;
  image_url: string | null;
  category_name: string | null;
  store_id: string;
  store_name: string;
  store_slug: string;
  store_logo: string | null;
  store_category: string | null;
}

export interface LivePromotions {
  stores: (RailStore & { promo_id: string })[];
  products: SponsoredProduct[];
  banners: (Banner & { promo_id: string })[];
}

const EMPTY: LivePromotions = { stores: [], products: [], banners: [] };

async function clearPromoCache() {
  await cacheDelPattern("mobile:promoted:*").catch(() => {});
}

function shuffle<T>(list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Running promotions for a shopper in `state` (or anywhere). Order rotates on every call. */
export async function livePromotions(state: NgState | null): Promise<LivePromotions> {
  await Promise.all([ensurePromotions(), ensureStoreLocation()]);
  const out = await getOrSet<LivePromotions>(
    `mobile:promoted:v1:${state ?? ""}`,
    async () => {
      const running = `p.status = 'scheduled' AND p.starts_at <= NOW() AND p.ends_at > NOW() AND ($1::text IS NULL OR p.target_state IS NULL OR p.target_state = $1)`;
      const [stores, products, banners] = await Promise.all([
        query<RailStore & { promo_id: string }>(
          `SELECT DISTINCT ON (s.id) p.id AS promo_id, ${storeSelect("p.is_featured DESC, p.created_at DESC")}
             FROM promotions p JOIN stores s ON s.id = p.store_id
            WHERE p.kind = 'featured_store' AND ${running} AND ${LISTABLE}
            ORDER BY s.id, p.starts_at`,
          [state],
        ),
        query<SponsoredProduct>(
          `SELECT DISTINCT ON (pp.id) p.id AS promo_id, pp.id AS product_id, pp.name AS product_name, pp.slug AS product_slug,
                  pp.price::float AS price, pp.compare_price::float AS compare_price, pp.image_url, c.name AS category_name,
                  s.id AS store_id, s.name AS store_name, s.slug AS store_slug, s.logo_url AS store_logo,
                  COALESCE(s.primary_category, 'Other') AS store_category
             FROM promotions p
             JOIN products pp ON pp.id = ANY(p.product_ids) AND pp.store_id = p.store_id
             JOIN stores s ON s.id = p.store_id AND s.is_active = true
             LEFT JOIN categories c ON c.id = pp.category_id
            WHERE p.kind = 'promoted_products' AND ${running}
              AND pp.is_active = true AND pp.stock_quantity > 0 AND pp.image_url IS NOT NULL
            ORDER BY pp.id, p.starts_at
            LIMIT 60`,
          [state],
        ),
        query<{ promo_id: string; banner: PromoBannerContent; store_slug: string }>(
          `SELECT p.id AS promo_id, p.banner, s.slug AS store_slug
             FROM promotions p JOIN stores s ON s.id = p.store_id AND s.is_active = true
            WHERE p.kind = 'home_banner' AND ${running} AND p.banner IS NOT NULL
            LIMIT 6`,
          [state],
        ),
      ]);
      return {
        stores: cleanRail(stores).map((r, i) => ({ ...r, promo_id: stores[i].promo_id })),
        products: products.map((p) => ({ ...p, image_url: mobileProductImage(p.image_url), store_logo: mobileStoreLogo(p.store_logo) })),
        banners: banners.map((b, i) => ({
          id: `promo-${b.promo_id}`,
          promo_id: b.promo_id,
          placement: "home_hero" as const,
          badge: "Sponsored",
          title: b.banner.title,
          subtitle: b.banner.subtitle,
          cta_label: b.banner.cta_label || "Visit store",
          image_url: b.banner.image_url,
          bg_color: b.banner.bg_color,
          text_tone: b.banner.text_tone,
          link_type: "store" as const,
          link_value: b.store_slug,
          sort_order: i,
          is_active: true,
          starts_at: null,
          ends_at: null,
          default_key: null,
        })),
      };
    },
    60,
  );
  const live = out ?? EMPTY;
  return { stores: shuffle(live.stores), products: shuffle(live.products), banners: shuffle(live.banners) };
}

/** Sponsored products matching every word of a search, for the top of page one. */
export function sponsoredFor(q: string, products: SponsoredProduct[], max = 2): SponsoredProduct[] {
  const words = q.toLowerCase().split(/\s+/).filter((w) => w.length > 1);
  if (!words.length) return [];
  return products
    .filter((p) => {
      const hay = `${p.product_name} ${p.store_name} ${p.category_name ?? ""} ${p.store_category ?? ""}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    })
    .slice(0, max);
}

/** Views and taps from the app (each phone sends each at most once a day per promotion). */
export async function recordPromoEvents(events: { id: string; kind: "view" | "click" }[]): Promise<number> {
  if (!events.length) return 0;
  await ensurePromotions();
  const tally = new Map<string, { views: number; clicks: number }>();
  for (const e of events) {
    const t = tally.get(e.id) ?? { views: 0, clicks: 0 };
    if (e.kind === "view") t.views++;
    else t.clicks++;
    tally.set(e.id, t);
  }
  const ids = [...tally.keys()];
  const rows = await query<{ n: number }>(
    `WITH input AS (
       SELECT * FROM UNNEST($1::uuid[], $2::int[], $3::int[]) AS t(id, views, clicks)
     ), up AS (
       INSERT INTO promotion_daily (promotion_id, day, views, clicks)
       SELECT i.id, (NOW() AT TIME ZONE 'Africa/Lagos')::date, i.views, i.clicks
         FROM input i JOIN promotions p ON p.id = i.id
       ON CONFLICT (promotion_id, day) DO UPDATE
         SET views = promotion_daily.views + EXCLUDED.views, clicks = promotion_daily.clicks + EXCLUDED.clicks
       RETURNING 1
     ) SELECT COUNT(*)::int AS n FROM up`,
    [ids, ids.map((id) => tally.get(id)!.views), ids.map((id) => tally.get(id)!.clicks)],
  );
  return rows[0]?.n ?? 0;
}
