// Marketplace banners (server). See banners-shared.ts for the model.
import { query, queryOne } from "./db";
import { cacheDel, getOrSet } from "./redis";
import { getAppUrl } from "./paystack";
import { DEFAULT_BANNERS, PLACEMENT_IDS, isLive, type Banner, type BannerPlacement, type PlacementBanners } from "./banners-shared";

export * from "./banners-shared";

/* The app creates this on first use (builds don't run migrations).
   Keep in step with migrations/marketplace_banners.sql. */
export const BANNER_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS marketplace_banners (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  placement   TEXT NOT NULL,
  badge       TEXT,
  title       TEXT,
  subtitle    TEXT,
  cta_label   TEXT,
  image_url   TEXT,
  bg_color    TEXT NOT NULL DEFAULT '#09090B',
  text_tone   TEXT NOT NULL DEFAULT 'light' CHECK (text_tone IN ('light', 'dark')),
  link_type   TEXT NOT NULL DEFAULT 'none' CHECK (link_type IN ('none', 'category', 'store', 'product', 'url', 'app')),
  link_value  TEXT,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  is_active   BOOLEAN NOT NULL DEFAULT true,
  starts_at   TIMESTAMPTZ,
  ends_at     TIMESTAMPTZ,
  default_key TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by  TEXT
)`,
  "CREATE INDEX IF NOT EXISTS idx_marketplace_banners_placement ON marketplace_banners (placement, sort_order)",
];

let ready: Promise<void> | null = null;
export function ensureBannerTable(): Promise<void> {
  ready ??= (async () => {
    for (const s of BANNER_STATEMENTS) await query(s);
    // Tables made before banners could open app screens
    const def = await queryOne<{ def: string }>(
      "SELECT pg_get_constraintdef(oid) AS def FROM pg_constraint WHERE conrelid = 'marketplace_banners'::regclass AND conname = 'marketplace_banners_link_type_check'",
    );
    if (def && !def.def.includes("'app'")) {
      await query("ALTER TABLE marketplace_banners DROP CONSTRAINT marketplace_banners_link_type_check");
      await query("ALTER TABLE marketplace_banners ADD CONSTRAINT marketplace_banners_link_type_check CHECK (link_type IN ('none', 'category', 'store', 'product', 'url', 'app'))");
    }
  })().catch((e) => {
    ready = null;
    throw e;
  });
  return ready;
}

const COLS = `id, placement, badge, title, subtitle, cta_label, image_url, bg_color, text_tone, link_type, link_value,
  sort_order, is_active, starts_at, ends_at, default_key`;
const CACHE_KEY = "marketplace:banners:v1";

/** Relative artwork paths (the defaults) become full URLs for the app. */
function absolute(b: Banner): Banner {
  return b.image_url?.startsWith("/") ? { ...b, image_url: `${getAppUrl()}${b.image_url}` } : b;
}

/** Everything, for the admin page: each placement's custom rows (or the defaults). */
export async function allPlacements(): Promise<Record<BannerPlacement, PlacementBanners>> {
  await ensureBannerTable();
  const rows = await query<Banner>(`SELECT ${COLS} FROM marketplace_banners ORDER BY placement, sort_order, created_at`);
  const out = {} as Record<BannerPlacement, PlacementBanners>;
  for (const p of PLACEMENT_IDS) {
    const custom = rows.filter((r) => r.placement === p);
    out[p] = custom.length
      ? { source: "custom", banners: custom.map(absolute) }
      : { source: "default", banners: DEFAULT_BANNERS.filter((b) => b.placement === p).map(absolute) };
  }
  return out;
}

/** What shoppers see right now (cached; scheduling is applied after the cache). */
export async function liveBanners(): Promise<Record<BannerPlacement, PlacementBanners>> {
  const all = (await getOrSet(CACHE_KEY, allPlacements, 300)) ?? (await allPlacements());
  const now = Date.now();
  const out = {} as Record<BannerPlacement, PlacementBanners>;
  for (const p of PLACEMENT_IDS) {
    const entry = all[p] ?? { source: "default", banners: [] };
    out[p] = { source: entry.source, banners: entry.banners.filter((b) => isLive(b, now)) };
  }
  return out;
}

export async function clearBannerCache(): Promise<void> {
  await cacheDel(CACHE_KEY);
}

export interface BannerInput {
  placement: BannerPlacement;
  badge?: string | null;
  title?: string | null;
  subtitle?: string | null;
  cta_label?: string | null;
  image_url?: string | null;
  bg_color: string;
  text_tone: "light" | "dark";
  link_type: Banner["link_type"];
  link_value?: string | null;
  is_active: boolean;
  starts_at?: string | null;
  ends_at?: string | null;
}

/**
 * Before the first edit of a placement that still shows the defaults, copy
 * the defaults in as real rows so the admin edits what shoppers already see.
 */
export async function customisePlacement(placement: BannerPlacement, by: string): Promise<void> {
  await ensureBannerTable();
  const has = await queryOne<{ n: number }>("SELECT COUNT(*)::int AS n FROM marketplace_banners WHERE placement = $1", [placement]);
  if (has && has.n > 0) return;
  for (const b of DEFAULT_BANNERS.filter((x) => x.placement === placement)) {
    await query(
      `INSERT INTO marketplace_banners (placement, badge, title, subtitle, cta_label, image_url, bg_color, text_tone, link_type, link_value, sort_order, is_active, default_key, updated_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, true, $12, $13)`,
      [placement, b.badge, b.title, b.subtitle, b.cta_label, b.image_url, b.bg_color, b.text_tone, b.link_type, b.link_value, b.sort_order, b.default_key, by],
    );
  }
}

export async function createBanner(input: BannerInput, by: string): Promise<Banner> {
  await customisePlacement(input.placement, by);
  const next = await queryOne<{ n: number }>("SELECT COALESCE(MAX(sort_order) + 1, 0)::int AS n FROM marketplace_banners WHERE placement = $1", [input.placement]);
  const row = await queryOne<Banner>(
    `INSERT INTO marketplace_banners (placement, badge, title, subtitle, cta_label, image_url, bg_color, text_tone, link_type, link_value, sort_order, is_active, starts_at, ends_at, updated_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15) RETURNING ${COLS}`,
    [input.placement, input.badge ?? null, input.title ?? null, input.subtitle ?? null, input.cta_label ?? null, input.image_url ?? null, input.bg_color, input.text_tone, input.link_type, input.link_value ?? null, next?.n ?? 0, input.is_active, input.starts_at ?? null, input.ends_at ?? null, by],
  );
  await clearBannerCache();
  return row!;
}

export async function updateBanner(id: string, input: Omit<BannerInput, "placement">, by: string): Promise<Banner | null> {
  await ensureBannerTable();
  const row = await queryOne<Banner>(
    `UPDATE marketplace_banners SET badge = $2, title = $3, subtitle = $4, cta_label = $5, image_url = $6, bg_color = $7, text_tone = $8,
       link_type = $9, link_value = $10, is_active = $11, starts_at = $12, ends_at = $13, updated_by = $14, updated_at = NOW()
     WHERE id = $1 RETURNING ${COLS}`,
    [id, input.badge ?? null, input.title ?? null, input.subtitle ?? null, input.cta_label ?? null, input.image_url ?? null, input.bg_color, input.text_tone, input.link_type, input.link_value ?? null, input.is_active, input.starts_at ?? null, input.ends_at ?? null, by],
  );
  await clearBannerCache();
  return row;
}

export async function deleteBanner(id: string): Promise<void> {
  await ensureBannerTable();
  await query("DELETE FROM marketplace_banners WHERE id = $1", [id]);
  await clearBannerCache();
}

/** New order for one placement's banners (ids in display order). */
export async function reorderBanners(placement: BannerPlacement, ids: string[]): Promise<void> {
  await ensureBannerTable();
  for (let i = 0; i < ids.length; i++) {
    await query("UPDATE marketplace_banners SET sort_order = $3, updated_at = NOW() WHERE id = $1 AND placement = $2", [ids[i], placement, i]);
  }
  await clearBannerCache();
}

/** Back to Duka's built-in banners: one placement, or all of them. */
export async function resetBanners(placement?: BannerPlacement): Promise<void> {
  await ensureBannerTable();
  if (placement) await query("DELETE FROM marketplace_banners WHERE placement = $1", [placement]);
  else await query("DELETE FROM marketplace_banners");
  await clearBannerCache();
}
