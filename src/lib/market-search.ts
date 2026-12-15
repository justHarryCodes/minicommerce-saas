// Marketplace search for the Duka app: products and stores across every
// store, with filters. Every word must match the product, its store or its
// category; matches in the product name rank highest.
import { query } from "./db";
import { getOrSet } from "./redis";
import { mobileProductImage, mobileStoreLogo } from "./cloudinary-transform";
import { ensureStoreLocation } from "./store-location";
import { QUALITY_SQL, qualityReady } from "./store-quality";
import type { NgState } from "./nigeria";

export const SORTS = ["relevance", "newest", "price_asc", "price_desc", "discount"] as const;
export type SearchSort = (typeof SORTS)[number];

export interface SearchInput {
  q: string;
  category: string | null;
  min: number | null;
  max: number | null;
  deals: boolean;
  /** Only stores in (or delivering to) this state */
  state: NgState | null;
  sort: SearchSort;
  page: number;
  limit: number;
}

export interface SearchResult {
  products: {
    product_id: string; product_name: string; product_slug: string | null; price: number; compare_price: number | null;
    image_url: string | null; category_name: string | null; store_id: string; store_name: string; store_slug: string;
    store_logo: string | null; store_category: string | null;
  }[];
  stores: { store_id: string; store_name: string; store_slug: string; store_logo: string | null; category: string; place: string | null; product_count: number }[];
  /** Products matching, for "120 results" */
  total: number;
  hasMore: boolean;
}

/** Escape LIKE wildcards in user input */
const like = (w: string) => `%${w.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;

export async function marketSearch(input: SearchInput): Promise<SearchResult> {
  await Promise.all([ensureStoreLocation(), qualityReady()]);
  const words = input.q.toLowerCase().split(/\s+/).map((w) => w.trim()).filter((w) => w.length > 0).slice(0, 6);
  const key = `mobile:search:v2:${JSON.stringify({ ...input, q: words.join(" ") })}`;

  const out = await getOrSet(
    key,
    async () => {
      const vals: unknown[] = [];
      const p = (v: unknown) => {
        vals.push(v);
        return `$${vals.length}`;
      };
      const where = ["p.is_active = true", "s.is_active = true", "p.stock_quantity > 0"];
      for (const w of words) {
        const ph = p(like(w));
        where.push(`(p.name ILIKE ${ph} OR s.name ILIKE ${ph} OR COALESCE(c.name, '') ILIKE ${ph} OR COALESCE(s.primary_category, '') ILIKE ${ph} OR COALESCE(p.description, '') ILIKE ${ph})`);
      }
      if (input.category) where.push(`COALESCE(s.primary_category, 'Other') = ${p(input.category)}`);
      if (input.min != null) where.push(`p.price >= ${p(input.min)}`);
      if (input.max != null) where.push(`p.price <= ${p(input.max)}`);
      if (input.deals) where.push("p.compare_price IS NOT NULL AND p.compare_price > p.price");
      if (input.state) {
        const st = p(input.state);
        where.push(`(s.location_state = ${st} OR s.delivery_reach = 'nationwide' OR (s.delivery_reach = 'states' AND ${st} = ANY(s.delivery_states)))`);
      }

      // Relevance: whole query at the start of the name, then in the name, then each word in the name
      const full = words.join(" ");
      const score = words.length
        ? `(CASE WHEN p.name ILIKE ${p(`${full.replace(/[\\%_]/g, (m) => `\\${m}`)}%`)} THEN 6 WHEN p.name ILIKE ${p(like(full))} THEN 4 ELSE 0 END
            + ${words.map((w) => `CASE WHEN p.name ILIKE ${p(like(w))} THEN 1 ELSE 0 END`).join(" + ")})`
        : "0";
      const order: Record<SearchSort, string> = {
        // Equally good matches: the better store first
        relevance: `${score} DESC, ${QUALITY_SQL} DESC, p.is_featured DESC, p.created_at DESC`,
        newest: "p.created_at DESC",
        price_asc: "p.price ASC, p.created_at DESC",
        price_desc: "p.price DESC, p.created_at DESC",
        discount: "CASE WHEN p.compare_price > p.price THEN (p.compare_price - p.price) / p.compare_price ELSE 0 END DESC, p.created_at DESC",
      };
      const whereSql = where.join(" AND ");
      const from = "FROM products p JOIN stores s ON s.id = p.store_id LEFT JOIN categories c ON c.id = p.category_id LEFT JOIN store_quality sq ON sq.store_id = s.id";
      const limit = input.limit;
      const offset = (input.page - 1) * limit;

      const [rows, total] = await Promise.all([
        query<SearchResult["products"][number]>(
          `SELECT p.id AS product_id, p.name AS product_name, p.slug AS product_slug, p.price::float AS price,
                  p.compare_price::float AS compare_price, p.image_url, c.name AS category_name,
                  s.id AS store_id, s.name AS store_name, s.slug AS store_slug, s.logo_url AS store_logo,
                  COALESCE(s.primary_category, 'Other') AS store_category
             ${from} WHERE ${whereSql}
            ORDER BY ${order[input.sort]}
            LIMIT ${limit + 1} OFFSET ${offset}`,
          vals,
        ),
        query<{ n: number }>(`SELECT COUNT(*)::int AS n ${from} WHERE ${whereSql}`, vals),
      ]);

      // Stores: on the first page only, when there's a query
      let stores: SearchResult["stores"] = [];
      if (input.page === 1 && words.length) {
        const sv: unknown[] = [];
        const sp = (v: unknown) => {
          sv.push(v);
          return `$${sv.length}`;
        };
        const sw = ["s.is_active = true", "EXISTS (SELECT 1 FROM products p WHERE p.store_id = s.id AND p.is_active = true)"];
        for (const w of words) {
          const ph = sp(like(w));
          sw.push(`(s.name ILIKE ${ph} OR COALESCE(s.primary_category, '') ILIKE ${ph} OR COALESCE(s.location_area, '') ILIKE ${ph})`);
        }
        if (input.category) sw.push(`COALESCE(s.primary_category, 'Other') = ${sp(input.category)}`);
        if (input.state) {
          const st = sp(input.state);
          sw.push(`(s.location_state = ${st} OR s.delivery_reach = 'nationwide' OR (s.delivery_reach = 'states' AND ${st} = ANY(s.delivery_states)))`);
        }
        stores = await query<SearchResult["stores"][number]>(
          `SELECT s.id AS store_id, s.name AS store_name, s.slug AS store_slug, s.logo_url AS store_logo,
                  COALESCE(s.primary_category, 'Other') AS category,
                  NULLIF(CONCAT_WS(', ', NULLIF(TRIM(s.location_area), ''), CASE WHEN s.location_state = 'FCT' THEN 'Abuja' ELSE s.location_state END), '') AS place,
                  (SELECT COUNT(*)::int FROM products p WHERE p.store_id = s.id AND p.is_active = true) AS product_count
             FROM stores s LEFT JOIN store_quality sq ON sq.store_id = s.id WHERE ${sw.join(" AND ")}
            ORDER BY CASE WHEN s.name ILIKE ${sp(like(full))} THEN 0 ELSE 1 END, ${QUALITY_SQL} DESC, product_count DESC
            LIMIT 10`,
          sv,
        );
      }

      return {
        products: rows.slice(0, limit).map((r) => ({ ...r, image_url: mobileProductImage(r.image_url), store_logo: mobileStoreLogo(r.store_logo) })),
        stores: stores.map((s) => ({ ...s, store_logo: mobileStoreLogo(s.store_logo) })),
        total: total[0]?.n ?? 0,
        hasMore: rows.length > limit,
      };
    },
    60,
  );
  return out ?? { products: [], stores: [], total: 0, hasMore: false };
}
