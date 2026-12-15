// Store rails for the Duka app's store-first Home: trending stores, stores
// new on Duka, and stores that just added products. Stores in the shopper's
// state are lifted, never filtered: a nationwide marketplace stays nationwide.
import { query } from "./db";
import { getOrSet } from "./redis";
import { mobileProductImage, mobileStoreLogo } from "./cloudinary-transform";
import { ensureDiscoveryTable } from "./discovery-stats";
import { ensureStoreLocation } from "./store-location";
import { ensureTrust } from "./store-trust";
import { QUALITY_SQL, qualityReady } from "./store-quality";
import type { NgState } from "./nigeria";

export interface RailProduct {
  product_id: string;
  name: string;
  price: number;
  compare_price: number | null;
  image_url: string | null;
}

export interface RailStore {
  store_id: string;
  store_name: string;
  store_slug: string;
  store_logo: string | null;
  category: string;
  /** Area or state, when the vendor set one */
  place: string | null;
  product_count: number;
  /** Products added in the last 7 days */
  new_count: number;
  products: RailProduct[];
}

export interface HomeStores {
  trending: RailStore[];
  fresh: RailStore[];
  newcomers: RailStore[];
}

const TZ = "Africa/Lagos";

/** Shared columns: the store card plus four products (newest first for "fresh") */
export function storeSelect(productOrder: string) {
  return `s.id AS store_id, s.name AS store_name, s.slug AS store_slug, s.logo_url AS store_logo,
    COALESCE(s.primary_category, 'Other') AS category,
    NULLIF(CONCAT_WS(', ', NULLIF(TRIM(s.location_area), ''), CASE WHEN s.location_state = 'FCT' THEN 'Abuja' ELSE s.location_state END), '') AS place,
    (SELECT COUNT(*)::int FROM products p WHERE p.store_id = s.id AND p.is_active = true) AS product_count,
    (SELECT COUNT(*)::int FROM products p WHERE p.store_id = s.id AND p.is_active = true AND p.created_at > NOW() - INTERVAL '7 days') AS new_count,
    COALESCE((SELECT json_agg(x) FROM (
      SELECT p.id AS product_id, p.name, p.price::float AS price, p.compare_price::float AS compare_price, p.image_url
        FROM products p
       WHERE p.store_id = s.id AND p.is_active = true AND p.image_url IS NOT NULL AND p.stock_quantity > 0
       ORDER BY ${productOrder} LIMIT 4) x), '[]') AS products`;
}

/** Stores worth showing: active, with at least three products in stock that have photos */
export const LISTABLE = `s.is_active = true AND (
  SELECT COUNT(*) FROM products p WHERE p.store_id = s.id AND p.is_active = true AND p.image_url IS NOT NULL AND p.stock_quantity > 0) >= 3`;

/** Rows from storeSelect() as the app expects them */
export const cleanRail = (rows: RailStore[]): RailStore[] =>
  rows.map((r) => ({
    store_id: r.store_id,
    store_name: r.store_name,
    store_slug: r.store_slug,
    store_logo: mobileStoreLogo(r.store_logo),
    category: r.category,
    place: r.place,
    product_count: Number(r.product_count),
    new_count: Number(r.new_count),
    products: (r.products ?? []).map((p) => ({ ...p, image_url: mobileProductImage(p.image_url) })),
  }));

export async function homeStores(state: NgState | null): Promise<HomeStores> {
  await Promise.all([ensureStoreLocation(), ensureDiscoveryTable(), ensureTrust(), qualityReady()]);
  const out = await getOrSet(
    `mobile:home-stores:v3:${state ?? ""}`,
    async () => {
      const local = `CASE WHEN $1::text IS NOT NULL AND s.location_state = $1 THEN 1.5 ELSE 1 END`;
      const [trending, fresh, newcomers] = await Promise.all([
        // Last 7 days: app activity, website visits and orders; product range breaks ties
        query<RailStore>(
          `WITH act AS (
             SELECT store_id, SUM(count * CASE kind WHEN 'store_open' THEN 3 WHEN 'add_to_cart' THEN 4 WHEN 'checkout' THEN 5 WHEN 'save' THEN 2 WHEN 'product_view' THEN 1 ELSE 0 END) AS a
               FROM discovery_daily WHERE day > (NOW() AT TIME ZONE '${TZ}')::date - 7 GROUP BY store_id
           ), vis AS (
             SELECT store_id, COUNT(*) AS v FROM store_visits WHERE visited_at > CURRENT_DATE - 7 GROUP BY store_id
           ), ord AS (
             SELECT store_id, COUNT(*) AS o FROM orders WHERE created_at > NOW() - INTERVAL '7 days' AND order_status <> 'cancelled' GROUP BY store_id
           )
           SELECT ${storeSelect("p.is_featured DESC, p.created_at DESC")}
             FROM stores s
             LEFT JOIN act ON act.store_id = s.id
             LEFT JOIN vis ON vis.store_id = s.id
             LEFT JOIN ord ON ord.store_id = s.id
             LEFT JOIN store_quality sq ON sq.store_id = s.id
            WHERE ${LISTABLE}
            -- This week's buzz (log-scaled, so one viral day doesn't win outright) on top of
            -- the store's quality, which already counts verification and reliability
            ORDER BY (${QUALITY_SQL} + 12 * LN(1 + COALESCE(act.a, 0) + COALESCE(vis.v, 0) * 2 + COALESCE(ord.o, 0) * 10)) * ${local} DESC, s.created_at DESC
            LIMIT 12`,
          [state],
        ),
        // Added products this week, most recent first
        query<RailStore>(
          `SELECT * FROM (
             SELECT ${storeSelect("p.created_at DESC")},
                    (SELECT MAX(p.created_at) FROM products p WHERE p.store_id = s.id AND p.is_active = true) AS last_added,
                    ${local} AS boost, ${QUALITY_SQL} AS quality
               FROM stores s LEFT JOIN store_quality sq ON sq.store_id = s.id WHERE ${LISTABLE}
           ) t
           WHERE t.new_count > 0
           ORDER BY t.boost DESC, t.quality DESC, t.last_added DESC
           LIMIT 6`,
          [state],
        ),
        // Opened in the last 60 days
        query<RailStore>(
          `SELECT ${storeSelect("p.is_featured DESC, p.created_at DESC")}
             FROM stores s
             LEFT JOIN store_quality sq ON sq.store_id = s.id
            WHERE ${LISTABLE} AND s.created_at > NOW() - INTERVAL '60 days'
            ORDER BY ${local} DESC, ${QUALITY_SQL} DESC, s.created_at DESC
            LIMIT 12`,
          [state],
        ),
      ]);

      // Each store once on the page: trending wins, then fresh drops
      const t = cleanRail(trending);
      const seen = new Set(t.slice(0, 8).map((s) => s.store_id));
      const f = cleanRail(fresh).filter((s) => !seen.has(s.store_id)).slice(0, 4);
      f.forEach((s) => seen.add(s.store_id));
      const n = cleanRail(newcomers).filter((s) => !seen.has(s.store_id));
      return { trending: t, fresh: f, newcomers: n };
    },
    300,
  );
  return out ?? { trending: [], fresh: [], newcomers: [] };
}
