import { NextRequest, NextResponse } from "next/server";
import { verifyAdminSession } from "@/lib/admin-auth";
import { listFeedback } from "@/lib/vendor-feedback";
import { feedbackCsv, FeedbackFilterSchema, summarizeFeedback } from "@/lib/vendor-feedback-shared";

export const dynamic = "force-dynamic";

// GET ?from=YYYY-MM-DD&to=YYYY-MM-DD&plan=Free&rating=low|mid|high[&format=csv]
// Admin only: vendor feedback survey answers plus their summary, or a CSV.
export async function GET(req: NextRequest): Promise<NextResponse> {
  const admin = await verifyAdminSession();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  const sp = req.nextUrl.searchParams;
  const parsed = FeedbackFilterSchema.safeParse({
    from: sp.get("from") || undefined,
    to: sp.get("to") || undefined,
    plan: sp.get("plan") || undefined,
    rating: sp.get("rating") || undefined,
  });
  if (!parsed.success) return NextResponse.json({ error: "Invalid filters" }, { status: 422 });
  const rows = await listFeedback(parsed.data);

  if (sp.get("format") === "csv") {
    const day = new Date().toISOString().slice(0, 10);
    return new NextResponse(feedbackCsv(rows), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="duka-vendor-feedback-${day}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }
  return NextResponse.json({ rows, summary: summarizeFeedback(rows) }, { headers: { "Cache-Control": "no-store" } });
}
