// POST /api/storefront/<store slug>/cart-link
// The Duka mobile marketplace keeps one cart across many stores. When the
// shopper checks out with one store, the app sends that store's lines here
// and opens the returned link: the store's normal cart-link page loads them
// into the storefront cart and continues at its usual checkout (payments,
// delivery and coupons all stay on the web). Prices and stock are re-read
// from the database when the link is opened, so nothing here is trusted.

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { query } from "@/lib/db";
import { getCachedStore } from "@/lib/storefront-page";
import { checkRateLimit } from "@/lib/rate-limit";
import { createCartLink, type ChatCartLine } from "@/lib/meta/cart-links";

export const dynamic = "force-dynamic";

const Schema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().uuid(),
        quantity: z.number().int().min(1).max(999),
        /** The size label the shopper picked (product_sizes.label) */
        size: z.string().trim().max(50).optional().nullable(),
      }),
    )
    .min(1)
    .max(50),
});

export async function POST(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const limited = await checkRateLimit(req, { key: "rl:cart-link", max: 30, window: 600 });
  if (limited) return limited;

  const { slug } = await params;
  const store = await getCachedStore(slug);
  if (!store) return NextResponse.json({ error: "Store not found" }, { status: 404 });

  const parsed = Schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Invalid cart" }, { status: 422 });
  const items = parsed.data.items;

  // Only this store's live products; size labels become product_sizes ids
  const productIds = [...new Set(items.map((i) => i.productId))];
  const [products, sizes] = await Promise.all([
    query<{ id: string }>("SELECT id FROM products WHERE store_id = $1 AND is_active = true AND id = ANY($2::uuid[])", [
      store.id,
      productIds,
    ]),
    query<{ id: string; product_id: string; label: string }>(
      "SELECT id, product_id, label FROM product_sizes WHERE product_id = ANY($1::uuid[])",
      [productIds],
    ),
  ]);
  const live = new Set(products.map((p) => p.id));
  const sizeId = new Map(sizes.map((s) => [`${s.product_id}:${s.label}`, s.id]));

  const lines: ChatCartLine[] = [];
  for (const i of items) {
    if (!live.has(i.productId)) continue;
    const v = i.size ? sizeId.get(`${i.productId}:${i.size}`) : null;
    if (i.size && !v) continue; // that size no longer exists
    lines.push({ p: i.productId, v: v ?? null, q: i.quantity });
  }
  if (!lines.length) return NextResponse.json({ error: "These items are no longer available" }, { status: 409 });

  const token = await createCartLink(store.id, null, lines);
  return NextResponse.json({ token, path: `/cart-link/${token}`, dropped: items.length - lines.length });
}
