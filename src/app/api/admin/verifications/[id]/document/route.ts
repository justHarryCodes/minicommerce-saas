import { NextRequest, NextResponse } from "next/server";
import { logAdminAction } from "@/lib/admin-auth";
import { verificationDocument } from "@/lib/store-trust";
import { requireAdmin } from "../../_shared";

export const dynamic = "force-dynamic";

// GET — the uploaded document, for admins only, never cached
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  if (admin instanceof NextResponse) return admin;
  const { id } = await params;
  const doc = await verificationDocument(id);
  if (!doc) return NextResponse.json({ error: "No document (it's deleted once reviewed)" }, { status: 404 });
  await logAdminAction({ adminUid: admin.firebaseUid, adminEmail: admin.email, action: "store.verify.view_document", targetType: "verification", targetId: id }).catch(() => {});
  return new NextResponse(new Uint8Array(doc.data), {
    headers: {
      "Content-Type": doc.mime,
      "Content-Disposition": "inline",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      // Images: nothing can run. PDFs: the browser's own viewer needs no sandbox (it would block it)
      ...(doc.mime === "application/pdf" ? {} : { "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox" }),
    },
  });
}
