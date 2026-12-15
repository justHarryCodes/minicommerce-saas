// All scheduled jobs (see lib/cron.ts). Called every 30 min by
// .github/workflows/cron.yml (or any scheduler) with
//   Authorization: Bearer $CRON_SECRET
// When the background worker is running, the work is queued for it and this
// answers at once; otherwise it runs here, as before.

import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { runScheduledJobs } from "@/lib/cron";
import { cronSlot } from "@/lib/cron-slot";
import { enqueue } from "@/lib/queue";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

function authorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return got.length === want.length && crypto.timingSafeEqual(got, want);
}

async function run(req: NextRequest) {
  if (!process.env.CRON_SECRET) return NextResponse.json({ error: "CRON_SECRET not configured" }, { status: 503 });
  if (!authorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const slot = cronSlot();
  // One tick per 30-minute slot, even if the scheduler calls twice
  if (await enqueue("cron.tick", { slot }, { jobId: `cron-${slot}` })) {
    return NextResponse.json({ ok: true, queued: true, slot });
  }
  return NextResponse.json({ ok: true, queued: false, ...(await runScheduledJobs()) });
}

export const GET = run;
export const POST = run;
