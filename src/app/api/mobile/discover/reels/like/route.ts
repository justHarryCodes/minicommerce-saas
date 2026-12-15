import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit } from "@/lib/rate-limit";
import { setReelLike } from "@/lib/reel-likes";

export const dynamic = "force-dynamic";

// POST { device, reel, liked } → { likes }
export async function POST(req: NextRequest) {
  const limited = await checkRateLimit(req, { key: "rl:reel-like", max: 200, window: 600 });
  if (limited) return limited;
  const body = z
    .object({ device: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/), reel: z.string().uuid(), liked: z.boolean() })
    .safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  try {
    const likes = await setReelLike(body.data.device, body.data.reel, body.data.liked);
    if (likes == null) return NextResponse.json({ error: "Reel not found" }, { status: 404 });
    return NextResponse.json({ ok: true, likes });
  } catch (e) {
    console.error("[reel-like] failed", e);
    return NextResponse.json({ error: "Couldn't update" }, { status: 500 });
  }
}
