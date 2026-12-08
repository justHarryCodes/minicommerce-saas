"use client";

import Image from "next/image";
import Link from "next/link";
import { Heart } from "lucide-react";
import { useStore } from "@/lib/store-context";
import { formatCurrency } from "@/lib/utils";
import type { Product } from "@/types";
import { useGiftFilters } from "../gifts";
import { AddButton } from "../shared";
import { discountOf, imageOf } from "../utils";

// Interactive pieces of the Blush homepage: the gift card and the grid.

export const GOLD = "#d9b46a";

export function BlushCard({ p, storeBase, i = 0 }: { p: Product; storeBase: string; i?: number }) {
  const img = imageOf(p);
  const deal = discountOf(p);
  return (
    <article className="group relative flex h-full flex-col">
      <div className="relative aspect-[4/5] overflow-hidden rounded-[1.75rem] bg-white/5" style={{ boxShadow: "inset 0 0 0 1px color-mix(in srgb, var(--sf-accent) 30%, transparent)" }}>
        {img && <Image src={img} alt={p.name} fill sizes="(min-width: 1024px) 25vw, 50vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />}
        <span className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/50 to-transparent" />
        {deal ? (
          <span className="absolute left-3 top-3 rounded-full px-3 py-1 text-[11px] font-bold" style={{ backgroundColor: "var(--sf-accent)", color: "var(--sf-on-accent)" }}>
            −{deal.off}%
          </span>
        ) : (
          i % 3 === 0 && (
            <span className="absolute left-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-white/90" aria-hidden>
              <Heart className="h-4 w-4 fill-current" style={{ color: "#c2185b" }} />
            </span>
          )
        )}
        <span className="absolute bottom-3 right-3 z-10">
          <AddButton product={p} />
        </span>
      </div>
      <div className="px-1 pt-3">
        <h3 className="line-clamp-2 text-lg leading-snug text-white">
          <Link href={`${storeBase}/products/${p.slug ?? p.id}`} className="after:absolute after:inset-0">
            {p.name}
          </Link>
        </h3>
        <p className="mt-1 text-sm">
          <span className="font-semibold" style={{ color: GOLD }}>{formatCurrency(p.price)}</span>
          {deal && <s className="ml-2 text-white/40">{formatCurrency(deal.was)}</s>}
        </p>
      </div>
    </article>
  );
}

export function BlushGrid({ tabs, products }: { tabs: { id: string; name: string }[]; products: Product[] }) {
  const { storeBase } = useStore();
  const g = useGiftFilters(products, tabs, "All gifts", [{ id: "under-30", name: "Under ₦30k", match: (p) => p.price < 30_000 }]);
  return (
    <div>
      <div role="tablist" aria-label="Gift categories" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:mx-0 lg:flex-wrap lg:px-0">
        {g.filters.map((f) => {
          const on = g.active === f.id;
          return (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => g.pick(f.id)}
              className="shrink-0 rounded-full border px-5 py-2.5 text-sm font-medium transition-colors"
              style={on ? { backgroundColor: "var(--sf-accent)", color: "var(--sf-on-accent)", borderColor: "transparent" } : { borderColor: "rgba(255,255,255,0.18)", color: "rgba(255,255,255,0.8)" }}
            >
              {f.name}
            </button>
          );
        })}
      </div>
      <div className="mt-8 grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 lg:grid-cols-4">
        {g.visible.map((p, i) => (
          <div key={p.id} className="ember-pop" style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
            <BlushCard p={p} storeBase={storeBase} i={i} />
          </div>
        ))}
      </div>
      {g.more > 0 && (
        <div className="mt-10 text-center">
          <button type="button" onClick={g.showMore} className="sf-btn border px-8 py-3.5 text-sm text-white hover:bg-white/10" style={{ borderColor: GOLD }}>
            Show more ({g.more})
          </button>
        </div>
      )}
    </div>
  );
}
