// Unwrap: a Signature theme for gifts and surprises (frames, money bouquets,
// gift boxes, surprise setups, custom printing). Black and gold with ribbon
// red; white and gold in light mode. The hero shows gifts as tilted framed
// photos under a spinning badge, an occasion ticker runs under it, categories
// sit in a slanted photo strip, and a surprise planner writes the WhatsApp
// message for the shopper. Section order and copy still come from the theme
// (editable in the studio), so a vendor can hide or reorder blocks.

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Gift, MessageCircle, Quote, Star } from "lucide-react";
import { HIGHLIGHT_ICON } from "@/components/storefront/ThemeSections";
import type { SectionId } from "@/lib/themes/types";
import type { StorefrontHomeProps } from "../../StorefrontHome";
import { imageOf } from "../utils";
import { GiftCard, GiftTabs, SurprisePlanner } from "./UnwrapClient";

const RED = "#c8102e";
const ink = (pct: number) => `color-mix(in srgb, var(--sf-ink) ${pct}%, transparent)`;
const OCCASIONS = ["Birthdays", "Anniversaries", "Proposals", "Graduations", "Weddings", "Baby showers", "Corporate gifts", "Just because"];
// Slanted photo frames for the category strip (parallelograms)
const SLANT = "polygon(14% 0, 100% 0, 86% 100%, 0 100%)";

/** "Make it unforgettable." → last word in gold. "A. B." → second sentence in gold. */
function Title({ text }: { text: string }) {
  const sentences = text.split(/(?<=\.)\s+/).filter(Boolean);
  if (sentences.length > 1) {
    return (
      <>
        {sentences[0]}
        <br />
        <span style={{ color: "var(--sf-accent)" }}>{sentences.slice(1).join(" ")}</span>
      </>
    );
  }
  const words = text.trim().split(/\s+/);
  if (words.length < 2) return <span style={{ color: "var(--sf-accent)" }}>{text}</span>;
  return (
    <>
      {words.slice(0, -1).join(" ")}
      <br />
      <span style={{ color: "var(--sf-accent)" }}>{words[words.length - 1]}</span>
    </>
  );
}

function Heading({ eyebrow, title, href, link }: { eyebrow?: string; title: string; href?: string; link?: string }) {
  return (
    <div className="mb-8 flex items-end justify-between gap-4 sm:mb-10">
      <div>
        {eyebrow && (
          <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.22em]" style={{ color: "var(--sf-accent-ink)" }}>
            <span aria-hidden className="h-px w-8" style={{ backgroundColor: "var(--sf-accent)" }} /> {eyebrow}
          </p>
        )}
        <h2 className="text-5xl sm:text-7xl" style={{ color: "var(--sf-ink)" }}>{title}</h2>
      </div>
      {href && (
        <Link href={href} className="hidden shrink-0 items-center gap-1.5 text-sm font-semibold sm:inline-flex" style={{ color: "var(--sf-accent-ink)" }}>
          {link ?? "View all"} <ArrowRight className="h-4 w-4" />
        </Link>
      )}
    </div>
  );
}

export default function UnwrapHome(props: StorefrontHomeProps) {
  const { store, theme, storeBase, products, categoryTiles, testimonials } = props;
  const homeHref = storeBase || "/";
  const copy = theme.copy;
  const featured = props.featuredProducts.length > 0 ? props.featuredProducts : products.slice(0, 8);
  const heroGifts = [featured[0], featured[1] ?? products[1], featured[2] ?? products[2]].filter(Boolean);
  const banners = store.banner_images ?? [];
  const whatsapp = store.whatsapp ?? null;
  const whatsappHref = whatsapp ? `https://wa.me/${whatsapp.replace(/[^0-9]/g, "")}` : props.demoContact ? "#" : null;
  const tiles = categoryTiles.filter((c) => c.product_count > 0);
  const firstPerk = copy.highlights[0];

  const sections: Partial<Record<SectionId, React.ReactNode>> = {
    /* ─────────────── Hero ─────────────── */
    hero: (
      <section className="relative isolate overflow-hidden bg-[#0b0908] text-white">
        {banners[0] && <Image src={banners[0]} alt="" fill priority sizes="100vw" className="-z-20 object-cover opacity-[0.12]" />}
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_78%_40%,color-mix(in_srgb,var(--sf-accent)_32%,transparent),transparent_55%),radial-gradient(ellipse_at_10%_90%,rgba(200,16,46,0.28),transparent_50%),linear-gradient(to_bottom,rgba(11,9,8,0.3),#0b0908)]" />

        <div className="mx-auto grid min-h-[100svh] max-w-7xl items-center gap-12 px-4 pb-24 pt-32 lg:max-h-[960px] lg:grid-cols-[1.1fr_1fr] lg:px-8 lg:pt-28">
          <div className="sf-hero-in">
            {copy.heroEyebrow && (
              <p className="mb-6 flex items-center gap-3 text-xs font-bold uppercase tracking-[0.25em] text-white/70">
                <span className="grid h-7 w-7 place-items-center rounded-full" style={{ backgroundColor: RED }}>
                  <Gift className="h-3.5 w-3.5 text-white" />
                </span>
                {copy.heroEyebrow}
              </p>
            )}
            <h1 className="text-[4.4rem] uppercase sm:text-8xl lg:text-[9rem]" style={{ lineHeight: 0.84 }}>
              <Title text={copy.heroTitle || store.name} />
            </h1>
            <p className="mt-7 max-w-md text-base text-white/70 sm:text-lg">{copy.heroSubtitle || store.description}</p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <a href="#shop" className="sf-btn px-7 py-4 text-base" style={{ backgroundColor: "var(--sf-accent)", color: "var(--sf-on-accent)", boxShadow: "0 18px 40px -14px var(--sf-accent)" }}>
                {copy.heroCta || "Shop gifts"} <ArrowUpRight className="h-5 w-5" />
              </a>
              {copy.promoTitle && (
                <a href="#plan" className="sf-btn border border-white/25 px-6 py-4 text-base text-white hover:bg-white/10">
                  Plan a surprise
                </a>
              )}
            </div>
          </div>

          {/* Gifts as framed photos, fanned out */}
          {heroGifts.length > 0 && (
            <div className="relative mx-auto aspect-square w-full max-w-[540px]">
              {heroGifts.map((p, i) => {
                const img = imageOf(p);
                const place = [
                  "left-[2%] top-[6%] w-[42%] -rotate-[8deg]",
                  "right-[2%] top-0 w-[40%] rotate-[6deg]",
                  "left-[30%] top-[34%] w-[42%] -rotate-[2deg]",
                ][i];
                return (
                  <Link
                    key={p!.id}
                    href={`${storeBase}/products/${p!.slug ?? p!.id}`}
                    className={`unwrap-float absolute ${place} rounded-md bg-[#f7efe1] p-2.5 pb-9 shadow-[0_30px_60px_-20px_rgba(0,0,0,0.85)] ring-1 ring-[color:var(--sf-accent)] transition-transform duration-500 hover:z-10 hover:scale-[1.04]`}
                    style={{ animationDelay: `${i * 1.3}s` }}
                  >
                    <span className="relative block aspect-[4/5] overflow-hidden rounded-sm bg-black/10">
                      {img && <Image src={img} alt={p!.name} fill priority={i === 0} sizes="(min-width: 1024px) 280px, 50vw" className="object-cover" />}
                    </span>
                    <span className="absolute inset-x-3 bottom-2 truncate text-center text-[12px] font-semibold text-zinc-800">{p!.name}</span>
                  </Link>
                );
              })}

              {/* Spinning badge */}
              <div className="absolute bottom-[6%] left-0 z-20 grid h-28 w-28 place-items-center rounded-full bg-[#0b0908] ring-1 ring-white/20 sm:h-32 sm:w-32">
                <svg viewBox="0 0 200 200" className="ember-spin absolute inset-0 h-full w-full text-white/80" aria-hidden>
                  <defs>
                    <path id="unwrap-ring" d="M100,100 m-78,0 a78,78 0 1,1 156,0 a78,78 0 1,1 -156,0" />
                  </defs>
                  <text fontSize="15" letterSpacing="5" fill="currentColor" fontWeight="700">
                    <textPath href="#unwrap-ring">{`GIFTS · SURPRISES · ${store.name.toUpperCase().slice(0, 16)} · `}</textPath>
                  </text>
                </svg>
                <Gift className="h-8 w-8" style={{ color: "var(--sf-accent)" }} />
              </div>

              {/* Ticket-style perk card */}
              {firstPerk && (
                <a href="#shop" className="absolute bottom-[2%] right-0 z-20 w-44 rotate-[4deg] rounded-xl p-4 shadow-2xl transition-transform hover:rotate-0 sm:w-56" style={{ backgroundColor: "var(--sf-accent)", color: "var(--sf-on-accent)" }}>
                  <ArrowUpRight className="absolute right-3 top-3 h-5 w-5" />
                  <span className="sf-display block text-3xl leading-none sm:text-4xl">{firstPerk.title}</span>
                  <span className="mt-2 block text-xs font-semibold uppercase tracking-wider opacity-80">{firstPerk.text}</span>
                </a>
              )}
            </div>
          )}
        </div>

        {/* Occasion ticker */}
        <div className="absolute inset-x-0 bottom-0 overflow-hidden py-3" style={{ backgroundColor: RED }}>
          <div className="unwrap-marquee flex w-max gap-8 whitespace-nowrap">
            {[0, 1].map((k) => (
              <span key={k} aria-hidden={k === 1} className="sf-display flex gap-8 text-2xl tracking-wide text-white">
                {OCCASIONS.map((o) => (
                  <span key={o} className="flex items-center gap-8">
                    {o} <span style={{ color: "var(--sf-accent)" }}>✦</span>
                  </span>
                ))}
              </span>
            ))}
          </div>
        </div>
      </section>
    ),

    /* ─────────────── Categories: slanted photo strip ─────────────── */
    categories: tiles.length > 0 && (
      <section className="px-4 lg:px-8">
        <div className="relative isolate overflow-hidden rounded-[2rem] bg-[#120a0a] p-6 text-white sm:p-10 lg:p-12">
          <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_85%_20%,rgba(200,16,46,0.45),transparent_55%),radial-gradient(circle_at_10%_100%,color-mix(in_srgb,var(--sf-accent)_25%,transparent),transparent_50%)]" />
          <div className="grid items-center gap-10 lg:grid-cols-[0.9fr_1.4fr]">
            <div>
              <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.22em] text-white/60">
                {copy.categoriesTitle} <ArrowUpRight className="h-3.5 w-3.5" />
              </p>
              <ul className="mt-5 space-y-1">
                {tiles.slice(0, 6).map((c) => (
                  <li key={c.id}>
                    <Link href={`${homeHref}?category=${c.slug}`} className="group flex items-baseline gap-3">
                      <span className="sf-display text-4xl uppercase transition-colors group-hover:text-[color:var(--sf-accent)] sm:text-5xl">{c.name}</span>
                      <span className="text-xs text-white/40">{c.product_count}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              {tiles.length > 6 && (
                <a href="#shop" className="sf-display mt-4 inline-flex items-center gap-1 text-3xl" style={{ color: "var(--sf-accent)" }}>
                  + More <ArrowUpRight className="h-5 w-5" />
                </a>
              )}
            </div>
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              {tiles.slice(0, 3).map((c) => (
                <Link key={c.id} href={`${homeHref}?category=${c.slug}`} className="group relative aspect-[3/5] overflow-hidden" style={{ clipPath: SLANT }}>
                  {c.cover_image && <Image src={c.cover_image} alt={c.name} fill sizes="(min-width: 1024px) 22vw, 33vw" className="object-cover transition-transform duration-700 group-hover:scale-110" />}
                  <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                  <span className="sf-display absolute bottom-3 left-[18%] right-2 text-xl uppercase leading-none sm:text-2xl">{c.name}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>
    ),

    /* ─────────────── Most gifted ─────────────── */
    featured: featured.length > 0 && (
      <section className="px-4 lg:px-8">
        <Heading eyebrow="Customer favourites" title={copy.featuredTitle} href="#shop" link="All gifts" />
        <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 lg:grid-cols-4">
          {featured.slice(0, featured.length >= 8 ? 8 : featured.length >= 4 ? 4 : featured.length).map((p, i) => (
            <GiftCard key={p.id} p={p} storeBase={storeBase} tilt={i % 2 ? 1.5 : -1.5} />
          ))}
        </div>
      </section>
    ),

    /* ─────────────── Surprise planner ─────────────── */
    promo: copy.promoTitle && (
      <section id="plan" className="scroll-mt-28 px-4 lg:px-8">
        <div className="relative isolate grid gap-10 overflow-hidden rounded-[2rem] bg-[#0b0908] p-7 text-white sm:p-12 lg:grid-cols-[1fr_0.9fr] lg:p-16">
          <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_0%_0%,color-mix(in_srgb,var(--sf-accent)_30%,transparent),transparent_55%)]" />
          <div>
            {copy.promoEyebrow && <p className="text-xs font-bold uppercase tracking-[0.22em]" style={{ color: "var(--sf-accent)" }}>{copy.promoEyebrow}</p>}
            <h2 className="mt-3 text-5xl uppercase sm:text-7xl" style={{ lineHeight: 0.9 }}>{copy.promoTitle}</h2>
            {copy.promoText && <p className="mt-4 max-w-md text-white/65">{copy.promoText}</p>}
            <div className="mt-9">
              <SurprisePlanner storeName={store.name} whatsapp={whatsapp} cta={copy.promoCta} demo={props.demoContact} />
            </div>
          </div>

          {/* Sticker cluster: the theme's perks */}
          <div className="relative hidden min-h-[360px] lg:block" aria-hidden>
            {copy.highlights.slice(0, 4).map((h, i) => {
              const look = [
                { bg: RED, fg: "#fff", cls: "left-[4%] top-[10%] -rotate-[7deg]" },
                { bg: "var(--sf-accent)", fg: "var(--sf-on-accent)", cls: "right-[2%] top-[30%] rotate-[5deg]" },
                { bg: "#ffffff", fg: "#0b0908", cls: "left-[14%] top-[52%] rotate-[3deg]" },
                { bg: "transparent", fg: "#fff", cls: "right-[10%] bottom-[4%] -rotate-[4deg] border-2 border-white/70" },
              ][i];
              return (
                <span key={h.title} className={`absolute ${look.cls} rounded-2xl px-6 py-4 shadow-2xl`} style={{ backgroundColor: look.bg, color: look.fg }}>
                  <span className="sf-display block text-4xl uppercase leading-none">{h.title}</span>
                  <span className="mt-1 block text-xs font-semibold uppercase tracking-wider opacity-75">{h.text}</span>
                </span>
              );
            })}
            <span className="absolute bottom-[26%] left-[46%] grid h-24 w-24 place-items-center rounded-full border-2 border-dashed" style={{ borderColor: "var(--sf-accent)" }}>
              <Gift className="h-10 w-10" style={{ color: "var(--sf-accent)" }} />
            </span>
          </div>
        </div>
      </section>
    ),

    /* ─────────────── Why us ─────────────── */
    highlights: copy.highlights.length > 0 && (
      <section className="px-4 lg:px-8">
        <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
          {copy.highlights.map((h) => {
            const Icon = HIGHLIGHT_ICON[h.icon];
            return (
              <div key={h.title} className="rounded-2xl p-6" style={{ backgroundColor: ink(4), border: `1px solid ${ink(9)}` }}>
                <span className="block" style={{ color: "var(--sf-accent-ink)" }}>
                  <Icon className="h-8 w-8" />
                </span>
                <p className="mt-6 text-sm font-bold uppercase tracking-wider" style={{ color: "var(--sf-ink)" }}>{h.title}</p>
                <p className="mt-1.5 text-sm opacity-60" style={{ color: "var(--sf-ink)" }}>{h.text}</p>
              </div>
            );
          })}
        </div>
      </section>
    ),

    /* ─────────────── All gifts ─────────────── */
    allProducts: products.length > 0 && (
      <section id="shop" className="scroll-mt-28 px-4 lg:px-8">
        <Heading eyebrow={`${products.length} ways to say it`} title={copy.allProductsTitle} />
        <GiftTabs tabs={props.topCategories.map((c) => ({ id: c.id, name: c.name }))} products={products} />
      </section>
    ),

    /* ─────────────── Reviews ─────────────── */
    testimonials: testimonials.length > 0 && (
      <section className="px-4 lg:px-8">
        <Heading eyebrow="Reviews" title={copy.testimonialsTitle} />
        <div className="grid gap-4 md:grid-cols-3">
          {testimonials.slice(0, 3).map((t, i) => (
            <figure key={t.id} className={`relative rounded-2xl p-7 ${i === 1 ? "md:-translate-y-4" : ""}`} style={{ backgroundColor: ink(4), border: `1px solid ${ink(9)}` }}>
              <Quote className="absolute right-6 top-6 h-8 w-8" style={{ color: RED, opacity: 0.35 }} />
              <div className="flex gap-0.5" style={{ color: "var(--sf-accent)" }} aria-label={`${t.rating} out of 5 stars`}>
                {Array.from({ length: 5 }, (_, k) => (
                  <Star key={k} className={`h-4 w-4 ${k < t.rating ? "fill-current" : "opacity-30"}`} />
                ))}
              </div>
              <blockquote className="mt-4 text-[15px] leading-relaxed" style={{ color: "var(--sf-ink)" }}>“{t.body}”</blockquote>
              <figcaption className="mt-5 text-sm">
                <span className="font-semibold" style={{ color: "var(--sf-ink)" }}>{t.customer_name}</span>
                {t.product_name && <span className="opacity-50" style={{ color: "var(--sf-ink)" }}> · {t.product_name}</span>}
              </figcaption>
            </figure>
          ))}
        </div>
      </section>
    ),

    /* ─────────────── Final call ─────────────── */
    ctaBand: (
      <section className="px-4 lg:px-8">
        <div className="relative isolate overflow-hidden rounded-[2rem] bg-[#0b0908] px-8 py-16 text-center text-white ring-1 ring-[color:var(--sf-accent)] sm:py-20">
          {/* A ribbon crossing the card */}
          <span aria-hidden className="absolute inset-y-0 left-[12%] -z-10 w-10 -skew-x-12 opacity-80" style={{ backgroundColor: RED }} />
          <span aria-hidden className="absolute inset-x-0 top-[62%] -z-10 h-10 opacity-80" style={{ backgroundColor: RED }} />
          <h2 className="mx-auto max-w-3xl text-6xl uppercase sm:text-8xl" style={{ lineHeight: 0.88 }}>
            <Title text={copy.ctaTitle || "Someone deserves a surprise."} />
          </h2>
          {copy.ctaText && <p className="mx-auto mt-5 max-w-lg text-base text-white/70 sm:text-lg">{copy.ctaText}</p>}
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <a href="#shop" className="sf-btn px-7 py-4 text-base" style={{ backgroundColor: "var(--sf-accent)", color: "var(--sf-on-accent)" }}>
              {copy.heroCta || "Shop gifts"} <ArrowRight className="h-5 w-5" />
            </a>
            {whatsappHref && (
              <a href={whatsappHref} {...(whatsappHref.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})} className="sf-btn border-2 border-white/80 bg-black/40 px-6 py-4 text-base text-white backdrop-blur hover:bg-white/10">
                <MessageCircle className="h-5 w-5" /> Chat with us
              </a>
            )}
          </div>
        </div>
      </section>
    ),
  };

  const order = theme.layout.sections;
  return (
    <div className="pb-4">
      {order.map((id, i) =>
        sections[id] ? (
          // The hero sits flush under the see-through nav; everything else gets the theme's rhythm
          <div key={id} className={id === "hero" && i === 0 ? "" : "sf-section mx-auto max-w-7xl"}>
            {sections[id]}
          </div>
        ) : null,
      )}
    </div>
  );
}
