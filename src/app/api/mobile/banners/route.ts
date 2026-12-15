import { NextResponse } from "next/server";
import { liveBanners } from "@/lib/banners";

export const dynamic = "force-dynamic";

// GET /api/mobile/banners: the marketplace banners the app shows right now,
// per placement. source "default" means nothing is customised and the app
// can use its bundled copy of the same artwork.
export async function GET() {
  try {
    const placements = await liveBanners();
    return NextResponse.json({ placements }, { headers: { "Cache-Control": "public, max-age=60, stale-while-revalidate=300" } });
  } catch (e) {
    console.error("[banners] load failed", e);
    return NextResponse.json({ error: "Couldn't load banners" }, { status: 500 });
  }
}
