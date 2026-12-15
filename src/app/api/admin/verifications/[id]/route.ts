import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { logAdminAction } from "@/lib/admin-auth";
import { reviewVerification } from "@/lib/store-trust";
import { sendEmail } from "@/lib/notify/providers";
import { getAppUrl } from "@/lib/paystack";
import { requireAdmin } from "../_shared";

export const dynamic = "force-dynamic";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

const Schema = z.object({ approve: z.boolean(), note: z.string().trim().max(500).nullish() }).refine((v) => v.approve || (v.note && v.note.length >= 5), {
  message: "Tell the vendor why, so they can fix it",
});

// POST { approve, note? } — approve or reject; the document is deleted either way
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  if (admin instanceof NextResponse) return admin;
  const parsed = Schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid" }, { status: 422 });
  const { id } = await params;
  const note = parsed.data.note || null;
  const r = await reviewVerification(id, parsed.data.approve, note, admin.email);
  if (!r) return NextResponse.json({ error: "This request was already reviewed" }, { status: 409 });

  await logAdminAction({
    adminUid: admin.firebaseUid, adminEmail: admin.email,
    action: parsed.data.approve ? "store.verify.approve" : "store.verify.reject",
    targetType: "store", targetId: r.storeId, details: { request: id, note },
  }).catch(() => {});

  if (r.email) {
    const link = `${getAppUrl()}/dashboard/settings#verification`;
    const html = parsed.data.approve
      ? `<p>Good news: <strong>${esc(r.storeName)}</strong> is now verified on Duka.</p><p>Shoppers will see the Verified badge on your store in the Duka app.</p>`
      : `<p>We couldn't verify <strong>${esc(r.storeName)}</strong> yet.</p><p><strong>Reason:</strong> ${esc(note ?? "")}</p><p>You can send a new document from <a href="${link}">Settings → Verification</a>.</p>`;
    void sendEmail(r.email, parsed.data.approve ? "Your store is verified on Duka" : "About your Duka verification", html).catch(() => {});
  }
  return NextResponse.json({ ok: true });
}
