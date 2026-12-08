// Cloudflare R2: a second copy of every product photo and reel video
// (Cloudinary stays the primary, fast delivery). R2 speaks the S3 API.
//
// Env (Cloudflare dashboard -> R2 -> Manage API tokens -> "Object Read & Write"):
//   R2_ACCOUNT_ID         a5350f4c6794db67fcf4a0deb1b29298
//   R2_ACCESS_KEY_ID      from the API token
//   R2_SECRET_ACCESS_KEY  from the API token (never commit it)
//   R2_BUCKET             e.g. duka-media
//   R2_PUBLIC_URL         optional: the bucket's public / custom-domain URL
// Endpoint: https://<account id>.r2.cloudflarestorage.com
import type { S3Client } from "@aws-sdk/client-s3";

export function r2Configured(): boolean {
  return !!(process.env.R2_ACCESS_KEY_ID && process.env.R2_SECRET_ACCESS_KEY && process.env.R2_BUCKET && (process.env.R2_ACCOUNT_ID || process.env.R2_ENDPOINT));
}

export function r2Endpoint(): string {
  return process.env.R2_ENDPOINT || `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`;
}

let client: Promise<S3Client> | null = null;
function s3(): Promise<S3Client> {
  client ??= import("@aws-sdk/client-s3").then(
    ({ S3Client }) =>
      new S3Client({
        region: "auto",
        endpoint: r2Endpoint(),
        credentials: { accessKeyId: process.env.R2_ACCESS_KEY_ID!, secretAccessKey: process.env.R2_SECRET_ACCESS_KEY! },
      }),
  );
  return client;
}

/** Save a file to R2. Returns its key (and public URL when R2_PUBLIC_URL is set). */
export async function r2Put(key: string, body: Buffer | Uint8Array, contentType: string): Promise<{ key: string; url: string | null }> {
  if (!r2Configured()) throw new Error("R2 is not configured");
  const { PutObjectCommand } = await import("@aws-sdk/client-s3");
  await (await s3()).send(
    new PutObjectCommand({
      Bucket: process.env.R2_BUCKET!,
      Key: key,
      Body: body,
      ContentType: contentType,
      // Media never changes at a key (new uploads get new keys)
      CacheControl: "public, max-age=31536000, immutable",
    }),
  );
  const base = process.env.R2_PUBLIC_URL?.replace(/\/$/, "");
  return { key, url: base ? `${base}/${key}` : null };
}

export async function r2Exists(key: string): Promise<boolean> {
  if (!r2Configured()) return false;
  const { HeadObjectCommand } = await import("@aws-sdk/client-s3");
  try {
    await (await s3()).send(new HeadObjectCommand({ Bucket: process.env.R2_BUCKET!, Key: key }));
    return true;
  } catch {
    return false;
  }
}

/** A stable backup key for a Cloudinary file: <kind>/<cloudinary public id>.<ext> */
export function backupKeyFor(kind: "images" | "videos", publicId: string, ext: string): string {
  const clean = publicId.replace(/[^A-Za-z0-9/_-]/g, "_").replace(/^\/+/, "");
  return `${kind}/${clean}.${ext.replace(/[^a-z0-9]/gi, "").toLowerCase() || "bin"}`;
}
