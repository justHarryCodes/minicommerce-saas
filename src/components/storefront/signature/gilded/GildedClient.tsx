"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useStore } from "@/lib/store-context";
import { formatCurrency } from "@/lib/utils";
import type { Product } from "@/types";
import { useGiftFilters } from "../gifts";
import { AddButton } from "../shared";
import { discountOf, imageOf } from "../utils";

// Interactive pieces of the Gilded homepage: the occasion countdown, the
// centre-focus carousel and the gift grid.

const ink = (pct: number) => `color-mix(in srgb, var(--sf-ink) ${pct}%, transparent)`;

/* ─────────── Countdown to the next gifting day ─────────── */

/** Easter Sunday (Gregorian), for Mothering Sunday three weeks before. */
function easter(y: number) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  return new Date(y, month - 1, ((h + l - 7 * m + 114) % 31) + 1);
}

function occasions(y: number): [string, Date][] {
  const mothering = easter(y);
  mothering.setDate(mothering.getDate() - 21);
  const june = new Date(y, 5, 1);
  const fathers = new Date(y, 5, 1 + ((7 - june.getDay()) % 7) + 14); // third Sunday of June
  return [
    ["Valentine's Day", new Date(y, 1, 14)],
    ["Mother's Day", mothering],
    ["Father's Day", fathers],
    ["Christmas", new Date(y, 11, 25)],
  ];
}

export function nextOccasion(now: Date): { name: string; at: Date } {
  const y = now.getFullYear();
  const [name, at] = [...occasions(y), ...occasions(y + 1)].find(([, d]) => d.getTime() > now.getTime())!;
  return { name, at };
}

/** "Christmas is in 17 days 04:12:09". Blank until mounted, so server and browser agree. */
export function OccasionCountdown() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  const next = now ? nextOccasion(now) : null;
  const left = next && now ? Math.max(0, Math.floor((next.at.getTime() - now.getTime()) / 1000)) : null;
  const parts: [string, string][] =
    left === null
      ? [["--", "Days"], ["--", "Hours"], ["--", "Minutes"], ["--", "Seconds"]]
      : [
          [String(Math.floor(left / 86400)), "Days"],
          [String(Math.floor((left % 86400) / 3600)).padStart(2, "0"), "Hours"],
          [String(Math.floor((left % 3600) / 60)).padStart(2, "0"), "Minutes"],
          [String(left % 60).padStart(2, "0"), "Seconds"],
        ];
  return (
    <div className="flex flex-col items-center">
      <p className="mb-3 min-h-5 text-xs font-semibold uppercase tracking-[0.28em] text-white/70">{next ? `${next.name} is in` : " "}</p>
      <div className="flex gap-2 sm:gap-3" role="timer" aria-label={next ? `Time until ${next.name}` : "Countdown"}>
        {parts.map(([v, label]) => (
          <span key={label} className="grid w-16 place-items-center rounded-lg border border-white/20 bg-black/35 py-2.5 backdrop-blur-md sm:w-20">
            <span className="text-2xl font-semibold tabular-nums text-white sm:text-3xl">{v}</span>
            <span className="mt-0.5 text-[10px] uppercase tracking-wider text-white/60">{label}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

/* ─────────── Centre-focus carousel ─────────── */

export function GiftCarousel({ products }: { products: Product[] }) {
  const { storeBase } = useStore();
  const [at, setAt] = useState(0);
  const n = products.length;
  if (n === 0) return null;
  const go = (d: number) => setAt((i) => (i + d + n) % n);
  // Up to five slots around the centre; fewer when there are fewer gifts
  const offsets = n >= 5 ? [-2, -1, 0, 1, 2] : n >= 3 ? [-1, 0, 1] : [0];
  const centre = products[at];
  const deal = discountOf(centre);

  return (
    <div>
      <div className="relative flex items-center justify-center gap-3 sm:gap-5">
        {offsets.map((o) => {
          const p = products[(at + o + n) % n];
          const img = imageOf(p);
          const mid = o === 0;
          return mid ? (
            <article key={`${p.id}-c`} className="ember-pop relative w-[64%] shrink-0 sm:w-[38%] lg:w-[30%]">
              <div className="rounded-2xl p-2" style={{ background: "linear-gradient(135deg, var(--sf-accent), color-mix(in srgb, var(--sf-accent) 40%, #fff), var(--sf-accent))" }}>
                <Link href={`${storeBase}/products/${p.slug ?? p.id}`} className="relative block aspect-[4/5] overflow-hidden rounded-xl bg-white">
                  {img && <Image src={img} alt={p.name} fill sizes="(min-width: 1024px) 30vw, 64vw" className="object-cover" />}
                  {deal && <span className="absolute left-3 top-3 rounded-full bg-white px-3 py-1 text-[11px] font-bold uppercase" style={{ color: "var(--sf-accent-ink)" }}>Save {deal.off}%</span>}
                </Link>
              </div>
            </article>
          ) : (
            <button
              key={`${p.id}-${o}`}
              type="button"
              onClick={() => go(o)}
              aria-label={`Show ${p.name}`}
              className={`relative aspect-[4/5] shrink-0 overflow-hidden rounded-xl opacity-60 transition hover:opacity-100 ${Math.abs(o) === 2 ? "hidden w-[14%] lg:block" : "w-[16%] sm:w-[20%] lg:w-[17%]"}`}
            >
              {img && <Image src={img} alt="" fill sizes="20vw" className="object-cover" />}
            </button>
          );
        })}
        {n > 1 && (
          <>
            <button type="button" onClick={() => go(-1)} aria-label="Previous gift" className="absolute left-0 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white shadow-lg ring-1 ring-black/5" style={{ color: "var(--sf-accent-ink)" }}>
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button type="button" onClick={() => go(1)} aria-label="Next gift" className="absolute right-0 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white shadow-lg ring-1 ring-black/5" style={{ color: "var(--sf-accent-ink)" }}>
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}
      </div>

      {/* Details for the gift in the centre */}
      <div key={centre.id} className="ember-pop mx-auto mt-8 flex max-w-md flex-col items-center text-center">
        <h3 className="text-3xl" style={{ color: "var(--sf-ink)" }}>
          <Link href={`${storeBase}/products/${centre.slug ?? centre.id}`}>{centre.name}</Link>
        </h3>
        <p className="mt-2 flex items-baseline gap-2">
          <span className="text-xl font-semibold" style={{ color: "var(--sf-accent-ink)" }}>{formatCurrency(centre.price)}</span>
          {deal && <s className="text-sm" style={{ color: ink(45) }}>{formatCurrency(deal.was)}</s>}
        </p>
        <div className="mt-5 w-56">
          <AddButton product={centre} variant="bar" />
        </div>
        <div className="mt-6 flex gap-1.5" aria-hidden>
          {products.map((p, i) => (
            <span key={p.id} className="h-1.5 rounded-full transition-all" style={{ width: i === at ? 22 : 6, backgroundColor: i === at ? "var(--sf-accent)" : ink(18) }} />
          ))}
        </div>
      </div>
    </div>
  );
}

/* ─────────── Gift grid ─────────── */

export function GildedCard({ p, storeBase }: { p: Product; storeBase: string }) {
  const img = imageOf(p);
  const deal = discountOf(p);
  return (
    <article className="group relative text-center">
      <div className="relative aspect-[4/5] overflow-hidden rounded-t-[999px] rounded-b-xl bg-[color:var(--sf-page)] ring-1 transition-shadow duration-500 group-hover:shadow-[0_24px_50px_-24px_var(--sf-accent)]" style={{ ["--tw-ring-color" as string]: "color-mix(in srgb, var(--sf-accent) 35%, transparent)" }}>
        {img && <Image src={img} alt={p.name} fill sizes="(min-width: 1024px) 25vw, 50vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />}
        {deal && <span className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-white px-3 py-1 text-[11px] font-bold uppercase shadow" style={{ color: "var(--sf-accent-ink)" }}>Save {deal.off}%</span>}
      </div>
      <h3 className="mt-4 line-clamp-2 px-2 text-xl leading-tight" style={{ color: "var(--sf-ink)" }}>
        <Link href={`${storeBase}/products/${p.slug ?? p.id}`} className="after:absolute after:inset-0">
          {p.name}
        </Link>
      </h3>
      <div className="mt-2 flex items-center justify-center gap-3">
        <span className="font-semibold" style={{ color: "var(--sf-accent-ink)" }}>
          {formatCurrency(p.price)}
          {deal && <s className="ml-1.5 text-xs font-normal" style={{ color: ink(40) }}>{formatCurrency(deal.was)}</s>}
        </span>
        <span className="relative z-10">
          <AddButton product={p} size="sm" />
        </span>
      </div>
    </article>
  );
}

export function GildedGrid({ tabs, products }: { tabs: { id: string; name: string }[]; products: Product[] }) {
  const { storeBase } = useStore();
  const g = useGiftFilters(products, tabs, "All gifts");
  return (
    <div>
      <div role="tablist" aria-label="Gift collections" className="-mx-4 flex justify-start gap-6 overflow-x-auto border-b px-4 [scrollbar-width:none] sm:justify-center [&::-webkit-scrollbar]:hidden" style={{ borderColor: ink(10) }}>
        {g.filters.map((f) => {
          const on = g.active === f.id;
          return (
            <button key={f.id} type="button" role="tab" aria-selected={on} onClick={() => g.pick(f.id)} className="-mb-px shrink-0 border-b-2 pb-3 text-sm font-medium transition-colors" style={{ borderColor: on ? "var(--sf-accent)" : "transparent", color: on ? "var(--sf-ink)" : ink(55) }}>
              {f.name}
            </button>
          );
        })}
      </div>
      <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 lg:grid-cols-4">
        {g.visible.map((p, i) => (
          <div key={p.id} className="ember-pop" style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
            <GildedCard p={p} storeBase={storeBase} />
          </div>
        ))}
      </div>
      {g.more > 0 && (
        <div className="mt-12 text-center">
          <button type="button" onClick={g.showMore} className="sf-btn border px-8 py-3.5 text-sm" style={{ borderColor: "var(--sf-accent)", color: "var(--sf-ink)" }}>
            Show more ({g.more})
          </button>
        </div>
      )}
    </div>
  );
}
