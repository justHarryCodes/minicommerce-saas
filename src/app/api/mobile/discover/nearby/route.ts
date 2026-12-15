import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { normalizeState } from "@/lib/nigeria";
import { nearbyStores } from "@/lib/store-location";
import { trustFor } from "@/lib/store-trust";

export const dynamic = "force-dynamic";

// GET /api/mobile/discover/nearby?state=Lagos&area=Ikeja&lat=6.6&lng=3.35&limit=20&page=1
// Stores for the shopper's location: same area (or within ~25 km of the pin)
// first, then the rest of the state, then stores that deliver there.
// The shopper's pin is rounded to ~1 km; stores' pins are never returned.
export async function GET(req: NextRequest) {
  const limited = await checkRateLimit(req, { key: "rl:nearby", max: 120, window: 600 });
  if (limited) return limited;

  const q = req.nextUrl.searchParams;
  const state = normalizeState(q.get("state"));
  if (!state) return NextResponse.json({ error: "Choose a state" }, { status: 400 });
  const num = (k: string) => {
    const v = q.get(k);
    const n = v == null || v === "" ? NaN : Number(v);
    return Number.isFinite(n) ? n : null;
  };
  let lat = num("lat");
  let lng = num("lng");
  if (lat == null || lng == null || lat < 4 || lat > 14 || lng < 2.5 || lng > 15) lat = lng = null;
  const limit = Math.min(Math.max(num("limit") ?? 20, 1), 50);
  const page = Math.max(num("page") ?? 1, 1);
  const area = (q.get("area") ?? "").trim().slice(0, 80) || null;

  try {
    const found = await nearbyStores({ state, area, lat, lng, limit, offset: (page - 1) * limit });
    const trust = await trustFor(found.map((s) => s.store_id)).catch(() => new Map());
    const stores = found.map((s) => ({ ...s, badges: trust.get(s.store_id)?.badges ?? [] }));
    return NextResponse.json({ state, stores }, { headers: { "Cache-Control": "public, max-age=60" } });
  } catch (e) {
    console.error("[nearby] failed", e);
    return NextResponse.json({ error: "Couldn't load nearby stores" }, { status: 500 });
  }
}
