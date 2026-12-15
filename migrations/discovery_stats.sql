-- In-app discovery activity per store per day (Duka app), for the vendor's
-- "Duka app" analytics. The app also creates it on first use (src/lib/discovery-stats.ts).
-- kind: impression | store_open | product_view | save | add_to_cart | checkout
CREATE TABLE IF NOT EXISTS discovery_daily (
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  day DATE NOT NULL,
  kind TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (store_id, day, kind)
);
