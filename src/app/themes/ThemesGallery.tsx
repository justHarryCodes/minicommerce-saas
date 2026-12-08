"use client";

// Public theme gallery: filter by kind of business, preview any theme as a
// real demo store, and start a store with it.
import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Eye } from "lucide-react";

export interface GalleryTheme {
  id: string;
  name: string;
  category: string;
  tagline: string;
  bestFor: string[];
  accent: string;
  price: number;
  image: string | null;
}

export default function ThemesGallery({ themes, categories }: { themes: GalleryTheme[]; categories: { id: string; label: string }[] }) {
  const [cat, setCat] = useState<string>("all");
  const shown = useMemo(() => (cat === "all" ? themes : themes.filter((t) => t.category === cat)), [cat, themes]);
  const counts = useMemo(() => Object.fromEntries(categories.map((c) => [c.id, themes.filter((t) => t.category === c.id).length])), [categories, themes]);

  return (
    <div>
      {/* Filter (scrolls sideways on phones) */}
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:px-0" role="tablist" aria-label="Kind of business">
        {[{ id: "all", label: "All themes" }, ...categories].map((c) => {
          const on = cat === c.id;
          return (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setCat(c.id)}
              className={`shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition ${on ? "border-amber-400 bg-amber-400 text-black" : "hover:border-amber-400"}`}
              style={on ? undefined : { borderColor: "var(--border)", color: "var(--text-secondary)" }}
            >
              {c.label}
              <span className="ml-1.5 opacity-60">{c.id === "all" ? themes.length : counts[c.id]}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((t) => (
          <article key={t.id} className="group overflow-hidden rounded-[1.75rem] border transition duration-300 hover:-translate-y-1 hover:shadow-[0_28px_56px_-32px_rgba(0,0,0,0.45)]" style={{ borderColor: "var(--border)", background: "var(--bg)" }}>
            <Link href={`/themes/${t.id}`} className="relative block aspect-[4/3] overflow-hidden bg-zinc-100 dark:bg-zinc-800" aria-label={`Preview ${t.name}`}>
              {t.image ? (
                <Image src={t.image} alt={`${t.name} theme`} fill sizes="(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw" className="object-cover object-top transition duration-500 group-hover:scale-[1.03]" />
              ) : (
                <span className="absolute inset-0" style={{ background: `linear-gradient(135deg, ${t.accent}, #18181b)` }} />
              )}
              <span className="absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition group-hover:bg-black/30 group-hover:opacity-100">
                <span className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-bold text-black shadow-lg">
                  <Eye className="h-4 w-4" /> Preview
                </span>
              </span>
              <span className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-[11px] font-bold ${t.price ? "bg-black/70 text-white" : "bg-emerald-500 text-white"}`}>
                {t.price ? `₦${t.price.toLocaleString("en-NG")} once` : "Free"}
              </span>
            </Link>
            <div className="p-5">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 shrink-0 rounded-full ring-2 ring-black/5" style={{ background: t.accent }} aria-hidden />
                <h2 className="text-lg font-bold" style={{ color: "var(--text-primary)" }}>{t.name}</h2>
              </div>
              <p className="mt-1.5 line-clamp-2 text-[14px] leading-relaxed" style={{ color: "var(--text-secondary)" }}>{t.tagline}</p>
              <p className="mt-2 truncate text-[12px]" style={{ color: "var(--text-muted)" }}>Best for: {t.bestFor.join(" · ")}</p>
              <div className="mt-4 flex gap-2">
                <Link href={`/themes/${t.id}`} className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border text-sm font-semibold transition hover:border-amber-400" style={{ borderColor: "var(--border)", color: "var(--text-primary)" }}>
                  <Eye className="h-4 w-4" /> Preview
                </Link>
                <Link href={`/auth/signup?theme=${t.id}`} className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-400 text-sm font-bold text-black transition hover:bg-amber-300">
                  Use theme <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
