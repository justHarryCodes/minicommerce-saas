// Blush: a Signature theme for romantic gifting (roses, money bouquets,
// keepsake boxes, gifts for her). Deep wine with blush pink and gold, in
// either colour mode. A serif headline sits beside an arched photo with
// floating tags; the gift guide is a big A–Z list that previews each
// collection's photo on hover; perks become cards; a "good to know" block
// pairs simple answers with ticket stickers and a WhatsApp club.
// Section order and copy come from the theme (studio-editable).

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Heart, MessageCircle, Plus, Star } from "lucide-react";
import { HIGHLIGHT_ICON } from "@/components/storefront/ThemeSections";
import type { SectionId } from "@/lib/themes/types";
import type { StorefrontHomeProps } from "../../StorefrontHome";
import { external, imageOf, whatsappLink } from "../utils";
import { BlushCard, BlushGrid, GOLD } from "./BlushClient";

const WINE = "#16080d";
const PLUM = "#2a0e18";

/** "Gifts that feel like a hug" → last word in pink italics. */
function Soft({ text }: { text: string }) {
  const words = text.trim().split(/\s+/);
  if (words.length < 2) return <>{text}</>;
  return (
    <>
      {words.slice(0, -1).join(" ")} <em className="italic" style={{ color: "var(--sf-accent)" }}>{words[words.length - 1]}</em>
    </>
  );
}

function Heading({ eyebrow, title, href }: { eyebrow?: string; title: string; href?: string }) {
  return (
    <div className="mb-8 flex items-end justify-between gap-4 sm:mb-10">
      <div>
        {eyebrow && (
          <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.25em]" style={{ color: GOLD }}>
            <Heart className="h-3 w-3 fill-current" /> {eyebrow}
          </p>
        )}
        <h2 className="text-4xl text-white sm:text-6xl" style={{ lineHeight: 1.05 }}>
          <Soft text={title} />
        </h2>
      </div>
      {href && (
        <a href={href} className="hidden shrink-0 items-center gap-1.5 text-sm font-semibold text-white/70 hover:text-white sm:inline-flex">
          View all <ArrowRight className="h-4 w-4" />
        </a>
      )}
    </div>
  );
}

export default function BlushHome(props: StorefrontHomeProps) {
  const { store, theme, storeBase, products, categoryTiles, testimonials } = props;
  const homeHref = storeBase || "/";
  const copy = theme.copy;
  const featured = (props.featuredProducts.length > 0 ? props.featuredProducts : products).slice(0, 4);
  const banners = store.banner_images ?? [];
  const heroImage = banners[0] ?? imageOf(featured[0]);
  const tiles = categoryTiles.filter((c) => c.product_count > 0);
  const chat = whatsappLink(store.whatsapp, props.demoContact);
  const club = whatsappLink(store.whatsapp, props.demoContact, `Hi ${store.name}! Please add me to your gift updates.`);
  const cheapest = products.length ? Math.min(...products.map((p) => p.price)) : 0;
  // Ticket stickers: real numbers only
  const tickets = [
    { text: `${products.length} gifts`, bg: "var(--sf-accent)", fg: "var(--sf-on-accent)", cls: "-rotate-6" },
    tiles.length > 1 ? { text: `${tiles.length} collections`, bg: GOLD, fg: WINE, cls: "rotate-3 translate-x-6" } : null,
    cheapest > 0 ? { text: `From ₦${cheapest.toLocaleString("en-NG")}`, bg: "#fff", fg: WINE, cls: "-rotate-2 -translate-x-2" } : null,
  ].filter(Boolean) as { text: string; bg: string; fg: string; cls: string }[];
  const faqs = [
    { q: "How do I order?", a: "Add gifts to your cart and check out, or message us on WhatsApp and we'll put it together with you." },
    { q: "Can I add a personal note?", a: "Yes. Write your message in the order notes at checkout and we'll include it with the gift." },
    { q: "Can I send it to someone else?", a: "Yes. Enter their name and address for delivery, and your own phone number so we can reach you, not them." },
    { q: "Want something custom?", a: "Tell us the occasion, the person and your budget on WhatsApp. We'll suggest ideas and share photos before we deliver." },
  ];

  const sections: Partial<Record<SectionId, React.ReactNode>> = {
    /* ─────────────── Hero: serif headline and an arched photo ─────────────── */
    hero: (
      <section className="relative isolate overflow-hidden" style={{ background: `radial-gradient(ellipse at 80% 30%, ${PLUM}, ${WINE} 65%)` }}>
        <div aria-hidden className="absolute -right-24 top-24 -z-10 h-96 w-96 rounded-full blur-3xl" style={{ backgroundColor: "color-mix(in srgb, var(--sf-accent) 22%, transparent)" }} />
        <div className="mx-auto grid min-h-[92svh] max-w-7xl items-center gap-12 px-4 pb-16 pt-32 lg:grid-cols-[1.1fr_1fr] lg:px-8">
          <div className="sf-hero-in">
            {copy.heroEyebrow && (
              <p className="mb-6 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.3em]" style={{ color: GOLD }}>
                <Heart className="h-3.5 w-3.5 fill-current" /> {copy.heroEyebrow}
              </p>
            )}
            <h1 className="text-6xl text-white sm:text-7xl lg:text-[6.5rem]" style={{ lineHeight: 0.98 }}>
              <Soft text={copy.heroTitle || store.name} />
            </h1>
            <p className="mt-7 max-w-md text-base text-white/70 sm:text-lg">{copy.heroSubtitle || store.description}</p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <a href="#shop" className="sf-btn px-7 py-4 text-base" style={{ backgroundColor: "var(--sf-accent)", color: "var(--sf-on-accent)" }}>
                {copy.heroCta || "Find their gift"} <ArrowUpRight className="h-5 w-5" />
              </a>
              {chat && (
                <a href={chat} {...external(chat)} className="sf-btn border border-white/25 px-6 py-4 text-base text-white hover:bg-white/10">
                  <MessageCircle className="h-5 w-5" /> Ask for ideas
                </a>
              )}
            </div>
          </div>

          {heroImage && (
            <div className="relative mx-auto w-full max-w-[440px]">
              <div className="rounded-t-full p-2" style={{ boxShadow: `inset 0 0 0 1px ${GOLD}` }}>
                <div className="relative aspect-[4/5] overflow-hidden rounded-t-full">
                  <Image src={heroImage} alt="" fill priority sizes="(min-width: 1024px) 440px, 90vw" className="sf-hero-zoom object-cover" />
                </div>
              </div>
              {/* Spinning badge */}
              <div className="absolute -left-6 top-[30%] grid h-28 w-28 place-items-center rounded-full ring-1 ring-white/20" style={{ backgroundColor: WINE }}>
                <svg viewBox="0 0 200 200" className="ember-spin absolute inset-0 h-full w-full" aria-hidden>
                  <defs>
                    <path id="blush-ring" d="M100,100 m-76,0 a76,76 0 1,1 152,0 a76,76 0 1,1 -152,0" />
                  </defs>
                  <text fontSize="15" letterSpacing="5" fill={GOLD} fontWeight="600">
                    <textPath href="#blush-ring">MADE WITH LOVE · WRAPPED WITH CARE · </textPath>
                  </text>
                </svg>
                <Heart className="h-7 w-7 fill-current" style={{ color: "var(--sf-accent)" }} />
              </div>
              {featured[0] && (
                <Link href={`${storeBase}/products/${featured[0].slug ?? featured[0].id}`} className="unwrap-float absolute -right-2 bottom-10 max-w-[200px] rounded-2xl bg-white p-3 pr-4 text-left shadow-2xl sm:-right-8">
                  <span className="block text-[10px] font-bold uppercase tracking-wider" style={{ color: "#c2185b" }}>Our pick</span>
                  <span className="mt-0.5 line-clamp-2 block text-sm font-semibold" style={{ color: WINE }}>{featured[0].name}</span>
                </Link>
              )}
            </div>
          )}
        </div>
      </section>
    ),

    /* ─────────────── Gift guide A–Z, with photo previews ─────────────── */
    categories: tiles.length > 0 && (
      <section className="px-4 lg:px-8">
        <div className="relative overflow-hidden rounded-[2rem] p-6 sm:p-10 lg:p-14" style={{ background: `linear-gradient(120deg, ${PLUM}, color-mix(in srgb, var(--sf-accent) 22%, ${PLUM}))` }}>
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.25em] text-white/60">
            {copy.categoriesTitle} <ArrowUpRight className="h-3.5 w-3.5" />
          </p>
          <div className="mt-6 grid items-center gap-10 lg:grid-cols-[1.2fr_1fr]">
            <ul className="group/list divide-y divide-white/10">
              {tiles.slice(0, 7).map((c, i) => (
                <li key={c.id} className="group/item">
                  <Link href={`${homeHref}?category=${c.slug}`} className="flex items-center gap-4 py-3">
                    {c.cover_image && (
                      <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full lg:hidden">
                        <Image src={c.cover_image} alt="" fill sizes="48px" className="object-cover" />
                      </span>
                    )}
                    <span className="text-3xl text-white transition-colors group-hover/item:text-[color:var(--sf-accent)] sm:text-5xl" style={{ fontFamily: "var(--sf-heading-font)" }}>
                      {c.name}
                    </span>
                    <sup className="text-xs text-white/40">{c.product_count}</sup>
                    <ArrowUpRight className="ml-auto h-6 w-6 text-white/30 transition group-hover/item:rotate-45 group-hover/item:text-[color:var(--sf-accent)]" />
                  </Link>
                  {/* Desktop preview: the first shows by default, hovering swaps it */}
                  {c.cover_image && (
                    <span
                      aria-hidden
                      className={`pointer-events-none absolute right-14 top-1/2 hidden aspect-[4/5] w-[30%] -translate-y-1/2 overflow-hidden rounded-[2rem] shadow-2xl transition-opacity duration-500 lg:block ${i === 0 ? "opacity-100 group-hover/list:opacity-0 group-hover/item:!opacity-100" : "opacity-0 group-hover/item:opacity-100"}`}
                      style={{ rotate: `${i % 2 ? 3 : -3}deg` }}
                    >
                      <Image src={c.cover_image} alt="" fill sizes="30vw" className="object-cover" />
                    </span>
                  )}
                </li>
              ))}
            </ul>
            <div className="hidden lg:block" />
          </div>
        </div>
      </section>
    ),

    /* ─────────────── Perks as cards ─────────────── */
    highlights: copy.highlights.length > 0 && (
      <section className="px-4 lg:px-8">
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {copy.highlights.map((h) => {
            const Icon = HIGHLIGHT_ICON[h.icon] ?? Star;
            return (
              <div key={h.title} className="rounded-3xl border border-white/10 bg-white/[0.03] p-6">
                <span className="grid h-12 w-12 place-items-center rounded-full border" style={{ borderColor: "var(--sf-accent)", color: "var(--sf-accent)" }}>
                  <Icon className="h-5 w-5" />
                </span>
                <p className="mt-6 font-semibold uppercase tracking-wide text-white">{h.title}</p>
                <p className="mt-1.5 text-sm text-white/55">{h.text}</p>
              </div>
            );
          })}
        </div>
      </section>
    ),

    /* ─────────────── Most loved ─────────────── */
    featured: featured.length > 0 && (
      <section className="px-4 lg:px-8">
        <Heading eyebrow="Customer favourites" title={copy.featuredTitle} href="#shop" />
        <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 lg:grid-cols-4">
          {featured.map((p, i) => (
            <BlushCard key={p.id} p={p} storeBase={storeBase} i={i} />
          ))}
        </div>
      </section>
    ),

    /* ─────────────── Good to know: answers, tickets and the club ─────────────── */
    promo: copy.promoTitle && (
      <section className="px-4 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
          <div className="rounded-[2rem] border border-white/10 bg-white/[0.03] p-7 sm:p-10">
            {copy.promoEyebrow && <p className="text-xs font-semibold uppercase tracking-[0.25em]" style={{ color: GOLD }}>{copy.promoEyebrow}</p>}
            <div className="mt-3 grid gap-8 sm:grid-cols-[1fr_auto]">
              <div>
                <h2 className="text-4xl text-white sm:text-5xl" style={{ lineHeight: 1.05 }}>{copy.promoTitle}</h2>
                {copy.promoText && <p className="mt-3 max-w-md text-white/60">{copy.promoText}</p>}
              </div>
              {tickets.length > 0 && (
                <div className="flex flex-row flex-wrap gap-2 sm:flex-col sm:items-end" aria-hidden>
                  {tickets.map((t) => (
                    <span key={t.text} className={`rounded-lg px-4 py-2 text-lg font-bold shadow-lg ${t.cls}`} style={{ backgroundColor: t.bg, color: t.fg, fontFamily: "var(--sf-heading-font)" }}>
                      {t.text}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <div className="mt-8 divide-y divide-white/10 border-t border-white/10">
              {faqs.map((f) => (
                <details key={f.q} className="group py-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold uppercase tracking-wide text-white [&::-webkit-details-marker]:hidden">
                    {f.q}
                    <Plus className="h-5 w-5 shrink-0 transition-transform group-open:rotate-45" style={{ color: "var(--sf-accent)" }} />
                  </summary>
                  <p className="mt-3 max-w-lg text-sm leading-relaxed text-white/65">{f.a}</p>
                </details>
              ))}
            </div>
          </div>

          <div className="relative isolate flex flex-col justify-between overflow-hidden rounded-[2rem] p-7 sm:p-10" style={{ backgroundColor: "var(--sf-accent)", color: WINE }}>
            <Heart aria-hidden className="absolute -right-10 -top-10 -z-10 h-56 w-56 rotate-12 fill-current opacity-15" />
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.25em] opacity-70">The gift club</p>
              <h3 className="mt-3 text-4xl" style={{ lineHeight: 1.05 }}>{copy.ctaTitle || "Don't miss a moment."}</h3>
              {copy.ctaText && <p className="mt-3 text-sm opacity-80">{copy.ctaText}</p>}
            </div>
            <a href={club ?? "#shop"} {...external(club ?? "#")} className="sf-btn mt-8 self-start px-6 py-4 text-base text-white" style={{ backgroundColor: WINE }}>
              {club ? <MessageCircle className="h-5 w-5" /> : null} {club ? copy.promoCta || "Join on WhatsApp" : "Browse gifts"}
            </a>
          </div>
        </div>
      </section>
    ),

    /* ─────────────── All gifts ─────────────── */
    allProducts: products.length > 0 && (
      <section id="shop" className="scroll-mt-28 px-4 lg:px-8">
        <Heading eyebrow={`${products.length} gifts`} title={copy.allProductsTitle} />
        <BlushGrid tabs={props.topCategories.map((c) => ({ id: c.id, name: c.name }))} products={products} />
      </section>
    ),

    /* ─────────────── Love notes ─────────────── */
    testimonials: testimonials.length > 0 && (
      <section className="px-4 lg:px-8">
        <Heading eyebrow="Reviews" title={copy.testimonialsTitle} />
        <div className="grid gap-6 md:grid-cols-3">
          {testimonials.slice(0, 3).map((t, i) => (
            <figure key={t.id} className={`rounded-2xl p-7 shadow-2xl ${["-rotate-1", "rotate-1 md:translate-y-4", "-rotate-[0.5deg]"][i]}`} style={{ backgroundColor: "#fff4f6", color: WINE }}>
              <div className="flex gap-0.5" style={{ color: "#c2185b" }} aria-label={`${t.rating} out of 5 stars`}>
                {Array.from({ length: 5 }, (_, k) => (
                  <Heart key={k} className={`h-4 w-4 ${k < t.rating ? "fill-current" : "opacity-30"}`} />
                ))}
              </div>
              <blockquote className="mt-4 text-lg italic leading-relaxed" style={{ fontFamily: "var(--sf-heading-font)" }}>“{t.body}”</blockquote>
              <figcaption className="mt-5 text-sm">
                <span className="font-semibold">{t.customer_name}</span>
                {t.product_name && <span className="opacity-60"> · {t.product_name}</span>}
              </figcaption>
            </figure>
          ))}
        </div>
      </section>
    ),

    /* ─────────────── Final call ─────────────── */
    ctaBand: (
      <section className="px-4 lg:px-8">
        <div className="relative isolate overflow-hidden rounded-[2rem] px-8 py-16 text-center sm:py-20" style={{ background: `radial-gradient(ellipse at 50% 0%, color-mix(in srgb, var(--sf-accent) 35%, ${PLUM}), ${PLUM} 70%)`, boxShadow: `inset 0 0 0 1px ${GOLD}` }}>
          <h2 className="mx-auto max-w-3xl text-5xl text-white sm:text-7xl" style={{ lineHeight: 1.02 }}>
            <Soft text={copy.heroTitle || "Gifts that feel like a hug"} />
          </h2>
          <p className="mx-auto mt-5 max-w-lg text-white/70 sm:text-lg">{copy.heroSubtitle || store.description}</p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <a href="#shop" className="sf-btn px-7 py-4 text-base" style={{ backgroundColor: "var(--sf-accent)", color: "var(--sf-on-accent)" }}>
              {copy.heroCta || "Find their gift"} <ArrowRight className="h-5 w-5" />
            </a>
            {chat && (
              <a href={chat} {...external(chat)} className="sf-btn border border-white/40 px-6 py-4 text-base text-white hover:bg-white/10">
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
    // Always wine and blush, whatever the colour mode
    <div className="pb-16 text-white" style={{ backgroundColor: WINE }}>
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
