import type { Metadata } from "next";
import HomeNav from "@/app/HomeNav";
import Footer from "@/components/Footer";
import { THEMES, THEME_CATEGORIES } from "@/lib/themes/catalog";
import { themePreviewSrc } from "@/lib/themes/previews";
import ThemesGallery, { type GalleryTheme } from "./ThemesGallery";

// Public theme gallery: anyone can browse and preview every storefront theme
// before signing up. Static (themes ship with the code), so no database.
const TITLE = "Online store themes for Nigerian businesses";
const DESCRIPTION = `${THEMES.length} ready-made store designs for fashion, food, perfume, hair, gadgets, groceries and services. Preview any theme live, then launch your Duka store with it.`;

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/themes" },
  openGraph: { title: TITLE, description: DESCRIPTION, type: "website", url: "/themes" },
};

export default function ThemesPage() {
  const themes: GalleryTheme[] = THEMES.map((t) => ({
    id: t.id,
    name: t.name,
    category: t.category,
    tagline: t.tagline,
    bestFor: t.bestFor,
    accent: t.tokens.accent,
    price: t.price,
    image: themePreviewSrc(t.id),
  }))
    // Free themes first, then by price
    .sort((a, b) => a.price - b.price);

  return (
    <div className="min-h-screen" style={{ background: "var(--bg)" }}>
      <HomeNav />
      <main className="px-4 pb-24 pt-28 sm:pt-36">
        <div className="mx-auto max-w-7xl">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-500">Themes</p>
          <h1 className="mt-3 max-w-3xl text-4xl font-semibold leading-[1.04] tracking-[-0.035em] sm:text-6xl" style={{ color: "var(--text-primary)" }}>
            A store design for every kind of business.
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed" style={{ color: "var(--text-secondary)" }}>
            {THEMES.length} themes, each built for how a real Nigerian business sells. Preview any of them as a live demo store, then make it yours: your logo, colours and products. One free theme in every category.
          </p>
          <div className="mt-10">
            <ThemesGallery themes={themes} categories={THEME_CATEGORIES.map((c) => ({ id: c.id, label: c.label }))} />
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
