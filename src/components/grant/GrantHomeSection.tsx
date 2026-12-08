import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { roundAcceptsApplications, type GrantRound } from "@/lib/grants-shared";
import { GRANT_PHOTOS } from "@/lib/grant-photos";
import GrantCountdown from "./GrantCountdown";

/**
 * Homepage band for the Duka Vendor Grant & Support Fund. Deliberately
 * plain: a real photo, a straight headline, three steps and the live round,
 * like a notice in a newspaper rather than an ad.
 */
export default function GrantHomeSection({ round }: { round: GrantRound | null }) {
  const open = roundAcceptsApplications(round);
  const photo = GRANT_PHOTOS.trader;
  const minProducts = round?.min_products ?? 30;
  const steps = [
    { t: "Set up your store", d: `${minProducts} different products, your logo and your details filled in.` },
    { t: "Apply in two minutes", d: "Your name, email and store link. No login needed." },
    { t: "One business is picked each month", d: "They get a grant, plus help with marketing, packaging and delivery." },
  ];

  return (
    <section className="px-4 py-20 sm:py-28" style={{ background: "var(--bg-secondary)" }}>
      <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[0.95fr_1.05fr] lg:items-center lg:gap-16">
        {/* The people this is for */}
        <figure>
          <div className="relative aspect-[4/5] overflow-hidden bg-zinc-200 sm:aspect-[5/4] lg:aspect-[4/5] dark:bg-zinc-800">
            <Image src={photo.src} alt={photo.alt} fill sizes="(min-width: 1024px) 520px, 100vw" className="object-cover" />
          </div>
          <figcaption className="mt-2 text-[11px]" style={{ color: "var(--text-muted)" }}>
            Mile 12 market, Lagos. Photo:{" "}
            <a href={photo.page} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">{photo.author}</a>,{" "}
            <a href={photo.licence.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">{photo.licence.name}</a>
          </figcaption>
        </figure>

        <div>
          <p className="text-[13px] font-semibold" style={{ color: "var(--text-muted)" }}>
            Duka Vendor Grant &amp; Support Fund
          </p>
          <h2 className="mt-3 text-[2.25rem] font-semibold leading-[1.05] tracking-[-0.03em] sm:text-5xl" style={{ color: "var(--text-primary)" }}>
            Every month, we back one Nigerian business.
          </h2>
          <p className="mt-5 max-w-xl text-lg leading-relaxed" style={{ color: "var(--text-secondary)" }}>
            A grant to restock or grow, and real help from our team with marketing, packaging and delivery. You don&apos;t need big sales to apply. You need a store that&apos;s properly set up.
          </p>

          <ol className="mt-8 border-t" style={{ borderColor: "var(--border)" }}>
            {steps.map((s, i) => (
              <li key={s.t} className="flex gap-5 border-b py-4" style={{ borderColor: "var(--border)" }}>
                <span className="w-6 shrink-0 pt-0.5 font-mono text-sm font-bold text-amber-600 dark:text-amber-400">{i + 1}</span>
                <span>
                  <span className="block text-[16px] font-semibold" style={{ color: "var(--text-primary)" }}>{s.t}</span>
                  <span className="mt-0.5 block text-[14.5px]" style={{ color: "var(--text-secondary)" }}>{s.d}</span>
                </span>
              </li>
            ))}
          </ol>

          {/* This round, said plainly */}
          <div className="mt-6">
            {open && round?.closes_at ? (
              <>
                <span className="inline-flex items-center gap-2 text-[14px]" style={{ color: "var(--text-secondary)" }}>
                  <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden />
                  {round.title} is open. Closes in <GrantCountdown closesAt={round.closes_at} tone="light" size="text" />
                </span>
              </>
            ) : (
              <span className="text-[14px]" style={{ color: "var(--text-secondary)" }}>
                {open ? `${round?.title ?? "This month's round"} is open now.` : "The next round opens soon. Get your store ready now."}
              </span>
            )}
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-5">
            <Link href="/grant#apply" className="inline-flex h-12 items-center gap-2 bg-zinc-900 px-6 text-[15px] font-semibold text-white transition hover:bg-zinc-700 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200">
              {open ? "Apply for this round" : "See how to apply"} <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/grant#terms" className="text-[15px] font-semibold underline underline-offset-4" style={{ color: "var(--text-primary)" }}>
              Read the terms
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
