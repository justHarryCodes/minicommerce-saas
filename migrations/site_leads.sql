-- Landing-page welcome guide answers (src/lib/site-leads.ts): what a visitor
-- sells, where they sell, what they need, and (if they choose) a WhatsApp
-- number or email for a free setup plan. One row per browser (visitor_id).
-- Also created on first use by src/lib/site-leads.ts.
CREATE TABLE IF NOT EXISTS site_leads (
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
);
CREATE INDEX IF NOT EXISTS idx_site_leads_created ON site_leads (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_site_leads_contact ON site_leads (created_at DESC) WHERE contact IS NOT NULL;
