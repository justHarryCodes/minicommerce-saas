import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifySession } from "@/lib/auth";
import { queryOne } from "@/lib/db";
import { pay } from "@/lib/promotion-booking";
import { cancelUnpaid, getPromotion } from "@/lib/promotions";

export const dynamic = "force-dynamic";

// POST /api/promotions/:id { action: "pay" } — finish paying for a booking
//                          { action: "cancel" } — drop an unpaid booking
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await verifySession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const body = z.object({ action: z.enum(["pay", "cancel"]) }).safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });

  const store = await queryOne<{ id: string; name: string; email: string | null }>("SELECT id, name, COALESCE(owner_email, email) AS email FROM stores WHERE owner_id = $1 AND is_active = true", [user.firebaseUid]);
  if (!store) return NextResponse.json({ error: "Store not found" }, { status: 404 });
  const promo = await getPromotion(id, store.id);
  if (!promo) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (body.data.action === "cancel") {
    return (await cancelUnpaid(id, store.id))
      ? NextResponse.json({ ok: true })
      : NextResponse.json({ error: "Only unpaid bookings can be cancelled." }, { status: 409 });
  }
  if (promo.status !== "pending_payment") return NextResponse.json({ error: "This booking is already paid." }, { status: 409 });
  if (new Date(promo.ends_at).getTime() <= Date.now()) return NextResponse.json({ error: "These dates have passed. Book again with new dates." }, { status: 409 });
  const r = await pay(store, user.email || store.email || "", promo.id, Number(promo.amount), promo.kind);
  return "error" in r ? NextResponse.json({ error: r.error }, { status: r.status }) : NextResponse.json(r);
}
