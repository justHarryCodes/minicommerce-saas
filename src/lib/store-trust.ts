// Trust signals shoppers see in the Duka app.
//
// Earned (automatic, every store): orders delivered, how reliably orders get
// delivered rather than cancelled, time on Duka, and shoppers' approved
// product reviews. No paperwork.
// Verified (optional): the vendor uploads a business registration (CAC)
// certificate or an owner ID, and a Duka admin checks it by hand. No paid
// ID-check service. The document is kept in the database (never on the public
// media server), shown only to admins, and deleted once the request is
// reviewed: only the outcome is kept.
import { query, queryOne } from "./db";
import { getOrSet, cacheDel } from "./redis";

export type TrustBadge = "verified" | "top_rated" | "top_seller" | "reliable" | "established";

export interface StoreTrust {
  verified: boolean;
  /** Orders delivered, all time */
  delivered: number;
  /** Year the store joined Duka */
  since: number;
  /** Average of approved product reviews (null under 3 reviews) and how many */
  rating: number | null;
  reviews: number;
  badges: TrustBadge[];
}

/** Badge rules (kept here so the dashboard can explain them) */
export const TRUST_RULES = {
  topSellerDelivered: 50,
  reliableMinOrders: 10,
  reliableMaxCancelRate: 0.05,
  reliableWindowDays: 180,
  establishedDays: 365,
  topRatedMinReviews: 10,
  topRatedMinRating: 4.5,
  ratingMinReviews: 3,
};

/* Keep in step with migrations/store_trust.sql */
const STATEMENTS = [
  "ALTER TABLE stores ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ",
  `CREATE TABLE IF NOT EXISTS store_verifications (
     id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
     store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
     status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
     kind TEXT NOT NULL CHECK (kind IN ('cac', 'id')),
     business_name TEXT NOT NULL,
     reg_number TEXT,
     doc_mime TEXT,
     doc_data BYTEA,
     note TEXT,
     submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
     reviewed_at TIMESTAMPTZ,
     reviewed_by TEXT
   )`,
  "CREATE INDEX IF NOT EXISTS idx_store_verifications_store ON store_verifications (store_id, submitted_at DESC)",
  "CREATE INDEX IF NOT EXISTS idx_store_verifications_pending ON store_verifications (submitted_at) WHERE status = 'pending'",
];

let ready: Promise<void> | null = null;
export function ensureTrust(): Promise<void> {
  ready ??= (async () => {
    for (const s of STATEMENTS) await query(s);
  })().catch((e) => {
    ready = null;
    throw e;
  });
  return ready;
}

const cacheKey = (storeId: string) => `trust:v2:${storeId}`;

/** Trust for many stores at once (cached an hour each). */
export async function trustFor(storeIds: string[]): Promise<Map<string, StoreTrust>> {
  const out = new Map<string, StoreTrust>();
  const ids = [...new Set(storeIds)].filter(Boolean);
  if (!ids.length) return out;
  await ensureTrust();
  await Promise.all(
    ids.map(async (id) => {
      const t = await getOrSet(cacheKey(id), () => computeTrust([id]).then((m) => m.get(id) ?? null), 3600).catch(() => null);
      if (t) out.set(id, t);
    }),
  );
  return out;
}

async function computeTrust(ids: string[]): Promise<Map<string, StoreTrust>> {
  const R = TRUST_RULES;
  const ratings = new Map<string, { avg: number; n: number }>();
  try {
    const rs = await query<{ store_id: string; avg: string; n: number }>(
      "SELECT store_id, AVG(rating) AS avg, COUNT(*)::int AS n FROM reviews WHERE store_id = ANY($1::uuid[]) AND is_approved = true GROUP BY store_id",
      [ids],
    );
    for (const r of rs) ratings.set(r.store_id, { avg: Number(r.avg), n: r.n });
  } catch (e) {
    if ((e as { code?: string })?.code !== "42P01") throw e; // no reviews table yet
  }
  const rows = await query<{ id: string; verified: boolean; created_at: string; delivered: number; recent_done: number; recent_cancelled: number }>(
    `SELECT s.id, s.verified_at IS NOT NULL AS verified, s.created_at,
            COUNT(o.id) FILTER (WHERE o.order_status = 'delivered')::int AS delivered,
            COUNT(o.id) FILTER (WHERE o.created_at > NOW() - INTERVAL '${R.reliableWindowDays} days' AND o.order_status IN ('delivered', 'cancelled'))::int AS recent_done,
            COUNT(o.id) FILTER (WHERE o.created_at > NOW() - INTERVAL '${R.reliableWindowDays} days' AND o.order_status = 'cancelled')::int AS recent_cancelled
       FROM stores s LEFT JOIN orders o ON o.store_id = s.id
      WHERE s.id = ANY($1::uuid[])
      GROUP BY s.id`,
    [ids],
  );
  const out = new Map<string, StoreTrust>();
  for (const r of rows) {
    const created = new Date(r.created_at);
    const badges: TrustBadge[] = [];
    const rt = ratings.get(r.id);
    if (r.verified) badges.push("verified");
    if (rt && rt.n >= R.topRatedMinReviews && rt.avg >= R.topRatedMinRating) badges.push("top_rated");
    if (r.delivered >= R.topSellerDelivered) badges.push("top_seller");
    if (r.recent_done >= R.reliableMinOrders && r.recent_cancelled / r.recent_done <= R.reliableMaxCancelRate) badges.push("reliable");
    if (Date.now() - created.getTime() >= R.establishedDays * 86400_000) badges.push("established");
    out.set(r.id, {
      verified: r.verified,
      delivered: r.delivered,
      since: created.getFullYear(),
      rating: rt && rt.n >= R.ratingMinReviews ? Math.round(rt.avg * 10) / 10 : null,
      reviews: rt?.n ?? 0,
      badges,
    });
  }
  return out;
}

export async function clearTrust(storeId: string) {
  await cacheDel(cacheKey(storeId)).catch(() => {});
}

/* ───────────────────────── Verification requests ───────────────────────── */

export interface VerificationSummary {
  id: string;
  status: "pending" | "approved" | "rejected";
  kind: "cac" | "id";
  business_name: string;
  reg_number: string | null;
  note: string | null;
  submitted_at: string;
  reviewed_at: string | null;
}

export interface VendorVerification {
  verified_at: string | null;
  latest: VerificationSummary | null;
}

export const DOC_MAX_BYTES = 5 * 1024 * 1024;
export const DOC_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

export async function vendorVerification(storeId: string): Promise<VendorVerification> {
  await ensureTrust();
  const [store, latest] = await Promise.all([
    queryOne<{ verified_at: string | null }>("SELECT verified_at FROM stores WHERE id = $1", [storeId]),
    queryOne<VerificationSummary>(
      `SELECT id, status, kind, business_name, reg_number, note, submitted_at, reviewed_at
         FROM store_verifications WHERE store_id = $1 ORDER BY submitted_at DESC LIMIT 1`,
      [storeId],
    ),
  ]);
  return { verified_at: store?.verified_at ?? null, latest: latest ?? null };
}

export async function submitVerification(
  storeId: string,
  input: { kind: "cac" | "id"; businessName: string; regNumber: string | null; mime: string; data: Buffer },
): Promise<{ error?: string }> {
  await ensureTrust();
  const pending = await queryOne<{ id: string }>("SELECT id FROM store_verifications WHERE store_id = $1 AND status = 'pending'", [storeId]);
  if (pending) return { error: "Your request is already being reviewed." };
  await query(
    `INSERT INTO store_verifications (store_id, kind, business_name, reg_number, doc_mime, doc_data)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [storeId, input.kind, input.businessName, input.regNumber, input.mime, input.data],
  );
  return {};
}

export interface AdminVerificationRow extends VerificationSummary {
  store_id: string;
  store_name: string;
  store_slug: string;
  store_email: string | null;
  has_document: boolean;
  reviewed_by: string | null;
  store_verified: boolean;
}

export async function listVerifications(status: "pending" | "reviewed"): Promise<AdminVerificationRow[]> {
  await ensureTrust();
  return query<AdminVerificationRow>(
    `SELECT v.id, v.status, v.kind, v.business_name, v.reg_number, v.note, v.submitted_at, v.reviewed_at, v.reviewed_by,
            v.doc_data IS NOT NULL AS has_document,
            s.id AS store_id, s.name AS store_name, s.slug AS store_slug, COALESCE(s.owner_email, s.email) AS store_email,
            s.verified_at IS NOT NULL AS store_verified
       FROM store_verifications v JOIN stores s ON s.id = v.store_id
      WHERE ${status === "pending" ? "v.status = 'pending'" : "v.status <> 'pending'"}
      ORDER BY ${status === "pending" ? "v.submitted_at ASC" : "v.reviewed_at DESC"}
      LIMIT 200`,
  );
}

export async function verificationDocument(id: string): Promise<{ mime: string; data: Buffer } | null> {
  await ensureTrust();
  const r = await queryOne<{ doc_mime: string | null; doc_data: Buffer | null }>("SELECT doc_mime, doc_data FROM store_verifications WHERE id = $1", [id]);
  return r?.doc_data && r.doc_mime ? { mime: r.doc_mime, data: r.doc_data } : null;
}

/** Approve or reject. The document is deleted either way. */
export async function reviewVerification(id: string, approve: boolean, note: string | null, adminEmail: string): Promise<{ storeId: string; storeName: string; email: string | null } | null> {
  await ensureTrust();
  const v = await queryOne<{ store_id: string; store_name: string; email: string | null }>(
    `UPDATE store_verifications v SET status = $2, note = $3, reviewed_at = NOW(), reviewed_by = $4, doc_data = NULL
       FROM stores s
      WHERE v.id = $1 AND v.status = 'pending' AND s.id = v.store_id
      RETURNING v.store_id, s.name AS store_name, COALESCE(s.owner_email, s.email) AS email`,
    [id, approve ? "approved" : "rejected", note, adminEmail],
  );
  if (!v) return null;
  if (approve) await query("UPDATE stores SET verified_at = NOW() WHERE id = $1", [v.store_id]);
  await clearTrust(v.store_id);
  return { storeId: v.store_id, storeName: v.store_name, email: v.email };
}

/** Take the badge away (e.g. a reported store). */
export async function revokeVerification(storeId: string): Promise<void> {
  await ensureTrust();
  await query("UPDATE stores SET verified_at = NULL WHERE id = $1", [storeId]);
  await clearTrust(storeId);
}
