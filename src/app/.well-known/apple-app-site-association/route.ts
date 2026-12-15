import { NextResponse } from "next/server";
import { APP_BUNDLE_ID } from "@/lib/app-links";

// iOS Universal Links: lets the Duka app open dukanigeria.com/p/… and /s/…
// links. Needs APPLE_TEAM_ID (Apple Developer account → Membership).
// Served as JSON with no file extension, as Apple requires.
export const dynamic = "force-dynamic";

export function GET() {
  const team = (process.env.APPLE_TEAM_ID ?? "").trim();
  const appID = /^[A-Z0-9]{10}$/.test(team) ? `${team}.${APP_BUNDLE_ID}` : null;
  const body = {
    applinks: {
      apps: [],
      details: appID
        ? [
            { appIDs: [appID], components: [{ "/": "/p/*" }, { "/": "/s/*" }] },
            { appID, paths: ["/p/*", "/s/*"] },
          ]
        : [],
    },
  };
  return NextResponse.json(body, { headers: { "Cache-Control": "public, max-age=3600" } });
}
