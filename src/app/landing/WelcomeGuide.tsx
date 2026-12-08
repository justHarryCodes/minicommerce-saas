"use client";

// The landing page's welcome guide (lead engine for visitors). One short
// question per pop-up: the first a second after the page opens, each next one
// about 10 seconds after an answer. It reads like help, not a form: every
// answer shapes the next question, and before asking for a WhatsApp number
// it answers the need they named. Close = quiet for a week. Progress lives in
// this browser, so a returning visitor carries on where they left off.
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Loader2, X } from "lucide-react";
import {
  PAIN_HELP, kindLabel, parseContact, questionFor, suggestedTheme, type LeadAnswers, type LeadStep,
} from "@/lib/site-leads-shared";

const KEY = "duka-welcome-guide";
const FIRST_DELAY_MS = 1_000;
const NEXT_DELAY_MS = 10_000;
const QUIET_DAYS = 7;

interface Saved {
  v: string;
  answers: LeadAnswers;
  done?: boolean;
  quietUntil?: number;
}

function load(): Saved {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "null") as Saved | null;
    if (s?.v) return s;
  } catch {
    /* fresh start */
  }
  const v = (crypto.randomUUID?.() ?? `${Date.now()}${Math.random()}`).replace(/[^A-Za-z0-9]/g, "").slice(0, 32);
  return { v, answers: {} };
}
function save(s: Saved) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* private mode: the guide just won't remember */
  }
}

/** The next question still to ask, or null when finished. */
function nextStep(a: LeadAnswers): LeadStep | null {
  if (!a.offer) return "offer";
  if (a.offer === "looking") return null;
  if (!a.what) return "what";
  if (!a.channel) return "channel";
  if (!a.pain) return "pain";
  if (!a.contact) return "contact";
  return null;
}

type View = { kind: "question"; step: LeadStep } | { kind: "looking" } | { kind: "thanks" };

export default function WelcomeGuide() {
  const [state, setState] = useState<Saved | null>(null);
  const [view, setView] = useState<View | null>(null);
  const [busy, setBusy] = useState(false);
  const [contact, setContact] = useState("");
  const [error, setError] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const firstButton = useRef<HTMLButtonElement | HTMLInputElement | null>(null);

  const schedule = useCallback((s: Saved, delay: number) => {
    if (timer.current) clearTimeout(timer.current);
    const step = nextStep(s.answers);
    if (!step || s.done || (s.quietUntil ?? 0) > Date.now()) return;
    timer.current = setTimeout(() => setView({ kind: "question", step }), delay);
  }, []);

  // Start: first question after a second (or carry on after 10s)
  useEffect(() => {
    const s = load();
    setState(s);
    save(s);
    schedule(s, Object.keys(s.answers).length ? NEXT_DELAY_MS : FIRST_DELAY_MS);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [schedule]);

  useEffect(() => {
    if (view) setTimeout(() => firstButton.current?.focus(), 250);
  }, [view]);

  const close = useCallback(
    (quiet: boolean) => {
      setView(null);
      if (quiet && state) {
        const s = { ...state, quietUntil: Date.now() + QUIET_DAYS * 86_400_000 };
        setState(s);
        save(s);
        if (timer.current) clearTimeout(timer.current);
      }
    },
    [state],
  );

  useEffect(() => {
    if (!view) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close(view.kind === "question");
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [view, close]);

  async function send(step: LeadStep, value: string): Promise<boolean> {
    if (!state) return false;
    const params = new URLSearchParams(window.location.search);
    const res = await fetch("/api/leads/site", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ visitorId: state.v, step, value, source: params.get("utm_source") || params.get("ref") || null, referrer: document.referrer || null }),
    }).catch(() => null);
    if (step === "contact" && !res?.ok) {
      const d = await res?.json().catch(() => ({}));
      setError(d?.error ?? "Couldn't send that. Please try again.");
      return false;
    }
    return true; // choices are kept locally even if saving failed
  }

  async function choose(step: LeadStep, value: string) {
    if (!state || busy) return;
    setBusy(true);
    await send(step, value);
    setBusy(false);
    const s = { ...state, answers: { ...state.answers, [step]: value } };
    if (step === "offer" && value === "looking") {
      s.done = true;
      setState(s);
      save(s);
      setView({ kind: "looking" });
      return;
    }
    setState(s);
    save(s);
    setView(null);
    schedule(s, NEXT_DELAY_MS);
  }

  async function submitContact(e: React.FormEvent) {
    e.preventDefault();
    if (!state || busy) return;
    setError("");
    if (!parseContact(contact)) {
      setError("Enter a WhatsApp number like 0803 123 4567, or an email.");
      return;
    }
    setBusy(true);
    const ok = await send("contact", contact);
    setBusy(false);
    if (!ok) return;
    const s = { ...state, answers: { ...state.answers, contact: "sent" }, done: true };
    setState(s);
    save(s);
    setView({ kind: "thanks" });
  }

  const a = state?.answers ?? {};
  const theme = suggestedTheme(a);

  return (
    <AnimatePresence>
      {view && (
        <motion.div
          key="guide"
          className="fixed inset-0 z-[80] flex items-end justify-center bg-black/30 p-0 backdrop-blur-[2px] sm:items-center sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={(e) => e.target === e.currentTarget && close(view.kind === "question")}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="guide-title"
            className="relative w-full max-w-md overflow-hidden rounded-t-[1.75rem] bg-white text-zinc-900 shadow-2xl sm:rounded-[1.75rem] dark:bg-zinc-900 dark:text-white"
            initial={{ y: 40, scale: 0.96, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: 30, scale: 0.97, opacity: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 26 }}
          >
            <div className="h-1.5 bg-gradient-to-r from-amber-400 via-orange-500 to-amber-400" />
            <button type="button" onClick={() => close(view.kind === "question")} aria-label="Close" className="absolute right-3 top-4 rounded-full p-2 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800">
              <X className="h-4 w-4" />
            </button>

            <div className="p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
              {view.kind === "question" && view.step !== "contact" && (() => {
                const q = questionFor(view.step, a);
                return (
                  <>
                    <p className="pr-8 text-[13px] font-bold text-amber-600 dark:text-amber-400">{q.kicker}</p>
                    <h2 id="guide-title" className="mt-1 pr-6 text-[22px] font-black leading-tight tracking-tight">{q.title}</h2>
                    <div className={`mt-5 grid gap-2 ${(q.options?.length ?? 0) > 4 ? "grid-cols-2" : "grid-cols-1"}`}>
                      {q.options?.map((o, i) => (
                        <button
                          key={o.id}
                          ref={i === 0 ? (el) => { firstButton.current = el; } : undefined}
                          type="button"
                          disabled={busy}
                          onClick={() => void choose(view.step, o.id)}
                          className="flex items-center gap-3 rounded-2xl border border-zinc-200 px-3.5 py-3 text-left text-[14.5px] font-semibold transition hover:border-amber-400 hover:bg-amber-50 disabled:opacity-60 dark:border-zinc-700 dark:hover:bg-amber-500/10"
                        >
                          <span className="text-xl leading-none">{o.emoji}</span>
                          <span className="leading-tight">{o.label}</span>
                        </button>
                      ))}
                    </div>
                    <p className="mt-4 text-center text-[11.5px] text-zinc-400">One tap. We use this to show you what fits your business.</p>
                  </>
                );
              })()}

              {view.kind === "question" && view.step === "contact" && (
                <form onSubmit={submitContact}>
                  <p className="pr-8 text-[13px] font-bold text-amber-600 dark:text-amber-400">{questionFor("contact", a).kicker}</p>
                  {a.pain && PAIN_HELP[a.pain] && (
                    <p className="mt-2 rounded-2xl bg-amber-50 p-3.5 text-[14px] leading-relaxed text-zinc-700 dark:bg-amber-500/10 dark:text-zinc-200">
                      <strong>Good news:</strong> {PAIN_HELP[a.pain]}
                    </p>
                  )}
                  <h2 id="guide-title" className="mt-4 text-[20px] font-black leading-tight tracking-tight">{questionFor("contact", a).title}</h2>
                  <p className="mt-1 text-[13.5px] text-zinc-500">A Duka specialist will send it to you on WhatsApp. Free, and no spam.</p>
                  <input
                    ref={(el) => { firstButton.current = el; }}
                    value={contact}
                    onChange={(e) => { setContact(e.target.value); setError(""); }}
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="Your WhatsApp number, e.g. 0803 123 4567"
                    aria-label="Your WhatsApp number or email"
                    className="mt-4 h-12 w-full rounded-xl border border-zinc-300 bg-white px-4 text-[16px] outline-none focus:border-amber-400 focus:ring-4 focus:ring-amber-400/20 dark:border-zinc-700 dark:bg-zinc-950"
                  />
                  {error && <p className="mt-2 text-[13px] font-medium text-red-600">{error}</p>}
                  <button type="submit" disabled={busy || !contact.trim()} className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-amber-400 text-[15px] font-bold text-black transition hover:bg-amber-300 disabled:opacity-50">
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Send me my plan
                  </button>
                  <button type="button" onClick={() => close(true)} className="mt-2 w-full text-center text-[13px] font-semibold text-zinc-400 hover:text-zinc-600">
                    Not now
                  </button>
                </form>
              )}

              {view.kind === "looking" && (
                <>
                  <h2 id="guide-title" className="pr-8 text-[22px] font-black leading-tight tracking-tight">No problem, have a look around 👀</h2>
                  <p className="mt-2 text-[15px] leading-relaxed text-zinc-600 dark:text-zinc-300">
                    If you ever start selling, you can set up a free Duka store in a few minutes. Meanwhile, the marketplace is full of Nigerian businesses to shop from.
                  </p>
                  <div className="mt-5 grid gap-2 sm:grid-cols-2">
                    <Link href="/discover" onClick={() => close(false)} className="flex h-11 items-center justify-center rounded-xl border border-zinc-200 text-sm font-semibold dark:border-zinc-700">Browse stores</Link>
                    <button ref={(el) => { firstButton.current = el; }} type="button" onClick={() => close(false)} className="h-11 rounded-xl bg-zinc-900 text-sm font-bold text-white dark:bg-white dark:text-zinc-900">Got it</button>
                  </div>
                </>
              )}

              {view.kind === "thanks" && (
                <>
                  <p className="text-3xl">🎉</p>
                  <h2 id="guide-title" className="mt-2 pr-8 text-[22px] font-black leading-tight tracking-tight">Thank you! Your plan is on its way.</h2>
                  <p className="mt-2 text-[15px] leading-relaxed text-zinc-600 dark:text-zinc-300">
                    Someone from Duka will message you soon. While you wait, here&apos;s a store design made for {kindLabel(a).toLowerCase()} businesses like yours:
                  </p>
                  <Link href={`/themes/${theme}`} onClick={() => close(false)} className="group mt-4 block overflow-hidden rounded-2xl border border-zinc-200 dark:border-zinc-700">
                    <span className="relative block aspect-[16/9] bg-zinc-100">
                      <Image src={`/theme-previews/${theme}.webp`} alt="Suggested store theme" fill sizes="400px" className="object-cover object-top transition duration-500 group-hover:scale-[1.03]" />
                    </span>
                    <span className="flex items-center justify-between px-3.5 py-2.5 text-sm font-semibold">
                      Preview this theme <ArrowRight className="h-4 w-4" />
                    </span>
                  </Link>
                  <Link ref={(el) => { firstButton.current = el as unknown as HTMLButtonElement; }} href={`/auth/signup?theme=${theme}`} onClick={() => close(false)} className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-amber-400 text-[15px] font-bold text-black hover:bg-amber-300">
                    Create my free store <ArrowRight className="h-4 w-4" />
                  </Link>
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
