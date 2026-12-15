-- Store location for "Vendors near me" in the Duka mobile app.
-- The app also adds these on first use (src/lib/store-location.ts).
ALTER TABLE stores ADD COLUMN IF NOT EXISTS location_state TEXT;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS location_area TEXT;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS location_lat DOUBLE PRECISION;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS location_lng DOUBLE PRECISION;
-- area | state | states (delivery_states) | nationwide
ALTER TABLE stores ADD COLUMN IF NOT EXISTS delivery_reach TEXT NOT NULL DEFAULT 'state';
ALTER TABLE stores ADD COLUMN IF NOT EXISTS delivery_states TEXT[] NOT NULL DEFAULT '{}';
-- 'vendor' once confirmed, 'guess' when filled in from past orders
ALTER TABLE stores ADD COLUMN IF NOT EXISTS location_source TEXT;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS location_updated_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS idx_stores_location_state ON stores (location_state) WHERE is_active = true;
