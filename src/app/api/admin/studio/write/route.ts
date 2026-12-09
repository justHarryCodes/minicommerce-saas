import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifyAdminSession } from "@/lib/admin-auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { generateText, isAiEnabled, logAiUsage } from "@/lib/ai";
import { AUDIENCES, GOALS, copyPrompt, parseCopy } from "@/lib/studio/copy";
import { TEMPLATES, templateById } from "@/lib/studio/templates";

// Studio: AI writes the copy for a template from a short brief (admins only).

const Schema = z.object({
  templateId: z.enum(TEMPLATES.map((t) => t.id) as [string, ...string[]]),
  brief: z.string().max(600).default(""),
  audience: z.enum(Object.keys(AUDIENCES) as [keyof typeof AUDIENCES, ...(keyof typeof AUDIENCES)[]]).default("vendors"),
  goal: z.enum(Object.keys(GOALS) as [keyof typeof GOALS, ...(keyof typeof GOALS)[]]).default("awareness"),
});

export async function POST(req: NextRequest) {
  const admin = await verifyAdminSession();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isAiEnabled().groq) return NextResponse.json({ error: "AI writing isn't set up (GROQ_API_KEY is missing)." }, { status: 503 });

  const limited = await checkRateLimit(req, { key: "ai:studio-copy", max: 60, window: 3600, message: "AI writing limit reached. Try again in an hour." });
  if (limited) return limited;

  const parsed = Schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  const { templateId, brief, audience, goal } = parsed.data;
  const template = templateById(templateId);

  try {
    const { system, prompt } = copyPrompt(template, brief, audience, goal);
    const raw = await generateText({ system, prompt, maxTokens: 900, temperature: 0.8 });
    const content = parseCopy(raw, template);
    await logAiUsage(null, "studio-copy", "groq");
    return NextResponse.json({ content });
  } catch (e) {
    console.error("[studio/write]", e);
    return NextResponse.json({ error: e instanceof Error && /AI/.test(e.message) ? e.message : "The AI couldn't write this right now. Try again." }, { status: 502 });
  }
}
