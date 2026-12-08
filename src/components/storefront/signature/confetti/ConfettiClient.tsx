"use client";

import Image from "next/image";
import Link from "next/link";
import { useStore } from "@/lib/store-context";
import { formatCurrency } from "@/lib/utils";
import type { Product } from "@/types";
import { useGiftFilters } from "../gifts";
import { AddButton } from "../shared";
import { discountOf, imageOf } from "../utils";

// Interactive pieces of the Confetti homepage: the product card and the
// filtered grid.

const ink = (pct: number) => `color-mix(in srgb, var(--sf-ink) ${pct}%, transparent)`;

export function ConfettiCard({ p, storeBase }: { p: Product; storeBase: string }) {
  const img = imageOf(p);
  const deal = discountOf(p);
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-3xl transition-transform duration-300 hover:-translate-y-1" style={{ backgroundColor: ink(4) }}>
      <div className="relative aspect-square overflow-hidden">
        {img && <Image src={img} alt={p.name} fill sizes="(min-width: 1024px) 25vw, 50vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />}
        {deal && (
          <span className="absolute right-3 top-3 grid h-14 w-14 rotate-12 place-items-center rounded-full bg-[#111] text-center text-[11px] font-bold uppercase leading-none text-white shadow-lg">
            <span>
              <span className="block text-lg leading-none">{deal.off}%</span>off
            </span>
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="line-clamp-2 text-[15px] font-semibold leading-snug" style={{ color: "var(--sf-ink)", fontFamily: "var(--sf-font)", textTransform: "none", letterSpacing: 0 }}>
          <Link href={`${storeBase}/products/${p.slug ?? p.id}`} className="after:absolute after:inset-0">
            {p.name}
          </Link>
        </h3>
        <div className="mt-auto flex items-end justify-between gap-2 pt-3">
          <span>
            <span className="sf-display block text-3xl" style={{ color: "var(--sf-accent-ink)" }}>{formatCurrency(p.price)}</span>
            {deal && <s className="text-xs" style={{ color: ink(45) }}>{formatCurrency(deal.was)}</s>}
          </span>
          <span className="relative z-10">
            <AddButton product={p} variant="ink" />
          </span>
        </div>
      </div>
    </article>
  );
}

export function ConfettiGrid({ tabs, products }: { tabs: { id: string; name: string }[]; products: Product[] }) {
  const { storeBase } = useStore();
  const g = useGiftFilters(products, tabs, "Everything", [{ id: "deals", name: "On sale", match: (p) => discountOf(p) !== null }]);
  return (
    <div>
      <div role="tablist" aria-label="Filter products" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:mx-0 lg:flex-wrap lg:px-0">
        {g.filters.map((f) => {
          const on = g.active === f.id;
          return (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => g.pick(f.id)}
              className="shrink-0 rounded-full px-5 py-2.5 text-sm font-semibold transition-colors"
              style={on ? { backgroundColor: "var(--sf-accent)", color: "var(--sf-on-accent)" } : { backgroundColor: ink(6), color: "var(--sf-ink)" }}
            >
              {f.name}
            </button>
          );
        })}
      </div>
      <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
        {g.visible.map((p, i) => (
          <div key={p.id} className="ember-pop" style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
            <ConfettiCard p={p} storeBase={storeBase} />
          </div>
        ))}
      </div>
      {g.more > 0 && (
        <div className="mt-10 text-center">
          <button type="button" onClick={g.showMore} className="sf-btn px-8 py-3.5 text-sm" style={{ backgroundColor: "var(--sf-ink)", color: "var(--sf-page)" }}>
            Show more ({g.more})
          </button>
        </div>
      )}
    </div>
  );
}
