import { NextRequest, NextResponse } from "next/server";
import { verifySession } from "@/lib/auth";
import cloudinary from "@/lib/cloudinary-server";
import { compressImage } from "@/lib/media-compress";
import { mediaStoreReady, storeImage } from "@/lib/media-store";
import { enqueue } from "@/lib/queue";

const MAX_FILE_SIZE = 15 * 1024 * 1024; // 15 MB in (phone cameras); ~150 KB out

// Product photos, logos and banners (website and vendor app). With
// MEDIA_STORAGE=r2 the photo is compressed and saved to Cloudflare R2 in
// ready-made sizes (lib/media-store) and served from media.dukanigeria.com.
// Otherwise (or if that fails) it's compressed here and stored on Cloudinary,
// with a copy queued for the R2 backup, as before.
export async function POST(req: NextRequest) {
  try {
    const user = await verifySession();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) return NextResponse.json({ error: "No file provided" }, { status: 400 });
    if (!file.type.startsWith("image/"))
      return NextResponse.json({ error: "Only image files allowed" }, { status: 400 });
    // SVG can carry scripts that run when the file is opened: such logos are
    // kept, but stored as a flat PNG (Cloudinary converts on upload)
    const isSvg = /svg/i.test(file.type) || /\.svgz?$/i.test(file.name);
    if (file.size > MAX_FILE_SIZE)
      return NextResponse.json({ error: "File too large (max 15 MB)" }, { status: 400 });

    let buffer: Buffer = Buffer.from(await file.arrayBuffer());

    // Primary storage: Cloudflare R2 with ready-made sizes (lib/media-store).
    // Anything sharp can't read (HEIC on some servers, animated GIF) falls
    // through to Cloudinary, which converts it.
    if (mediaStoreReady()) {
      try {
        const stored = await storeImage(buffer);
        return NextResponse.json({ url: stored.url, publicId: stored.id, bytes: stored.bytes }, { headers: { "Cache-Control": "no-store" } });
      } catch (e) {
        console.warn("[upload] R2 store failed, using Cloudinary:", e instanceof Error ? e.message : e);
      }
    }

    let compressed = false;
    if (!isSvg) {
      try {
        const out = await compressImage(buffer);
        if (out.format === "webp" && out.bytes < buffer.length) {
          buffer = out.buffer;
          compressed = true;
        }
      } catch (e) {
        // A file sharp can't read (e.g. HEIC without support): let Cloudinary handle it
        console.warn("[upload] compression skipped:", e instanceof Error ? e.message : e);
      }
    }

    const result = await new Promise<{ secure_url: string; public_id: string; bytes: number }>(
      (resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          {
            folder: `duka/${user.firebaseUid}`,
            ...(isSvg ? { format: "png" } : {}),
            // Already compressed: store as is (re-encoding would only lose quality).
            // Otherwise cap the master at 1600 px like before.
            ...(compressed ? {} : { transformation: { width: 1600, crop: "limit", quality: "auto:good" } }),
            // Pre-generate common display sizes in the background
            eager: [
              { width: 480, height: 480, crop: "fill",  quality: "auto:good", fetch_format: "auto" },
              { width: 1200,              crop: "limit", quality: "auto:good", fetch_format: "auto" },
            ],
            eager_async: true,
          },
          (error, res) => (error ? reject(error) : resolve(res!))
        );
        stream.end(buffer);
      }
    );

    // Second copy in Cloudflare R2 (in the background; skipped if no worker)
    await enqueue("media.backup-image", { url: result.secure_url, publicId: result.public_id }, { jobId: `img-${result.public_id.replace(/[^A-Za-z0-9_-]/g, "_")}` });

    return NextResponse.json(
      { url: result.secure_url, publicId: result.public_id, bytes: result.bytes },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("[upload] error:", err);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}
