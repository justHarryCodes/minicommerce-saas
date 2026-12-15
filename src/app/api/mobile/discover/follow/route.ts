import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit } from "@/lib/rate-limit";
import { MAX_FOLLOWS, setFollow, syncFollows } from "@/lib/follows";

export const dynamic = "force-dynamic";

const Device = z.string().regex(/^[A-Za-z0-9_-]{8,64}$/);
const Slug = z.string().min(1).max(80);

// POST { device, store, following: true|false } → { followers }
//   or { device, sync: [slugs] } to match the phone's whole list
export async function POST(req: NextRequest) {
  const limited = await checkRateLimit(req, { key: "rl:follow", max: 120, window: 600 });
  if (limited) return limited;
  const body = await req.json().catch(() => null);

  const sync = z.object({ device: Device, sync: z.array(Slug).max(MAX_FOLLOWS) }).safeParse(body);
  if (sync.success) {
    await syncFollows(sync.data.device, sync.data.sync);
    return NextResponse.json({ ok: true });
  }
  const one = z.object({ device: Device, store: Slug, following: z.boolean() }).safeParse(body);
  if (!one.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  try {
    const followers = await setFollow(one.data.device, one.data.store, one.data.following);
    if (followers == null) return NextResponse.json({ error: "Store not found" }, { status: 404 });
    return NextResponse.json({ ok: true, followers });
  } catch (e) {
    console.error("[follow] failed", e);
    return NextResponse.json({ error: "Couldn't update" }, { status: 500 });
  }
}
