import { NextRequest, NextResponse } from "next/server";
import { verifySession, type SessionUser } from "@/lib/auth";
import type { Store } from "@/types";
import { getStoreAccess } from "@/lib/access";
import { getEffectivePlan } from "@/lib/plan";
import { shouldAskFeedback, skipFeedback, submitFeedback } from "@/lib/vendor-feedback";
import { FeedbackActionSchema } from "@/lib/vendor-feedback-shared";

export const dynamic = "force-dynamic";

// The post-signup feedback survey, for the store owner only (team members
// aren't asked). The store always comes from the session, never the request,
// so a vendor can only ever answer for their own store.
type Owner =
  | { ok: false; res: NextResponse }
  | { ok: true; user: SessionUser; store: Store };

async function owner(): Promise<Owner> {
  const deny = (error: string, status: number): Owner => ({ ok: false, res: NextResponse.json({ error }, { status }) });
  const user = await verifySession();
  if (!user) return deny("Unauthorized", 401);
  const access = await getStoreAccess(user);
  if (!access) return deny("No store", 404);
  if (access.role !== "owner") return deny("Only the store owner can answer", 403);
  return { ok: true, user, store: access.store };
}

// GET: { ask } — should the survey show now?
export async function GET(): Promise<NextResponse> {
  const o = await owner();
  if (!o.ok) return o.res;
  const ask = await shouldAskFeedback({ id: o.store.id, created_at: o.store.createdAt ?? o.store.created_at }).catch(() => false);
  return NextResponse.json({ ask }, { headers: { "Cache-Control": "no-store" } });
}

// POST { action: "submit", answers } | { action: "skip" }
export async function POST(req: NextRequest): Promise<NextResponse> {
  const o = await owner();
  if (!o.ok) return o.res;
  const parsed = FeedbackActionSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Please answer the two rating questions" }, { status: 422 });

  if (parsed.data.action === "skip") {
    return NextResponse.json({ ok: true, ...(await skipFeedback(o.store.id, o.user.firebaseUid)) });
  }

  const plan = await getEffectivePlan(o.store.id).catch(() => null);
  const saved = await submitFeedback(
    o.store.id,
    o.user.firebaseUid,
    { id: plan?.id ?? null, name: plan?.name ?? null, isPro: !!plan?.isPro },
    parsed.data.answers,
  );
  if (!saved) return NextResponse.json({ error: "You've already sent your feedback. Thank you!" }, { status: 409 });
  return NextResponse.json({ ok: true });
}
