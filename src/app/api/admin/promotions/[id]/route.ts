import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { logAdminAction } from "@/lib/admin-auth";
import { reviewPromotion, stopPromotion } from "@/lib/promotions";
import { sendEmail } from "@/lib/notify/providers";
import { getAppUrl } from "@/lib/paystack";
import { requireAdmin } from "../../verifications/_shared";

export const dynamic = "force-dynamic";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// POST /api/admin/promotions/:id { action: "approve" | "reject" | "stop", note? }
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  if (admin instanceof NextResponse) return admin;
  const { id } = await params;
  const parsed = z
    .object({ action: z.enum(["approve", "reject", "stop"]), note: z.string().trim().max(500).optional() })
    .safeParse(await req.json().catch(() => null));
  if (!parsed.success || !z.string().uuid().safeParse(id).success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const { action, note } = parsed.data;
  if (action !== "approve" && (!note || note.length < 5)) return NextResponse.json({ error: "Give the vendor a reason." }, { status: 400 });

  if (action === "stop") {
    if (!(await stopPromotion(id, note!, admin.email))) return NextResponse.json({ error: "Not running" }, { status: 409 });
    await logAdminAction({ adminUid: admin.firebaseUid, adminEmail: admin.email, action: "promotion.stop", targetType: "promotion", targetId: id, details: { note } });
    return NextResponse.json({ ok: true });
  }

  const r = await reviewPromotion(id, action === "approve", note ?? null, admin.email);
  if (!r) return NextResponse.json({ error: "Already reviewed" }, { status: 409 });
  await logAdminAction({ adminUid: admin.firebaseUid, adminEmail: admin.email, action: `promotion.${action}`, targetType: "promotion", targetId: id, details: { note, amount: r.amount } });
  if (r.email) {
    const link = `${getAppUrl()}/dashboard/promote`;
    const html =
      action === "approve"
        ? `<p>Good news: your Home banner for <b>${esc(r.store_name)}</b> is approved and will show in the Duka app from ${new Date(r.starts_at).toLocaleDateString("en-NG", { timeZone: "Africa/Lagos", dateStyle: "medium" })}.</p><p><a href="${link}">See how it's doing</a></p>`
        : `<p>We couldn't approve your Home banner for <b>${esc(r.store_name)}</b>.</p><p>Reason: ${esc(note ?? "")}</p><p>Your payment of ₦${Number(r.amount).toLocaleString("en-NG")} will be refunded. You're welcome to book again with a new banner.</p><p><a href="${link}">Go to Promote</a></p>`;
    void sendEmail(r.email, action === "approve" ? "Your Duka banner is approved" : "About your Duka banner", html).catch(() => {});
  }
  return NextResponse.json({ ok: true });
}
