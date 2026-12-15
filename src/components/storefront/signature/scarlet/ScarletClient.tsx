"use client";

import Image from "next/image";
import Link from "next/link";
import { useStore } from "@/lib/store-context";
import { formatCurrency } from "@/lib/utils";
import type { Product } from "@/types";
import { useGiftFilters } from "../gifts";
import { AddButton } from "../shared";
import { discountOf, imageOf } from "../utils";

// Interactive pieces of the Scarlet homepage: the glowing gift card and the
// filtered gift grid.

export const RED_GLOW = "0 0 0 1px color-mix(in srgb, var(--sf-accent) 55%, transparent), 0 20px 50px -20px color-mix(in srgb, var(--sf-accent) 70%, transparent)";

/** A dark card with a red glowing edge, the price and a full-width add button. */
export function ScarletCard({ p, storeBase, big }: { p: Product; storeBase: string; big?: boolean }) {
  const img = imageOf(p);
  const deal = discountOf(p);
  return (
    <article className="group relative flex h-full flex-col rounded-2xl bg-[#140a0c] p-2.5 text-white transition-transform duration-500 hover:-translate-y-1.5" style={{ boxShadow: RED_GLOW }}>
      <div className="relative aspect-[4/5] overflow-hidden rounded-xl bg-white/5">
        {img && <Image src={img} alt={p.name} fill sizes={big ? "(min-width: 1024px) 26vw, 70vw" : "(min-width: 1024px) 30vw, 50vw"} className="object-cover transition-transform duration-700 group-hover:scale-105" />}
        {deal && (
          <span className="absolute right-2 top-2 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase" style={{ backgroundColor: "var(--sf-accent)", color: "var(--sf-on-accent)" }}>
            −{deal.off}%
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col px-1.5 pb-1 pt-3">
        <h3 className={`line-clamp-2 font-semibold leading-snug ${big ? "text-base" : "text-[15px]"}`} style={{ fontFamily: "var(--sf-font)", letterSpacing: 0, textTransform: "none", lineHeight: 1.35 }}>
          <Link href={`${storeBase}/products/${p.slug ?? p.id}`} className="after:absolute after:inset-0">
            {p.name}
          </Link>
        </h3>
        <div className="mt-auto flex items-baseline justify-between gap-2 pt-2">
          <span className="text-[11px] uppercase tracking-wider text-white/45">Price</span>
          <span className="text-right">
            {deal && <s className="mr-1.5 text-xs text-white/40">{formatCurrency(deal.was)}</s>}
            <span className="text-lg font-bold">{formatCurrency(p.price)}</span>
          </span>
        </div>
        <div className="relative z-10 mt-3">
          <AddButton product={p} variant="bar" />
        </div>
      </div>
    </article>
  );
}

/** Every gift with quick filters: category, budget and premium picks. */
export function ScarletGrid({ tabs, products }: { tabs: { id: string; name: string }[]; products: Product[] }) {
  const { storeBase } = useStore();
  const g = useGiftFilters(products, tabs, "New drops", [
    { id: "under-30", name: "Under ₦30k", match: (p) => p.price < 30_000 },
    { id: "premium", name: "Premium", match: (p) => p.price >= 100_000 },
  ]);

  return (
    <div>
      <div role="tablist" aria-label="Filter gifts" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:mx-0 lg:flex-wrap lg:px-0">
        {g.filters.map((f) => {
          const on = g.active === f.id;
          return (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => g.pick(f.id)}
              className="shrink-0 rounded-lg border px-4 py-2 text-sm font-semibold transition-colors"
              style={on ? { backgroundColor: "var(--sf-accent)", color: "var(--sf-on-accent)", borderColor: "transparent" } : { borderColor: "rgba(255,255,255,0.16)", backgroundColor: "rgba(255,255,255,0.04)", color: "rgba(255,255,255,0.8)" }}
            >
              {f.name}
            </button>
          );
        })}
      </div>
      <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-3">
        {g.visible.map((p, i) => (
          <div key={p.id} className="ember-pop" style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
            <ScarletCard p={p} storeBase={storeBase} />
          </div>
        ))}
      </div>
      {g.more > 0 && (
        <div className="mt-10 text-center">
          <button type="button" onClick={g.showMore} className="sf-btn border border-white/20 px-7 py-3.5 text-sm text-white hover:bg-white/10">
            Show more ({g.more})
          </button>
        </div>
      )}
    </div>
  );
}
