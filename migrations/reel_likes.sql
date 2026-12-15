-- Reel likes from the Duka app (one per phone). Also created on first use (src/lib/reel-likes.ts).
ALTER TABLE reels ADD COLUMN IF NOT EXISTS like_count INTEGER NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS reel_likes (
  reel_id UUID NOT NULL REFERENCES reels(id) ON DELETE CASCADE,
  device_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (reel_id, device_id)
);
