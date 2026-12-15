import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit } from "@/lib/rate-limit";
import { APP_EVENTS, recordAppEvents } from "@/lib/discovery-stats";

export const dynamic = "force-dynamic";

// POST /api/mobile/discover/events — what shoppers did with a store in the
// Duka app, sent in batches. The phone sends each (store, kind) at most once
// per day, so counts read as "shoppers", not taps. No sign-in, no personal data:
// a random install id only.
const Schema = z.object({
  device: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/),
  events: z
    .array(
      z.object({
        store: z.string().min(1).max(80),
        kind: z.enum(APP_EVENTS),
        productId: z.string().uuid().nullish(),
      }),
    )
    .min(1)
    .max(100),
});

export async function POST(req: NextRequest) {
  const limited = await checkRateLimit(req, { key: "rl:discover-events", max: 60, window: 600 });
  if (limited) return limited;
  const parsed = Schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid events" }, { status: 400 });
  try {
    const recorded = await recordAppEvents(parsed.data.device, parsed.data.events);
    return NextResponse.json({ ok: true, recorded });
  } catch (e) {
    console.error("[discover-events] failed", e);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
