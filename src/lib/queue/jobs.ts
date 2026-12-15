// What the worker does for each job (see lib/queue/index.ts for the list).
// Each handler is safe to run twice: BullMQ retries a failed job.
import type { JobData, JobName } from "./index";

const MAX_VIDEO_DOWNLOAD = 400 * 1024 * 1024;

async function download(url: string, max: number): Promise<Buffer> {
  const res = await fetch(url, { signal: AbortSignal.timeout(120_000) });
  if (!res.ok) throw new Error(`download failed (${res.status})`);
  const len = Number(res.headers.get("content-length") ?? 0);
  if (len > max) throw new Error("file too large");
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > max) throw new Error("file too large");
  return buf;
}

const ext = (url: string, fallback: string) => url.split("?")[0].match(/\.([a-z0-9]{2,5})$/i)?.[1]?.toLowerCase() ?? fallback;

export const HANDLERS: { [N in JobName]: (data: JobData[N]) => Promise<unknown> } = {
  /** The compressed photo, copied to R2. */
  async "media.backup-image"({ url, publicId }) {
    const { backupKeyFor, r2Configured, r2Exists, r2Put } = await import("@/lib/r2");
    if (!r2Configured()) return { skipped: "R2 not configured" };
    const e = ext(url, "webp");
    const key = backupKeyFor("images", publicId, e);
    if (await r2Exists(key)) return { key, already: true };
    const body = await download(url, 30 * 1024 * 1024);
    await r2Put(key, body, e === "png" ? "image/png" : e === "jpg" || e === "jpeg" ? "image/jpeg" : "image/webp");
    return { key, bytes: body.length };
  },

  /**
   * A new reel: compress it to about 5-10 MB (max 720p). With R2 as primary
   * storage the small file and a poster go to R2 and the reel points there
   * (the Cloudinary upload is kept as a fallback). Otherwise: swap the smaller
   * file in on Cloudinary, delete the big original there, and back it up to R2.
   */
  async "media.reel"({ reelId, storeId }) {
    const { queryOne, query } = await import("@/lib/db");
    const reel = await queryOne<{ cloudinary_public_id: string; video_url: string; thumbnail_url: string | null; duration_seconds: number | null }>(
      "SELECT cloudinary_public_id, video_url, thumbnail_url, duration_seconds FROM reels WHERE id = $1 AND store_id = $2",
      [reelId, storeId],
    );
    if (!reel) return { skipped: "reel gone" };

    const original = await download(reel.video_url, MAX_VIDEO_DOWNLOAD);

    // Primary storage on R2: compressed video + poster there, Cloudinary copy kept as a fallback
    const { mediaStoreReady, storeVideo } = await import("@/lib/media-store");
    if (mediaStoreReady()) {
      const stored = await storeVideo(original, reel.duration_seconds ?? null, { id: `reel-${reelId}` });
      await query("UPDATE reels SET video_url = $3, thumbnail_url = COALESCE($4, thumbnail_url), updated_at = NOW() WHERE id = $1 AND store_id = $2", [
        reelId,
        storeId,
        stored.url,
        stored.posterUrl,
      ]);
      const { cacheDel, reelKey } = await import("@/lib/redis");
      await Promise.all([cacheDel(reelKey.storeFeed(storeId)), cacheDel(reelKey.trending())]);
      return { before: original.length, after: stored.bytes, compressed: stored.compressed, r2: stored.url };
    }

    const { compressVideo } = await import("@/lib/media-compress");
    const smaller = await compressVideo(original, reel.duration_seconds ?? 60);
    let publicId = reel.cloudinary_public_id;
    let finalBytes = original;

    if (smaller) {
      const cloudinary = (await import("@/lib/cloudinary-server")).default;
      const { reelFolder } = await import("@/lib/reel-media");
      const uploaded = await new Promise<{ secure_url: string; public_id: string }>((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          { resource_type: "video", folder: reelFolder(storeId), public_id: `${publicId.split("/").pop()}-c` },
          (err, res) => (err ? reject(err) : resolve(res!)),
        );
        stream.end(smaller);
      });
      // Thumbnails are built from the video's public id: point them at the new file
      const thumb = reel.thumbnail_url?.includes(reel.cloudinary_public_id) ? reel.thumbnail_url.replace(reel.cloudinary_public_id, uploaded.public_id) : reel.thumbnail_url;
      await query("UPDATE reels SET video_url = $3, cloudinary_public_id = $4, thumbnail_url = $5, updated_at = NOW() WHERE id = $1 AND store_id = $2", [
        reelId,
        storeId,
        uploaded.secure_url,
        uploaded.public_id,
        thumb,
      ]);
      await cloudinary.uploader.destroy(reel.cloudinary_public_id, { resource_type: "video", invalidate: true }).catch(() => null);
      const { cacheDel, reelKey } = await import("@/lib/redis");
      await Promise.all([cacheDel(reelKey.storeFeed(storeId)), cacheDel(reelKey.trending())]);
      publicId = uploaded.public_id;
      finalBytes = smaller;
    }

    const { backupKeyFor, r2Configured, r2Put } = await import("@/lib/r2");
    const backup = r2Configured() ? (await r2Put(backupKeyFor("videos", publicId, "mp4"), finalBytes, "video/mp4")).key : null;
    return { before: original.length, after: finalBytes.length, compressed: !!smaller, backup };
  },

  async "campaign.run"({ campaignId }) {
    const { runCampaign } = await import("@/lib/admin/campaigns");
    return runCampaign(campaignId);
  },

  async "broadcast.send"({ broadcastId, budget }) {
    const { sendBroadcastBatch } = await import("@/lib/growth-broadcasts");
    return sendBroadcastBatch(budget, broadcastId);
  },

  async "cron.tick"() {
    const { runScheduledJobs } = await import("@/lib/cron");
    return runScheduledJobs();
  },
};
