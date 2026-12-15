// Saving photos and videos to Cloudflare R2 (the primary store; see lib/media.ts
// for the address scheme). Server only.
//
// Photos: one compression pass picks the quality (WebP, ~150 KB at 1600 px,
// never visibly worse: lib/media-compress), then the same quality is used for
// every ready-made size, plus a 1200 px JPEG for share cards and emails.
// Videos: compressed to ~5-10 MB (max 720p) when bigger, with a poster frame.

import { randomBytes } from "crypto";
import { MEDIA_JPEG_WIDTH, MEDIA_WIDTHS, mediaBase } from "./media";
import { compressImage, compressVideo, videoPoster } from "./media-compress";
import { r2Configured, r2Exists, r2Put } from "./r2";

/**
 * New uploads go to R2 once it's switched on with MEDIA_STORAGE=r2 (only after
 * media.dukanigeria.com is connected to the bucket, or new photos would break).
 * Until then everything keeps using Cloudinary exactly as before.
 */
export function mediaStoreReady(): boolean {
  return r2Configured() && process.env.MEDIA_STORAGE === "r2";
}

const newId = () => randomBytes(12).toString("base64url");

export interface StoredImage {
  /** The address to save (the 1600 px size); pages pick smaller sizes from it */
  url: string;
  id: string;
  width: number;
  height: number;
  /** Bytes of the main (1600) size */
  bytes: number;
}

/**
 * Compress a photo, make its sizes and save them all to R2. Throws if any
 * upload fails, so a half-saved photo is never returned.
 */
export async function storeImage(input: Buffer, opts: { id?: string } = {}): Promise<StoredImage> {
  if (!mediaStoreReady()) throw new Error("Media storage (R2) is not configured");
  const sharp = (await import("sharp")).default;
  const id = opts.id ?? newId();

  // One pass to find the quality (and size) that fits ~150 KB without visible loss
  const master = await compressImage(input);
  if (master.format !== "webp") throw new Error("Animated images are not supported here");
  const q = master.quality ?? 82;
  const base = sharp(input, { failOn: "none" }).rotate();

  const sizes = await Promise.all(
    MEDIA_WIDTHS.map(async (w) => {
      // The biggest size is the master itself; smaller ones reuse its quality
      if (w === MEDIA_WIDTHS[MEDIA_WIDTHS.length - 1]) return { w, buf: master.buffer };
      const target = Math.min(w, master.width);
      const buf = await base.clone().resize(target, target, { fit: "inside", withoutEnlargement: true }).webp({ quality: q, effort: 4, smartSubsample: true }).toBuffer();
      return { w, buf };
    }),
  );
  const jpeg = await base
    .clone()
    .resize(MEDIA_JPEG_WIDTH, MEDIA_JPEG_WIDTH, { fit: "inside", withoutEnlargement: true })
    .flatten({ background: "#ffffff" }) // JPEG has no transparency
    .jpeg({ quality: 80, mozjpeg: true })
    .toBuffer();

  await Promise.all([
    ...sizes.map(({ w, buf }) => r2Put(`i/${id}/${w}.webp`, buf, "image/webp")),
    r2Put(`i/${id}/${MEDIA_JPEG_WIDTH}.jpg`, jpeg, "image/jpeg"),
  ]);
  return { url: `${mediaBase()}/i/${id}/${MEDIA_WIDTHS[MEDIA_WIDTHS.length - 1]}.webp`, id, width: master.width, height: master.height, bytes: master.bytes };
}

/** Every file of a stored photo is really there (used before switching a migrated photo over). */
export async function verifyStoredImage(id: string): Promise<boolean> {
  const keys = [...MEDIA_WIDTHS.map((w) => `i/${id}/${w}.webp`), `i/${id}/${MEDIA_JPEG_WIDTH}.jpg`];
  return (await Promise.all(keys.map((k) => r2Exists(k)))).every(Boolean);
}

export interface StoredVideo {
  url: string;
  posterUrl: string | null;
  bytes: number;
  compressed: boolean;
}

/** Compress (when over 10 MB), make a poster frame, save both to R2. */
export async function storeVideo(input: Buffer, durationSeconds: number | null, opts: { id?: string } = {}): Promise<StoredVideo> {
  if (!mediaStoreReady()) throw new Error("Media storage (R2) is not configured");
  const id = opts.id ?? newId();
  const smaller = await compressVideo(input, durationSeconds ?? 60);
  const body = smaller ?? input;
  const poster = await videoPoster(body);
  await r2Put(`v/${id}.mp4`, body, "video/mp4");
  if (poster) await r2Put(`v/${id}.jpg`, poster, "image/jpeg");
  return { url: `${mediaBase()}/v/${id}.mp4`, posterUrl: poster ? `${mediaBase()}/v/${id}.jpg` : null, bytes: body.length, compressed: !!smaller };
}
