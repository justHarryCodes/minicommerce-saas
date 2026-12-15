// Move existing photos and reels from Cloudinary to Cloudflare R2, without
// losing anything. Run on the server (it needs the database and R2 keys):
//
//   npm run media:migrate                 report only: what would move, where
//   npm run media:migrate -- --apply      copy, verify, then switch the database
//   npm run media:migrate -- --apply --limit 200     a batch at a time
//   npm run media:migrate -- --apply --only images   (or --only videos)
//
// How it stays safe:
//   1. Every database column that mentions res.cloudinary.com is found
//      automatically (text, json and text-array columns in every table).
//   2. Each distinct Cloudinary file is copied to R2 (photos in ready-made
//      sizes, reels compressed with a poster), then every R2 file is checked.
//   3. Only a verified copy is switched in the database, one file at a time.
//   4. Cloudinary is never touched: every original stays where it is, and
//      media_migrations records old -> new for each file, so any switch can be
//      undone (--undo puts the Cloudinary addresses back).
//   5. It can stop and restart at any point: finished files are skipped.

import { loadEnvConfig } from "@next/env";
loadEnvConfig(process.cwd(), process.env.NODE_ENV !== "production");

const args = process.argv.slice(2);
const APPLY = args.includes("--apply");
const UNDO = args.includes("--undo");
const LIMIT = Number(args[args.indexOf("--limit") + 1]) || Infinity;
const ONLY = args.includes("--only") ? args[args.indexOf("--only") + 1] : null;
const CONCURRENCY = Number(process.env.MIGRATE_CONCURRENCY ?? 3);

const URL_RE = /https:\/\/res\.cloudinary\.com\/[A-Za-z0-9_-]+\/(?:image|video)\/upload\/[^\s"'<>()\\{}]+/g;

type Col = { table: string; column: string; kind: "text" | "json" | "array" };

async function main() {
  const { query } = await import("../src/lib/db");
  const { mediaStoreReady, storeImage, storeVideo, verifyStoredImage } = await import("../src/lib/media-store");
  const { r2Exists } = await import("../src/lib/r2");
  const { mediaBase } = await import("../src/lib/media");
  // Undo looks for our R2 addresses; a normal run looks for Cloudinary ones
  const needle = UNDO ? new URL(mediaBase()).host : "res.cloudinary.com";

  await query(`CREATE TABLE IF NOT EXISTS media_migrations (
    source     TEXT PRIMARY KEY,
    target     TEXT,
    kind       TEXT NOT NULL,
    status     TEXT NOT NULL DEFAULT 'pending',
    error      TEXT,
    bytes_before INTEGER,
    bytes_after  INTEGER,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`);

  /* ── 1. Find every column that mentions Cloudinary ───────────────────── */
  const candidates = await query<{ table_name: string; column_name: string; data_type: string; udt_name: string }>(
    `SELECT c.table_name, c.column_name, c.data_type, c.udt_name
       FROM information_schema.columns c
       JOIN information_schema.tables t ON t.table_name = c.table_name AND t.table_schema = c.table_schema AND t.table_type = 'BASE TABLE'
      WHERE c.table_schema = 'public' AND c.table_name <> 'media_migrations'
        AND (c.data_type IN ('text', 'character varying', 'json', 'jsonb') OR c.udt_name IN ('_text', '_varchar'))`,
  );
  const cols: Col[] = [];
  for (const c of candidates) {
    const kind: Col["kind"] = c.data_type === "json" || c.data_type === "jsonb" ? "json" : c.udt_name.startsWith("_") ? "array" : "text";
    const hit = await query<{ n: number }>(`SELECT COUNT(*)::int AS n FROM "${c.table_name}" WHERE "${c.column_name}"::text LIKE $1`, [`%${needle}%`]).catch(() => [{ n: 0 }]);
    if (hit[0].n > 0) {
      cols.push({ table: c.table_name, column: c.column_name, kind });
      console.log(`  ${c.table_name}.${c.column_name} (${kind}): ${hit[0].n} row(s)`);
    }
  }
  if (!cols.length) return console.log(UNDO ? "Nothing on R2 to undo." : "Nothing on Cloudinary. Done.");

  /* ── Undo: put Cloudinary addresses back ──────────────────────────────── */
  if (UNDO) {
    const done = await query<{ source: string; target: string }>(`SELECT source, target FROM media_migrations WHERE status = 'switched'`);
    for (const m of done) {
      for (const c of cols) await swap(c, m.target, m.source);
      await query(`UPDATE media_migrations SET status = 'copied', updated_at = NOW() WHERE source = $1`, [m.source]);
    }
    return console.log(`Undid ${done.length} switch(es).`);
  }

  /* ── 2. Every distinct Cloudinary address ─────────────────────────────── */
  const sources = new Set<string>();
  for (const c of cols) {
    const rows = await query<{ v: string }>(`SELECT "${c.column}"::text AS v FROM "${c.table}" WHERE "${c.column}"::text LIKE '%res.cloudinary.com%'`);
    // A text-array column reads as {url1,url2}: split on the comma before the
    // next address (commas inside one address, like "f_auto,q_auto", stay)
    for (const r of rows)
      for (const m of r.v.matchAll(URL_RE))
        for (const u of m[0].split(/,(?=https:\/\/)/)) sources.add(u.replace(/[.,;]+$/, ""));
  }
  const isVideo = (u: string) => /\/video\/upload\//.test(u) && /\.(mp4|mov|webm|m4v|3gp|mkv)(\?|$)/i.test(u);
  let list = [...sources].filter((u) => (ONLY === "images" ? !isVideo(u) : ONLY === "videos" ? isVideo(u) : true));
  const already = new Set((await query<{ source: string }>(`SELECT source FROM media_migrations WHERE status = 'switched'`)).map((r) => r.source));
  list = list.filter((u) => !already.has(u)).slice(0, LIMIT);
  console.log(`\n${sources.size} Cloudinary file address(es) found; ${already.size} already moved; ${list.length} to do now.`);

  if (!APPLY) {
    console.log("\nReport only. Run with --apply to copy, verify and switch.");
    console.log("Before that: connect media.dukanigeria.com to the R2 bucket and set MEDIA_STORAGE=r2.");
    return;
  }
  if (!mediaStoreReady()) throw new Error("R2 isn't switched on: set the R2_* keys and MEDIA_STORAGE=r2 first.");

  /* ── 3. Copy, verify, switch (one file at a time) ─────────────────────── */
  let ok = 0;
  let failed = 0;
  const work = [...list];
  async function next(): Promise<void> {
    const src = work.shift();
    if (!src) return;
    try {
      const video = isVideo(src);
      // The original: transformations removed for photos (best quality), kept for frames taken from videos
      const original = !video && /\/image\/upload\//.test(src) ? src.replace(/\/image\/upload\/(?:[a-z]{1,3}_[^/]+\/)+(v\d+\/)?/, (_m, v) => `/image/upload/${v ?? ""}`) : video ? src.replace(/\/video\/upload\/(?:[a-z]{1,3}_[^/]+\/)+(v\d+\/)?/, (_m, v) => `/video/upload/${v ?? ""}`) : src;
      const res = await fetch(original, { signal: AbortSignal.timeout(180_000) });
      if (!res.ok) throw new Error(`download ${res.status}`);
      const body = Buffer.from(await res.arrayBuffer());

      let target: string;
      let bytesAfter: number;
      if (video) {
        const v = await storeVideo(body, null);
        if (!(await r2Exists(v.url.split(".com/")[1]))) throw new Error("video copy not found on R2");
        target = v.url;
        bytesAfter = v.bytes;
      } else {
        // Formats sharp can't read (JPEG XL, some HEIC): ask Cloudinary for a
        // lossless PNG of the same original and store that instead
        let img;
        try {
          img = await storeImage(body);
        } catch (e) {
          if (!/unsupported image format|heif|bad seek/i.test(e instanceof Error ? e.message : "")) throw e;
          const png = original.replace(/\/image\/upload\//, "/image/upload/f_png/");
          const r = await fetch(png, { signal: AbortSignal.timeout(180_000) });
          if (!r.ok) throw new Error(`convert ${r.status}`);
          img = await storeImage(Buffer.from(await r.arrayBuffer()));
        }
        if (!(await verifyStoredImage(img.id))) throw new Error("photo copy incomplete on R2");
        target = img.url;
        bytesAfter = img.bytes;
      }
      await query(
        `INSERT INTO media_migrations (source, target, kind, status, bytes_before, bytes_after) VALUES ($1, $2, $3, 'copied', $4, $5)
         ON CONFLICT (source) DO UPDATE SET target = EXCLUDED.target, status = 'copied', error = NULL, bytes_before = EXCLUDED.bytes_before, bytes_after = EXCLUDED.bytes_after, updated_at = NOW()`,
        [src, target, video ? "video" : "image", body.length, bytesAfter],
      );
      for (const c of cols) await swap(c, src, target);
      await query(`UPDATE media_migrations SET status = 'switched', updated_at = NOW() WHERE source = $1`, [src]);
      ok++;
      if (ok % 25 === 0) console.log(`  ${ok} moved…`);
    } catch (e) {
      failed++;
      const msg = e instanceof Error ? e.message : String(e);
      await query(
        `INSERT INTO media_migrations (source, kind, status, error) VALUES ($1, $2, 'failed', $3)
         ON CONFLICT (source) DO UPDATE SET status = 'failed', error = EXCLUDED.error, updated_at = NOW()`,
        [src, isVideo(src) ? "video" : "image", msg.slice(0, 500)],
      ).catch(() => {});
      console.warn(`  ✗ ${src}: ${msg}`);
    }
    return next();
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, next));

  /* ── 4. Clear caches so pages show the new addresses ──────────────────── */
  const { cacheDelPattern } = await import("../src/lib/redis");
  for (const p of ["store:*", "products:*", "product:*", "categories:*", "reels:*", "home:*", "discover:*", "sv:*"]) await cacheDelPattern(p);

  console.log(`\nDone: ${ok} moved, ${failed} failed (still on Cloudinary, retry with the same command).`);
  console.log("Cloudinary files were not touched.");

  async function swap(c: Col, from: string, to: string) {
    const cast = c.kind === "json" ? `::${(await colType(c))}` : c.kind === "array" ? "::text[]" : "";
    await query(
      `UPDATE "${c.table}" SET "${c.column}" = replace("${c.column}"::text, $1, $2)${cast} WHERE "${c.column}"::text LIKE '%' || $1 || '%'`,
      [from, to],
    );
  }
  async function colType(c: Col): Promise<string> {
    const r = await query<{ data_type: string }>(`SELECT data_type FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1 AND column_name = $2`, [c.table, c.column]);
    return r[0]?.data_type === "json" ? "json" : "jsonb";
  }
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
