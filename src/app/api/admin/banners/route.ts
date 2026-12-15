import { NextRequest, NextResponse } from "next/server";
import { logAdminAction } from "@/lib/admin-auth";
import { allPlacements, createBanner } from "@/lib/banners";
import { BannerSchema, firstError, requireSuperAdmin } from "./_shared";

export const dynamic = "force-dynamic";

export async function GET() {
  const admin = await requireSuperAdmin();
  if (admin instanceof NextResponse) return admin;
  return NextResponse.json({ placements: await allPlacements() });
}

export async function POST(req: NextRequest) {
  const admin = await requireSuperAdmin();
  if (admin instanceof NextResponse) return admin;
  const parsed = BannerSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: firstError(parsed.error) }, { status: 422 });
  const banner = await createBanner(parsed.data, admin.email);
  await logAdminAction({ adminUid: admin.firebaseUid, adminEmail: admin.email, action: "banner.create", targetType: "banner", targetId: banner.id, details: { placement: banner.placement, title: banner.title } });
  return NextResponse.json({ banner, placements: await allPlacements() });
}
