"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, MessageCircle } from "lucide-react";
import { useStore } from "@/lib/store-context";
import { formatCurrency } from "@/lib/utils";
import type { Product } from "@/types";
import { AddButton } from "../shared";
import { imageOf } from "../utils";

export { AddButton };

// Interactive pieces of the Unwrap homepage: the surprise planner and the
// tabbed gift grid.

const RED = "#c8102e";
const OCCASIONS = ["Birthday", "Anniversary", "Proposal", "Graduation", "Wedding", "Just because"];
const BUDGETS = ["Under ₦30k", "₦30k–₦100k", "₦100k–₦300k", "₦300k+"];

function Chip({ on, children, onClick }: { on: boolean; children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className="rounded-full border px-4 py-2 text-sm font-semibold transition-colors"
      style={
        on
          ? { backgroundColor: "var(--sf-accent)", color: "var(--sf-on-accent)", borderColor: "transparent" }
          : { borderColor: "rgba(255,255,255,0.18)", color: "rgba(255,255,255,0.85)" }
      }
    >
      {children}
    </button>
  );
}

/**
 * Pick an occasion and a budget, then open WhatsApp with the request written
 * out for the vendor. Without a WhatsApp number it falls back to the gifts.
 */
export function SurprisePlanner({ storeName, whatsapp, cta, demo }: { storeName: string; whatsapp: string | null; cta: string; demo?: boolean }) {
  const [occasion, setOccasion] = useState(OCCASIONS[0]);
  const [budget, setBudget] = useState(BUDGETS[1]);
  const [when, setWhen] = useState("");
  const message = `Hi ${storeName}! I'm planning a ${occasion.toLowerCase()} surprise${when ? ` for ${when}` : ""}. My budget is ${budget}. What can you put together?`;
  const href = whatsapp ? `https://wa.me/${whatsapp.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(message)}` : demo ? "#" : "#shop";

  return (
    <div className="space-y-6">
      <div>
        <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-white/50">
          <span style={{ color: "var(--sf-accent)" }}>01</span> The occasion
        </p>
        <div className="flex flex-wrap gap-2">
          {OCCASIONS.map((o) => (
            <Chip key={o} on={o === occasion} onClick={() => setOccasion(o)}>
              {o}
            </Chip>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-white/50">
          <span style={{ color: "var(--sf-accent)" }}>02</span> Your budget
        </p>
        <div className="flex flex-wrap gap-2">
          {BUDGETS.map((b) => (
            <Chip key={b} on={b === budget} onClick={() => setBudget(b)}>
              {b}
            </Chip>
          ))}
        </div>
      </div>
      <div>
        <label htmlFor="unwrap-when" className="mb-3 block text-xs font-bold uppercase tracking-[0.2em] text-white/50">
          <span style={{ color: "var(--sf-accent)" }}>03</span> When? <span className="normal-case tracking-normal text-white/40">(optional)</span>
        </label>
        <input
          id="unwrap-when"
          value={when}
          onChange={(e) => setWhen(e.target.value.slice(0, 40))}
          placeholder="e.g. Saturday evening"
          className="w-full max-w-sm rounded-full border border-white/15 bg-white/5 px-5 py-3 text-sm text-white placeholder:text-white/35 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[color:var(--sf-accent)]"
        />
      </div>
      <a
        href={href}
        {...(href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        className="sf-btn px-7 py-4 text-base"
        style={{ backgroundColor: RED, color: "#fff", boxShadow: `0 18px 40px -16px ${RED}` }}
      >
        {whatsapp || demo ? <MessageCircle className="h-5 w-5" /> : null}
        {whatsapp || demo ? cta || "Plan it on WhatsApp" : "Browse gifts"}
        <ArrowUpRight className="h-5 w-5" />
      </a>
    </div>
  );
}

/** A product shown like a framed photo: mat, thin gold edge, price tag. */
export function GiftCard({ p, storeBase, tilt = 0 }: { p: Product; storeBase: string; tilt?: number }) {
  const img = imageOf(p);
  const was = p.compare_price ?? p.comparePrice;
  const off = was && was > p.price ? Math.round((1 - p.price / was) * 100) : 0;
  return (
    <article className="unwrap-card group relative flex flex-col" style={{ ["--tilt" as string]: `${tilt}deg` }}>
      <div className="relative rounded-xl p-2 transition-transform duration-500 group-hover:-translate-y-1 group-hover:rotate-[var(--tilt)]" style={{ backgroundColor: "color-mix(in srgb, var(--sf-ink) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--sf-accent) 45%, transparent)" }}>
        <div className="relative aspect-[4/5] overflow-hidden rounded-lg">
          {img && <Image src={img} alt={p.name} fill sizes="(min-width: 1024px) 25vw, 50vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />}
          {off > 0 && (
            <span className="absolute left-2 top-2 -rotate-6 rounded-md px-2.5 py-1 text-[11px] font-bold uppercase text-white shadow-lg" style={{ backgroundColor: RED }}>
              Save {off}%
            </span>
          )}
        </div>
      </div>
      <div className="flex flex-1 flex-col px-1 pt-3">
        <h3 className="line-clamp-2 text-[15px] font-semibold leading-snug" style={{ color: "var(--sf-ink)" }}>
          {/* Stretched link: the whole card opens the gift */}
          <Link href={`${storeBase}/products/${p.slug ?? p.id}`} className="after:absolute after:inset-0">
            {p.name}
          </Link>
        </h3>
        <div className="mt-auto flex items-end justify-between gap-2 pt-2">
          <span>
            <span className="sf-display block text-2xl sm:text-3xl" style={{ color: "var(--sf-accent-ink)" }}>{formatCurrency(p.price)}</span>
            {off > 0 && <s className="text-xs opacity-50" style={{ color: "var(--sf-ink)" }}>{formatCurrency(was!)}</s>}
          </span>
          <span className="relative z-10">
            <AddButton product={p} />
          </span>
        </div>
      </div>
    </article>
  );
}

/** Every gift, one tab per category. */
export function GiftTabs({ tabs, products }: { tabs: { id: string; name: string }[]; products: Product[] }) {
  const { storeBase } = useStore();
  const [active, setActive] = useState("all");
  const [limit, setLimit] = useState(12);
  const all = [{ id: "all", name: "All gifts" }, ...tabs.filter((t) => products.some((p) => p.category_id === t.id))];
  const shown = active === "all" ? products : products.filter((p) => p.category_id === active);

  return (
    <div>
      <div role="tablist" aria-label="Gift categories" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:mx-0 lg:flex-wrap lg:px-0">
        {all.map((t) => {
          const on = active === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => {
                setActive(t.id);
                setLimit(12);
              }}
              className="shrink-0 rounded-full border px-5 py-2.5 text-sm font-semibold transition-colors"
              style={
                on
                  ? { backgroundColor: "var(--sf-ink)", color: "var(--sf-page)", borderColor: "transparent" }
                  : { borderColor: "color-mix(in srgb, var(--sf-ink) 14%, transparent)", color: "var(--sf-ink)" }
              }
            >
              {t.name}
            </button>
          );
        })}
      </div>
      <div className="mt-8 grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 lg:grid-cols-4">
        {shown.slice(0, limit).map((p, i) => (
          <div key={p.id} className="ember-pop" style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
            <GiftCard p={p} storeBase={storeBase} tilt={i % 2 ? 1.5 : -1.5} />
          </div>
        ))}
      </div>
      {shown.length > limit && (
        <div className="mt-10 text-center">
          <button type="button" onClick={() => setLimit((n) => n + 12)} className="sf-btn border px-7 py-3.5 text-sm" style={{ borderColor: "var(--sf-accent)", color: "var(--sf-ink)" }}>
            Show more gifts ({shown.length - limit})
          </button>
        </div>
      )}
    </div>
  );
}
