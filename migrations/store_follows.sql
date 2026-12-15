-- Shoppers following stores in the Duka app (anonymous install id, no account).
-- The app also creates it on first use (src/lib/follows.ts).
CREATE TABLE IF NOT EXISTS store_follows (
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  device_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (store_id, device_id)
);
CREATE INDEX IF NOT EXISTS idx_store_follows_device ON store_follows (device_id);
