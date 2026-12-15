import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { allPlacements, reorderBanners } from "@/lib/banners";
import { PlacementSchema, requireSuperAdmin, resolveBannerId } from "../_shared";

export const dynamic = "force-dynamic";

// POST { placement, ids } — ids in the new display order.
export async function POST(req: NextRequest) {
  const admin = await requireSuperAdmin();
  if (admin instanceof NextResponse) return admin;
  const parsed = z.object({ placement: PlacementSchema, ids: z.array(z.string().max(80)).min(1).max(50) }).safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Invalid order" }, { status: 422 });
  const ids: string[] = [];
  for (const id of parsed.data.ids) {
    const real = await resolveBannerId(id, admin.email);
    if (real) ids.push(real);
  }
  await reorderBanners(parsed.data.placement, ids);
  return NextResponse.json({ placements: await allPlacements() });
}
