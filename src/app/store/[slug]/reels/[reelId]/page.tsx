import { cache } from "react";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { queryOne } from "@/lib/db";
import ReelFeed from "@/components/storefront/ReelFeed";
import { storeReelFeed } from "@/lib/reels";
import type { Metadata } from "next";
import type { Reel } from "@/types";
import { getCachedStore } from "@/lib/storefront-page";
import { storeCanonicalBase } from "@/lib/seo";

interface Props {
  params: Promise<{ slug: string; reelId: string }>;
}

interface ReelPageData {
  id: string;
  name: string;
  logo_url: string | null;
  slug: string;
  reel: Reel;
}

// One query (store + reel + products), cached per request so
// generateMetadata and the page share the same result (was 4 queries, now 1).
const getReelPage = cache(
  async (slug: string, reelId: string): Promise<ReelPageData | null> => {
    return queryOne<ReelPageData>(
      `SELECT s.id, s.name, s.logo_url, s.slug,
       to_jsonb(r) || jsonb_build_object(
         'products',
         COALESCE((
           SELECT jsonb_agg(
             jsonb_build_object(
               'product_id', p.id, 'name', p.name, 'price', p.price,
               'image_url', p.image_url, 'slug', p.slug,
               'stock_quantity', p.stock_quantity, 'has_sizes', p.has_sizes
             ) ORDER BY rp.sort_order
           )
           FROM reel_products rp
           JOIN products p ON p.id = rp.product_id
           WHERE rp.reel_id = r.id
         ), '[]'::jsonb)
       ) AS reel
     FROM stores s
     JOIN reels r ON r.store_id = s.id AND r.id = $2 AND r.is_active = true
     WHERE s.slug = $1 AND s.is_active = true`,
      [slug, reelId],
    );
  },
);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, reelId } = await params;
  const data = await getReelPage(slug, reelId);
  if (!data) return {};

  const { reel, name } = data;
  const title = reel.title ?? `Reel by ${name}`;
  const description =
    reel.description ?? `Watch and shop this reel from ${name}`;
  const images = reel.thumbnail_url ? [reel.thumbnail_url] : [];
  const store = await getCachedStore(slug);
  const url = store ? `${storeCanonicalBase(store)}/reels/${reelId}` : undefined;

  return {
    title,
    description,
    ...(url ? { alternates: { canonical: url } } : {}),
    openGraph: {
      ...(url ? { url } : {}),
      title,
      description,
      images,
      type: "video.other",
      videos: [{ url: reel.video_url }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images,
    },
  };
}

// A shared reel opens the full-screen reel feed at that reel, with the
// store's other reels after it (swipe up), like opening a reel on Instagram.
export default async function ReelSharePage({ params }: Props) {
  const { slug, reelId } = await params;

  const data = await getReelPage(slug, reelId);
  if (!data) notFound();

  const h = await headers();
  const isSubdomain = h.get("x-is-subdomain") === "1";
  const storeBase = isSubdomain ? "" : `/store/${slug}`;

  const rest = (await storeReelFeed(data.id).catch(() => [] as Reel[])).filter((r) => r.id !== reelId);
  const reels = [data.reel, ...rest];

  return (
    <div className="bg-black">
      {data.reel.video_url && <link rel="preload" as="video" href={data.reel.video_url} />}
      <ReelFeed initialReels={reels} shareBase={storeBase} storeSlug={slug} />
    </div>
  );
}
