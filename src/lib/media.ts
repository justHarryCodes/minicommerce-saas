// Duka's own media on Cloudflare R2, served from media.dukanigeria.com.
// Browser-safe (no server imports).
//
// Every photo is stored once, in a few ready-made sizes, at the time it's
// uploaded (lib/media-store.ts):
//
//   https://media.dukanigeria.com/i/<id>/320.webp
//                                   /640.webp
//                                   /1080.webp
//                                   /1600.webp   <- the address saved in the database
//                                   /1200.jpg    <- for share cards, emails, crawlers
//
// Pages ask for the size they need and get the closest one at or above it,
// so a phone never downloads a 1600 px photo for a 150 px thumbnail.
// Videos: /v/<id>.mp4 with a poster at /v/<id>.jpg.

export const MEDIA_WIDTHS = [320, 640, 1080, 1600] as const;
export const MEDIA_JPEG_WIDTH = 1200;

/** The public address of the media bucket, without a trailing slash. */
export function mediaBase(): string {
  return (process.env.NEXT_PUBLIC_MEDIA_URL || "https://media.dukanigeria.com").replace(/\/+$/, "");
}

const IMAGE_RE = /^(https:\/\/[^/]+)\/i\/([A-Za-z0-9_-]{6,64})\/(\d{2,4})\.(webp|jpg)(\?.*)?$/;

/** Is this one of our R2 media addresses? */
export function isMediaUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const u = new URL(url);
    return u.protocol === "https:" && `${u.protocol}//${u.host}` === mediaBase();
  } catch {
    return false;
  }
}

/** An R2 photo with ready-made sizes (not a video or a one-off file). */
export function isMediaImage(url: string | null | undefined): boolean {
  return !!url && isMediaUrl(url) && IMAGE_RE.test(url);
}

/** The ready-made size closest to (and not smaller than) `width`. */
export function mediaWidthFor(width: number): number {
  return MEDIA_WIDTHS.find((w) => w >= width) ?? MEDIA_WIDTHS[MEDIA_WIDTHS.length - 1];
}

/** The same photo at the size that fits `width` px (WebP). Other addresses come back unchanged. */
export function mediaVariant(url: string, width: number): string {
  const m = url.match(IMAGE_RE);
  if (!m || !isMediaUrl(url)) return url;
  return `${m[1]}/i/${m[2]}/${mediaWidthFor(width)}.webp`;
}

/** A JPEG copy (1200 px): for WhatsApp / Facebook previews, emails and crawlers. */
export function mediaJpeg(url: string): string {
  const m = url.match(IMAGE_RE);
  if (!m || !isMediaUrl(url)) return url;
  return `${m[1]}/i/${m[2]}/${MEDIA_JPEG_WIDTH}.jpg`;
}

/** Pull a width out of a Cloudinary-style transform string ("f_auto,w_480,h_480"). */
export function widthFromTransform(transforms: string): number {
  const w = transforms.match(/(?:^|,)w_(\d+)/);
  if (w) return Number(w[1]);
  const h = transforms.match(/(?:^|,)h_(\d+)/);
  return h ? Number(h[1]) : MEDIA_WIDTHS[MEDIA_WIDTHS.length - 1];
}

/** The poster image of an R2 video. */
export function mediaPoster(videoUrl: string): string | null {
  return isMediaUrl(videoUrl) && /\/v\/[A-Za-z0-9_-]+\.mp4(\?.*)?$/.test(videoUrl) ? videoUrl.replace(/\.mp4(\?.*)?$/, ".jpg") : null;
}
