import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { followingFeed } from "@/lib/follows";

export const dynamic = "force-dynamic";

// GET /api/mobile/discover/following?stores=slug1,slug2
// Latest products from the stores a shopper follows (the list comes from the
// phone), shaped like the Home product feed.
export async function GET(req: NextRequest) {
  const limited = await checkRateLimit(req, { key: "rl:following", max: 120, window: 600 });
  if (limited) return limited;
  const slugs = [...new Set((req.nextUrl.searchParams.get("stores") ?? "").split(",").map((s) => s.trim()).filter((s) => /^[a-z0-9-]{1,80}$/i.test(s)))].slice(0, 200);
  try {
    return NextResponse.json({ products: await followingFeed(slugs) });
  } catch (e) {
    console.error("[following] failed", e);
    return NextResponse.json({ error: "Couldn't load" }, { status: 500 });
  }
}
