import { verifySession } from "@/lib/auth";
import { getPageAccess } from "@/lib/access";
import { getStoreFeatures } from "@/lib/plan";
import { query } from "@/lib/db";
import { lagosToday, storePromotions } from "@/lib/promotions";
import PromoteClient from "./PromoteClient";

export const dynamic = "force-dynamic";
export const metadata = { title: "Promote" };

// Book sponsored spots in the Duka app and see how they do.
export default async function PromotePage({ searchParams }: { searchParams: Promise<{ payment?: string }> }) {
  const user = await verifySession();
  const { store } = await getPageAccess(user!, "owner");
  const [features, promotions, products] = await Promise.all([
    getStoreFeatures(store.id),
    storePromotions(store.id),
    query<{ id: string; name: string; price: string; image_url: string | null; stock_quantity: number }>(
      `SELECT id, name, price, image_url, stock_quantity FROM products
        WHERE store_id = $1 AND is_active = true AND image_url IS NOT NULL
        ORDER BY is_featured DESC NULLS LAST, created_at DESC LIMIT 60`,
      [store.id],
    ),
  ]);
  return (
    <PromoteClient
      storeName={store.name}
      storeLogo={(store as { logo_url?: string | null }).logo_url ?? null}
      planDiscount={features.has("promo_discount")}
      planBoost={features.has("discovery_boost")}
      promotions={JSON.parse(JSON.stringify(promotions))}
      products={products.map((p) => ({ id: p.id, name: p.name, price: Number(p.price), image: p.image_url, inStock: p.stock_quantity > 0 }))}
      today={lagosToday()}
      payment={(await searchParams).payment ?? null}
    />
  );
}
