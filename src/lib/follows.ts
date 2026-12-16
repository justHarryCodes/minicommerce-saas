// Shoppers following stores in the Duka app. No account: a follow belongs to
// the app's random install id, the list itself lives on the phone, and the
// server keeps it to count followers and build the "Following" feed.
import { query, queryOne } from "./db";
import { mobileProductImage, mobileStoreLogo } from "./cloudinary-transform";

/* Keep in step with migrations/store_follows.sql */
const STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS store_follows (
     store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
     device_id TEXT NOT NULL,
     created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
     PRIMARY KEY (store_id, device_id)
   )`,
  "CREATE INDEX IF NOT EXISTS idx_store_follows_device ON store_follows (device_id)",
  // Unfollow keeps the row, so follow/unfollow spam can't re-count as "new followers"
  "ALTER TABLE store_follows ADD COLUMN IF NOT EXISTS unfollowed_at TIMESTAMPTZ",
];

/** Rows that count as following right now */
const ACTIVE = "unfollowed_at IS NULL";

let ready: Promise<void> | null = null;
export function ensureFollows(): Promise<void> {
  ready ??= (async () => {
    for (const s of STATEMENTS) await query(s);
  })().catch((e) => {
    ready = null;
    throw e;
  });
  return ready;
}

export const MAX_FOLLOWS = 500;

/** Follow or unfollow; returns the store's follower count, or null for an unknown store. */
export async function setFollow(deviceId: string, slug: string, on: boolean): Promise<number | null> {
  await ensureFollows();
  const store = await queryOne<{ id: string }>("SELECT id FROM stores WHERE slug = $1 AND is_active = true", [slug]);
  if (!store) return null;
  if (on) {
    const n = await queryOne<{ n: number }>(`SELECT COUNT(*)::int AS n FROM store_follows WHERE device_id = $1 AND ${ACTIVE}`, [deviceId]);
    if ((n?.n ?? 0) < MAX_FOLLOWS) {
      // A re-follow keeps its first created_at
      await query(
        "INSERT INTO store_follows (store_id, device_id) VALUES ($1, $2) ON CONFLICT (store_id, device_id) DO UPDATE SET unfollowed_at = NULL",
        [store.id, deviceId],
      );
    }
  } else {
    await query(`UPDATE store_follows SET unfollowed_at = NOW() WHERE store_id = $1 AND device_id = $2 AND ${ACTIVE}`, [store.id, deviceId]);
  }
  return followerCount(store.id);
}

/** Make the server's list match the phone's (after a reinstall restore or offline changes). */
export async function syncFollows(deviceId: string, slugs: string[]): Promise<void> {
  await ensureFollows();
  const list = slugs.slice(0, MAX_FOLLOWS);
  await query(
    `UPDATE store_follows f SET unfollowed_at = NOW() FROM stores s
      WHERE f.store_id = s.id AND f.device_id = $1 AND f.unfollowed_at IS NULL AND NOT (s.slug = ANY($2::text[]))`,
    [deviceId, list],
  );
  if (list.length) {
    await query(
      `INSERT INTO store_follows (store_id, device_id)
       SELECT id, $1 FROM stores WHERE slug = ANY($2::text[]) AND is_active = true
       ON CONFLICT (store_id, device_id) DO UPDATE SET unfollowed_at = NULL`,
      [deviceId, list],
    );
  }
}

export async function followerCount(storeId: string): Promise<number> {
  try {
    const r = await queryOne<{ n: number }>(`SELECT COUNT(*)::int AS n FROM store_follows WHERE store_id = $1 AND ${ACTIVE}`, [storeId]);
    return r?.n ?? 0;
  } catch (e) {
    if ((e as { code?: string })?.code === "42P01") return 0;
    throw e;
  }
}

/** Followers now and new followers in the last `days` days, for the vendor's stats. */
export async function followerStats(storeId: string, days: number): Promise<{ total: number; recent: number }> {
  try {
    const r = await queryOne<{ total: number; recent: number }>(
      `SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE created_at > NOW() - ($2::int || ' days')::interval)::int AS recent
         FROM store_follows WHERE store_id = $1 AND ${ACTIVE}`,
      [storeId, days],
    );
    return { total: r?.total ?? 0, recent: r?.recent ?? 0 };
  } catch (e) {
    if ((e as { code?: string })?.code === "42P01") return { total: 0, recent: 0 };
    throw e;
  }
}

export interface FeedProduct {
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
  created_at: string;
}

/**
 * Latest products from the given stores, newest first, at most `perStore`
 * each, shaped like the Home product feed so Stories can use them directly.
 */
export async function followingFeed(slugs: string[], perStore = 6): Promise<FeedProduct[]> {
  if (!slugs.length) return [];
  const rows = await query<FeedProduct>(
    `SELECT x.* FROM stores s
     CROSS JOIN LATERAL (
       SELECT p.id AS product_id, p.name AS product_name, p.slug AS product_slug, p.price::float AS price,
              p.compare_price::float AS compare_price, p.image_url, c.name AS category_name,
              s.id AS store_id, s.name AS store_name, s.slug AS store_slug, s.logo_url AS store_logo,
              COALESCE(s.primary_category, 'Other') AS store_category, p.created_at
         FROM products p LEFT JOIN categories c ON c.id = p.category_id
        WHERE p.store_id = s.id AND p.is_active = true AND p.image_url IS NOT NULL AND p.stock_quantity > 0
        ORDER BY p.created_at DESC LIMIT $2
     ) x
     WHERE s.slug = ANY($1::text[]) AND s.is_active = true
     ORDER BY x.created_at DESC`,
    [slugs.slice(0, MAX_FOLLOWS), Math.min(Math.max(perStore, 1), 12)],
  );
  return rows.map((r) => ({ ...r, image_url: mobileProductImage(r.image_url), store_logo: mobileStoreLogo(r.store_logo) }));
}
