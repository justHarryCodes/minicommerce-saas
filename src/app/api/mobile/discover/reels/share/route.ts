import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit } from "@/lib/rate-limit";
import { countReelShare } from "@/lib/reel-likes";

export const dynamic = "force-dynamic";

// POST { reel } after the shopper shares a reel
export async function POST(req: NextRequest) {
  const limited = await checkRateLimit(req, { key: "rl:reel-share", max: 60, window: 600 });
  if (limited) return limited;
  const body = z.object({ reel: z.string().uuid() }).safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  await countReelShare(body.data.reel).catch((e) => console.error("[reel-share] failed", e));
  return NextResponse.json({ ok: true });
}
