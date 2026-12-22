// Post-signup vendor feedback survey: who to ask, saving skips and answers,
// and listing responses for Admin -> Feedback. Questions and maths live in
// vendor-feedback-shared.ts.
import { query, queryOne } from "./db";
import {
  FEEDBACK_MAX_SKIPS,
  FEEDBACK_SNOOZE_DAYS,
  FEEDBACK_WINDOW_DAYS,
  type FeedbackAnswers,
  type FeedbackFilter,
  type FeedbackResponse,
} from "./vendor-feedback-shared";

export const VENDOR_FEEDBACK_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS vendor_feedback (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id         UUID NOT NULL UNIQUE REFERENCES stores(id) ON DELETE CASCADE,
  respondent_uid   TEXT,
  status           TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'answered', 'declined')),
  skip_count       INT NOT NULL DEFAULT 0,
  next_ask_at      TIMESTAMPTZ,
  plan_id          UUID,
  plan_name        TEXT,
  is_pro           BOOLEAN NOT NULL DEFAULT false,
  signup_rating    SMALLINT CHECK (signup_rating BETWEEN 1 AND 5),
  interface_rating SMALLINT CHECK (interface_rating BETWEEN 1 AND 5),
  recommend        SMALLINT CHECK (recommend BETWEEN 0 AND 10),
  chose_reasons    TEXT[] NOT NULL DEFAULT '{}',
  sold_before      TEXT,
  confusing        TEXT,
  improve          TEXT,
  submitted_at     TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
)`,
  `CREATE INDEX IF NOT EXISTS idx_vendor_feedback_submitted ON vendor_feedback (submitted_at DESC) WHERE status = 'answered'`,
];

let ready = false;
/** Creates the table on first use (same SQL as migrations/vendor_feedback.sql). */
export async function ensureVendorFeedback(): Promise<void> {
  if (ready) return;
  for (const st of VENDOR_FEEDBACK_STATEMENTS) await query(st);
  ready = true;
}

interface StateRow {
  status: "pending" | "answered" | "declined";
  next_ask_at: string | null;
}

/** Should this store's owner see the survey now? */
export async function shouldAskFeedback(store: { id: string; created_at?: string | Date | null }, now = new Date()): Promise<boolean> {
  const created = store.created_at ? new Date(store.created_at) : null;
  if (!created || Number.isNaN(created.getTime())) return false;
  if (now.getTime() - created.getTime() > FEEDBACK_WINDOW_DAYS * 86_400_000) return false;
  await ensureVendorFeedback();
  const row = await queryOne<StateRow>(`SELECT status, next_ask_at FROM vendor_feedback WHERE store_id = $1`, [store.id]);
  if (!row) return true;
  if (row.status !== "pending") return false;
  return !row.next_ask_at || new Date(row.next_ask_at) <= now;
}

/** "Ask me later". After FEEDBACK_MAX_SKIPS skips they're not asked again. */
export async function skipFeedback(storeId: string, uid: string): Promise<{ skips: number; done: boolean }> {
  await ensureVendorFeedback();
  const row = await queryOne<{ skip_count: number; status: string }>(
    `INSERT INTO vendor_feedback (store_id, respondent_uid, skip_count, next_ask_at, status)
     VALUES ($1, $2, 1, NOW() + make_interval(days => $3), CASE WHEN 1 >= $4 THEN 'declined' ELSE 'pending' END)
     ON CONFLICT (store_id) DO UPDATE SET
       skip_count  = vendor_feedback.skip_count + 1,
       next_ask_at = NOW() + make_interval(days => $3),
       status      = CASE WHEN vendor_feedback.skip_count + 1 >= $4 THEN 'declined' ELSE 'pending' END,
       updated_at  = NOW()
     WHERE vendor_feedback.status = 'pending'
     RETURNING skip_count, status`,
    [storeId, uid, FEEDBACK_SNOOZE_DAYS, FEEDBACK_MAX_SKIPS],
  );
  return row ? { skips: row.skip_count, done: row.status !== "pending" } : { skips: FEEDBACK_MAX_SKIPS, done: true };
}

/** Save the answers. Returns false when this store has already answered. */
export async function submitFeedback(
  storeId: string,
  uid: string,
  plan: { id: string | null; name: string | null; isPro: boolean },
  a: FeedbackAnswers,
): Promise<boolean> {
  await ensureVendorFeedback();
  const rows = await query<{ id: string }>(
    `INSERT INTO vendor_feedback (store_id, respondent_uid, status, plan_id, plan_name, is_pro,
       signup_rating, interface_rating, recommend, chose_reasons, sold_before, confusing, improve, submitted_at)
     VALUES ($1, $2, 'answered', $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, NOW())
     ON CONFLICT (store_id) DO UPDATE SET
       respondent_uid = EXCLUDED.respondent_uid, status = 'answered', plan_id = EXCLUDED.plan_id,
       plan_name = EXCLUDED.plan_name, is_pro = EXCLUDED.is_pro, signup_rating = EXCLUDED.signup_rating,
       interface_rating = EXCLUDED.interface_rating, recommend = EXCLUDED.recommend,
       chose_reasons = EXCLUDED.chose_reasons, sold_before = EXCLUDED.sold_before,
       confusing = EXCLUDED.confusing, improve = EXCLUDED.improve, submitted_at = NOW(),
       next_ask_at = NULL, updated_at = NOW()
     WHERE vendor_feedback.status <> 'answered'
     RETURNING id`,
    [
      storeId,
      uid,
      plan.id,
      plan.name,
      plan.isPro,
      a.signupRating,
      a.interfaceRating,
      a.recommend ?? null,
      a.choseReasons ?? [],
      a.soldBefore ?? null,
      a.confusing ?? null,
      a.improve ?? null,
    ],
  );
  return rows.length > 0;
}

// Dates are the admin's calendar days in Lagos time.
const DAY = `(f.submitted_at AT TIME ZONE 'Africa/Lagos')::date`;

/** Answered surveys, newest first, filtered. Every value goes in as a parameter. */
export async function listFeedback(filter: FeedbackFilter = {}, limit = 2000): Promise<FeedbackResponse[]> {
  await ensureVendorFeedback();
  const where = [`f.status = 'answered'`];
  const params: unknown[] = [];
  const p = (v: unknown) => (params.push(v), `$${params.length}`);
  if (filter.from) where.push(`${DAY} >= ${p(filter.from)}::date`);
  if (filter.to) where.push(`${DAY} <= ${p(filter.to)}::date`);
  if (filter.plan) where.push(`COALESCE(f.plan_name, 'Unknown') = ${p(filter.plan)}`);
  if (filter.rating === "low") where.push(`LEAST(f.signup_rating, f.interface_rating) <= 2`);
  if (filter.rating === "mid") where.push(`LEAST(f.signup_rating, f.interface_rating) = 3`);
  if (filter.rating === "high") where.push(`LEAST(f.signup_rating, f.interface_rating) >= 4`);
  return query<FeedbackResponse>(
    `SELECT f.id, f.store_id, s.name AS store_name, s.slug AS store_slug, f.plan_name, f.is_pro,
            f.signup_rating, f.interface_rating, f.recommend, f.chose_reasons, f.sold_before,
            f.confusing, f.improve, f.skip_count, f.submitted_at
       FROM vendor_feedback f
       LEFT JOIN stores s ON s.id = f.store_id
      WHERE ${where.join(" AND ")}
      ORDER BY f.submitted_at DESC
      LIMIT ${p(Math.min(Math.max(1, limit), 5000))}`,
    params,
  );
}

/** How the survey is doing overall: answered, waiting after a skip, gave up. */
export async function feedbackFunnel(): Promise<{ answered: number; snoozed: number; declined: number; plans: string[] }> {
  await ensureVendorFeedback();
  const [r, plans] = await Promise.all([
    queryOne<{ answered: number; snoozed: number; declined: number }>(
      `SELECT COUNT(*) FILTER (WHERE status = 'answered')::int AS answered,
              COUNT(*) FILTER (WHERE status = 'pending')::int  AS snoozed,
              COUNT(*) FILTER (WHERE status = 'declined')::int AS declined
         FROM vendor_feedback`,
    ),
    query<{ plan: string }>(
      `SELECT DISTINCT COALESCE(plan_name, 'Unknown') AS plan FROM vendor_feedback WHERE status = 'answered' ORDER BY 1`,
    ),
  ]);
  return { answered: r?.answered ?? 0, snoozed: r?.snoozed ?? 0, declined: r?.declined ?? 0, plans: plans.map((x) => x.plan) };
}
