"use client";

// "A look for every kind of business": the landing-page theme story. Text on
// the left changes with the theme on the right; each theme turns in on a soft
// arc (rotate + scale + blur), so it reads like flipping through real stores.
// Auto-plays, pauses on hover/focus, tap a name to jump. Respects reduced motion.
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Eye } from "lucide-react";

export interface ThemeStoryItem {
  id: string;
  name: string;
  accent: string;
  /** Who it's for, short ("Fashion & fabrics") */
  kind: string;
  title: string;
  caption: string;
}

const EASE = [0.22, 1, 0.36, 1] as const;
const STEP_MS = 3200;

export default function ThemeStory({ items, total }: { items: ThemeStoryItem[]; total: number }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduce = useReducedMotion();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const t = items[i];

  useEffect(() => {
    if (paused || reduce) return;
    timer.current = setTimeout(() => setI((n) => (n + 1) % items.length), STEP_MS);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [i, paused, reduce, items.length]);

  if (!t) return null;
  const textMotion = reduce
    ? {}
    : {
        initial: { opacity: 0, y: 22, filter: "blur(6px)" },
        animate: { opacity: 1, y: 0, filter: "blur(0px)" },
        exit: { opacity: 0, y: -18, filter: "blur(6px)" },
        transition: { duration: 0.32, ease: EASE },
      };

  return (
    <div
      className="grid items-center gap-10 lg:grid-cols-[1fr_1.15fr] lg:gap-16"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      {/* ── Story text ── */}
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-500">Themes · {total}+ designs</p>
        <div className="relative mt-4 min-h-[230px] sm:min-h-[260px]" aria-live="polite">
          {/* initial={false}: the first slide is visible in the server HTML (no JS yet, search engines) */}
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={t.id} {...textMotion}>
              <span className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-[13px] font-bold" style={{ background: `${t.accent}1f`, color: t.accent }}>
                <span className="h-2 w-2 rounded-full" style={{ background: t.accent }} />
                {t.kind}
              </span>
              <h3 className="mt-4 text-3xl font-semibold leading-[1.06] tracking-[-0.03em] sm:text-5xl" style={{ color: "var(--text-primary)" }}>
                {t.title}
              </h3>
              <p className="mt-4 max-w-md text-[17px] leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                {t.caption}
              </p>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Theme names: progress + jump */}
        <div className="mt-6 flex flex-wrap gap-2" role="tablist" aria-label="Themes">
          {items.map((x, n) => {
            const on = n === i;
            return (
              <button
                key={x.id}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setI(n)}
                className="relative overflow-hidden rounded-full border px-3.5 py-1.5 text-[13px] font-semibold transition-colors"
                style={{ borderColor: on ? x.accent : "var(--border)", color: on ? "var(--text-primary)" : "var(--text-muted)" }}
              >
                {on && !paused && !reduce && (
                  <motion.span
                    key={`bar-${i}`}
                    className="absolute inset-y-0 left-0 -z-0 opacity-20"
                    style={{ background: x.accent }}
                    initial={{ width: "0%" }}
                    animate={{ width: "100%" }}
                    transition={{ duration: STEP_MS / 1000, ease: "linear" }}
                  />
                )}
                <span className="relative">{x.name}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link href={`/themes/${t.id}`} className="inline-flex h-12 items-center gap-2 rounded-full bg-amber-400 px-6 text-[15px] font-bold text-black transition hover:bg-amber-300">
            <Eye className="h-4 w-4" /> Preview {t.name}
          </Link>
          <Link href="/themes" className="inline-flex h-12 items-center gap-2 rounded-full border px-6 text-[15px] font-semibold transition hover:border-amber-400" style={{ borderColor: "var(--border)", color: "var(--text-primary)" }}>
            See all themes <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {/* ── The theme ── */}
      <div className="relative mx-auto w-full max-w-[640px] [perspective:1600px]">
        {/* Soft glow in the theme's colour */}
        <motion.div
          aria-hidden
          className="pointer-events-none absolute -inset-6 rounded-[3rem] blur-3xl"
          animate={{ background: `radial-gradient(60% 60% at 50% 50%, ${t.accent}55, transparent 70%)` }}
          transition={{ duration: 0.45 }}
        />
        {/* The next theme, waiting behind */}
        <div className="absolute inset-x-6 -bottom-4 top-6 rotate-[4deg] rounded-[2rem] border bg-white/40 dark:bg-white/5" style={{ borderColor: "var(--border)" }} aria-hidden />

        <div className="relative aspect-[4/3] w-full">
          <AnimatePresence initial={false} mode="popLayout">
            <motion.div
              key={t.id}
              className="absolute inset-0 overflow-hidden rounded-[2rem] border bg-white shadow-[0_40px_80px_-30px_rgba(0,0,0,0.45)] dark:bg-zinc-900"
              style={{ borderColor: "var(--border)", transformOrigin: "50% 120%" }}
              initial={reduce ? { opacity: 0 } : { opacity: 0, rotate: 8, scale: 0.88, x: 50, filter: "blur(4px)" }}
              animate={{ opacity: 1, rotate: 0, scale: 1, x: 0, filter: "blur(0px)" }}
              exit={reduce ? { opacity: 0, transition: { duration: 0.15 } } : { opacity: 0, rotate: -9, scale: 0.9, x: -60, filter: "blur(4px)", transition: { duration: 0.28, ease: EASE } }}
              transition={{ type: "spring", stiffness: 210, damping: 24, mass: 0.7 }}
            >
              {/* Browser bar */}
              <div className="flex h-9 items-center gap-1.5 border-b px-4" style={{ borderColor: "var(--border)" }}>
                <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                <span className="ml-3 truncate rounded-full bg-zinc-100 px-3 py-0.5 text-[11px] text-zinc-500 dark:bg-zinc-800">yourstore.dukanigeria.com</span>
              </div>
              <div className="relative h-[calc(100%-2.25rem)]">
                <Image src={`/theme-previews/${t.id}.webp`} alt={`${t.name} theme`} fill sizes="(min-width: 1024px) 640px, 92vw" className="object-cover object-top" priority={i === 0} />
              </div>
              {/* Theme name tag */}
              <span className="absolute bottom-4 left-4 inline-flex items-center gap-2 rounded-full bg-black/70 px-3 py-1.5 text-[12px] font-bold text-white backdrop-blur">
                <span className="h-2.5 w-2.5 rounded-full ring-2 ring-white/70" style={{ background: t.accent }} />
                {t.name}
              </span>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
