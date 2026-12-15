// Scarlet: a Signature theme for bold surprises (proposals, balloon setups,
// gift boxes). Black and red throughout, in either colour mode. A wide
// headline sits under red light beams beside a diagonal photo, the best
// gifts fan out like a hand of cards, a setup feature shows one photo
// broken into offset strips, and every gift sits in a filtered grid with
// glowing edges. Section order and copy come from the theme (studio-editable).

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Heart, MessageCircle, Quote, Star } from "lucide-react";
import { HIGHLIGHT_ICON } from "@/components/storefront/ThemeSections";
import type { SectionId } from "@/lib/themes/types";
import type { StorefrontHomeProps } from "../../StorefrontHome";
import { external, imageOf, whatsappLink } from "../utils";
import { RED_GLOW, ScarletCard, ScarletGrid } from "./ScarletClient";

const BG = "#0a0506";
// Theme CSS sets heading case, tracking and leading, so the wide look goes inline
const WIDE = (leading = 1) => ({ textTransform: "uppercase" as const, letterSpacing: "0.05em", lineHeight: leading });
// The fan: rotation and lift per card, outside → centre → outside
const FAN = [
  "lg:-rotate-[9deg] lg:translate-y-10",
  "lg:-rotate-[4deg] lg:translate-y-3",
  "lg:z-10 lg:scale-[1.08]",
  "lg:rotate-[4deg] lg:translate-y-3",
  "lg:rotate-[9deg] lg:translate-y-10",
];

/** "Say it loud" → "SAY IT" white, "LOUD" red. */
function Loud({ text }: { text: string }) {
  const words = text.trim().split(/\s+/);
  const head = words.slice(0, Math.max(1, words.length - 1)).join(" ");
  const tail = words.length > 1 ? words[words.length - 1] : "";
  return (
    <>
      {head} {tail && <span style={{ color: "var(--sf-accent)" }}>{tail}</span>}
    </>
  );
}

function Heading({ eyebrow, title, href }: { eyebrow?: string; title: string; href?: string }) {
  return (
    <div className="mb-8 flex items-end justify-between gap-4 sm:mb-10">
      <div>
        {eyebrow && <p className="mb-3 text-xs font-bold uppercase tracking-[0.3em]" style={{ color: "var(--sf-accent)" }}>{eyebrow}</p>}
        <h2 className="text-4xl sm:text-6xl" style={WIDE()}>{title}</h2>
      </div>
      {href && (
        <a href={href} className="hidden shrink-0 items-center gap-1.5 text-sm font-semibold text-white/70 hover:text-white sm:inline-flex">
          See all <ArrowRight className="h-4 w-4" />
        </a>
      )}
    </div>
  );
}

export default function ScarletHome(props: StorefrontHomeProps) {
  const { store, theme, storeBase, products, categoryTiles, testimonials } = props;
  const homeHref = storeBase || "/";
  const copy = theme.copy;
  const featured = (props.featuredProducts.length > 0 ? props.featuredProducts : products).slice(0, 5);
  const banners = store.banner_images ?? [];
  const heroImage = banners[0] ?? imageOf(featured[0]);
  const setupImage = banners[1] ?? banners[0] ?? imageOf(featured[1]);
  const tiles = categoryTiles.filter((c) => c.product_count > 0);
  const chat = whatsappLink(store.whatsapp, props.demoContact);
  const book = whatsappLink(store.whatsapp, props.demoContact, `Hi ${store.name}! I'd like to book a surprise setup.`);

  const sections: Partial<Record<SectionId, React.ReactNode>> = {
    /* ─────────────── Hero: wide type under red beams ─────────────── */
    hero: (
      <section className="relative isolate overflow-hidden" style={{ backgroundColor: BG }}>
        {heroImage && (
          <div className="absolute inset-y-0 right-0 -z-20 w-full lg:w-[58%]" style={{ clipPath: "polygon(22% 0, 100% 0, 100% 100%, 0 100%)" }}>
            <Image src={heroImage} alt="" fill priority sizes="(min-width: 1024px) 58vw, 100vw" className="object-cover opacity-35 lg:opacity-80" />
            <div className="absolute inset-0 mix-blend-multiply" style={{ backgroundColor: "color-mix(in srgb, var(--sf-accent) 55%, #000)" }} />
          </div>
        )}
        {/* Light beams */}
        <div aria-hidden className="absolute -left-1/4 top-[-20%] -z-10 h-[140%] w-40 rotate-[28deg] blur-3xl" style={{ background: "linear-gradient(to bottom, transparent, color-mix(in srgb, var(--sf-accent) 70%, transparent), transparent)" }} />
        <div aria-hidden className="absolute left-[38%] top-[-30%] -z-10 h-[150%] w-24 rotate-[28deg] blur-2xl" style={{ background: "linear-gradient(to bottom, transparent, color-mix(in srgb, var(--sf-accent) 45%, transparent), transparent)" }} />
        <div aria-hidden className="absolute inset-x-0 bottom-0 -z-10 h-1/2" style={{ background: `linear-gradient(to top, ${BG}, transparent)` }} />

        <div className="mx-auto flex min-h-[88svh] max-w-7xl flex-col justify-center px-4 pb-20 pt-32 lg:px-8">
          <div className="sf-hero-in max-w-3xl">
            {copy.heroEyebrow && (
              <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-xs font-bold uppercase tracking-[0.25em] text-white/80 backdrop-blur">
                <Heart className="h-3.5 w-3.5 fill-current" style={{ color: "var(--sf-accent)" }} /> {copy.heroEyebrow}
              </p>
            )}
            <h1 className="text-6xl sm:text-8xl lg:text-[8.5rem]" style={WIDE(0.92)}>
              <Loud text={copy.heroTitle || store.name} />
            </h1>
            <p className="mt-6 max-w-lg text-base text-white/70 sm:text-lg">{copy.heroSubtitle || store.description}</p>
            <div className="mt-9 flex flex-wrap items-center gap-5">
              <a href="#shop" className="sf-btn px-7 py-4 text-base" style={{ backgroundColor: "var(--sf-accent)", color: "var(--sf-on-accent)", boxShadow: "0 18px 50px -12px var(--sf-accent)" }}>
                {copy.heroCta || "Explore gifts"} <ArrowUpRight className="h-5 w-5" />
              </a>
              {copy.promoTitle && (
                <a href="#setups" className="group inline-flex items-center gap-2 text-sm font-bold uppercase tracking-[0.2em]" style={{ color: "color-mix(in srgb, var(--sf-accent) 60%, #fff)" }}>
                  {copy.promoTitle} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </a>
              )}
            </div>
          </div>
        </div>
      </section>
    ),

    /* ─────────────── Showstoppers: a fanned hand of cards ─────────────── */
    featured: featured.length > 0 && (
      <section className="px-4 lg:px-8">
        <Heading eyebrow="Hand-picked" title={copy.featuredTitle} href="#shop" />
        <div className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:mx-0 lg:grid lg:snap-none lg:grid-cols-5 lg:gap-3 lg:overflow-visible lg:px-6 lg:pb-14 lg:pt-4">
          {featured.map((p, i) => (
            <div key={p.id} className={`w-[68%] shrink-0 snap-center transition-transform duration-500 sm:w-[42%] lg:w-auto lg:hover:z-20 lg:hover:translate-y-0 lg:hover:rotate-0 ${featured.length === 5 ? FAN[i] : ""}`}>
              <ScarletCard p={p} storeBase={storeBase} big />
            </div>
          ))}
        </div>
      </section>
    ),

    /* ─────────────── Setups: one photo, broken into strips ─────────────── */
    promo: copy.promoTitle && (
      <section id="setups" className="scroll-mt-28 px-4 lg:px-8">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          {setupImage && (
            <div className="relative flex h-[340px] gap-1.5 sm:h-[460px]" aria-hidden>
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="relative flex-1 overflow-hidden rounded-md" style={{ transform: `translateY(${[18, -14, 6, -22, 12][i]}px)`, boxShadow: i === 2 ? RED_GLOW : undefined }}>
                  <div className="absolute inset-y-0" style={{ left: `-${i * 100}%`, width: "500%" }}>
                    <Image src={setupImage} alt="" fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
                  </div>
                </div>
              ))}
              <span className="absolute -bottom-4 left-4 h-24 w-px" style={{ backgroundColor: "var(--sf-accent)" }} />
            </div>
          )}
          <div>
            {copy.promoEyebrow && <p className="text-xs font-bold uppercase tracking-[0.3em]" style={{ color: "var(--sf-accent)" }}>{copy.promoEyebrow}</p>}
            <h2 className="mt-4 text-5xl sm:text-7xl" style={WIDE(0.95)}>
              {copy.promoTitle.split(/\s+/).map((w, i) => (
                <span key={i} className="block" style={i === 0 ? { color: "transparent", WebkitTextStroke: "1.5px #fff" } : undefined}>
                  {w}
                </span>
              ))}
            </h2>
            {copy.promoText && <p className="mt-6 max-w-md text-white/65">{copy.promoText}</p>}
            {(book || copy.promoCta) && (
              <a href={book ?? "#shop"} {...external(book ?? "#")} className="sf-btn mt-9 px-7 py-4 text-base" style={{ backgroundColor: "var(--sf-accent)", color: "var(--sf-on-accent)" }}>
                {book && <MessageCircle className="h-5 w-5" />} {book ? copy.promoCta || "Book a setup" : "See the gifts"}
              </a>
            )}
          </div>
        </div>
      </section>
    ),

    /* ─────────────── Moments (categories) ─────────────── */
    categories: tiles.length > 0 && (
      <section className="px-4 lg:px-8">
        <Heading eyebrow="Shop by" title={copy.categoriesTitle} />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {tiles.slice(0, 10).map((c, i) => (
            <Link key={c.id} href={`${homeHref}?category=${c.slug}`} className={`group relative aspect-[3/4] overflow-hidden rounded-2xl bg-white/5 ${i === 0 && tiles.length % 2 === 1 ? "col-span-2 aspect-auto sm:col-span-1 sm:aspect-[3/4]" : ""}`}>
              {c.cover_image && <Image src={c.cover_image} alt={c.name} fill sizes="(min-width: 1024px) 20vw, 50vw" className="object-cover opacity-80 transition duration-700 group-hover:scale-110 group-hover:opacity-100" />}
              <span className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent" />
              <span className="absolute inset-0 rounded-2xl opacity-0 transition-opacity group-hover:opacity-100" style={{ boxShadow: "inset 0 0 0 2px var(--sf-accent)" }} />
              <span className="absolute inset-x-3 bottom-3">
                <span className="block text-lg font-bold uppercase leading-tight tracking-wide">{c.name}</span>
                <span className="text-xs text-white/55">{c.product_count} gifts</span>
              </span>
            </Link>
          ))}
        </div>
      </section>
    ),

    /* ─────────────── Every gift ─────────────── */
    allProducts: products.length > 0 && (
      <section id="shop" className="scroll-mt-28 px-4 lg:px-8">
        <Heading eyebrow={`${products.length} gifts`} title={copy.allProductsTitle} />
        <ScarletGrid tabs={props.topCategories.map((c) => ({ id: c.id, name: c.name }))} products={products} />
      </section>
    ),

    /* ─────────────── Promises ─────────────── */
    highlights: copy.highlights.length > 0 && (
      <section className="px-4 lg:px-8">
        <div className="grid gap-px overflow-hidden rounded-2xl bg-white/10 sm:grid-cols-2 lg:grid-cols-4">
          {copy.highlights.map((h, i) => {
            const Icon = HIGHLIGHT_ICON[h.icon] ?? Star;
            return (
              <div key={h.title} className="flex items-start gap-4 p-6" style={{ backgroundColor: BG }}>
                <span className="text-4xl font-bold leading-none" style={{ color: "var(--sf-accent)" }}>0{i + 1}</span>
                <span>
                  <span className="flex items-center gap-2 font-bold uppercase tracking-wide">
                    <span className="text-white/60"><Icon className="h-4 w-4" /></span> {h.title}
                  </span>
                  <span className="mt-1 block text-sm text-white/55">{h.text}</span>
                </span>
              </div>
            );
          })}
        </div>
      </section>
    ),

    /* ─────────────── Reviews ─────────────── */
    testimonials: testimonials.length > 0 && (
      <section className="px-4 lg:px-8">
        <Heading eyebrow="Reviews" title={copy.testimonialsTitle} />
        <div className="grid gap-4 md:grid-cols-3">
          {testimonials.slice(0, 3).map((t) => (
            <figure key={t.id} className="relative rounded-2xl border-l-4 bg-white/[0.04] p-7" style={{ borderColor: "var(--sf-accent)" }}>
              <Quote className="h-7 w-7 text-white/20" />
              <blockquote className="mt-4 text-[15px] leading-relaxed text-white/85">“{t.body}”</blockquote>
              <figcaption className="mt-5 flex items-center justify-between gap-3 text-sm">
                <span>
                  <span className="font-semibold">{t.customer_name}</span>
                  {t.product_name && <span className="text-white/45"> · {t.product_name}</span>}
                </span>
                <span className="flex gap-0.5" style={{ color: "var(--sf-accent)" }} aria-label={`${t.rating} out of 5 stars`}>
                  {Array.from({ length: 5 }, (_, k) => (
                    <Star key={k} className={`h-3.5 w-3.5 ${k < t.rating ? "fill-current" : "opacity-30"}`} />
                  ))}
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
        <div className="relative isolate overflow-hidden rounded-[2rem] px-8 py-16 text-center sm:py-24" style={{ background: "linear-gradient(135deg, color-mix(in srgb, var(--sf-accent) 85%, #000), #1a0508 70%)" }}>
          <div aria-hidden className="absolute -left-10 top-[-40%] -z-10 h-[180%] w-24 rotate-[30deg] bg-white/15 blur-2xl" />
          <div aria-hidden className="absolute right-[18%] top-[-40%] -z-10 h-[180%] w-12 rotate-[30deg] bg-white/10 blur-xl" />
          <h2 className="mx-auto max-w-3xl text-5xl sm:text-7xl" style={WIDE(0.95)}>{copy.ctaTitle || "Make their heart race."}</h2>
          {copy.ctaText && <p className="mx-auto mt-5 max-w-lg text-white/80 sm:text-lg">{copy.ctaText}</p>}
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <a href="#shop" className="sf-btn bg-white px-7 py-4 text-base text-black hover:bg-white/90">
              {copy.heroCta || "Explore gifts"} <ArrowRight className="h-5 w-5" />
            </a>
            {chat && (
              <a href={chat} {...external(chat)} className="sf-btn border-2 border-white/70 px-6 py-4 text-base text-white hover:bg-white/10">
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
    // Always black and red, whatever the colour mode
    <div className="pb-16 text-white" style={{ backgroundColor: BG }}>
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
