import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { normalizeState } from "@/lib/nigeria";
import { marketSearch, SORTS, type SearchSort } from "@/lib/market-search";
import { trustFor } from "@/lib/store-trust";
import { livePromotions, sponsoredFor } from "@/lib/promotions";

export const dynamic = "force-dynamic";

// GET /api/mobile/discover/search
//   q, category, min, max (naira), deals=1, state (stores in or delivering to it),
//   sort=relevance|newest|price_asc|price_desc|discount, page, limit (max 50)
export async function GET(req: NextRequest) {
  const limited = await checkRateLimit(req, { key: "rl:market-search", max: 240, window: 600 });
  if (limited) return limited;
  const sp = req.nextUrl.searchParams;
  const num = (k: string) => {
    const v = sp.get(k);
    const n = v == null || v === "" ? NaN : Number(v);
    return Number.isFinite(n) && n >= 0 ? n : null;
  };
  const sort = (SORTS as readonly string[]).includes(sp.get("sort") ?? "") ? (sp.get("sort") as SearchSort) : "relevance";
  const category = (sp.get("category") ?? "").trim().slice(0, 60);
  try {
    const result = await marketSearch({
      q: (sp.get("q") ?? "").trim().slice(0, 100),
      category: category && category !== "All" ? category : null,
      min: num("min"),
      max: num("max"),
      deals: sp.get("deals") === "1",
      state: normalizeState(sp.get("state")),
      sort,
      page: Math.max(1, Math.floor(num("page") ?? 1)),
      limit: Math.min(50, Math.max(1, Math.floor(num("limit") ?? 30))),
    });
    const trust = await trustFor(result.stores.map((s) => s.store_id)).catch(() => new Map());
    const stores = result.stores.map((s) => ({ ...s, badges: trust.get(s.store_id)?.badges ?? [] }));
    // Page one of a plain search: up to two matching sponsored products on top, labelled
    let products: (typeof result.products[number] & { sponsored?: boolean; promo_id?: string })[] = result.products;
    const q = (sp.get("q") ?? "").trim();
    if (q && sort === "relevance" && (num("page") ?? 1) <= 1 && (!category || category === "All") && num("min") == null && num("max") == null && sp.get("deals") !== "1") {
      const live = await livePromotions(normalizeState(sp.get("state"))).catch(() => null);
      const top = live ? sponsoredFor(q, live.products) : [];
      if (top.length) {
        const ids = new Set(top.map((p) => p.product_id));
        products = [...top.map((p) => ({ ...p, sponsored: true })), ...result.products.filter((p) => !ids.has(p.product_id))];
      }
    }
    return NextResponse.json({ ...result, products, stores }, { headers: { "Cache-Control": "public, max-age=30" } });
  } catch (e) {
    console.error("[market-search] failed", e);
    return NextResponse.json({ error: "Search failed" }, { status: 500 });
  }
}
