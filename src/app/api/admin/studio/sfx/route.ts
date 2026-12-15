import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifyAdminSession } from "@/lib/admin-auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { getClip, hasClips, saveClip, sfxClipId } from "@/lib/studio/audio-library";
import { SFX_PACK, elevenFetch, sfxSpec } from "@/lib/studio/brand-voice";

// Studio: the brand sound pack (whoosh, talking drum, pop, tap, ka-ching,
// notification), made once with ElevenLabs Sound Effects and saved in the
// sound library. GET lists the pack and what's saved; POST returns one
// sound, making it first if it isn't saved yet (admins only).

const Schema = z.object({ id: z.string() });

export async function GET() {
  const admin = await verifyAdminSession();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const saved = await hasClips(SFX_PACK.map(sfxClipId)).catch(() => new Set<string>());
  return NextResponse.json({
    enabled: Boolean(process.env.ELEVENLABS_API_KEY),
    pack: SFX_PACK.map((s) => ({ id: s.id, name: s.name, saved: saved.has(sfxClipId(s)) })),
  });
}

export async function POST(req: NextRequest) {
  const admin = await verifyAdminSession();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = Schema.safeParse(await req.json().catch(() => null));
  const spec = parsed.success ? sfxSpec(parsed.data.id) : undefined;
  if (!spec) return NextResponse.json({ error: "Unknown sound" }, { status: 422 });
  const id = sfxClipId(spec);

  const saved = await getClip(id).catch(() => null);
  if (saved) return NextResponse.json({ id: spec.id, audio: saved.audio.toString("base64"), cached: true });

  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) return NextResponse.json({ error: "ElevenLabs isn't set up (ELEVENLABS_API_KEY is missing)." }, { status: 503 });
  const limited = await checkRateLimit(req, { key: "ai:studio-sfx", max: 30, window: 3600, message: "Sound limit reached. Try again in an hour." });
  if (limited) return limited;

  try {
    const res = await elevenFetch("https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128", {
      method: "POST",
      headers: { "xi-api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({ text: spec.prompt, duration_seconds: spec.seconds, prompt_influence: 0.6 }),
      signal: AbortSignal.timeout(60_000),
    });
    if (!res.ok) {
      console.error("[studio/sfx]", res.status, (await res.text().catch(() => "")).slice(0, 300));
      return NextResponse.json({ error: res.status === 401 ? "ElevenLabs rejected the API key." : res.status === 429 ? "ElevenLabs is busy or your quota is used up." : "ElevenLabs couldn't make that sound." }, { status: 502 });
    }
    const audio = Buffer.from(await res.arrayBuffer());
    await saveClip({ id, kind: "sfx", label: spec.name, audio, alignment: null, seconds: spec.seconds }).catch((e) => console.error("[studio/sfx] library save", e));
    return NextResponse.json({ id: spec.id, audio: audio.toString("base64"), cached: false });
  } catch (e) {
    console.error("[studio/sfx]", e);
    return NextResponse.json({ error: "ElevenLabs didn't answer in time." }, { status: 504 });
  }
}
