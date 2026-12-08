import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { THEMES, getTheme } from "@/lib/themes/catalog";
import ThemePreviewFrame from "./ThemePreviewFrame";

// /themes/<id>: preview one theme as a live demo store (phone or computer view),
// with "Use this theme" and the next / previous theme. No sign-in needed.
interface Props {
  params: Promise<{ id: string }>;
}

export function generateStaticParams() {
  return THEMES.map((t) => ({ id: t.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = getTheme((await params).id);
  if (!t) return { title: "Theme not found" };
  const title = `${t.name} theme for ${t.bestFor[0] ?? "your store"}`;
  return {
    title,
    description: `${t.tagline} Preview the ${t.name} store theme live and launch your Duka store with it.`,
    alternates: { canonical: `/themes/${t.id}` },
    openGraph: { title, description: t.tagline, url: `/themes/${t.id}`, images: [{ url: `/theme-previews/${t.id}.webp`, width: 800, height: 600, alt: `${t.name} theme` }] },
  };
}

export default async function ThemePreviewPage({ params }: Props) {
  const { id } = await params;
  const t = getTheme(id);
  if (!t) notFound();
  const i = THEMES.findIndex((x) => x.id === t.id);
  const prev = THEMES[(i - 1 + THEMES.length) % THEMES.length];
  const next = THEMES[(i + 1) % THEMES.length];
  return (
    <ThemePreviewFrame
      id={t.id}
      name={t.name}
      accent={t.tokens.accent}
      price={t.price}
      tagline={t.tagline}
      prev={{ id: prev.id, name: prev.name }}
      next={{ id: next.id, name: next.name }}
    />
  );
}
