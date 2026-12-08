// Gilded: a Signature theme for elegant gifting (frames, keepsakes, hampers,
// wedding and corporate gifts). White and gold with serif headings. The hero
// is a centred headline over a full-bleed photo with a live countdown to the
// next gifting day (Valentine's, Mother's Day, Father's Day, Christmas); the
// gift edit is a centre-focus carousel; collections sit under arched photos.
// Section order and copy come from the theme (studio-editable).

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, MessageCircle, Star } from "lucide-react";
import { HIGHLIGHT_ICON } from "@/components/storefront/ThemeSections";
import type { SectionId } from "@/lib/themes/types";
import type { StorefrontHomeProps } from "../../StorefrontHome";
import { external, imageOf, whatsappLink } from "../utils";
import { GiftCarousel, GildedGrid, OccasionCountdown } from "./GildedClient";

const ink = (pct: number) => `color-mix(in srgb, var(--sf-ink) ${pct}%, transparent)`;
const GOLD_TEXT = { color: "var(--sf-accent-ink)" };

/** "Give something golden" → last word in gold italics. */
function Golden({ text, light }: { text: string; light?: boolean }) {
  const words = text.trim().split(/\s+/);
  if (words.length < 2) return <>{text}</>;
  return (
    <>
      {words.slice(0, -1).join(" ")} <em className="italic" style={{ color: light ? "color-mix(in srgb, var(--sf-accent) 70%, #fff)" : "var(--sf-accent-ink)" }}>{words[words.length - 1]}</em>
    </>
  );
}

/** Centred heading with a short gold rule. */
function Heading({ eyebrow, title }: { eyebrow?: string; title: string }) {
  return (
    <div className="mb-10 text-center sm:mb-14">
      {eyebrow && <p className="text-xs font-semibold uppercase tracking-[0.3em]" style={GOLD_TEXT}>{eyebrow}</p>}
      <h2 className="mt-3 text-4xl sm:text-6xl" style={{ color: "var(--sf-ink)", lineHeight: 1.05 }}>
        <Golden text={title} />
      </h2>
      <span aria-hidden className="mx-auto mt-5 block h-px w-16" style={{ backgroundColor: "var(--sf-accent)" }} />
    </div>
  );
}

export default function GildedHome(props: StorefrontHomeProps) {
  const { store, theme, storeBase, products, categoryTiles, testimonials } = props;
  const homeHref = storeBase || "/";
  const copy = theme.copy;
  const featured = (props.featuredProducts.length > 0 ? props.featuredProducts : products).slice(0, 7);
  const banners = store.banner_images ?? [];
  const heroImage = banners[0] ?? imageOf(featured[0]);
  const promoImage = banners[2] ?? banners[1] ?? imageOf(featured[1]);
  const tiles = categoryTiles.filter((c) => c.product_count > 0);
  const chat = whatsappLink(store.whatsapp, props.demoContact);
  const quote = whatsappLink(store.whatsapp, props.demoContact, `Hi ${store.name}! I'd like a quote for gifts for an event.`);
  const [lead, ...rest] = testimonials;

  const sections: Partial<Record<SectionId, React.ReactNode>> = {
    /* ─────────────── Hero: centred over a photo, with the countdown ─────────────── */
    hero: (
      <section className="relative isolate overflow-hidden bg-[#1a150d] text-white">
        {heroImage && <Image src={heroImage} alt="" fill priority sizes="100vw" className="sf-hero-zoom -z-20 object-cover" />}
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(to_bottom,rgba(20,15,8,0.55),rgba(20,15,8,0.45)_45%,rgba(20,15,8,0.85))]" />
        <div className="sf-hero-in mx-auto flex min-h-[92svh] max-w-4xl flex-col items-center justify-center px-4 pb-20 pt-32 text-center">
          {copy.heroEyebrow && (
            <p className="flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.35em] text-white/80">
              <span aria-hidden className="h-px w-8 bg-white/50" /> {copy.heroEyebrow} <span aria-hidden className="h-px w-8 bg-white/50" />
            </p>
          )}
          <h1 className="mt-6 text-6xl sm:text-8xl" style={{ lineHeight: 0.98 }}>
            <Golden text={copy.heroTitle || store.name} light />
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-base text-white/80 sm:text-lg">{copy.heroSubtitle || store.description}</p>
          <div className="mt-10">
            <OccasionCountdown />
          </div>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <a href="#shop" className="sf-btn px-8 py-4 text-base" style={{ backgroundColor: "var(--sf-accent)", color: "var(--sf-on-accent)" }}>
              {copy.heroCta || "Shop the collection"} <ArrowRight className="h-5 w-5" />
            </a>
            {chat && (
              <a href={chat} {...external(chat)} className="sf-btn border border-white/50 px-7 py-4 text-base text-white backdrop-blur hover:bg-white/10">
                <MessageCircle className="h-5 w-5" /> Ask us
              </a>
            )}
          </div>
        </div>
      </section>
    ),

    /* ─────────────── The gift edit: centre-focus carousel ─────────────── */
    featured: featured.length > 0 && (
      <section className="px-4 lg:px-8">
        <Heading eyebrow="Chosen for you" title={copy.featuredTitle} />
        <GiftCarousel products={featured} />
      </section>
    ),

    /* ─────────────── Collections under arches ─────────────── */
    categories: tiles.length > 0 && (
      <section className="px-4 lg:px-8">
        <Heading eyebrow="Collections" title={copy.categoriesTitle} />
        <div className="flex snap-x gap-5 overflow-x-auto pb-2 [scrollbar-width:none] sm:justify-center [&::-webkit-scrollbar]:hidden">
          {tiles.slice(0, 6).map((c) => (
            <Link key={c.id} href={`${homeHref}?category=${c.slug}`} className="group w-40 shrink-0 snap-start text-center sm:w-48">
              <span className="block rounded-t-full p-1.5 ring-1" style={{ ["--tw-ring-color" as string]: "color-mix(in srgb, var(--sf-accent) 50%, transparent)" }}>
                <span className="relative block aspect-[3/4] overflow-hidden rounded-t-full bg-[color:var(--sf-page)]">
                  {c.cover_image && <Image src={c.cover_image} alt={c.name} fill sizes="200px" className="object-cover transition-transform duration-700 group-hover:scale-110" />}
                </span>
              </span>
              <span className="mt-4 block text-xl" style={{ color: "var(--sf-ink)", fontFamily: "var(--sf-heading-font)" }}>{c.name}</span>
              <span className="text-xs uppercase tracking-[0.2em]" style={{ color: ink(50) }}>{c.product_count} gifts</span>
            </Link>
          ))}
        </div>
      </section>
    ),

    /* ─────────────── Corporate & events ─────────────── */
    promo: copy.promoTitle && (
      <section className="px-4 lg:px-8">
        <div className="grid overflow-hidden rounded-2xl ring-1 lg:grid-cols-2" style={{ ["--tw-ring-color" as string]: "color-mix(in srgb, var(--sf-accent) 30%, transparent)", backgroundColor: "color-mix(in srgb, var(--sf-accent) 7%, var(--sf-page))" }}>
          {promoImage && (
            <div className="relative min-h-[300px]">
              <Image src={promoImage} alt="" fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
            </div>
          )}
          <div className="flex flex-col justify-center p-8 sm:p-14">
            {copy.promoEyebrow && <p className="text-xs font-semibold uppercase tracking-[0.3em]" style={GOLD_TEXT}>{copy.promoEyebrow}</p>}
            <h2 className="mt-4 text-4xl sm:text-5xl" style={{ color: "var(--sf-ink)", lineHeight: 1.05 }}>{copy.promoTitle}</h2>
            {copy.promoText && <p className="mt-5 max-w-md leading-relaxed" style={{ color: ink(65) }}>{copy.promoText}</p>}
            <div className="mt-8">
              <a href={quote ?? "#shop"} {...external(quote ?? "#")} className="sf-btn px-7 py-4 text-base" style={{ backgroundColor: "var(--sf-ink)", color: "var(--sf-page)" }}>
                {quote ? <MessageCircle className="h-5 w-5" /> : null} {quote ? copy.promoCta || "Request a quote" : "See all gifts"}
              </a>
            </div>
          </div>
        </div>
      </section>
    ),

    /* ─────────────── All gifts ─────────────── */
    allProducts: products.length > 0 && (
      <section id="shop" className="scroll-mt-28 px-4 lg:px-8">
        <Heading eyebrow={`${products.length} gifts`} title={copy.allProductsTitle} />
        <GildedGrid tabs={props.topCategories.map((c) => ({ id: c.id, name: c.name }))} products={products} />
      </section>
    ),

    /* ─────────────── Promises ─────────────── */
    highlights: copy.highlights.length > 0 && (
      <section className="px-4 lg:px-8">
        <div className="grid grid-cols-2 border-y lg:grid-cols-4" style={{ borderColor: ink(10) }}>
          {copy.highlights.map((h, i) => {
            const Icon = HIGHLIGHT_ICON[h.icon] ?? Star;
            return (
              <div key={h.title} className={`px-4 py-10 text-center ${i % 2 ? "border-l" : ""} ${i > 0 ? "lg:border-l" : ""}`} style={{ borderColor: ink(10) }}>
                <span className="inline-block" style={GOLD_TEXT}>
                  <Icon className="h-7 w-7" />
                </span>
                <p className="mt-4 text-xl" style={{ color: "var(--sf-ink)", fontFamily: "var(--sf-heading-font)" }}>{h.title}</p>
                <p className="mt-1 text-sm" style={{ color: ink(55) }}>{h.text}</p>
              </div>
            );
          })}
        </div>
      </section>
    ),

    /* ─────────────── Kind words ─────────────── */
    testimonials: lead && (
      <section className="px-4 lg:px-8">
        <Heading eyebrow="Reviews" title={copy.testimonialsTitle} />
        <figure className="mx-auto max-w-3xl text-center">
          <div className="flex justify-center gap-1" style={{ color: "var(--sf-accent)" }} aria-label={`${lead.rating} out of 5 stars`}>
            {Array.from({ length: 5 }, (_, k) => (
              <Star key={k} className={`h-4 w-4 ${k < lead.rating ? "fill-current" : "opacity-30"}`} />
            ))}
          </div>
          <blockquote className="mt-6 text-3xl italic sm:text-4xl" style={{ color: "var(--sf-ink)", fontFamily: "var(--sf-heading-font)", lineHeight: 1.25 }}>“{lead.body}”</blockquote>
          <figcaption className="mt-6 text-sm uppercase tracking-[0.2em]" style={{ color: ink(55) }}>
            {lead.customer_name}
            {lead.product_name && <> · {lead.product_name}</>}
          </figcaption>
        </figure>
        {rest.length > 0 && (
          <div className="mx-auto mt-14 grid max-w-4xl gap-5 sm:grid-cols-2">
            {rest.slice(0, 2).map((t) => (
              <figure key={t.id} className="rounded-xl p-6" style={{ border: `1px solid ${ink(10)}` }}>
                <blockquote className="text-[15px] leading-relaxed" style={{ color: ink(80) }}>“{t.body}”</blockquote>
                <figcaption className="mt-4 text-sm font-semibold" style={{ color: "var(--sf-ink)" }}>{t.customer_name}</figcaption>
              </figure>
            ))}
          </div>
        )}
      </section>
    ),

    /* ─────────────── Final call: a double gold frame ─────────────── */
    ctaBand: (
      <section className="px-4 lg:px-8">
        <div className="rounded-2xl p-2 ring-1" style={{ ["--tw-ring-color" as string]: "var(--sf-accent)" }}>
          <div className="rounded-xl px-8 py-16 text-center ring-1 sm:py-20" style={{ ["--tw-ring-color" as string]: "color-mix(in srgb, var(--sf-accent) 45%, transparent)", backgroundColor: "color-mix(in srgb, var(--sf-accent) 8%, var(--sf-page))" }}>
            <h2 className="mx-auto max-w-2xl text-5xl sm:text-6xl" style={{ color: "var(--sf-ink)", lineHeight: 1.05 }}>
              <Golden text={copy.ctaTitle || "Make the moment last."} />
            </h2>
            {copy.ctaText && <p className="mx-auto mt-5 max-w-lg" style={{ color: ink(65) }}>{copy.ctaText}</p>}
            <div className="mt-9 flex flex-wrap justify-center gap-3">
              <a href="#shop" className="sf-btn px-8 py-4 text-base" style={{ backgroundColor: "var(--sf-accent)", color: "var(--sf-on-accent)" }}>
                {copy.heroCta || "Shop the collection"} <ArrowRight className="h-5 w-5" />
              </a>
              {chat && (
                <a href={chat} {...external(chat)} className="sf-btn border px-7 py-4 text-base" style={{ borderColor: ink(25), color: "var(--sf-ink)" }}>
                  <MessageCircle className="h-5 w-5" /> Chat with us
                </a>
              )}
            </div>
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
