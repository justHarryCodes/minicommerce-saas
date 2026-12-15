import { NextRequest, NextResponse } from "next/server";
import { verifySession } from "@/lib/auth";
import { queryOne } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import { DOC_MAX_BYTES, DOC_TYPES, submitVerification, TRUST_RULES, trustFor, vendorVerification } from "@/lib/store-trust";

/** Status plus the earned badges, for the Settings card */
async function view(storeId: string) {
  const [v, trust] = await Promise.all([vendorVerification(storeId), trustFor([storeId]).then((m) => m.get(storeId) ?? null)]);
  return { ...v, trust, rules: TRUST_RULES };
}

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ storeId: string }> };

async function ownStore(storeId: string) {
  const user = await verifySession();
  if (!user) return null;
  return queryOne<{ id: string }>("SELECT id FROM stores WHERE id = $1 AND owner_id = $2", [storeId, user.firebaseUid]);
}

// GET: the store's verification status
export async function GET(_req: NextRequest, { params }: Ctx) {
  const store = await ownStore((await params).storeId);
  if (!store) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(await view(store.id));
}

// POST (multipart): kind=cac|id, businessName, regNumber?, file
// The file stays private: admins see it once, then it's deleted.
export async function POST(req: NextRequest, { params }: Ctx) {
  const limited = await checkRateLimit(req, { key: "rl:verify-submit", max: 5, window: 3600 });
  if (limited) return limited;
  const store = await ownStore((await params).storeId);
  if (!store) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: "Upload your document" }, { status: 400 });
  const kind = form.get("kind");
  const businessName = String(form.get("businessName") ?? "").trim().slice(0, 120);
  const regNumber = String(form.get("regNumber") ?? "").trim().slice(0, 40) || null;
  const file = form.get("file");
  if (kind !== "cac" && kind !== "id") return NextResponse.json({ error: "Choose a document type" }, { status: 422 });
  if (businessName.length < 2) return NextResponse.json({ error: "Add the business or owner name on the document" }, { status: 422 });
  if (kind === "cac" && (!regNumber || !/^(RC|BN|IT)?\s*-?\s*\d{4,10}$/i.test(regNumber))) {
    return NextResponse.json({ error: "Add the RC or BN number from the certificate" }, { status: 422 });
  }
  if (!(file instanceof File) || file.size === 0) return NextResponse.json({ error: "Upload your document" }, { status: 422 });
  if (!DOC_TYPES.includes(file.type)) return NextResponse.json({ error: "Upload a photo (JPG, PNG) or a PDF" }, { status: 422 });
  if (file.size > DOC_MAX_BYTES) return NextResponse.json({ error: "The file is too large (max 5 MB)" }, { status: 422 });

  const r = await submitVerification(store.id, { kind, businessName, regNumber, mime: file.type, data: Buffer.from(await file.arrayBuffer()) });
  if (r.error) return NextResponse.json({ error: r.error }, { status: 409 });
  return NextResponse.json(await view(store.id));
}
