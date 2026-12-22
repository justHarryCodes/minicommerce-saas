"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Download, Loader2, MessageSquareText, X } from "lucide-react";
import {
  RATING_BAND_LABEL,
  RATING_BANDS,
  RATING_FACES,
  reasonLabel,
  soldBeforeLabel,
  summarizeFeedback,
  type FeedbackResponse,
  type RatingBand,
} from "@/lib/vendor-feedback-shared";

// Admin -> Feedback: answers to the post-signup vendor survey, with averages,
// filters, the written answers and a CSV export.

const ORANGE = "#F6921E";
const face = (n: number) => RATING_FACES.find((f) => f.value === n)?.emoji ?? "";
const fmtDate = (s: string) => new Date(s).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" });

function Kpi({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-xl border p-3" style={{ background: "var(--bg)", borderColor: "var(--border)" }}>
      <p className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: "var(--text-muted)" }}>{label}</p>
      <p className="mt-1 text-2xl font-black" style={{ color: "var(--text-primary)" }}>{value}</p>
      {hint && <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>{hint}</p>}
    </div>
  );
}

function Bars({ title, items }: { title: string; items: { label: string; count: number }[] }) {
  const max = Math.max(1, ...items.map((i) => i.count));
  return (
    <div className="rounded-xl border p-4" style={{ background: "var(--bg)", borderColor: "var(--border)" }}>
      <p className="mb-3 text-[13px] font-bold" style={{ color: "var(--text-primary)" }}>{title}</p>
      {items.every((i) => i.count === 0) ? (
        <p className="text-[12px]" style={{ color: "var(--text-muted)" }}>No answers yet</p>
      ) : (
        <ul className="space-y-1.5">
          {items.map((i) => (
            <li key={i.label} className="grid grid-cols-[minmax(0,9rem)_1fr_2rem] items-center gap-2 text-[12px]">
              <span className="truncate" style={{ color: "var(--text-secondary)" }} title={i.label}>{i.label}</span>
              <span className="h-2 overflow-hidden rounded-full" style={{ background: "var(--bg-tertiary)" }}>
                <span className="block h-full rounded-full" style={{ width: `${(i.count / max) * 100}%`, background: ORANGE }} />
              </span>
              <span className="text-right font-semibold tabular-nums" style={{ color: "var(--text-primary)" }}>{i.count}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const field = "h-9 rounded-lg border px-2.5 text-[13px] outline-none";
const fieldStyle = { background: "var(--bg)", borderColor: "var(--border)", color: "var(--text-primary)" } as const;

export default function FeedbackClient({
  initial,
  funnel,
}: {
  initial: FeedbackResponse[];
  funnel: { answered: number; snoozed: number; declined: number; plans: string[] };
}) {
  const [rows, setRows] = useState(initial);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [plan, setPlan] = useState("");
  const [rating, setRating] = useState<RatingBand | "">("");
  const [withText, setWithText] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const first = useRef(true);

  const qs = useMemo(() => {
    const p = new URLSearchParams();
    if (from) p.set("from", from);
    if (to) p.set("to", to);
    if (plan) p.set("plan", plan);
    if (rating) p.set("rating", rating);
    return p.toString();
  }, [from, to, plan, rating]);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const ctl = new AbortController();
    setLoading(true);
    setError(null);
    fetch(`/api/admin/feedback?${qs}`, { signal: ctl.signal, cache: "no-store" })
      .then(async (r) => {
        const data = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(data.error ?? "Couldn't load feedback");
        setRows(data.rows);
      })
      .catch((e) => e.name !== "AbortError" && setError(e.message))
      .finally(() => !ctl.signal.aborted && setLoading(false));
    return () => ctl.abort();
  }, [qs]);

  const s = useMemo(() => summarizeFeedback(rows), [rows]);
  const shown = withText ? rows.filter((r) => r.confusing || r.improve) : rows;
  const asked = funnel.answered + funnel.snoozed + funnel.declined;
  const filtered = !!(from || to || plan || rating);
  const scoreItems = (d: number[]) => RATING_FACES.map((f, i) => ({ label: `${f.emoji} ${f.label}`, count: d[i] })).reverse();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: "var(--text-primary)" }}>Vendor feedback</h1>
          <p className="mt-1 text-sm" style={{ color: "var(--text-secondary)" }}>
            New store owners are asked on their dashboard during their first 30 days. Skipping snoozes it for 3 days; after 3 skips they&apos;re not asked again.
          </p>
        </div>
        <a
          href={`/api/admin/feedback?${qs}${qs ? "&" : ""}format=csv`}
          className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[13px] font-semibold"
          style={{ borderColor: "var(--border)", color: "var(--text-secondary)" }}
        >
          <Download className="h-4 w-4" /> Export CSV
        </a>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-end gap-2 rounded-xl border p-3" style={{ background: "var(--bg)", borderColor: "var(--border)" }}>
        <label className="flex flex-col gap-1 text-[11px] font-semibold uppercase tracking-wide" style={{ color: "var(--text-muted)" }}>
          From
          <input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className={field} style={fieldStyle} />
        </label>
        <label className="flex flex-col gap-1 text-[11px] font-semibold uppercase tracking-wide" style={{ color: "var(--text-muted)" }}>
          To
          <input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className={field} style={fieldStyle} />
        </label>
        <label className="flex flex-col gap-1 text-[11px] font-semibold uppercase tracking-wide" style={{ color: "var(--text-muted)" }}>
          Plan
          <select value={plan} onChange={(e) => setPlan(e.target.value)} className={`${field} pr-8`} style={fieldStyle}>
            <option value="">All plans</option>
            {funnel.plans.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-[11px] font-semibold uppercase tracking-wide" style={{ color: "var(--text-muted)" }}>
          Rating
          <select value={rating} onChange={(e) => setRating(e.target.value as RatingBand | "")} className={`${field} pr-8`} style={fieldStyle}>
            <option value="">Any rating</option>
            {RATING_BANDS.map((b) => (
              <option key={b} value={b}>{RATING_BAND_LABEL[b]}</option>
            ))}
          </select>
        </label>
        {filtered && (
          <button
            type="button"
            onClick={() => (setFrom(""), setTo(""), setPlan(""), setRating(""))}
            className="inline-flex h-9 items-center gap-1 rounded-lg px-2.5 text-[13px] font-semibold text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <X className="h-3.5 w-3.5" /> Clear
          </button>
        )}
        {loading && <Loader2 className="mb-2 h-4 w-4 animate-spin" style={{ color: "var(--text-muted)" }} />}
        <p className="ml-auto self-center text-[11px]" style={{ color: "var(--text-muted)" }}>Rating bands use the lower of the two scores. Dates are Lagos time.</p>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="grid grid-cols-2 gap-2 lg:grid-cols-5">
        <Kpi label="Responses" value={s.count} hint={filtered ? `of ${funnel.answered} total` : asked ? `${Math.round((funnel.answered / asked) * 100)}% of ${asked} asked` : "none yet"} />
        <Kpi label="Sign-up" value={s.signupAvg === null ? "–" : `${s.signupAvg} / 5`} hint="average rating" />
        <Kpi label="Dashboard" value={s.interfaceAvg === null ? "–" : `${s.interfaceAvg} / 5`} hint="average rating" />
        <Kpi label="Recommend" value={s.recommendAvg === null ? "–" : `${s.recommendAvg} / 10`} hint={`${s.npsAnswers} answered`} />
        <Kpi label="NPS" value={s.nps === null ? "–" : s.nps > 0 ? `+${s.nps}` : s.nps} hint="promoters − detractors" />
      </div>

      <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-4">
        <Bars title="How was signing up?" items={scoreItems(s.signupDist)} />
        <Bars title="Happy with the dashboard?" items={scoreItems(s.interfaceDist)} />
        <Bars title="Why they chose Duka" items={s.reasons} />
        <Bars title="Where they sold before" items={s.soldBefore} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
        <h2 className="text-[15px] font-bold" style={{ color: "var(--text-primary)" }}>Answers ({shown.length})</h2>
        <label className="inline-flex items-center gap-2 text-[13px]" style={{ color: "var(--text-secondary)" }}>
          <input type="checkbox" checked={withText} onChange={(e) => setWithText(e.target.checked)} /> Only with written comments
        </label>
      </div>

      {shown.length === 0 ? (
        <div className="rounded-xl border p-12 text-center" style={{ background: "var(--bg)", borderColor: "var(--border)" }}>
          <MessageSquareText className="mx-auto mb-3 h-9 w-9" style={{ color: "var(--text-muted)" }} />
          <p className="font-semibold" style={{ color: "var(--text-primary)" }}>{filtered || withText ? "No answers match these filters" : "No feedback yet"}</p>
          <p className="mt-1 text-sm" style={{ color: "var(--text-muted)" }}>Answers appear here as new vendors send them.</p>
        </div>
      ) : (
        <div className="grid gap-3 xl:grid-cols-2">
          {shown.map((r) => (
            <article key={r.id} className="space-y-3 rounded-xl border p-4" style={{ background: "var(--bg)", borderColor: "var(--border)" }}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold" style={{ color: "var(--text-primary)" }}>{r.store_name ?? "Deleted store"}</span>
                {r.store_slug && (
                  <Link href={`/admin/vendors/${r.store_id}`} className="text-zinc-400 hover:text-zinc-700" aria-label={`Open ${r.store_name}`}>
                    <ArrowUpRight className="h-4 w-4" />
                  </Link>
                )}
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${r.is_pro ? "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300" : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"}`}>
                  {r.plan_name ?? "Unknown"}
                </span>
                <span className="ml-auto text-[12px]" style={{ color: "var(--text-muted)" }}>{fmtDate(r.submitted_at)}</span>
              </div>
              <dl className="grid grid-cols-3 gap-2 text-center">
                {[
                  ["Sign-up", `${face(r.signup_rating)} ${r.signup_rating}/5`],
                  ["Dashboard", `${face(r.interface_rating)} ${r.interface_rating}/5`],
                  ["Recommend", r.recommend === null ? "–" : `${r.recommend}/10`],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-lg py-2" style={{ background: "var(--bg-secondary)" }}>
                    <dt className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: "var(--text-muted)" }}>{k}</dt>
                    <dd className="text-[14px] font-bold" style={{ color: "var(--text-primary)" }}>{v}</dd>
                  </div>
                ))}
              </dl>
              {(r.chose_reasons?.length > 0 || r.sold_before) && (
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  {r.chose_reasons.map((c) => (
                    <span key={c} className="rounded-full bg-orange-50 px-2 py-0.5 font-semibold text-orange-700 dark:bg-orange-950/30 dark:text-orange-300">{reasonLabel(c)}</span>
                  ))}
                  {r.sold_before && (
                    <span className="rounded-full px-2 py-0.5 font-semibold" style={{ background: "var(--bg-tertiary)", color: "var(--text-secondary)" }}>
                      Sold before: {soldBeforeLabel(r.sold_before)}
                    </span>
                  )}
                </div>
              )}
              {r.confusing && (
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: "var(--text-muted)" }}>Confusing or missing</p>
                  <p className="whitespace-pre-wrap break-words text-[13px]" style={{ color: "var(--text-primary)" }}>{r.confusing}</p>
                </div>
              )}
              {r.improve && (
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: "var(--text-muted)" }}>Improve</p>
                  <p className="whitespace-pre-wrap break-words text-[13px]" style={{ color: "var(--text-primary)" }}>{r.improve}</p>
                </div>
              )}
              {r.skip_count > 0 && <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>Answered after skipping {r.skip_count}×</p>}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
