import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit, getClientIp, rateLimit } from "@/lib/rate-limit";
import { safeRedis } from "@/lib/redis";
import { MAX_FOLLOWS, followerCount, setFollow, syncFollows } from "@/lib/follows";
import { queryOne } from "@/lib/db";

export const dynamic = "force-dynamic";

const Device = z.string().regex(/^[A-Za-z0-9_-]{8,64}$/);
const Slug = z.string().min(1).max(80);

const DAY = 24 * 3600;
// Mobile carriers put many real shoppers behind one public IP, so these are
// set to stop bulk farming, not a busy network.
/** Different app installs on one network that can count toward one store's followers each day */
const DEVICES_PER_STORE_PER_IP = 15;
/** Different app installs on one network that can replace their whole follow list each day */
const SYNC_DEVICES_PER_IP = 40;

/**
 * Adds `device` to a Redis set for the day; true while the set is within
 * `max` (or the device was already in it). Fails open if Redis is down.
 */
async function withinDevices(key: string, device: string, max: number): Promise<boolean> {
  return safeRedis(async (r) => {
    if (await r.sismember(key, device)) return true;
    const n = await r.scard(key);
    if (n >= max) return false;
    await r.sadd(key, device);
    if (n === 0) await r.expire(key, DAY);
    return true;
  }, true);
}

const tooMany = () => NextResponse.json({ error: "Too many changes. Try again in a few minutes." }, { status: 429 });

// POST { device, store, following: true|false } → { followers }
//   or { device, sync: [slugs] } to match the phone's whole list
//
// Spam guards (follower counts are shown to shoppers and vendors):
//  - per network and per install limits on taps
//  - only a few installs per network count toward one store each day; past
//    that the follow is quietly not stored, so scripts can't farm followers
//  - unfollow keeps the row, so toggling can't re-count as new followers
export async function POST(req: NextRequest) {
  const limited = await checkRateLimit(req, { key: "rl:follow", max: 120, window: 600 });
  if (limited) return limited;
  const body = await req.json().catch(() => null);
  const ip = getClientIp(req);

  const sync = z.object({ device: Device, sync: z.array(Slug).max(MAX_FOLLOWS) }).safeParse(body);
  if (sync.success) {
    const { device, sync: slugs } = sync.data;
    if (!(await rateLimit(`rl:follow-sync:${device}`, 4, DAY))) return tooMany();
    if (!(await withinDevices(`fl:sync:${ip}`, device, SYNC_DEVICES_PER_IP))) return tooMany();
    await syncFollows(device, slugs);
    return NextResponse.json({ ok: true });
  }

  const one = z.object({ device: Device, store: Slug, following: z.boolean() }).safeParse(body);
  if (!one.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const { device, store, following } = one.data;
  // A person tapping fast: 40 changes in 10 minutes is plenty
  if (!(await rateLimit(`rl:follow-dev:${device}`, 40, 600))) return tooMany();
  // Same store toggled over and over: 6 changes an hour
  if (!(await rateLimit(`rl:follow-pair:${device}:${store}`, 6, 3600))) return tooMany();

  try {
    if (following && !(await withinDevices(`fl:ip:${store}:${ip}`, device, DEVICES_PER_STORE_PER_IP))) {
      // Looks like follower farming: answer normally but don't store it
      const s = await queryOne<{ id: string }>("SELECT id FROM stores WHERE slug = $1 AND is_active = true", [store]);
      if (!s) return NextResponse.json({ error: "Store not found" }, { status: 404 });
      return NextResponse.json({ ok: true, followers: await followerCount(s.id) });
    }
    const followers = await setFollow(device, store, following);
    if (followers == null) return NextResponse.json({ error: "Store not found" }, { status: 404 });
    return NextResponse.json({ ok: true, followers });
  } catch (e) {
    console.error("[follow] failed", e);
    return NextResponse.json({ error: "Couldn't update" }, { status: 500 });
  }
}
