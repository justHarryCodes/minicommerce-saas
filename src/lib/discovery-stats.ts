// What the Duka app's discovery engine does for a store: how often shoppers
// saw it in the app, opened it, viewed and saved its products, added them to
// cart, and the website visits and orders that followed. In-app events arrive
// from POST /api/mobile/discover/events as daily counts (one per device per
// day per kind, deduplicated on the phone); visits and orders come from the
// storefront's own tracking, tagged utm_source=duka_app.
import { query } from "./db";
import { recordView } from "./product-views";
import { followerStats } from "./follows";

export const APP_EVENTS = ["impression", "store_open", "product_view", "save", "add_to_cart", "checkout"] as const;
export type AppEvent = (typeof APP_EVENTS)[number];

const TZ = "Africa/Lagos";
const TODAY = `(NOW() AT TIME ZONE '${TZ}')::date`;
/** An order counts as from the app when the buyer came from the app within this many days */
const ATTRIBUTION_DAYS = 7;

/* Keep in step with migrations/discovery_stats.sql */
const STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS discovery_daily (
     store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
     day DATE NOT NULL,
     kind TEXT NOT NULL,
     count INTEGER NOT NULL DEFAULT 0,
     PRIMARY KEY (store_id, day, kind)
   )`,
];

let ready: Promise<void> | null = null;
export function ensureDiscoveryTable(): Promise<void> {
  ready ??= (async () => {
    for (const s of STATEMENTS) await query(s);
  })().catch((e) => {
    ready = null;
    throw e;
  });
  return ready;
}

export interface IncomingEvent {
  store: string; // slug
  kind: AppEvent;
  productId?: string | null;
}

/** Add a batch of app events. Unknown stores are skipped. */
export async function recordAppEvents(deviceId: string, events: IncomingEvent[]): Promise<number> {
  if (!events.length) return 0;
  await ensureDiscoveryTable();
  const slugs = [...new Set(events.map((e) => e.store))];
  const stores = await query<{ id: string; slug: string }>("SELECT id, slug FROM stores WHERE slug = ANY($1::text[]) AND is_active = true", [slugs]);
  const idOf = new Map(stores.map((s) => [s.slug, s.id]));

  const tally = new Map<string, { store: string; kind: AppEvent; n: number }>();
  for (const e of events) {
    const id = idOf.get(e.store);
    if (!id) continue;
    const k = `${id}|${e.kind}`;
    const t = tally.get(k) ?? { store: id, kind: e.kind, n: 0 };
    t.n += 1;
    tally.set(k, t);
  }
  const rows = [...tally.values()];
  if (!rows.length) return 0;
  await query(
    `INSERT INTO discovery_daily (store_id, day, kind, count)
     SELECT s, ${TODAY}, k, n FROM UNNEST($1::uuid[], $2::text[], $3::int[]) AS x(s, k, n)
     ON CONFLICT (store_id, day, kind) DO UPDATE SET count = discovery_daily.count + EXCLUDED.count`,
    [rows.map((r) => r.store), rows.map((r) => r.kind), rows.map((r) => r.n)],
  );

  // App product views also count in the store's own "most viewed" reports
  const views = events.filter((e) => e.kind === "product_view" && e.productId && idOf.has(e.store));
  await Promise.all(views.slice(0, 20).map((e) => recordView(idOf.get(e.store)!, e.productId!, `app-${deviceId}`).catch(() => false)));
  return rows.reduce((s, r) => s + r.n, 0);
}

export type DiscoveryTotals = Record<AppEvent | "visits" | "orders", number> & { revenue: number };

export interface DiscoveryStats {
  days: number;
  current: DiscoveryTotals;
  previous: DiscoveryTotals;
  /** Shoppers following the store in the app, and how many followed in this period */
  followers: { total: number; recent: number };
  /** Oldest first: shown in app and opened, per day */
  series: { day: string; impressions: number; opens: number }[];
}

const empty = (): DiscoveryTotals => ({ impression: 0, store_open: 0, product_view: 0, save: 0, add_to_cart: 0, checkout: 0, visits: 0, orders: 0, revenue: 0 });

/** Missing table (nothing recorded yet) or columns → no data instead of an error */
function missing(err: unknown): boolean {
  const code = (err as { code?: string })?.code;
  return code === "42P01" || code === "42703";
}

export async function discoveryStats(storeId: string, days: number): Promise<DiscoveryStats> {
  const out: DiscoveryStats = { days, current: empty(), previous: empty(), followers: { total: 0, recent: 0 }, series: [] };

  const [followers, events, series, visits, orders] = await Promise.all([
    followerStats(storeId, days).catch(() => ({ total: 0, recent: 0 })),
    query<{ kind: AppEvent; cur: number; prev: number }>(
      `SELECT kind,
              COALESCE(SUM(count) FILTER (WHERE day > ${TODAY} - $2::int), 0)::int AS cur,
              COALESCE(SUM(count) FILTER (WHERE day <= ${TODAY} - $2::int), 0)::int AS prev
         FROM discovery_daily WHERE store_id = $1 AND day > ${TODAY} - ($2::int * 2)
        GROUP BY kind`,
      [storeId, days],
    ).catch((e) => (missing(e) ? [] : Promise.reject(e))),
    query<{ day: string; impressions: number; opens: number }>(
      `SELECT to_char(d, 'YYYY-MM-DD') AS day,
              COALESCE(SUM(dd.count) FILTER (WHERE dd.kind = 'impression'), 0)::int AS impressions,
              COALESCE(SUM(dd.count) FILTER (WHERE dd.kind = 'store_open'), 0)::int AS opens
         FROM generate_series(${TODAY} - ($2::int - 1), ${TODAY}, '1 day') AS d
         LEFT JOIN discovery_daily dd ON dd.store_id = $1 AND dd.day = d::date
        GROUP BY d ORDER BY d`,
      [storeId, days],
    ).catch((e) => (missing(e) ? [] : Promise.reject(e))),
    query<{ cur: number; prev: number }>(
      `SELECT COUNT(*) FILTER (WHERE visited_at > ${TODAY} - $2::int)::int AS cur,
              COUNT(*) FILTER (WHERE visited_at <= ${TODAY} - $2::int)::int AS prev
         FROM store_visits WHERE store_id = $1 AND source = 'duka_app' AND visited_at > ${TODAY} - ($2::int * 2)`,
      [storeId, days],
    ).catch((e) => (missing(e) ? [] : Promise.reject(e))),
    // First came from the app, or visited from the app in the week before ordering
    query<{ cur: number; prev: number; rev_cur: string; rev_prev: string }>(
      `WITH o AS (
         SELECT o.total, (o.created_at AT TIME ZONE '${TZ}')::date AS d
           FROM orders o
          WHERE o.store_id = $1 AND o.created_at > NOW() - ($2::int * 2 || ' days')::interval
            AND o.order_status <> 'cancelled' AND o.payment_status NOT IN ('failed', 'refunded')
            AND (o.first_source = 'duka_app' OR (o.visitor_id IS NOT NULL AND EXISTS (
                  SELECT 1 FROM store_visits v WHERE v.store_id = o.store_id AND v.visitor_id = o.visitor_id AND v.source = 'duka_app'
                     AND v.visited_at BETWEEN (o.created_at AT TIME ZONE '${TZ}')::date - ${ATTRIBUTION_DAYS} AND (o.created_at AT TIME ZONE '${TZ}')::date)))
       )
       SELECT COUNT(*) FILTER (WHERE d > ${TODAY} - $2::int)::int AS cur,
              COUNT(*) FILTER (WHERE d <= ${TODAY} - $2::int)::int AS prev,
              COALESCE(SUM(total) FILTER (WHERE d > ${TODAY} - $2::int), 0) AS rev_cur,
              COALESCE(SUM(total) FILTER (WHERE d <= ${TODAY} - $2::int), 0) AS rev_prev
         FROM o`,
      [storeId, days],
    ).catch((e) => (missing(e) ? [] : Promise.reject(e))),
  ]);

  for (const e of events) {
    if (!(APP_EVENTS as readonly string[]).includes(e.kind)) continue;
    out.current[e.kind] = Number(e.cur);
    out.previous[e.kind] = Number(e.prev);
  }
  out.current.visits = Number(visits[0]?.cur ?? 0);
  out.previous.visits = Number(visits[0]?.prev ?? 0);
  out.current.orders = Number(orders[0]?.cur ?? 0);
  out.previous.orders = Number(orders[0]?.prev ?? 0);
  out.current.revenue = Number(orders[0]?.rev_cur ?? 0);
  out.previous.revenue = Number(orders[0]?.rev_prev ?? 0);
  out.followers = followers;
  out.series = series.map((r) => ({ day: r.day, impressions: Number(r.impressions), opens: Number(r.opens) }));
  return out;
}
