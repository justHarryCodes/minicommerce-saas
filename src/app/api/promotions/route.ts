import { NextRequest, NextResponse } from "next/server";
import { verifySession } from "@/lib/auth";
import { queryOne } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import { BookingSchema, book, quote } from "@/lib/promotion-booking";
import { storePromotions } from "@/lib/promotions";

export const dynamic = "force-dynamic";

async function ownStore() {
  const user = await verifySession();
  if (!user) return null;
  const store = await queryOne<{ id: string; name: string; email: string | null }>("SELECT id, name, COALESCE(owner_email, email) AS email FROM stores WHERE owner_id = $1 AND is_active = true", [user.firebaseUid]);
  return store ? { user, store } : null;
}

// GET /api/promotions                      → the store's promotions with views and taps
// GET /api/promotions?quote=1&kind&days&startDate&state → price and free spots
export async function GET(req: NextRequest) {
  const me = await ownStore();
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const sp = req.nextUrl.searchParams;
  if (sp.get("quote")) {
    const parsed = BookingSchema.pick({ kind: true, days: true, startDate: true, state: true }).safeParse({
      kind: sp.get("kind"),
      days: Number(sp.get("days")),
      startDate: sp.get("startDate"),
      state: sp.get("state") || null,
    });
    if (!parsed.success) return NextResponse.json({ error: "Invalid quote" }, { status: 400 });
    const q = await quote(me.store.id, parsed.data);
    return "error" in q ? NextResponse.json(q, { status: 400 }) : NextResponse.json(q);
  }
  return NextResponse.json({ promotions: await storePromotions(me.store.id) });
}

// POST /api/promotions { kind, days, startDate, state?, productIds?, banner? } → { authorization_url }
export async function POST(req: NextRequest) {
  const limited = await checkRateLimit(req, { key: "rl:promo-book", max: 20, window: 3600 });
  if (limited) return limited;
  const me = await ownStore();
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = BookingSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid booking" }, { status: 400 });
  try {
    const r = await book(me.store, me.user.email || me.store.email || "", parsed.data);
    if ("error" in r) return NextResponse.json({ error: r.error }, { status: r.status });
    return NextResponse.json(r);
  } catch (e) {
    console.error("[promotions] booking failed", e);
    return NextResponse.json({ error: "Couldn't book that. Please try again." }, { status: 500 });
  }
}
