import { NextRequest, NextResponse } from "next/server";
import { webFallback } from "@/lib/app-links";

// A shared store link (lib/app-links): the Duka app opens it when installed;
// otherwise this sends the shopper to the store's website.
export async function GET(req: NextRequest, { params }: { params: Promise<{ store: string }> }) {
  const to = webFallback((await params).store);
  return to ? NextResponse.redirect(to, 302) : NextResponse.redirect(new URL("/discover", req.url), 302);
}
