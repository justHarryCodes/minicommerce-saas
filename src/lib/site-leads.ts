// Landing-page welcome guide answers (see site-leads-shared.ts). Each answer
// is saved as it comes in, so a visitor who stops after two questions still
// counts. Admin -> Leads -> Website visitors lists them for follow-up.
import { query, queryOne } from "./db";
import type { LeadStep } from "./site-leads-shared";

export const SITE_LEAD_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS site_leads (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visitor_id   TEXT NOT NULL UNIQUE,
  offer        TEXT,
  what         TEXT,
  channel      TEXT,
  pain         TEXT,
  contact      TEXT,
  contact_kind TEXT CHECK (contact_kind IN ('whatsapp', 'email')),
  status       TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'converted', 'not_interested')),
  source       TEXT,
  referrer     TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
)`,
  `CREATE INDEX IF NOT EXISTS idx_site_leads_created ON site_leads (created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_site_leads_contact ON site_leads (created_at DESC) WHERE contact IS NOT NULL`,
];

let ready = false;
export async function ensureSiteLeads(): Promise<void> {
  if (ready) return;
  for (const st of SITE_LEAD_STATEMENTS) await query(st);
  ready = true;
}

const COLUMN: Record<Exclude<LeadStep, "contact">, string> = { offer: "offer", what: "what", channel: "channel", pain: "pain" };

/** Save one answer (insert the visitor's row on their first answer). */
export async function saveLeadAnswer(
  visitorId: string,
  step: LeadStep,
  value: string,
  meta: { contactKind?: "whatsapp" | "email"; source?: string | null; referrer?: string | null },
): Promise<void> {
  await ensureSiteLeads();
  if (step === "contact") {
    await query(
      `INSERT INTO site_leads (visitor_id, contact, contact_kind, source, referrer) VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (visitor_id) DO UPDATE SET contact = EXCLUDED.contact, contact_kind = EXCLUDED.contact_kind, updated_at = NOW()`,
      [visitorId, value, meta.contactKind ?? null, meta.source ?? null, meta.referrer ?? null],
    );
    return;
  }
  const col = COLUMN[step];
  // col comes from a fixed map, never from the request
  await query(
    `INSERT INTO site_leads (visitor_id, ${col}, source, referrer) VALUES ($1, $2, $3, $4)
     ON CONFLICT (visitor_id) DO UPDATE SET ${col} = EXCLUDED.${col}, updated_at = NOW()`,
    [visitorId, value, meta.source ?? null, meta.referrer ?? null],
  );
}

export interface SiteLead {
  id: string;
  offer: string | null;
  what: string | null;
  channel: string | null;
  pain: string | null;
  contact: string | null;
  contact_kind: "whatsapp" | "email" | null;
  status: "new" | "contacted" | "converted" | "not_interested";
  source: string | null;
  referrer: string | null;
  created_at: string;
  updated_at: string;
  /** A Duka store already uses this WhatsApp number or email */
  store_slug: string | null;
}

export async function listSiteLeads(opts: { withContactOnly?: boolean; limit?: number } = {}): Promise<SiteLead[]> {
  await ensureSiteLeads();
  return query<SiteLead>(
    `SELECT l.*,
       (SELECT s.slug FROM stores s
         WHERE s.deleted_at IS NULL AND l.contact IS NOT NULL AND (
           (l.contact_kind = 'email' AND lower(s.owner_email) = l.contact)
           OR (l.contact_kind = 'whatsapp' AND (
             regexp_replace(COALESCE(s.whatsapp, ''), '\\D', '', 'g') IN (l.contact, '0' || substr(l.contact, 4))
             OR regexp_replace(COALESCE(s.phone, ''), '\\D', '', 'g') IN (l.contact, '0' || substr(l.contact, 4))))
         ) LIMIT 1) AS store_slug
     FROM site_leads l
     ${opts.withContactOnly ? "WHERE l.contact IS NOT NULL" : ""}
     ORDER BY l.created_at DESC LIMIT $1`,
    [opts.limit ?? 300],
  );
}

export async function siteLeadStats(): Promise<{ visitors: number; answered: number; contacts: number; week: number }> {
  await ensureSiteLeads();
  const r = await queryOne<{ visitors: number; answered: number; contacts: number; week: number }>(
    `SELECT COUNT(*)::int AS visitors,
            COUNT(*) FILTER (WHERE what IS NOT NULL)::int AS answered,
            COUNT(*) FILTER (WHERE contact IS NOT NULL)::int AS contacts,
            COUNT(*) FILTER (WHERE contact IS NOT NULL AND created_at > NOW() - INTERVAL '7 days')::int AS week
       FROM site_leads`,
  );
  return r ?? { visitors: 0, answered: 0, contacts: 0, week: 0 };
}

export async function setSiteLeadStatus(id: string, status: SiteLead["status"]): Promise<boolean> {
  await ensureSiteLeads();
  const r = await query(`UPDATE site_leads SET status = $2, updated_at = NOW() WHERE id = $1 RETURNING id`, [id, status]);
  return r.length > 0;
}
