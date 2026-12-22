// Post-signup vendor feedback survey: questions, validation and the maths the
// admin page shows. Client-safe (no database); the store lives in
// vendor-feedback.ts.
import { z } from "zod";

/** "Skip" means "ask later": this many skips and we stop asking for good. */
export const FEEDBACK_MAX_SKIPS = 3;
/** Days to wait after a skip before asking again. */
export const FEEDBACK_SNOOZE_DAYS = 3;
/** Only stores this new are asked (it's about their sign-up). */
export const FEEDBACK_WINDOW_DAYS = 30;

export const RATING_FACES = [
  { value: 1, emoji: "😞", label: "Very bad" },
  { value: 2, emoji: "🙁", label: "Bad" },
  { value: 3, emoji: "😐", label: "Okay" },
  { value: 4, emoji: "🙂", label: "Good" },
  { value: 5, emoji: "🤩", label: "Great" },
] as const;

export const CHOSE_REASONS = [
  { value: "easy_setup", label: "Easy to set up" },
  { value: "whatsapp", label: "Sell on WhatsApp" },
  { value: "payments", label: "Get paid online" },
  { value: "price", label: "Price / free plan" },
  { value: "looks", label: "Store looks professional" },
  { value: "recommended", label: "Someone recommended it" },
  { value: "ad", label: "Saw an ad or post" },
  { value: "other", label: "Something else" },
] as const;

export const SOLD_BEFORE = [
  { value: "whatsapp_instagram", label: "WhatsApp / Instagram" },
  { value: "physical_shop", label: "Physical shop or market" },
  { value: "other_platform", label: "Another website or app" },
  { value: "just_starting", label: "Just starting out" },
] as const;

export type ChoseReason = (typeof CHOSE_REASONS)[number]["value"];
export type SoldBefore = (typeof SOLD_BEFORE)[number]["value"];

const rating = z.number().int().min(1).max(5);
const text = z
  .string()
  .trim()
  .max(2000)
  .transform((s) => (s ? s : null))
  .nullable()
  .optional();

/** What a vendor sends. The two ratings are required; the rest are optional. */
export const FeedbackAnswersSchema = z.object({
  signupRating: rating,
  interfaceRating: rating,
  recommend: z.number().int().min(0).max(10).nullable().optional(),
  choseReasons: z
    .array(z.enum(CHOSE_REASONS.map((r) => r.value) as [ChoseReason, ...ChoseReason[]]))
    .max(CHOSE_REASONS.length)
    .transform((a) => [...new Set(a)])
    .optional(),
  soldBefore: z.enum(SOLD_BEFORE.map((r) => r.value) as [SoldBefore, ...SoldBefore[]]).nullable().optional(),
  confusing: text,
  improve: text,
});
export type FeedbackAnswers = z.infer<typeof FeedbackAnswersSchema>;

export const FeedbackActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("submit"), answers: FeedbackAnswersSchema }),
  z.object({ action: z.literal("skip") }),
]);

/** One answered survey, as the admin sees it. */
export interface FeedbackResponse {
  id: string;
  store_id: string;
  store_name: string | null;
  store_slug: string | null;
  plan_name: string | null;
  is_pro: boolean;
  signup_rating: number;
  interface_rating: number;
  recommend: number | null;
  chose_reasons: string[];
  sold_before: string | null;
  confusing: string | null;
  improve: string | null;
  skip_count: number;
  submitted_at: string;
}

export const RATING_BANDS = ["low", "mid", "high"] as const;
export type RatingBand = (typeof RATING_BANDS)[number];
/** Banded by the lower of the two ratings: one bad score makes it "low". */
export const RATING_BAND_LABEL: Record<RatingBand, string> = { low: "Unhappy (1–2)", mid: "Neutral (3)", high: "Happy (4–5)" };

export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export const FeedbackFilterSchema = z.object({
  from: isoDate.optional(),
  to: isoDate.optional(),
  plan: z.string().trim().min(1).max(80).optional(),
  rating: z.enum(RATING_BANDS).optional(),
});
export type FeedbackFilter = z.infer<typeof FeedbackFilterSchema>;

export interface FeedbackSummary {
  count: number;
  signupAvg: number | null;
  interfaceAvg: number | null;
  recommendAvg: number | null;
  /** How many gave each score 1..5 (index 0 = score 1) */
  signupDist: number[];
  interfaceDist: number[];
  /** Net Promoter Score: % promoters (9–10) minus % detractors (0–6), of those who answered */
  nps: number | null;
  npsAnswers: number;
  /** How many picked each reason, most first */
  reasons: { value: string; label: string; count: number }[];
  soldBefore: { value: string; label: string; count: number }[];
}

const avg = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null);

const dist = (xs: number[]) => [1, 2, 3, 4, 5].map((n) => xs.filter((x) => x === n).length);

export function summarizeFeedback(rows: FeedbackResponse[]): FeedbackSummary {
  const rec = rows.map((r) => r.recommend).filter((n): n is number => typeof n === "number");
  const promoters = rec.filter((n) => n >= 9).length;
  const detractors = rec.filter((n) => n <= 6).length;
  const tally = <T extends { value: string; label: string }>(opts: readonly T[], pick: (r: FeedbackResponse) => string[]) =>
    opts
      .map((o) => ({ value: o.value, label: o.label, count: rows.filter((r) => pick(r).includes(o.value)).length }))
      .filter((o) => o.count > 0)
      .sort((a, b) => b.count - a.count);
  return {
    count: rows.length,
    signupAvg: avg(rows.map((r) => r.signup_rating)),
    interfaceAvg: avg(rows.map((r) => r.interface_rating)),
    recommendAvg: avg(rec),
    signupDist: dist(rows.map((r) => r.signup_rating)),
    interfaceDist: dist(rows.map((r) => r.interface_rating)),
    nps: rec.length ? Math.round(((promoters - detractors) / rec.length) * 100) : null,
    npsAnswers: rec.length,
    reasons: tally(CHOSE_REASONS, (r) => r.chose_reasons ?? []),
    soldBefore: tally(SOLD_BEFORE, (r) => (r.sold_before ? [r.sold_before] : [])),
  };
}

const labelOf = (opts: readonly { value: string; label: string }[], v: string) => opts.find((o) => o.value === v)?.label ?? v;

/** Quote a CSV cell; also defuse spreadsheet formulas (=, +, -, @). */
export function csvCell(v: unknown): string {
  let s = v === null || v === undefined ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) || s !== s.trim() ? `"${s.replace(/"/g, '""')}"` : s;
}

export function feedbackCsv(rows: FeedbackResponse[]): string {
  const head = ["Submitted", "Store", "Store link", "Plan", "Sign-up (1-5)", "Interface (1-5)", "Recommend (0-10)", "Why Duka", "Sold before", "Confusing or missing", "Improve", "Times skipped"];
  const lines = rows.map((r) =>
    [
      r.submitted_at,
      r.store_name,
      r.store_slug,
      r.plan_name,
      r.signup_rating,
      r.interface_rating,
      r.recommend,
      (r.chose_reasons ?? []).map((v) => labelOf(CHOSE_REASONS, v)).join("; "),
      r.sold_before ? labelOf(SOLD_BEFORE, r.sold_before) : "",
      r.confusing,
      r.improve,
      r.skip_count,
    ]
      .map(csvCell)
      .join(","),
  );
  return [head.join(","), ...lines].join("\r\n") + "\r\n";
}

export const reasonLabel = (v: string) => labelOf(CHOSE_REASONS, v);
export const soldBeforeLabel = (v: string) => labelOf(SOLD_BEFORE, v);
