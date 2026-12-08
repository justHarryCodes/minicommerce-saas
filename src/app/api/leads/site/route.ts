import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit } from "@/lib/rate-limit";
import { saveLeadAnswer } from "@/lib/site-leads";
import { LEAD_STEPS, parseContact, validChoice, type LeadStep } from "@/lib/site-leads-shared";

export const dynamic = "force-dynamic";

// POST /api/leads/site  { visitorId, step, value, answers?, source?, referrer? }
// One answer from the landing-page welcome guide. Public (no login), so every
// value must be one of the offered choices, and contacts are cleaned.
const Body = z.object({
  visitorId: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/),
  step: z.enum(LEAD_STEPS as [LeadStep, ...LeadStep[]]),
  value: z.string().trim().min(1).max(160),
  source: z.string().trim().max(120).optional().nullable(),
  referrer: z.string().trim().max(300).optional().nullable(),
});

export async function POST(req: NextRequest) {
  const limited = await checkRateLimit(req, { key: "rl:site-lead", max: 30, window: 600 });
  if (limited) return limited;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid answer" }, { status: 422 });
  const d = parsed.data;

  let value = d.value;
  let contactKind: "whatsapp" | "email" | undefined;
  if (d.step === "contact") {
    const c = parseContact(d.value);
    if (!c) return NextResponse.json({ error: "Enter a WhatsApp number like 0803 123 4567, or an email" }, { status: 422 });
    value = c.value;
    contactKind = c.kind;
  } else if (!validChoice(d.step, d.value, {})) {
    return NextResponse.json({ error: "Invalid answer" }, { status: 422 });
  }

  try {
    await saveLeadAnswer(d.visitorId, d.step, value, { contactKind, source: d.source, referrer: d.referrer });
  } catch (e) {
    console.error("[site-lead] save failed:", e);
    return NextResponse.json({ error: "Couldn't save right now" }, { status: 503 });
  }
  return NextResponse.json({ ok: true });
}
