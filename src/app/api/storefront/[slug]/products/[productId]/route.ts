import { NextRequest, NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { getCachedStore } from "@/lib/storefront-page";
import { storeCached } from "@/lib/store-cache";

export const dynamic = "force-dynamic";

// GET /api/storefront/<store slug>/products/<product id>
// What a shopper needs to buy straight from a reel: photos, price,
// description and sizes (with stock). Cached per store version, so an edit
// shows on the next look.
export interface ReelProductDetail {
  id: string;
  slug: string | null;
  name: string;
  price: number;
  compare_price: number | null;
  description: string | null;
  images: string[];
  stock_quantity: number;
  has_sizes: boolean;
  sizes: { label: string; stock_quantity: number; price: number | null; image_url: string | null }[];
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ slug: string; productId: string }> }) {
  const { slug, productId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(productId)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const store = await getCachedStore(slug);
  if (!store) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const detail = await storeCached<ReelProductDetail | null>(store.id, `reel-product:${productId}`, async () => {
    const p = await queryOne<{ id: string; slug: string | null; name: string; price: string; compare_price: string | null; description: string | null; image_url: string | null; images: string[] | null; stock_quantity: number; has_sizes: boolean | null }>(
      `SELECT id, slug, name, price, compare_price, description, image_url, images, stock_quantity, has_sizes
         FROM products WHERE id = $1 AND store_id = $2 AND is_active = true`,
      [productId, store.id],
    );
    if (!p) return null;
    const sizes = p.has_sizes
      ? await query<{ label: string; stock_quantity: number; price: string | null; image_url: string | null }>(
          "SELECT label, stock_quantity, price, image_url FROM product_sizes WHERE product_id = $1 ORDER BY sort_order, created_at",
          [p.id],
        )
      : [];
    const images = [p.image_url, ...(p.images ?? [])].filter((u, i, a): u is string => !!u && a.indexOf(u) === i).slice(0, 8);
    return {
      id: p.id,
      slug: p.slug,
      name: p.name,
      price: Number(p.price),
      compare_price: p.compare_price != null ? Number(p.compare_price) : null,
      // Plain text, trimmed: the sheet shows a short description
      description: p.description ? p.description.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 600) : null,
      images,
      stock_quantity: Number(p.stock_quantity ?? 0),
      has_sizes: !!p.has_sizes && sizes.length > 0,
      sizes: sizes.map((s) => ({ label: s.label, stock_quantity: Number(s.stock_quantity), price: s.price != null ? Number(s.price) : null, image_url: s.image_url })),
    };
  });

  if (!detail) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(detail, { headers: { "Cache-Control": "public, max-age=30, stale-while-revalidate=120" } });
}
