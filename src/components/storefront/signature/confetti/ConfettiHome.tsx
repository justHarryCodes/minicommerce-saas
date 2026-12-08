// Confetti: a Signature theme for festive gifting, shirt printing and
// branding. White and red with black and a pop of yellow. A loud two-colour
// headline sits beside a photo with real store numbers (gifts, collections,
// rating), categories become an ad-style promo board, the favourites stand
// up as phone-shaped story cards, and a red band walks through custom
// printing. Section order and copy come from the theme (studio-editable).

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, MessageCircle, Star } from "lucide-react";
import { HIGHLIGHT_ICON } from "@/components/storefront/ThemeSections";
import type { SectionId } from "@/lib/themes/types";
import { formatCurrency } from "@/lib/utils";
import type { StorefrontHomeProps } from "../../StorefrontHome";
import { external, imageOf, whatsappLink } from "../utils";
import { ConfettiGrid } from "./ConfettiClient";

const BLACK = "#111111";
const YELLOW = "#ffc21a";
const PINK = "#ffe3e8";
const ink = (pct: number) => `color-mix(in srgb, var(--sf-ink) ${pct}%, transparent)`;
// Board tiles: background, text colour, button colours
const TILE_LOOKS = [
  { bg: YELLOW, fg: BLACK, btnBg: BLACK, btnFg: "#fff" },
  { bg: "var(--sf-accent)", fg: "#fff", btnBg: "#fff", btnFg: BLACK },
  { bg: BLACK, fg: "#fff", btnBg: "var(--sf-accent)", btnFg: "#fff" },
  { bg: PINK, fg: BLACK, btnBg: "var(--sf-accent)", btnFg: "#fff" },
];
// Tinted overlays for the story cards
const STORY_TINTS = ["var(--sf-accent)", YELLOW, BLACK, "#e8476b"];

/** Scattered confetti pieces (decoration only). */
function Sprinkles({ dark }: { dark?: boolean }) {
  const bits = [
    "left-[6%] top-[14%] h-3 w-3 rounded-full",
    "left-[44%] top-[8%] h-2 w-6 rotate-45 rounded-full",
    "right-[8%] top-[20%] h-3 w-3 rotate-12",
    "left-[30%] bottom-[12%] h-2 w-5 -rotate-12 rounded-full",
    "right-[30%] bottom-[18%] h-2.5 w-2.5 rounded-full",
    "right-[4%] bottom-[8%] h-2 w-6 rotate-[30deg] rounded-full",
  ];
  const colours = ["var(--sf-accent)", YELLOW, dark ? "#fff" : BLACK];
  return (
    <>
      {bits.map((c, i) => (
        <span key={i} aria-hidden className={`absolute ${c}`} style={{ backgroundColor: colours[i % 3] }} />
      ))}
    </>
  );
}

/** Last two words in red: "We turn moments into" / "big surprises". */
function Loud({ text }: { text: string }) {
  const words = text.trim().split(/\s+/);
  const cut = words.length > 3 ? words.length - 2 : Math.max(1, words.length - 1);
  return (
    <>
      <span className="block">{words.slice(0, cut).join(" ")}</span>
      <span className="block" style={{ color: "var(--sf-accent)" }}>{words.slice(cut).join(" ")}</span>
    </>
  );
}

function Heading({ title, eyebrow, href }: { title: string; eyebrow?: string; href?: string }) {
  return (
    <div className="mb-8 flex items-end justify-between gap-4">
      <div>
        {eyebrow && <p className="mb-1 text-sm font-bold" style={{ color: "var(--sf-accent-ink)" }}>{eyebrow}</p>}
        <h2 className="text-5xl sm:text-7xl" style={{ color: "var(--sf-ink)", lineHeight: 0.95 }}>{title}</h2>
        <svg aria-hidden viewBox="0 0 120 10" className="mt-2 h-2.5 w-28" style={{ color: YELLOW }}>
          <path d="M2 7 Q 30 1 60 5 T 118 3" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
        </svg>
      </div>
      {href && (
        <a href={href} className="hidden shrink-0 items-center gap-1.5 text-sm font-bold sm:inline-flex" style={{ color: "var(--sf-ink)" }}>
          See all <ArrowRight className="h-4 w-4" />
        </a>
      )}
    </div>
  );
}

export default function ConfettiHome(props: StorefrontHomeProps) {
  const { store, theme, storeBase, products, categoryTiles, testimonials } = props;
  const homeHref = storeBase || "/";
  const copy = theme.copy;
  const featured = (props.featuredProducts.length > 0 ? props.featuredProducts : products).slice(0, 4);
  const banners = store.banner_images ?? [];
  const heroImage = banners[0] ?? imageOf(featured[0]);
  const tiles = categoryTiles.filter((c) => c.product_count > 0);
  const printProduct = products.find((p) => /print|brand|shirt|tee|logo/i.test(p.name));
  const printImage = imageOf(printProduct) ?? banners[1] ?? imageOf(featured[1]);
  const chat = whatsappLink(store.whatsapp, props.demoContact);
  const design = whatsappLink(store.whatsapp, props.demoContact, `Hi ${store.name}! I have a design I'd like printed.`);
  const rating = testimonials.length ? (testimonials.reduce((s, t) => s + t.rating, 0) / testimonials.length).toFixed(1) : null;
  // Only real numbers from the store
  const stats = [
    { value: `${products.length}${products.length >= 10 ? "+" : ""}`, label: "Gifts & prints" },
    tiles.length > 1 ? { value: String(tiles.length), label: "Collections" } : null,
    rating ? { value: `${rating}★`, label: "Customer rating" } : null,
  ].filter(Boolean) as { value: string; label: string }[];

  const sections: Partial<Record<SectionId, React.ReactNode>> = {
    /* ─────────────── Hero: loud type, photo, real numbers ─────────────── */
    hero: (
      <section className="relative isolate overflow-hidden px-4 pb-14 pt-8 lg:px-8 lg:pb-20 lg:pt-12">
        <Sprinkles />
        <div className="mx-auto grid max-w-7xl items-center gap-10 lg:grid-cols-[1.05fr_1fr_auto]">
          <div className="sf-hero-in">
            {copy.heroEyebrow && (
              <p className="mb-5 inline-flex rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-[0.2em]" style={{ backgroundColor: PINK, color: "var(--sf-accent-ink)" }}>
                {copy.heroEyebrow}
              </p>
            )}
            <h1 className="text-[3.6rem] sm:text-8xl lg:text-[7.5rem]" style={{ color: "var(--sf-ink)", lineHeight: 0.88 }}>
              <Loud text={copy.heroTitle || store.name} />
            </h1>
            <p className="mt-6 max-w-md text-base sm:text-lg" style={{ color: ink(65) }}>{copy.heroSubtitle || store.description}</p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a href="#shop" className="sf-btn px-7 py-4 text-base" style={{ backgroundColor: "var(--sf-accent)", color: "var(--sf-on-accent)", boxShadow: "0 16px 36px -14px var(--sf-accent)" }}>
                {copy.heroCta || "Shop now"} <ArrowUpRight className="h-5 w-5" />
              </a>
              {copy.promoTitle && (
                <a href="#print" className="sf-btn px-6 py-4 text-base" style={{ backgroundColor: BLACK, color: "#fff" }}>
                  {copy.promoEyebrow || "Printing"} <ArrowRight className="h-5 w-5" />
                </a>
              )}
            </div>
          </div>

          {heroImage && (
            <div className="relative mx-auto w-full max-w-md">
              <div aria-hidden className="absolute -inset-3 -z-10 rotate-6 rounded-[2.5rem]" style={{ backgroundColor: YELLOW }} />
              <div className="relative aspect-[4/5] overflow-hidden rounded-[2.5rem]" style={{ backgroundColor: "var(--sf-accent)" }}>
                <Image src={heroImage} alt="" fill priority sizes="(min-width: 1024px) 34vw, 90vw" className="object-cover" />
              </div>
              <span className="sf-display absolute -left-4 bottom-10 -rotate-6 rounded-2xl px-5 py-3 text-3xl text-white shadow-xl" style={{ backgroundColor: "var(--sf-accent)" }}>
                Made for moments
              </span>
            </div>
          )}

          {stats.length > 0 && (
            <dl className="flex justify-around gap-6 lg:flex-col lg:justify-center lg:gap-8">
              {stats.map((s) => (
                <div key={s.label} className="text-center lg:text-left">
                  <dt className="sr-only">{s.label}</dt>
                  <dd className="sf-display text-5xl" style={{ color: "var(--sf-ink)" }}>{s.value}</dd>
                  <dd className="text-xs font-semibold uppercase tracking-wider" style={{ color: ink(55) }}>{s.label}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </section>
    ),

    /* ─────────────── The promo board (categories as ads) ─────────────── */
    categories: tiles.length > 0 && (
      <section className="px-4 lg:px-8">
        <div className="grid gap-3 lg:grid-cols-[0.8fr_2fr]">
          <div className="relative isolate flex flex-col justify-between overflow-hidden rounded-3xl p-8 text-white" style={{ backgroundColor: BLACK }}>
            <Sprinkles dark />
            <h2 className="text-5xl sm:text-6xl" style={{ lineHeight: 0.92 }}>
              {copy.categoriesTitle.split(/\s+/).map((w, i, all) => (
                <span key={i} style={i === all.length - 1 ? { color: YELLOW } : undefined}>
                  {w}{" "}
                </span>
              ))}
            </h2>
            <a href="#shop" className="sf-btn mt-8 self-start px-6 py-3.5 text-sm" style={{ backgroundColor: YELLOW, color: BLACK }}>
              Explore everything <ArrowRight className="h-4 w-4" />
            </a>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {tiles.slice(0, 4).map((c, i) => {
              const look = TILE_LOOKS[i];
              return (
                <Link key={c.id} href={`${homeHref}?category=${c.slug}`} className="group relative isolate flex min-h-[200px] overflow-hidden rounded-3xl p-6" style={{ backgroundColor: look.bg, color: look.fg }}>
                  <span className="relative z-10 flex max-w-[55%] flex-col">
                    <span className="text-[11px] font-bold uppercase tracking-[0.2em] opacity-75">{c.product_count} items</span>
                    <span className="sf-display mt-1 text-4xl leading-[0.9] sm:text-5xl">{c.name}</span>
                    <span className="mt-auto inline-flex self-start rounded-full px-4 py-2 text-xs font-bold" style={{ backgroundColor: look.btnBg, color: look.btnFg }}>
                      Shop now
                    </span>
                  </span>
                  {c.cover_image && (
                    <span className="absolute -right-6 bottom-0 top-6 w-[52%] overflow-hidden rounded-tl-[3rem] shadow-2xl">
                      <Image src={c.cover_image} alt="" fill sizes="(min-width: 1024px) 18vw, 45vw" className="object-cover transition-transform duration-700 group-hover:scale-110" />
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        </div>
      </section>
    ),

    /* ─────────────── Favourites as phone-shaped story cards ─────────────── */
    featured: featured.length > 0 && (
      <section className="px-4 lg:px-8">
        <Heading title={copy.featuredTitle} eyebrow="Everyone's ordering" href="#shop" />
        <div className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-4 [scrollbar-width:none] lg:mx-0 lg:grid lg:grid-cols-4 lg:overflow-visible lg:px-0 [&::-webkit-scrollbar]:hidden">
          {featured.map((p, i) => {
            const img = imageOf(p);
            const tint = STORY_TINTS[i % STORY_TINTS.length];
            return (
              <Link key={p.id} href={`${storeBase}/products/${p.slug ?? p.id}`} className={`group relative isolate aspect-[9/16] w-[62%] shrink-0 snap-center overflow-hidden rounded-[2.2rem] border-[6px] border-[#111] text-white shadow-2xl sm:w-[40%] lg:w-auto ${i % 2 ? "lg:translate-y-8" : ""}`}>
                {img && <Image src={img} alt={p.name} fill sizes="(min-width: 1024px) 24vw, 62vw" className="-z-20 object-cover transition-transform duration-700 group-hover:scale-105" />}
                <span aria-hidden className="absolute inset-0 -z-10" style={{ background: `linear-gradient(to bottom, color-mix(in srgb, ${tint} 85%, transparent) 0%, transparent 45%, rgba(0,0,0,0.75) 100%)` }} />
                <span aria-hidden className="absolute left-1/2 top-2 h-5 w-20 -translate-x-1/2 rounded-full bg-[#111]" />
                <span className="flex h-full flex-col p-5 pt-10">
                  <span className="sf-display text-4xl leading-[0.9]" style={{ color: tint === YELLOW ? BLACK : "#fff" }}>{p.name}</span>
                  <span className="mt-auto flex items-center justify-between gap-2">
                    <span className="sf-display text-3xl">{formatCurrency(p.price)}</span>
                    <span className="rounded-full bg-white px-4 py-2 text-xs font-bold text-[#111]">Order now</span>
                  </span>
                </span>
              </Link>
            );
          })}
        </div>
      </section>
    ),

    /* ─────────────── Printing & branding band ─────────────── */
    promo: copy.promoTitle && (
      <section id="print" className="scroll-mt-28 px-4 lg:px-8">
        <div className="relative isolate grid items-center gap-10 overflow-hidden rounded-[2.5rem] p-8 text-white sm:p-12 lg:grid-cols-[1.1fr_1fr] lg:p-16" style={{ backgroundColor: "var(--sf-accent)" }}>
          <Sprinkles dark />
          <div>
            {copy.promoEyebrow && <p className="text-sm font-bold uppercase tracking-[0.2em]" style={{ color: YELLOW }}>{copy.promoEyebrow}</p>}
            <h2 className="mt-3 text-6xl sm:text-8xl" style={{ lineHeight: 0.88 }}>{copy.promoTitle}</h2>
            {copy.promoText && <p className="mt-5 max-w-md text-white/85">{copy.promoText}</p>}
            <ol className="mt-8 grid gap-3 sm:grid-cols-3">
              {["Send your design", "Approve the mock-up", "We print & deliver"].map((s, i) => (
                <li key={s} className="rounded-2xl bg-black/20 p-4 backdrop-blur">
                  <span className="sf-display text-4xl" style={{ color: YELLOW }}>0{i + 1}</span>
                  <span className="mt-1 block text-sm font-semibold">{s}</span>
                </li>
              ))}
            </ol>
            <a href={design ?? "#shop"} {...external(design ?? "#")} className="sf-btn mt-8 px-7 py-4 text-base" style={{ backgroundColor: "#fff", color: BLACK }}>
              {design ? <MessageCircle className="h-5 w-5" /> : null} {design ? copy.promoCta || "Send my design" : "Shop now"}
            </a>
          </div>
          {printImage && (
            <div className="relative mx-auto aspect-square w-full max-w-sm rotate-3 overflow-hidden rounded-[2rem] border-8 border-white shadow-2xl">
              <Image src={printImage} alt="" fill sizes="(min-width: 1024px) 30vw, 80vw" className="object-cover" />
            </div>
          )}
        </div>
      </section>
    ),

    /* ─────────────── Everything ─────────────── */
    allProducts: products.length > 0 && (
      <section id="shop" className="scroll-mt-28 px-4 lg:px-8">
        <Heading title={copy.allProductsTitle} eyebrow={`${products.length} to choose from`} />
        <ConfettiGrid tabs={props.topCategories.map((c) => ({ id: c.id, name: c.name }))} products={products} />
      </section>
    ),

    /* ─────────────── Promises as colour tiles ─────────────── */
    highlights: copy.highlights.length > 0 && (
      <section className="px-4 lg:px-8">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {copy.highlights.map((h, i) => {
            const Icon = HIGHLIGHT_ICON[h.icon] ?? Star;
            const look = TILE_LOOKS[(i + 1) % TILE_LOOKS.length];
            return (
              <div key={h.title} className="rounded-3xl p-6" style={{ backgroundColor: look.bg, color: look.fg }}>
                <Icon className="h-7 w-7" />
                <p className="sf-display mt-6 text-3xl leading-none">{h.title}</p>
                <p className="mt-1.5 text-sm opacity-80">{h.text}</p>
              </div>
            );
          })}
        </div>
      </section>
    ),

    /* ─────────────── Reviews as speech bubbles ─────────────── */
    testimonials: testimonials.length > 0 && (
      <section className="px-4 lg:px-8">
        <Heading title={copy.testimonialsTitle} eyebrow="Reviews" />
        <div className="grid gap-6 md:grid-cols-3">
          {testimonials.slice(0, 3).map((t) => (
            <figure key={t.id}>
              <blockquote className="relative rounded-3xl p-6 text-[15px] leading-relaxed" style={{ backgroundColor: PINK, color: BLACK }}>
                “{t.body}”
                <span aria-hidden className="absolute -bottom-2 left-8 h-5 w-5 rotate-45" style={{ backgroundColor: PINK }} />
              </blockquote>
              <figcaption className="mt-5 flex items-center gap-3 pl-4 text-sm">
                <span className="grid h-9 w-9 place-items-center rounded-full font-bold text-white" style={{ backgroundColor: "var(--sf-accent)" }}>{t.customer_name.slice(0, 1)}</span>
                <span>
                  <span className="block font-semibold" style={{ color: "var(--sf-ink)" }}>{t.customer_name}</span>
                  <span className="flex gap-0.5" style={{ color: YELLOW }} aria-label={`${t.rating} out of 5 stars`}>
                    {Array.from({ length: 5 }, (_, k) => (
                      <Star key={k} className={`h-3 w-3 ${k < t.rating ? "fill-current" : "opacity-30"}`} />
                    ))}
                  </span>
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>
    ),

    /* ─────────────── Final call ─────────────── */
    ctaBand: (
      <section className="px-4 lg:px-8">
        <div className="relative isolate overflow-hidden rounded-[2.5rem] px-8 py-16 text-center text-white sm:py-20" style={{ backgroundColor: BLACK }}>
          <Sprinkles dark />
          <h2 className="mx-auto max-w-3xl text-6xl sm:text-8xl" style={{ lineHeight: 0.9 }}>{copy.ctaTitle || "Let's make some noise."}</h2>
          {copy.ctaText && <p className="mx-auto mt-5 max-w-lg text-white/70 sm:text-lg">{copy.ctaText}</p>}
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <a href="#shop" className="sf-btn px-7 py-4 text-base" style={{ backgroundColor: "var(--sf-accent)", color: "var(--sf-on-accent)" }}>
              {copy.heroCta || "Shop now"} <ArrowRight className="h-5 w-5" />
            </a>
            {chat && (
              <a href={chat} {...external(chat)} className="sf-btn px-6 py-4 text-base" style={{ backgroundColor: YELLOW, color: BLACK }}>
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
    <div className="pb-16">
      {order.map((id, i) =>
        sections[id] ? (
          <div key={id} className={id === "hero" && i === 0 ? "" : "sf-section mx-auto max-w-7xl"}>
            {sections[id]}
          </div>
        ) : null,
      )}
    </div>
  );
}
