import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { queryOne } from "@/lib/db";
import { storeReelFeed } from "@/lib/reels";
import ReelFeed from "@/components/storefront/ReelFeed";
import type { Metadata } from "next";
import { getCachedStore } from "@/lib/storefront-page";
import { storeCanonicalBase } from "@/lib/seo";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const store = await getCachedStore(slug);
  if (!store) return {};
  const url = `${storeCanonicalBase(store)}/reels`;
  return { title: "Reels", description: `Watch and shop videos from ${store.name}`, alternates: { canonical: url }, openGraph: { url } };
}

export default async function StoreReelsPage({ params }: Props) {
  const { slug } = await params;

  const store = await queryOne<{ id: string; name: string }>(
    "SELECT id, name FROM stores WHERE slug = $1 AND is_active = true",
    [slug]
  );
  if (!store) notFound();

  const reels = await storeReelFeed(store.id);

  const h = await headers();
  const isSubdomain = h.get("x-is-subdomain") === "1";
  const storeBase = isSubdomain ? "" : `/store/${slug}`;

  return (
    <div className="bg-black">
      {/* Preload the first reel's video so it starts instantly */}
      {reels[0]?.video_url && <link rel="preload" as="video" href={reels[0].video_url} />}
      <ReelFeed
        initialReels={reels}
        shareBase={storeBase}
        storeSlug={slug}
      />
    </div>
  );
}
