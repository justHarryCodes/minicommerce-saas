import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifyAdminSession } from "@/lib/admin-auth";
import { setSiteLeadStatus } from "@/lib/site-leads";

export const dynamic = "force-dynamic";

// Mark a website-visitor lead as contacted / converted / not interested.
const Body = z.object({ status: z.enum(["new", "contacted", "converted", "not_interested"]) });

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await verifyAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success || !/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  return (await setSiteLeadStatus(id, parsed.data.status)) ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Not found" }, { status: 404 });
}
