import { NextRequest, NextResponse } from "next/server";
import { verifyAdminSession } from "@/lib/admin-auth";
import { listClips } from "@/lib/studio/audio-library";

// Studio: what's in the sound library (saved voice lines and sound effects), newest use first.
export async function GET(req: NextRequest) {
  const admin = await verifyAdminSession();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const kind = req.nextUrl.searchParams.get("kind");
  const clips = await listClips(kind === "voice" || kind === "sfx" ? kind : undefined).catch(() => []);
  return NextResponse.json({ clips });
}
