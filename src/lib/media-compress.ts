// Compression for uploads, so stores load fast on Nigerian mobile data
// without photos or videos looking worse.
//
//   Images: WebP at the highest quality that fits ~150 KB (most product
//           photos land around 60-150 KB at 1600 px). It starts at a quality
//           that looks the same as the original and only steps down, or
//           shrinks the size, when a photo is unusually detailed.
//   Videos: H.264 MP4, at most 720p, bitrate worked out from the length so the
//           file is about 5-10 MB. Videos already under 10 MB are left alone.

import { spawn } from "child_process";
import { promises as fs } from "fs";
import os from "os";
import path from "path";

export const IMAGE_TARGET_BYTES = 150 * 1024;
const IMAGE_MAX_DIM = 1600;
/** Below this the eye starts to notice; we'd rather shrink the size than go lower */
const QUALITY_STEPS = [86, 78, 70];
const SIZE_STEPS = [1600, 1280, 1024];

export interface CompressedImage {
  buffer: Buffer;
  format: "webp" | "png";
  width: number;
  height: number;
  bytes: number;
  quality: number | null;
}

/**
 * Shrink a photo to fit about 150 KB. Keeps transparency (logos) as WebP
 * with alpha; animated images (GIF) are left as they are.
 */
export async function compressImage(input: Buffer, opts: { targetBytes?: number; maxDim?: number } = {}): Promise<CompressedImage> {
  const sharp = (await import("sharp")).default;
  const target = opts.targetBytes ?? IMAGE_TARGET_BYTES;
  const meta = await sharp(input, { animated: true }).metadata();
  if ((meta.pages ?? 1) > 1) {
    return { buffer: input, format: "png", width: meta.width ?? 0, height: meta.pageHeight ?? meta.height ?? 0, bytes: input.length, quality: null };
  }

  const sizes = SIZE_STEPS.filter((s) => s <= (opts.maxDim ?? IMAGE_MAX_DIM));
  let best: CompressedImage | null = null;
  for (const dim of sizes) {
    for (const q of QUALITY_STEPS) {
      const { data, info } = await sharp(input)
        .rotate() // respect the phone's orientation, then drop EXIF (GPS etc.)
        .resize(dim, dim, { fit: "inside", withoutEnlargement: true })
        .webp({ quality: q, effort: 4, smartSubsample: true })
        .toBuffer({ resolveWithObject: true });
      const out: CompressedImage = { buffer: data, format: "webp", width: info.width, height: info.height, bytes: data.length, quality: q };
      if (!best || out.bytes < best.bytes) best = out;
      if (out.bytes <= target) return out;
      // Far too big even at good quality: a smaller size will do better than lower quality
      if (out.bytes > target * 2.2) break;
    }
    // Image already smaller than this size: smaller steps won't change it
    if ((meta.width ?? 0) <= dim && (meta.height ?? 0) <= dim) break;
  }
  return best!;
}

/* ─────────────────────────────── Video ─────────────────────────────── */

export const VIDEO_TARGET_BYTES = 8 * 1024 * 1024; // aim for ~8 MB (inside 5-10 MB)
export const VIDEO_MAX_BYTES = 10 * 1024 * 1024;
const AUDIO_KBPS = 96;

function ffmpegPath(): string {
  if (process.env.FFMPEG_PATH) return process.env.FFMPEG_PATH;
  const p = require("ffmpeg-static") as string | null;
  if (!p) throw new Error("ffmpeg not found: install ffmpeg-static or set FFMPEG_PATH");
  return p;
}

function run(bin: string, args: string[], timeoutMs: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, { stdio: ["ignore", "ignore", "pipe"] });
    let err = "";
    child.stderr.on("data", (d: Buffer) => {
      err = (err + d.toString()).slice(-4000);
    });
    const t = setTimeout(() => child.kill("SIGKILL"), timeoutMs);
    child.on("error", reject);
    child.on("close", (code) => {
      clearTimeout(t);
      code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}: ${err.split("\n").slice(-3).join(" ")}`));
    });
  });
}

/** Video bitrate (kbps) that lands the file near the target size for this length. */
export function videoBitrateKbps(durationSeconds: number, targetBytes = VIDEO_TARGET_BYTES): number {
  const total = (targetBytes * 8) / 1000 / Math.max(1, durationSeconds); // kbps for the whole file
  // 2.5 Mbps is already excellent for 720p on a phone; 500 kbps is the floor for clear video
  return Math.round(Math.min(2500, Math.max(500, total - AUDIO_KBPS)));
}

/**
 * Compress a video file to MP4 (H.264 + AAC, max 720p, fast start for
 * streaming). Returns the output bytes, or null when it's already small
 * enough and doesn't need re-encoding.
 */
export async function compressVideo(input: Buffer, durationSeconds: number): Promise<Buffer | null> {
  if (input.length <= VIDEO_MAX_BYTES) return null;
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "duka-video-"));
  const src = path.join(dir, "in");
  const out = path.join(dir, "out.mp4");
  try {
    await fs.writeFile(src, input);
    const kbps = videoBitrateKbps(durationSeconds || 60);
    await run(
      ffmpegPath(),
      [
        "-y", "-i", src,
        // Longest side at most 1280 (720p), even sizes for H.264
        "-vf", "scale='if(gt(iw,ih),min(1280,iw),-2)':'if(gt(iw,ih),-2,min(1280,ih))'",
        "-c:v", "libx264", "-preset", "medium", "-profile:v", "main", "-pix_fmt", "yuv420p",
        "-b:v", `${kbps}k`, "-maxrate", `${Math.round(kbps * 1.4)}k`, "-bufsize", `${kbps * 2}k`,
        "-c:a", "aac", "-b:a", `${AUDIO_KBPS}k`, "-ac", "2",
        "-movflags", "+faststart",
        out,
      ],
      10 * 60_000,
    );
    const result = await fs.readFile(out);
    // Never hand back something bigger than what came in
    return result.length < input.length ? result : null;
  } finally {
    await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

/** A poster frame for a video (JPEG, longest side up to 1280 px), taken about a second in. */
export async function videoPoster(input: Buffer): Promise<Buffer | null> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "duka-poster-"));
  const src = path.join(dir, "in");
  const out = path.join(dir, "poster.jpg");
  try {
    await fs.writeFile(src, input);
    await run(
      ffmpegPath(),
      ["-y", "-ss", "1", "-i", src, "-frames:v", "1", "-vf", "scale='if(gt(iw,ih),min(1280,iw),-2)':'if(gt(iw,ih),-2,min(1280,ih))'", "-q:v", "3", out],
      60_000,
    ).catch(() =>
      // Clips shorter than a second: take the first frame
      run(ffmpegPath(), ["-y", "-i", src, "-frames:v", "1", "-q:v", "3", out], 60_000),
    );
    return await fs.readFile(out);
  } catch {
    return null;
  } finally {
    await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}
