import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifyAdminSession } from "@/lib/admin-auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { getClip, saveClip, voiceClipId } from "@/lib/studio/audio-library";
import { BRAND_VOICE, elevenFetch } from "@/lib/studio/brand-voice";

// Studio: speaks a voice-over line in Duka's brand voice with ElevenLabs
// (admins only). Every line is saved in the sound library the first time;
// the same words later (in any video) play the saved clip, with no new
// ElevenLabs call. Uses the "with timestamps" endpoint so scenes and
// captions can follow the read. Needs ELEVENLABS_API_KEY (server only).

const Schema = z.object({ text: z.string().trim().min(1).max(4000) });

interface Alignment {
  characters: string[];
  character_start_times_seconds: number[];
  character_end_times_seconds: number[];
}

export async function GET() {
  const admin = await verifyAdminSession();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({ enabled: Boolean(process.env.ELEVENLABS_API_KEY), voice: BRAND_VOICE.name });
}

export async function POST(req: NextRequest) {
  const admin = await verifyAdminSession();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = Schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  const text = parsed.data.text;
  const id = voiceClipId(text);

  // Said before? Play it from the library
  try {
    const saved = await getClip(id);
    if (saved) return NextResponse.json({ id, audio: saved.audio.toString("base64"), alignment: saved.alignment ?? null, cached: true });
  } catch (e) {
    console.error("[studio/voice] library read", e);
  }

  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) return NextResponse.json({ error: "ElevenLabs isn't set up (ELEVENLABS_API_KEY is missing). Copy the script into ElevenLabs instead." }, { status: 503 });
  const limited = await checkRateLimit(req, { key: "ai:studio-voice", max: 150, window: 3600, message: "Voice limit reached. Try again in an hour." });
  if (limited) return limited;

  try {
    const res = await elevenFetch(`https://api.elevenlabs.io/v1/text-to-speech/${BRAND_VOICE.id}/with-timestamps?output_format=mp3_44100_128`, {
      method: "POST",
      headers: { "xi-api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({ text, model_id: BRAND_VOICE.model, voice_settings: BRAND_VOICE.settings, seed: BRAND_VOICE.seed }),
      signal: AbortSignal.timeout(90_000),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      console.error("[studio/voice]", res.status, detail.slice(0, 300));
      const msg = res.status === 401 ? "ElevenLabs rejected the API key." : res.status === 404 ? `The brand voice (${BRAND_VOICE.name}) wasn't found in your ElevenLabs account.` : res.status === 429 ? "ElevenLabs is busy or your quota is used up. Try again later." : "ElevenLabs couldn't make the audio. Try again.";
      return NextResponse.json({ error: msg }, { status: 502 });
    }
    const data = (await res.json()) as { audio_base64: string; alignment?: Alignment };
    const alignment = data.alignment ?? null;
    const seconds = alignment?.character_end_times_seconds.at(-1) ?? null;
    await saveClip({ id, kind: "voice", label: text, audio: Buffer.from(data.audio_base64, "base64"), alignment, seconds }).catch((e) => console.error("[studio/voice] library save", e));
    return NextResponse.json({ id, audio: data.audio_base64, alignment, cached: false });
  } catch (e) {
    console.error("[studio/voice]", e);
    return NextResponse.json({ error: "ElevenLabs didn't answer in time. Try a shorter script." }, { status: 504 });
  }
}
