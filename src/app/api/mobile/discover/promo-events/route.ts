import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit } from "@/lib/rate-limit";
import { recordPromoEvents } from "@/lib/promotions";

export const dynamic = "force-dynamic";

// POST { events: [{ id, kind: "view" | "click" }] } — what shoppers did with
// sponsored spots. The phone sends each at most once a day per promotion.
export async function POST(req: NextRequest) {
  const limited = await checkRateLimit(req, { key: "rl:promo-events", max: 60, window: 600 });
  if (limited) return limited;
  const parsed = z
    .object({ events: z.array(z.object({ id: z.string().uuid(), kind: z.enum(["view", "click"]) })).min(1).max(100) })
    .safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid events" }, { status: 400 });
  try {
    return NextResponse.json({ ok: true, recorded: await recordPromoEvents(parsed.data.events) });
  } catch (e) {
    console.error("[promo-events] failed", e);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
