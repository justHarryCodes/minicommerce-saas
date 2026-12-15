import { NextRequest, NextResponse } from "next/server";
import { normalizeState } from "@/lib/nigeria";
import { livePromotions } from "@/lib/promotions";
import { trustFor } from "@/lib/store-trust";

export const dynamic = "force-dynamic";

// GET /api/mobile/discover/promoted?state=Lagos
// Sponsored spots running now: featured stores, promoted products and Home
// banners. The app labels every one "Sponsored".
export async function GET(req: NextRequest) {
  try {
    const live = await livePromotions(normalizeState(req.nextUrl.searchParams.get("state")));
    const trust = await trustFor(live.stores.map((s) => s.store_id)).catch(() => new Map());
    return NextResponse.json(
      { ...live, stores: live.stores.map((s) => ({ ...s, badges: trust.get(s.store_id)?.badges ?? [] })) },
      { headers: { "Cache-Control": "public, max-age=60" } },
    );
  } catch (e) {
    console.error("[promoted] failed", e);
    return NextResponse.json({ stores: [], products: [], banners: [] });
  }
}
