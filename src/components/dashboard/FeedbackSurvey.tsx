"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { ArrowLeft, Check, Loader2, X } from "lucide-react";
import { CHOSE_REASONS, RATING_FACES, SOLD_BEFORE, type ChoseReason, type FeedbackAnswers, type SoldBefore } from "@/lib/vendor-feedback-shared";

// A short, skippable survey for new store owners, a few seconds into a
// dashboard visit. A bottom sheet on phones, a dialog on desktop. Closing it
// counts as "ask me later"; the server decides when (and whether) to ask again.

const ORANGE = "#F6921E";
const DELAY_MS = 6000;
const CHECKED_KEY = "duka-feedback-checked";
const STEPS = 3;

function Faces({ value, onChange, name }: { value: number | null; onChange: (n: number) => void; name: string }) {
  return (
    <div role="radiogroup" aria-label={name} className="grid grid-cols-5 gap-1.5 sm:gap-2">
      {RATING_FACES.map((f) => {
        const on = value === f.value;
        return (
          <button
            key={f.value}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={`${f.value} – ${f.label}`}
            onClick={() => onChange(f.value)}
            className={`flex min-h-[64px] flex-col items-center justify-center gap-1 rounded-2xl border-2 px-1 py-2 transition-all ${
              on ? "scale-[1.03] border-[#F6921E] bg-orange-50 dark:bg-orange-950/30" : "border-zinc-200 bg-white hover:border-zinc-300 dark:border-zinc-700 dark:bg-zinc-900"
            }`}
          >
            <span className={`text-2xl leading-none sm:text-[28px] ${on ? "" : "opacity-80 grayscale-[30%]"}`} aria-hidden>
              {f.emoji}
            </span>
            <span className={`text-[10px] font-semibold leading-tight sm:text-[11px] ${on ? "text-zinc-900 dark:text-white" : "text-zinc-500"}`}>{f.label}</span>
          </button>
        );
      })}
    </div>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-3.5 py-2 text-[13px] font-semibold transition-colors ${
        on ? "border-[#F6921E] bg-[#F6921E] text-white" : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
      }`}
    >
      {on && <Check className="h-3.5 w-3.5" aria-hidden />}
      {children}
    </button>
  );
}

function Q({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-2.5">
      <legend className="mb-2.5 block">
        <span className="block text-[15px] font-bold text-zinc-900 dark:text-white">{title}</span>
        {hint && <span className="mt-0.5 block text-xs text-zinc-500">{hint}</span>}
      </legend>
      {children}
    </fieldset>
  );
}

/** defaultOpen shows it straight away, without asking the server (e.g. a "Give feedback" link). */
export default function FeedbackSurvey({ defaultOpen = false }: { defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [signup, setSignup] = useState<number | null>(null);
  const [ui, setUi] = useState<number | null>(null);
  const [reasons, setReasons] = useState<ChoseReason[]>([]);
  const [soldBefore, setSoldBefore] = useState<SoldBefore | null>(null);
  const [recommend, setRecommend] = useState<number | null>(null);
  const [confusing, setConfusing] = useState("");
  const [improve, setImprove] = useState("");
  const bodyRef = useRef<HTMLDivElement>(null);

  // Ask the server once per browser session, a few seconds in
  useEffect(() => {
    if (typeof window === "undefined" || defaultOpen) return;
    try {
      if (sessionStorage.getItem(CHECKED_KEY)) return;
    } catch {
      /* private mode */
    }
    const t = window.setTimeout(async () => {
      try {
        sessionStorage.setItem(CHECKED_KEY, "1");
      } catch {
        /* private mode */
      }
      const res = await fetch("/api/dashboard/feedback", { cache: "no-store" }).catch(() => null);
      const data = res?.ok ? await res.json().catch(() => null) : null;
      if (data?.ask) setOpen(true);
    }, DELAY_MS);
    return () => window.clearTimeout(t);
  }, [defaultOpen]);

  const later = useCallback(async () => {
    setOpen(false);
    if (done) return;
    await fetch("/api/dashboard/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "skip" }),
    }).catch(() => {});
  }, [done]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && later();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, later]);

  // Braces matter: newer browsers return a Promise from scrollTo, and an
  // effect may only return a clean-up function.
  useEffect(() => {
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
  }, [step]);

  async function submit() {
    if (!signup || !ui) {
      setStep(0);
      return toast.error("Please rate sign-up and the dashboard first");
    }
    const answers: FeedbackAnswers = {
      signupRating: signup,
      interfaceRating: ui,
      recommend,
      choseReasons: reasons,
      soldBefore,
      confusing: confusing.trim() || null,
      improve: improve.trim() || null,
    };
    setBusy(true);
    try {
      const res = await fetch("/api/dashboard/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "submit", answers }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok && res.status !== 409) throw new Error(data.error ?? "Couldn't send. Please try again.");
      setDone(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't send. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (!open) return null;

  const canNext = step === 0 ? !!signup && !!ui : true;
  const toggleReason = (v: ChoseReason) => setReasons((r) => (r.includes(v) ? r.filter((x) => x !== v) : [...r, v]));

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="feedback-title">
      <button type="button" aria-label="Ask me later" onClick={later} className="absolute inset-0 bg-black/50 backdrop-blur-[2px]" />
      <div className="relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl dark:bg-zinc-950 sm:max-w-lg sm:rounded-3xl">
        {/* Grab handle on phones */}
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-zinc-200 dark:bg-zinc-700 sm:hidden" aria-hidden />

        <div className="flex items-start gap-3 px-5 pb-3 pt-3 sm:px-6 sm:pt-5">
          <div className="min-w-0 flex-1">
            <h2 id="feedback-title" className="text-lg font-black text-zinc-900 dark:text-white">
              {done ? "Thank you! 🧡" : "How's Duka working for you?"}
            </h2>
            {!done && <p className="mt-0.5 text-[13px] text-zinc-500">1 minute. Your answers shape what we build next.</p>}
          </div>
          <button
            type="button"
            onClick={later}
            aria-label={done ? "Close" : "Ask me later"}
            className="-mr-1.5 rounded-full p-2 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {!done && (
          <div className="flex gap-1.5 px-5 sm:px-6" aria-label={`Step ${step + 1} of ${STEPS}`}>
            {Array.from({ length: STEPS }, (_, i) => (
              <span key={i} className="h-1 flex-1 rounded-full" style={{ background: i <= step ? ORANGE : "rgb(228 228 231)" }} />
            ))}
          </div>
        )}

        <div ref={bodyRef} className="flex-1 space-y-6 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">
          {done ? (
            <div className="py-6 text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full text-white" style={{ background: ORANGE }}>
                <Check className="h-7 w-7" />
              </div>
              <p className="text-sm text-zinc-600 dark:text-zinc-400">We read every answer. Thanks for helping make Duka better for your business.</p>
            </div>
          ) : step === 0 ? (
            <>
              <Q title="How was signing up?">
                <Faces name="How was signing up?" value={signup} onChange={setSignup} />
              </Q>
              <Q title="Are you happy with the dashboard?" hint="How it looks and how easy it is to find things">
                <Faces name="Are you happy with the dashboard?" value={ui} onChange={setUi} />
              </Q>
            </>
          ) : step === 1 ? (
            <>
              <Q title="What made you choose Duka?" hint="Pick any that apply">
                <div className="flex flex-wrap gap-2">
                  {CHOSE_REASONS.map((r) => (
                    <Chip key={r.value} on={reasons.includes(r.value)} onClick={() => toggleReason(r.value)}>
                      {r.label}
                    </Chip>
                  ))}
                </div>
              </Q>
              <Q title="Before Duka, where did you sell?">
                <div className="flex flex-wrap gap-2">
                  {SOLD_BEFORE.map((r) => (
                    <Chip key={r.value} on={soldBefore === r.value} onClick={() => setSoldBefore(soldBefore === r.value ? null : r.value)}>
                      {r.label}
                    </Chip>
                  ))}
                </div>
              </Q>
              <Q title="How likely are you to recommend Duka to another business owner?">
                <div role="radiogroup" aria-label="How likely are you to recommend Duka?" className="grid grid-cols-6 gap-1.5 sm:grid-cols-11">
                  {Array.from({ length: 11 }, (_, n) => (
                    <button
                      key={n}
                      type="button"
                      role="radio"
                      aria-checked={recommend === n}
                      onClick={() => setRecommend(recommend === n ? null : n)}
                      className={`h-11 rounded-xl border text-sm font-bold transition-colors ${
                        recommend === n ? "border-[#F6921E] bg-[#F6921E] text-white" : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                <div className="flex justify-between text-[11px] text-zinc-400">
                  <span>Not likely</span>
                  <span>Very likely</span>
                </div>
              </Q>
            </>
          ) : (
            <>
              <Q title="Was anything confusing or missing?" hint="Optional">
                <textarea
                  value={confusing}
                  onChange={(e) => setConfusing(e.target.value)}
                  maxLength={2000}
                  rows={3}
                  placeholder="e.g. I couldn't find where to add delivery fees"
                  className="w-full resize-none rounded-2xl border border-zinc-200 bg-white px-3.5 py-3 text-base text-zinc-900 placeholder:text-zinc-400 focus:border-[#F6921E] focus:outline-none focus:ring-2 focus:ring-[#F6921E]/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-white sm:text-sm"
                />
              </Q>
              <Q title="What would you like us to improve?" hint="Optional">
                <textarea
                  value={improve}
                  onChange={(e) => setImprove(e.target.value)}
                  maxLength={2000}
                  rows={3}
                  placeholder="One thing that would make Duka better for your business"
                  className="w-full resize-none rounded-2xl border border-zinc-200 bg-white px-3.5 py-3 text-base text-zinc-900 placeholder:text-zinc-400 focus:border-[#F6921E] focus:outline-none focus:ring-2 focus:ring-[#F6921E]/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-white sm:text-sm"
                />
              </Q>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 border-t border-zinc-100 px-5 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 dark:border-zinc-800 sm:px-6 sm:pb-4">
          {done ? (
            <button type="button" onClick={() => setOpen(false)} className="ml-auto h-11 rounded-xl px-6 text-sm font-bold text-white" style={{ background: ORANGE }}>
              Done
            </button>
          ) : (
            <>
              {step > 0 ? (
                <button type="button" onClick={() => setStep(step - 1)} className="flex h-11 items-center gap-1 rounded-xl px-3 text-sm font-semibold text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800">
                  <ArrowLeft className="h-4 w-4" /> Back
                </button>
              ) : (
                <button type="button" onClick={later} className="h-11 rounded-xl px-3 text-sm font-semibold text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800">
                  Ask me later
                </button>
              )}
              <button
                type="button"
                disabled={!canNext || busy}
                onClick={() => (step < STEPS - 1 ? setStep(step + 1) : submit())}
                className="ml-auto flex h-11 min-w-[120px] items-center justify-center gap-2 rounded-xl px-6 text-sm font-bold text-white transition-opacity disabled:opacity-40"
                style={{ background: ORANGE }}
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                {step < STEPS - 1 ? "Next" : "Send feedback"}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
