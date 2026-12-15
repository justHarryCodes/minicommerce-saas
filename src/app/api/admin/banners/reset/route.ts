import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { logAdminAction } from "@/lib/admin-auth";
import { allPlacements, resetBanners } from "@/lib/banners";
import { PlacementSchema, requireSuperAdmin } from "../_shared";

export const dynamic = "force-dynamic";

// POST { placement? } — back to Duka's built-in banners (one placement, or all).
export async function POST(req: NextRequest) {
  const admin = await requireSuperAdmin();
  if (admin instanceof NextResponse) return admin;
  const parsed = z.object({ placement: PlacementSchema.optional() }).safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Unknown placement" }, { status: 422 });
  await resetBanners(parsed.data.placement);
  await logAdminAction({ adminUid: admin.firebaseUid, adminEmail: admin.email, action: "banner.reset", targetType: "banner", details: { placement: parsed.data.placement ?? "all" } });
  return NextResponse.json({ placements: await allPlacements() });
}
