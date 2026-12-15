import { NextRequest, NextResponse } from "next/server";
import { normalizeState } from "@/lib/nigeria";
import { homeStores } from "@/lib/home-stores";
import { trustFor } from "@/lib/store-trust";

export const dynamic = "force-dynamic";

// GET /api/mobile/discover/home-stores?state=Lagos
// Store rails for the app's Home: trending, fresh drops, new on Duka.
// state (optional) lifts the shopper's own state to the front.
export async function GET(req: NextRequest) {
  const state = normalizeState(req.nextUrl.searchParams.get("state"));
  try {
    const rails = await homeStores(state);
    const all = [...rails.trending, ...rails.fresh, ...rails.newcomers];
    const trust = await trustFor(all.map((s) => s.store_id)).catch(() => new Map());
    const withBadges = <T extends { store_id: string }>(list: T[]) => list.map((s) => ({ ...s, badges: trust.get(s.store_id)?.badges ?? [] }));
    return NextResponse.json(
      { trending: withBadges(rails.trending), fresh: withBadges(rails.fresh), newcomers: withBadges(rails.newcomers) },
      { headers: { "Cache-Control": "public, max-age=120" } },
    );
  } catch (e) {
    console.error("[home-stores] failed", e);
    return NextResponse.json({ error: "Couldn't load stores" }, { status: 500 });
  }
}
