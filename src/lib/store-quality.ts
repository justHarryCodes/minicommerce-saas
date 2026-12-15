// How good a store is for shoppers, 0–100: the discovery engine ranks Home,
// Nearby and search with it so shoppers see good stores first. Recomputed for
// every store by the scheduled jobs (at most every 6 hours) and kept in
// store_quality; ranking queries LEFT JOIN it, so a missing row just counts
// as average.
//
//   Catalogue  30  photos, descriptions, range of products, logo
//   Trust      30  verified, reliable delivery, top seller, time on Duka, review rating
//   Interest   25  what shoppers do after seeing the store in the app, and orders
//   Fresh      10  products added recently
//   New store  +8  for its first 30 days, so new stores get seen
//   Plan perk  +6  plans with "Priority in the Duka app" (discovery_boost)
//   Penalty   -15  when many recent orders are cancelled
import { query, queryOne } from "./db";
import { ensureDiscoveryTable } from "./discovery-stats";
import { ensureTrust, TRUST_RULES } from "./store-trust";

/** Score for stores without a row yet (new since the last run) */
export const DEFAULT_QUALITY = 40;
const REFRESH_HOURS = 6;

/* Keep in step with migrations/store_quality.sql */
const STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS store_quality (
     store_id UUID PRIMARY KEY REFERENCES stores(id) ON DELETE CASCADE,
     score REAL NOT NULL,
     parts JSONB NOT NULL DEFAULT '{}',
     computed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
   )`,
];

let ready: Promise<void> | null = null;
export function ensureQuality(): Promise<void> {
  ready ??= (async () => {
    for (const s of STATEMENTS) await query(s);
  })().catch((e) => {
    ready = null;
    throw e;
  });
  return ready;
}

/** Recompute every active store's score if the last run is older than 6 hours. */
export async function refreshStoreQuality(force = false): Promise<{ stores: number; skipped?: string }> {
  await Promise.all([ensureQuality(), ensureDiscoveryTable(), ensureTrust()]);
  if (!force) {
    const last = await queryOne<{ at: string | null }>("SELECT MAX(computed_at) AS at FROM store_quality");
    if (last?.at && Date.now() - new Date(last.at).getTime() < REFRESH_HOURS * 3600_000) return { stores: 0, skipped: "fresh" };
  }
  const R = TRUST_RULES;
  const hasReviews = (await queryOne<{ ok: boolean }>("SELECT to_regclass('public.reviews') IS NOT NULL AS ok"))?.ok;
  const reviewsCte = hasReviews
    ? "SELECT store_id, AVG(rating) AS avg, COUNT(*) AS n FROM reviews WHERE is_approved = true GROUP BY store_id"
    : "SELECT NULL::uuid AS store_id, 0::float AS avg, 0 AS n WHERE false";
  const rows = await query<{ n: number }>(
    `WITH cat AS (
       SELECT s.id AS store_id,
              COUNT(p.id) FILTER (WHERE p.is_active AND p.stock_quantity > 0) AS live,
              COUNT(p.id) FILTER (WHERE p.is_active AND p.stock_quantity > 0 AND p.image_url IS NOT NULL) AS with_photo,
              COUNT(p.id) FILTER (WHERE p.is_active AND p.stock_quantity > 0 AND LENGTH(COALESCE(p.description, '')) >= 40) AS with_desc,
              MAX(p.created_at) FILTER (WHERE p.is_active) AS last_added,
              (s.logo_url IS NOT NULL) AS has_logo,
              s.verified_at IS NOT NULL AS verified,
              s.created_at,
              EXISTS (SELECT 1 FROM plans pl
                       WHERE pl.id = s.current_plan_id AND s.plan_expires_at > NOW() AND pl.is_active AND pl.price_monthly > 0
                         AND (pl.features IS NULL OR 'discovery_boost' = ANY(pl.features))) AS perk
         FROM stores s LEFT JOIN products p ON p.store_id = s.id
        WHERE s.is_active = true
        GROUP BY s.id
     ), ord AS (
       SELECT store_id,
              COUNT(*) FILTER (WHERE order_status = 'delivered') AS delivered,
              COUNT(*) FILTER (WHERE created_at > NOW() - INTERVAL '${R.reliableWindowDays} days' AND order_status IN ('delivered', 'cancelled')) AS done,
              COUNT(*) FILTER (WHERE created_at > NOW() - INTERVAL '${R.reliableWindowDays} days' AND order_status = 'cancelled') AS cancelled,
              COUNT(*) FILTER (WHERE created_at > NOW() - INTERVAL '30 days' AND order_status <> 'cancelled') AS orders30
         FROM orders GROUP BY store_id
     ), rev AS (
       ${reviewsCte}
     ), act AS (
       SELECT store_id,
              SUM(count) FILTER (WHERE kind = 'impression') AS seen,
              SUM(count) FILTER (WHERE kind = 'store_open') AS opens,
              SUM(count) FILTER (WHERE kind = 'product_view') AS views,
              SUM(count) FILTER (WHERE kind IN ('add_to_cart', 'save')) AS wants,
              SUM(count) FILTER (WHERE kind = 'checkout') AS checkouts
         FROM discovery_daily WHERE day > CURRENT_DATE - 30 GROUP BY store_id
     ), parts AS (
       SELECT c.store_id,
              -- Catalogue (30)
              (CASE WHEN c.live > 0 THEN 10.0 * c.with_photo / c.live ELSE 0 END
               + CASE WHEN c.live > 0 THEN 5.0 * c.with_desc / c.live ELSE 0 END
               + LEAST(10, 10 * LN(1 + c.live) / LN(21))
               + CASE WHEN c.has_logo THEN 5 ELSE 0 END) AS catalogue,
              -- Trust (25)
              (CASE WHEN c.verified THEN 10 ELSE 0 END
               + CASE WHEN COALESCE(o.done, 0) >= ${R.reliableMinOrders} AND o.cancelled::float / NULLIF(o.done, 0) <= ${R.reliableMaxCancelRate} THEN 8 ELSE 0 END
               + CASE WHEN COALESCE(o.delivered, 0) >= ${R.topSellerDelivered} THEN 5 ELSE LEAST(4, COALESCE(o.delivered, 0) / 10.0) END
               + CASE WHEN c.created_at < NOW() - INTERVAL '${R.establishedDays} days' THEN 2 ELSE 0 END
               -- 3 stars or less: nothing; 5 stars: 5 points (needs ${R.ratingMinReviews}+ approved reviews)
               + CASE WHEN COALESCE(rv.n, 0) >= ${R.ratingMinReviews} THEN GREATEST(0, LEAST(5, (rv.avg - 3) * 2.5)) ELSE 0 END) AS trust,
              -- Interest (25): what shoppers did after seeing it (smoothed so tiny numbers don't swing it), plus orders
              (15 * LEAST(1, (COALESCE(a.opens, 0) + 0.5 * COALESCE(a.views, 0) + 3 * COALESCE(a.wants, 0) + 5 * COALESCE(a.checkouts, 0)) / (COALESCE(a.seen, 0) + 30) / 0.6)
               + LEAST(10, COALESCE(o.orders30, 0) / 2.0)) AS interest,
              -- Fresh (10)
              (CASE WHEN c.last_added > NOW() - INTERVAL '14 days' THEN 10
                    WHEN c.last_added > NOW() - INTERVAL '30 days' THEN 6
                    WHEN c.last_added > NOW() - INTERVAL '90 days' THEN 3 ELSE 0 END) AS fresh,
              (CASE WHEN c.created_at > NOW() - INTERVAL '30 days' THEN 8 ELSE 0 END) AS newbie,
              (CASE WHEN c.perk THEN 6 ELSE 0 END) AS perk,
              (CASE WHEN COALESCE(o.done, 0) >= 5 AND o.cancelled::float / NULLIF(o.done, 0) > 0.2 THEN -15 ELSE 0 END) AS penalty
         FROM cat c LEFT JOIN ord o ON o.store_id = c.store_id LEFT JOIN act a ON a.store_id = c.store_id LEFT JOIN rev rv ON rv.store_id = c.store_id
     ), up AS (
       INSERT INTO store_quality (store_id, score, parts, computed_at)
       SELECT store_id,
              GREATEST(0, LEAST(100, catalogue + trust + interest + fresh + newbie + perk + penalty)),
              jsonb_build_object('catalogue', ROUND(catalogue::numeric, 1), 'trust', ROUND(trust::numeric, 1), 'interest', ROUND(interest::numeric, 1),
                                 'fresh', fresh, 'new', newbie, 'plan', perk, 'penalty', penalty),
              NOW()
         FROM parts
       ON CONFLICT (store_id) DO UPDATE SET score = EXCLUDED.score, parts = EXCLUDED.parts, computed_at = EXCLUDED.computed_at
       RETURNING 1
     )
     SELECT COUNT(*)::int AS n FROM up`,
  );
  return { stores: rows[0]?.n ?? 0 };
}

/** For ranking queries: `LEFT JOIN store_quality sq ON sq.store_id = s.id` then use this */
export const QUALITY_SQL = `COALESCE(sq.score, ${DEFAULT_QUALITY})`;

/** Make sure scores exist before a ranking query (first run after deploy). Never throws. */
let firstRun: Promise<unknown> | null = null;
export async function qualityReady(): Promise<void> {
  try {
    await ensureQuality();
    firstRun ??= queryOne<{ n: number }>("SELECT COUNT(*)::int AS n FROM store_quality").then((r) => (r?.n ? null : refreshStoreQuality(true)));
    await firstRun;
  } catch (e) {
    firstRun = null;
    console.warn("[store-quality] not ready", e);
  }
}
