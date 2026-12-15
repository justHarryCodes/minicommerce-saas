// Likes and shares on reels from the Duka app. Shoppers have no account, so a
// like belongs to the phone (the same device id as follows). reels.like_count
// is kept in step so the feed can show it without counting.
import { query, queryOne } from "./db";

/* Keep in step with migrations/reel_likes.sql */
const STATEMENTS = [
  "ALTER TABLE reels ADD COLUMN IF NOT EXISTS like_count INTEGER NOT NULL DEFAULT 0",
  `CREATE TABLE IF NOT EXISTS reel_likes (
     reel_id UUID NOT NULL REFERENCES reels(id) ON DELETE CASCADE,
     device_id TEXT NOT NULL,
     created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
     PRIMARY KEY (reel_id, device_id)
   )`,
];

let ready: Promise<void> | null = null;
export function ensureReelLikes(): Promise<void> {
  ready ??= (async () => {
    for (const s of STATEMENTS) await query(s);
  })().catch((e) => {
    ready = null;
    throw e;
  });
  return ready;
}

/** Like or unlike; returns the reel's like count, or null if there's no such reel. */
export async function setReelLike(device: string, reelId: string, liked: boolean): Promise<number | null> {
  await ensureReelLikes();
  const changed = liked
    ? await query("INSERT INTO reel_likes (reel_id, device_id) SELECT id, $2 FROM reels WHERE id = $1 AND is_active = true ON CONFLICT DO NOTHING RETURNING 1", [reelId, device])
    : await query("DELETE FROM reel_likes WHERE reel_id = $1 AND device_id = $2 RETURNING 1", [reelId, device]);
  const row = changed.length
    ? await queryOne<{ like_count: number }>(
        `UPDATE reels SET like_count = GREATEST(0, like_count + ${liked ? 1 : -1}) WHERE id = $1 RETURNING like_count`,
        [reelId],
      )
    : await queryOne<{ like_count: number }>("SELECT like_count FROM reels WHERE id = $1 AND is_active = true", [reelId]);
  return row ? row.like_count : null;
}

export async function countReelShare(reelId: string): Promise<void> {
  await query("UPDATE reels SET share_count = share_count + 1 WHERE id = $1 AND is_active = true", [reelId]);
}
