import { Suspense } from "react";
import { query } from "@/lib/db";
import { getTrendingReels, dedupeReelsByStore } from "@/lib/reels";
import DiscoverClient from "./DiscoverClient";

interface DiscoverPageProps {
  searchParams: Promise<{ category?: string; q?: string }>;
}

export const metadata = {
  title: "Discover Nigerian vendors and products",
  alternates: { canonical: "/discover" },
  description: "Shop from Nigerian businesses on Duka Nigeria: fashion, electronics, food and more, with secure checkout.",
};

export default async function DiscoverPage({ searchParams }: DiscoverPageProps) {
  const { category, q } = await searchParams;

  const params: unknown[] = [];
  // Only stores with something to buy: an empty store is a dead end for shoppers
  const LISTED = "is_active = true AND deleted_at IS NULL AND EXISTS (SELECT 1 FROM products p WHERE p.store_id = stores.id AND p.is_active = true)";
  let whereClause = `WHERE ${LISTED}`;

  if (category && category !== "all") {
    params.push(category);
    whereClause += ` AND primary_category = $${params.length}`;
  }

  const [stores, categoryCounts, trendingReels] = await Promise.all([
    query<{
      id: string;
      name: string;
      slug: string;
      description: string | null;
      logo_url: string | null;
      primary_category: string | null;
      created_at: string;
    }>(
      `SELECT id, name, slug, description, logo_url, primary_category, created_at
       FROM stores ${whereClause}
       ORDER BY created_at DESC`,
      params
    ),
    query<{ primary_category: string; count: string }>(
      `SELECT primary_category, COUNT(*) as count
       FROM stores
       WHERE ${LISTED} AND primary_category IS NOT NULL
       GROUP BY primary_category
       ORDER BY count DESC`,
      []
    ),
    getTrendingReels(),
  ]);

  const totalCount = categoryCounts.reduce((sum, c) => sum + parseInt(c.count), 0);
  const reels = dedupeReelsByStore(trendingReels);

  return (
    <Suspense>
      <DiscoverClient
        stores={stores}
        categoryCounts={categoryCounts}
        activeCategory={category ?? "all"}
        initialSearch={q ?? ""}
        totalCount={totalCount}
        reels={reels}
      />
    </Suspense>
  );
}
