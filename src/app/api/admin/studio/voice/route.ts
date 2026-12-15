import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifyAdminSession } from "@/lib/admin-auth";
import { checkRateLimit } from "@/lib/rate-limit";

// Studio: turns a voice-over script into speech with ElevenLabs (admins only).
// Uses the "with timestamps" endpoint, so the Studio can start each scene
// exactly when its line is spoken. Needs ELEVENLABS_API_KEY; the voice and
// model come from the request or ELEVENLABS_VOICE_ID / ELEVENLABS_MODEL.

const Schema = z.object({
  text: z.string().trim().min(1).max(4000),
  voiceId: z.string().trim().regex(/^[A-Za-z0-9]{10,40}$/).optional(),
});

export async function GET() {
  const admin = await verifyAdminSession();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({ enabled: Boolean(process.env.ELEVENLABS_API_KEY), voiceId: process.env.ELEVENLABS_VOICE_ID ?? null });
}

export async function POST(req: NextRequest) {
  const admin = await verifyAdminSession();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) return NextResponse.json({ error: "ElevenLabs isn't set up (ELEVENLABS_API_KEY is missing). Copy the script into ElevenLabs instead." }, { status: 503 });

  const limited = await checkRateLimit(req, { key: "ai:studio-voice", max: 30, window: 3600, message: "Voice limit reached. Try again in an hour." });
  if (limited) return limited;

  const parsed = Schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  const voiceId = parsed.data.voiceId ?? process.env.ELEVENLABS_VOICE_ID;
  if (!voiceId) return NextResponse.json({ error: "Pick a voice: paste a voice ID, or set ELEVENLABS_VOICE_ID." }, { status: 422 });

  try {
    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}/with-timestamps?output_format=mp3_44100_128`, {
      method: "POST",
      headers: { "xi-api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({
        text: parsed.data.text,
        model_id: process.env.ELEVENLABS_MODEL || "eleven_multilingual_v2",
        voice_settings: { stability: 0.5, similarity_boost: 0.75, style: 0.25, use_speaker_boost: true },
      }),
      signal: AbortSignal.timeout(90_000),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      console.error("[studio/voice]", res.status, detail.slice(0, 300));
      const msg = res.status === 401 ? "ElevenLabs rejected the API key." : res.status === 404 ? "That voice ID wasn't found in your ElevenLabs account." : res.status === 429 ? "ElevenLabs is busy or your quota is used up. Try again later." : "ElevenLabs couldn't make the audio. Try again.";
      return NextResponse.json({ error: msg }, { status: 502 });
    }
    const data = (await res.json()) as { audio_base64: string; alignment?: unknown };
    return NextResponse.json({ audio: data.audio_base64, alignment: data.alignment ?? null });
  } catch (e) {
    console.error("[studio/voice]", e);
    return NextResponse.json({ error: "ElevenLabs didn't answer in time. Try a shorter script." }, { status: 504 });
  }
}
