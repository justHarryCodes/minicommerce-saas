// Where a store is and how far it delivers, for "Vendors near me" in the
// Duka mobile app. Shoppers only ever see the area and a rounded distance:
// the store's pin stays on the server (many vendors sell from home).
import { query, queryOne } from "./db";
import { getOrSet } from "./redis";
import { findStateIn, normalizeState, type NgState } from "./nigeria";
import { QUALITY_SQL, qualityReady } from "./store-quality";

export type DeliveryReach = "area" | "state" | "states" | "nationwide";

export interface StoreLocation {
  state: NgState | null;
  area: string | null;
  lat: number | null;
  lng: number | null;
  reach: DeliveryReach;
  /** Other states delivered to, when reach is "states" */
  states: NgState[];
  /** "vendor" once the vendor confirmed it, "guess" when filled in from their orders */
  source: "vendor" | "guess" | null;
}

/* The app adds these on first use (builds don't run migrations).
   Keep in step with migrations/store_location.sql. */
const STATEMENTS = [
  "ALTER TABLE stores ADD COLUMN IF NOT EXISTS location_state TEXT",
  "ALTER TABLE stores ADD COLUMN IF NOT EXISTS location_area TEXT",
  "ALTER TABLE stores ADD COLUMN IF NOT EXISTS location_lat DOUBLE PRECISION",
  "ALTER TABLE stores ADD COLUMN IF NOT EXISTS location_lng DOUBLE PRECISION",
  "ALTER TABLE stores ADD COLUMN IF NOT EXISTS delivery_reach TEXT NOT NULL DEFAULT 'state'",
  "ALTER TABLE stores ADD COLUMN IF NOT EXISTS delivery_states TEXT[] NOT NULL DEFAULT '{}'",
  "ALTER TABLE stores ADD COLUMN IF NOT EXISTS location_source TEXT",
  "ALTER TABLE stores ADD COLUMN IF NOT EXISTS location_updated_at TIMESTAMPTZ",
  "CREATE INDEX IF NOT EXISTS idx_stores_location_state ON stores (location_state) WHERE is_active = true",
];

let ready: Promise<void> | null = null;
export function ensureStoreLocation(): Promise<void> {
  ready ??= (async () => {
    for (const s of STATEMENTS) await query(s);
    await guessMissingLocations().catch((e) => console.warn("[store-location] guess failed", e));
  })().catch((e) => {
    ready = null;
    throw e;
  });
  return ready;
}

/**
 * First guess for stores that never set a location: the state most of their
 * orders were delivered to, else a state named in their pickup address or
 * delivery zones. Marked "guess" so the dashboard asks the vendor to confirm.
 */
async function guessMissingLocations(): Promise<void> {
  const stores = await query<{ id: string; pickup_address: string | null; delivery_zones: unknown }>(
    "SELECT id, pickup_address, delivery_zones FROM stores WHERE location_state IS NULL AND is_active = true",
  );
  if (!stores.length) return;
  const orderStates = await query<{ store_id: string; delivery_state: string; n: number }>(
    `SELECT store_id, delivery_state, COUNT(*)::int AS n FROM orders
      WHERE store_id = ANY($1::uuid[]) AND COALESCE(delivery_state, '') <> ''
      GROUP BY store_id, delivery_state`,
    [stores.map((s) => s.id)],
  );
  for (const s of stores) {
    const tally = new Map<NgState, number>();
    for (const o of orderStates) {
      if (o.store_id !== s.id) continue;
      const st = normalizeState(o.delivery_state) ?? findStateIn(o.delivery_state);
      if (st) tally.set(st, (tally.get(st) ?? 0) + o.n);
    }
    const fromOrders = [...tally.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    const guess = fromOrders ?? findStateIn(s.pickup_address) ?? findStateIn(JSON.stringify(s.delivery_zones ?? ""));
    if (guess) {
      await query("UPDATE stores SET location_state = $2, location_source = 'guess' WHERE id = $1 AND location_state IS NULL", [s.id, guess]);
    }
  }
}

export async function getStoreLocation(storeId: string): Promise<StoreLocation> {
  await ensureStoreLocation();
  const r = await queryOne<{
    location_state: string | null; location_area: string | null; location_lat: number | null; location_lng: number | null;
    delivery_reach: string | null; delivery_states: string[] | null; location_source: string | null;
  }>("SELECT location_state, location_area, location_lat, location_lng, delivery_reach, delivery_states, location_source FROM stores WHERE id = $1", [storeId]);
  return {
    state: normalizeState(r?.location_state),
    area: r?.location_area ?? null,
    lat: r?.location_lat ?? null,
    lng: r?.location_lng ?? null,
    reach: (["area", "state", "states", "nationwide"].includes(r?.delivery_reach ?? "") ? r!.delivery_reach : "state") as DeliveryReach,
    states: (r?.delivery_states ?? []).map((x) => normalizeState(x)).filter((x): x is NgState => !!x),
    source: r?.location_source === "vendor" || r?.location_source === "guess" ? r.location_source : null,
  };
}

export async function saveStoreLocation(storeId: string, loc: Omit<StoreLocation, "source">): Promise<void> {
  await ensureStoreLocation();
  await query(
    `UPDATE stores SET location_state = $2, location_area = $3, location_lat = $4, location_lng = $5, delivery_reach = $6,
       delivery_states = $7::text[], location_source = 'vendor', location_updated_at = NOW() WHERE id = $1`,
    [storeId, loc.state, loc.area, loc.lat, loc.lng, loc.reach, loc.reach === "states" ? loc.states : []],
  );
}

export interface NearbyStore {
  store_id: string;
  store_name: string;
  store_slug: string;
  store_logo: string | null;
  category: string | null;
  area: string | null;
  state: string | null;
  /** 0 your area · 1 your state · 2 delivers to your state */
  tier: 0 | 1 | 2;
  /** Rounded; null when either side has no pin */
  distance_km: number | null;
  product_count: number;
  products: { product_id: string; name: string; price: number; image_url: string | null }[];
}

/** Pins closer than this count as "your area" */
const NEAR_KM = 25;

/** Stores for a shopper's state/area (and pin), nearest first. */
export async function nearbyStores(opts: { state: NgState; area?: string | null; lat?: number | null; lng?: number | null; limit: number; offset: number }): Promise<NearbyStore[]> {
  await Promise.all([ensureStoreLocation(), qualityReady()]);
  // Round the shopper's pin to ~1 km before it reaches the query or the cache
  const lat = opts.lat != null ? Math.round(opts.lat * 100) / 100 : null;
  const lng = opts.lng != null ? Math.round(opts.lng * 100) / 100 : null;
  const area = opts.area?.trim().toLowerCase() || null;
  const key = `nearby:v2:${opts.state}:${area ?? ""}:${lat ?? ""}:${lng ?? ""}:${opts.limit}:${opts.offset}`;

  const rows = await getOrSet(
    key,
    () =>
      query<NearbyStore & { distance_raw: number | null }>(
        `WITH base AS (
           SELECT s.id, s.name, s.slug, s.logo_url, s.primary_category, s.location_area, s.location_state,
                  s.delivery_reach, s.delivery_states, ${QUALITY_SQL} AS quality,
                  CASE WHEN $3::float8 IS NOT NULL AND s.location_lat IS NOT NULL THEN
                    6371 * 2 * ASIN(LEAST(1, SQRT(
                      POWER(SIN(RADIANS(s.location_lat - $3::float8) / 2), 2) +
                      COS(RADIANS($3::float8)) * COS(RADIANS(s.location_lat)) * POWER(SIN(RADIANS(s.location_lng - $4::float8) / 2), 2))))
                  END AS distance_raw
           FROM stores s
           LEFT JOIN store_quality sq ON sq.store_id = s.id
           WHERE s.is_active = true AND s.location_state IS NOT NULL
         ), ranked AS (
           SELECT b.*,
             CASE
               WHEN b.distance_raw IS NOT NULL AND b.distance_raw <= ${NEAR_KM} THEN 0
               WHEN b.location_state = $1 AND $2::text IS NOT NULL AND LOWER(TRIM(b.location_area)) = $2 THEN 0
               WHEN b.location_state = $1 THEN 1
               WHEN b.delivery_reach = 'nationwide' OR (b.delivery_reach = 'states' AND $1 = ANY(b.delivery_states)) THEN 2
             END AS tier
           FROM base b
         )
         SELECT r.id AS store_id, r.name AS store_name, r.slug AS store_slug, r.logo_url AS store_logo,
                COALESCE(r.primary_category, 'Other') AS category, r.location_area AS area, r.location_state AS state,
                r.tier, r.distance_raw,
                (SELECT COUNT(*)::int FROM products p WHERE p.store_id = r.id AND p.is_active = true) AS product_count,
                COALESCE((SELECT json_agg(x) FROM (
                  SELECT p.id AS product_id, p.name, p.price::float AS price, p.image_url
                  FROM products p WHERE p.store_id = r.id AND p.is_active = true AND p.image_url IS NOT NULL
                  ORDER BY p.is_featured DESC, p.created_at DESC LIMIT 3) x), '[]') AS products
         FROM ranked r
         WHERE r.tier IS NOT NULL
           AND EXISTS (SELECT 1 FROM products p WHERE p.store_id = r.id AND p.is_active = true)
         ORDER BY r.tier, FLOOR(r.distance_raw / 5) NULLS LAST, r.quality DESC, product_count DESC
         LIMIT $5 OFFSET $6`,
        [opts.state, area, lat, lng, opts.limit, opts.offset],
      ),
    120,
  );

  return (rows ?? []).map(({ distance_raw, ...r }) => ({
    ...r,
    tier: Number(r.tier) as 0 | 1 | 2,
    // Rounded so a store's exact spot can't be worked out from many lookups
    distance_km: distance_raw == null ? null : distance_raw < 1 ? 1 : distance_raw < 10 ? Math.round(distance_raw) : Math.round(distance_raw / 5) * 5,
  }));
}
