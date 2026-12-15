-- Self-serve promotions in the Duka app (src/lib/promotions.ts creates these on first use).
CREATE TABLE IF NOT EXISTS promotions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('featured_store', 'promoted_products', 'home_banner')),
  product_ids UUID[] NOT NULL DEFAULT '{}',
  banner JSONB,
  target_state TEXT,
  days INTEGER NOT NULL CHECK (days BETWEEN 1 AND 90),
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  amount NUMERIC(12, 2) NOT NULL,
  list_amount NUMERIC(12, 2) NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending_payment' CHECK (status IN ('pending_payment', 'in_review', 'scheduled', 'rejected', 'cancelled')),
  payment_reference TEXT,
  review_note TEXT,
  reviewed_by TEXT,
  reviewed_at TIMESTAMPTZ,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_promotions_store ON promotions (store_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_promotions_running ON promotions (kind, starts_at, ends_at) WHERE status IN ('scheduled', 'in_review', 'pending_payment');
CREATE TABLE IF NOT EXISTS promotion_daily (
  promotion_id UUID NOT NULL REFERENCES promotions(id) ON DELETE CASCADE,
  day DATE NOT NULL,
  views INTEGER NOT NULL DEFAULT 0,
  clicks INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (promotion_id, day)
);
-- Payments learn the new kind
ALTER TABLE payment_attempts DROP CONSTRAINT IF EXISTS payment_attempts_kind_check;
ALTER TABLE payment_attempts ADD CONSTRAINT payment_attempts_kind_check CHECK (kind IN ('order', 'subscription', 'theme', 'promotion'));
