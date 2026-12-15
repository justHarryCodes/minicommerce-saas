import { NextRequest, NextResponse } from "next/server";
import { logAdminAction } from "@/lib/admin-auth";
import { allPlacements, deleteBanner, updateBanner } from "@/lib/banners";
import { BannerSchema, firstError, requireSuperAdmin, resolveBannerId } from "../_shared";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export async function PUT(req: NextRequest, { params }: Ctx) {
  const admin = await requireSuperAdmin();
  if (admin instanceof NextResponse) return admin;
  const parsed = BannerSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: firstError(parsed.error) }, { status: 422 });
  const id = await resolveBannerId((await params).id, admin.email);
  if (!id) return NextResponse.json({ error: "Banner not found" }, { status: 404 });
  const { placement: _placement, ...rest } = parsed.data;
  const banner = await updateBanner(id, rest, admin.email);
  if (!banner) return NextResponse.json({ error: "Banner not found" }, { status: 404 });
  await logAdminAction({ adminUid: admin.firebaseUid, adminEmail: admin.email, action: "banner.update", targetType: "banner", targetId: id, details: { placement: banner.placement, title: banner.title } });
  return NextResponse.json({ banner, placements: await allPlacements() });
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const admin = await requireSuperAdmin();
  if (admin instanceof NextResponse) return admin;
  const id = await resolveBannerId((await params).id, admin.email);
  if (!id) return NextResponse.json({ error: "Banner not found" }, { status: 404 });
  await deleteBanner(id);
  await logAdminAction({ adminUid: admin.firebaseUid, adminEmail: admin.email, action: "banner.delete", targetType: "banner", targetId: id });
  return NextResponse.json({ placements: await allPlacements() });
}
