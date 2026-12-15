-- Trust signals: optional verification reviewed by Duka admins.
-- The app also creates these on first use (src/lib/store-trust.ts).
ALTER TABLE stores ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ;
CREATE TABLE IF NOT EXISTS store_verifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  kind TEXT NOT NULL CHECK (kind IN ('cac', 'id')),
  business_name TEXT NOT NULL,
  reg_number TEXT,
  -- The uploaded document: admin-only, deleted (set NULL) once reviewed
  doc_mime TEXT,
  doc_data BYTEA,
  note TEXT,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ,
  reviewed_by TEXT
);
CREATE INDEX IF NOT EXISTS idx_store_verifications_store ON store_verifications (store_id, submitted_at DESC);
CREATE INDEX IF NOT EXISTS idx_store_verifications_pending ON store_verifications (submitted_at) WHERE status = 'pending';
