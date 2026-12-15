import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { logAdminAction } from "@/lib/admin-auth";
import { revokeVerification } from "@/lib/store-trust";
import { requireAdmin } from "../_shared";

export const dynamic = "force-dynamic";

// POST { storeId, reason } — remove a store's Verified badge
export async function POST(req: NextRequest) {
  const admin = await requireAdmin();
  if (admin instanceof NextResponse) return admin;
  const parsed = z.object({ storeId: z.string().uuid(), reason: z.string().trim().min(5).max(500) }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Give a reason" }, { status: 422 });
  await revokeVerification(parsed.data.storeId);
  await logAdminAction({ adminUid: admin.firebaseUid, adminEmail: admin.email, action: "store.verify.revoke", targetType: "store", targetId: parsed.data.storeId, details: { reason: parsed.data.reason } }).catch(() => {});
  return NextResponse.json({ ok: true });
}
