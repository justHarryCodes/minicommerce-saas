import { NextRequest, NextResponse } from "next/server";
import { webFallback } from "@/lib/app-links";

// A shared product link (lib/app-links). With the Duka app installed the phone
// opens the app instead of calling this; otherwise: the product on the store's site.
export async function GET(_req: NextRequest, { params }: { params: Promise<{ store: string; id: string }> }) {
  const { store, id } = await params;
  const to = webFallback(store, id);
  return to ? NextResponse.redirect(to, 302) : NextResponse.redirect(new URL("/discover", _req.url), 302);
}
