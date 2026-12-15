import { NextResponse } from "next/server";
import { androidFingerprints, APP_PACKAGE } from "@/lib/app-links";

// Android App Links: proves dukanigeria.com belongs to the Duka app, so its
// /p/ and /s/ links open the app. Needs ANDROID_APP_SHA256 (from
// `eas credentials -p android` → SHA256 Fingerprint; comma-separate several,
// e.g. the upload key and Google Play's app-signing key).
export const dynamic = "force-dynamic";

export function GET() {
  const fingerprints = androidFingerprints();
  const body = fingerprints.length
    ? [{ relation: ["delegate_permission/common.handle_all_urls"], target: { namespace: "android_app", package_name: APP_PACKAGE, sha256_cert_fingerprints: fingerprints } }]
    : [];
  return NextResponse.json(body, { headers: { "Cache-Control": "public, max-age=3600" } });
}
