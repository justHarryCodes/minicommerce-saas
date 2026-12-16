import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";
import { getOrSet } from "@/lib/redis";
import { mobileStoreLogo } from "@/lib/cloudinary-transform";

const CACHE_KEY = "discover:vendors";
const CACHE_TTL = 300; // 5 minutes

// ?category=… lists every store in that category (the app's "See all" page);
// without it, the top 100 across all categories.
export async function GET(req: NextRequest) {
  const category = req.nextUrl.searchParams.get("category")?.trim().slice(0, 80) || null;
  const vendors = await getOrSet(
    category ? `${CACHE_KEY}:cat:${category.toLowerCase()}` : CACHE_KEY,
    async () =>
      query<{
        store_id: string;
        store_name: string;
        store_slug: string;
        store_logo: string | null;
        category: string;
        total_views: number;
        product_count: number;
      }>(
        `SELECT
           s.id                                       AS store_id,
           s.name                                     AS store_name,
           s.slug                                     AS store_slug,
           s.logo_url                                 AS store_logo,
           COALESCE(s.primary_category, 'Other')      AS category,
           COALESCE(SUM(r.view_count), 0)::int        AS total_views,
           COUNT(DISTINCT p.id)::int                  AS product_count
         FROM stores s
         LEFT JOIN products p ON p.store_id = s.id AND p.is_active = true
         LEFT JOIN reels   r ON r.store_id = s.id AND r.is_active = true
         WHERE s.is_active = true AND s.deleted_at IS NULL
           AND ($1::text IS NULL OR COALESCE(s.primary_category, 'Other') = $1)
         GROUP BY s.id, s.name, s.slug, s.logo_url, s.primary_category
         -- Stores with nothing to buy aren't listed
         HAVING COUNT(DISTINCT p.id) > 0
         ORDER BY total_views DESC, product_count DESC, s.created_at DESC
         LIMIT ${category ? 500 : 100}`,
        [category]
      ),
    CACHE_TTL
  );

  const optimized = (vendors ?? []).map(v => ({
    ...v,
    store_logo: mobileStoreLogo(v.store_logo),
  }));
  return NextResponse.json({ vendors: optimized });
}
