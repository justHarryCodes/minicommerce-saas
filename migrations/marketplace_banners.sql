-- Marketplace banners shown in the Duka mobile app (Admin → Banners).
-- A placement with no rows shows Duka's built-in defaults (src/lib/banners-shared.ts).
-- The app also creates this table on first use (src/lib/banners.ts).
CREATE TABLE IF NOT EXISTS marketplace_banners (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  placement   TEXT NOT NULL,
  badge       TEXT,
  title       TEXT,
  subtitle    TEXT,
  cta_label   TEXT,
  image_url   TEXT,
  bg_color    TEXT NOT NULL DEFAULT '#09090B',
  text_tone   TEXT NOT NULL DEFAULT 'light' CHECK (text_tone IN ('light', 'dark')),
  link_type   TEXT NOT NULL DEFAULT 'none' CHECK (link_type IN ('none', 'category', 'store', 'product', 'url')),
  link_value  TEXT,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  is_active   BOOLEAN NOT NULL DEFAULT true,
  starts_at   TIMESTAMPTZ,
  ends_at     TIMESTAMPTZ,
  default_key TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by  TEXT
);
CREATE INDEX IF NOT EXISTS idx_marketplace_banners_placement ON marketplace_banners (placement, sort_order);
