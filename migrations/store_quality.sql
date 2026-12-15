-- Store quality score (0-100) used to rank stores in the Duka app.
-- Recomputed by the scheduled jobs; the app also creates it on first use (src/lib/store-quality.ts).
CREATE TABLE IF NOT EXISTS store_quality (
  store_id UUID PRIMARY KEY REFERENCES stores(id) ON DELETE CASCADE,
  score REAL NOT NULL,
  parts JSONB NOT NULL DEFAULT '{}',
  computed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
