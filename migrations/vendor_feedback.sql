-- Post-signup vendor feedback survey (src/lib/vendor-feedback.ts). One row per
-- store: created on their first skip or answer. status 'answered' rows are the
-- responses Admin -> Feedback lists; 'declined' means they skipped too often
-- and won't be asked again. Also created on first use by src/lib/vendor-feedback.ts.
CREATE TABLE IF NOT EXISTS vendor_feedback (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id         UUID NOT NULL UNIQUE REFERENCES stores(id) ON DELETE CASCADE,
  respondent_uid   TEXT,
  status           TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'answered', 'declined')),
  skip_count       INT NOT NULL DEFAULT 0,
  next_ask_at      TIMESTAMPTZ,
  plan_id          UUID,
  plan_name        TEXT,
  is_pro           BOOLEAN NOT NULL DEFAULT false,
  signup_rating    SMALLINT CHECK (signup_rating BETWEEN 1 AND 5),
  interface_rating SMALLINT CHECK (interface_rating BETWEEN 1 AND 5),
  recommend        SMALLINT CHECK (recommend BETWEEN 0 AND 10),
  chose_reasons    TEXT[] NOT NULL DEFAULT '{}',
  sold_before      TEXT,
  confusing        TEXT,
  improve          TEXT,
  submitted_at     TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_vendor_feedback_submitted ON vendor_feedback (submitted_at DESC) WHERE status = 'answered';
