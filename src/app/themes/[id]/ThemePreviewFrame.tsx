"use client";

// Live preview of a theme's demo store, as a phone or a computer would show it.
// Phones see the phone view by default.
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, Monitor, Smartphone } from "lucide-react";

export default function ThemePreviewFrame({
  id,
  name,
  accent,
  price,
  tagline,
  prev,
  next,
}: {
  id: string;
  name: string;
  accent: string;
  price: number;
  tagline: string;
  prev: { id: string; name: string };
  next: { id: string; name: string };
}) {
  const [device, setDevice] = useState<"desktop" | "phone">("desktop");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (window.matchMedia("(max-width: 767px)").matches) setDevice("phone");
  }, []);
  useEffect(() => setLoading(true), [id]);

  return (
    <div className="flex h-[100dvh] flex-col" style={{ background: "var(--bg-secondary)" }}>
      {/* Top bar */}
      <header className="relative flex h-16 shrink-0 items-center gap-2 border-b px-3 sm:px-5" style={{ borderColor: "var(--border)", background: "var(--bg)" }}>
        <span className="absolute inset-x-0 top-0 h-[3px]" style={{ background: accent }} aria-hidden />
        <Link href="/themes" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border" style={{ borderColor: "var(--border)", color: "var(--text-primary)" }} aria-label="All themes">
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 truncate text-[15px] font-bold" style={{ color: "var(--text-primary)" }}>
            <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: accent }} />
            {name}
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${price ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900" : "bg-emerald-500 text-white"}`}>
              {price ? `₦${price.toLocaleString("en-NG")}` : "Free"}
            </span>
          </p>
          <p className="hidden truncate text-[12px] sm:block" style={{ color: "var(--text-muted)" }}>{tagline}</p>
        </div>

        {/* Device switch */}
        <div className="hidden rounded-full border p-1 sm:flex" style={{ borderColor: "var(--border)" }} role="tablist" aria-label="Preview size">
          {([["desktop", Monitor, "Computer"], ["phone", Smartphone, "Phone"]] as const).map(([d, Icon, label]) => (
            <button key={d} type="button" role="tab" aria-selected={device === d} aria-label={label} onClick={() => setDevice(d)} className={`flex h-8 w-9 items-center justify-center rounded-full ${device === d ? "bg-amber-400 text-black" : ""}`} style={device === d ? undefined : { color: "var(--text-muted)" }}>
              <Icon className="h-4 w-4" />
            </button>
          ))}
        </div>

        <div className="hidden items-center gap-1 md:flex">
          <Link href={`/themes/${prev.id}`} className="flex h-10 items-center gap-1 rounded-full px-3 text-[13px] font-semibold hover:bg-black/5 dark:hover:bg-white/10" style={{ color: "var(--text-secondary)" }} title={prev.name}>
            <ChevronLeft className="h-4 w-4" /> Prev
          </Link>
          <Link href={`/themes/${next.id}`} className="flex h-10 items-center gap-1 rounded-full px-3 text-[13px] font-semibold hover:bg-black/5 dark:hover:bg-white/10" style={{ color: "var(--text-secondary)" }} title={next.name}>
            Next <ChevronRight className="h-4 w-4" />
          </Link>
        </div>

        <Link href={`/auth/signup?theme=${id}`} className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-amber-400 px-4 text-sm font-bold text-black hover:bg-amber-300">
          <span className="hidden sm:inline">Use this theme</span>
          <span className="sm:hidden">Use it</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </header>

      {/* The demo store */}
      <div className="relative flex min-h-0 flex-1 items-start justify-center overflow-auto p-0 sm:p-6">
        <div
          className={`relative h-full overflow-hidden bg-white shadow-2xl transition-all duration-500 ${device === "phone" ? "w-full max-w-[400px] sm:my-2 sm:h-[calc(100%-1rem)] sm:max-h-[820px] sm:rounded-[2.5rem] sm:border-[10px] sm:border-zinc-900" : "w-full max-w-[1400px] sm:rounded-2xl sm:border"}`}
          style={device === "phone" ? undefined : { borderColor: "var(--border)" }}
        >
          {loading && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-white">
              <span className="h-8 w-8 animate-spin rounded-full border-[3px] border-zinc-200" style={{ borderTopColor: accent }} />
            </div>
          )}
          <iframe key={id} src={`/theme-demo/${id}`} title={`${name} theme demo store`} className="h-full w-full" onLoad={() => setLoading(false)} />
        </div>
      </div>

      {/* Phones: prev / next under the preview */}
      <nav className="flex shrink-0 items-center justify-between border-t px-3 py-2 md:hidden" style={{ borderColor: "var(--border)", background: "var(--bg)" }}>
        <Link href={`/themes/${prev.id}`} className="flex h-10 items-center gap-1 rounded-full px-3 text-[13px] font-semibold" style={{ color: "var(--text-secondary)" }}>
          <ChevronLeft className="h-4 w-4" /> {prev.name}
        </Link>
        <Link href={`/themes/${next.id}`} className="flex h-10 items-center gap-1 rounded-full px-3 text-[13px] font-semibold" style={{ color: "var(--text-secondary)" }}>
          {next.name} <ChevronRight className="h-4 w-4" />
        </Link>
      </nav>
    </div>
  );
}
