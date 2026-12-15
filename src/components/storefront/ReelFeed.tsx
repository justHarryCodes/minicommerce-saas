"use client";

import {
  useState,
  useEffect,
  useRef,
  useCallback,
  useSyncExternalStore,
} from "react";
import ReelCard from "./ReelCard";
import type { Reel } from "@/types";

interface Props {
  initialReels: Reel[];
  shareBase: string;
  storeSlug?: string;
}

// How many reels around the active one are actually mounted on mobile.
const MOBILE_WINDOW = 2;

function preloadFor(i: number, active: number): "auto" | "none" {
  return Math.abs(i - active) <= 1 ? "auto" : "none";
}

// Single source of truth for layout: only ONE tree is rendered, so videos
// are never mounted twice (previously mobile + desktop both rendered all cards).
function useIsDesktop(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia("(min-width: 1024px)");
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia("(min-width: 1024px)").matches,
    () => false,
  );
}

export default function ReelFeed({
  initialReels,
  shareBase,
  storeSlug,
}: Props) {
  const [reels, setReels] = useState<Reel[]>(initialReels);
  const [cursor, setCursor] = useState<string | null>(
    initialReels.length >= 10
      ? (initialReels[initialReels.length - 1]?.id ?? null)
      : null,
  );
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const isDesktop = useIsDesktop();

  const mobileContainerRef = useRef<HTMLDivElement>(null);
  const mobileItemRefs = useRef<(HTMLDivElement | null)[]>([]);
  const loadingRef = useRef(false);

  const loadMore = useCallback(async () => {
    if (!storeSlug || !cursor || loadingRef.current) return;
    loadingRef.current = true;
    setLoading(true);
    try {
      const res = await fetch(
        `/api/storefront/${storeSlug}/reels?cursor=${cursor}`,
      );
      if (!res.ok) return;
      const data = await res.json();
      setReels((prev) => {
        const seen = new Set(prev.map((r) => r.id));
        return [
          ...prev,
          ...((data.reels ?? []) as Reel[]).filter((r) => !seen.has(r.id)),
        ];
      });
      setCursor(data.nextCursor ?? null);
    } finally {
      loadingRef.current = false;
      setLoading(false);
    }
  }, [storeSlug, cursor]);

  // Snap-scroll (phones and computers): track the active reel and prefetch the next page early.
  useEffect(() => {
    const container = mobileContainerRef.current;
    if (!container) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
            const idx = mobileItemRefs.current.findIndex((el) => el === entry.target);
            if (idx !== -1) {
              setActiveIndex(idx);
              if (idx >= reels.length - 3) loadMore();
            }
          }
        }
      },
      { root: container, threshold: 0.6 },
    );

    mobileItemRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [reels.length, loadMore]);

  // Computers: arrow keys move between reels, like Instagram on the web
  const go = useCallback((dir: 1 | -1) => {
    const next = mobileItemRefs.current[activeIndex + dir];
    next?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [activeIndex]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest("input, textarea, [role=dialog]")) return;
      if (e.key === "ArrowDown" || e.key === "j") { e.preventDefault(); go(1); }
      if (e.key === "ArrowUp" || e.key === "k") { e.preventDefault(); go(-1); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  if (reels.length === 0) {
    return (
      <div className="flex h-[60vh] flex-col items-center justify-center px-6 text-center">
        <span className="mb-4 text-5xl">🎬</span>
        <p className="text-lg font-semibold text-white">No reels yet</p>
        <p className="mt-1 text-sm text-zinc-400">Check back soon for shoppable videos.</p>
      </div>
    );
  }

  // Full-screen vertical snap scroll, windowed: only reels near the active
  // one are mounted; the rest are empty placeholders of the same height so
  // scrolling and snapping stay intact. On computers each reel is a centred
  // 9:16 player (like Instagram on the web).
  return (
    <div className="relative">
      <div
        ref={mobileContainerRef}
        className="h-[100dvh] snap-y snap-mandatory overflow-y-scroll [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {reels.map((reel, i) => (
          <div
            key={reel.id}
            ref={(el) => {
              mobileItemRefs.current[i] = el;
            }}
            className="relative flex h-[100dvh] snap-start snap-always items-center justify-center bg-black"
          >
            <div className={isDesktop ? "relative aspect-[9/16] h-[calc(100dvh-2rem)] overflow-hidden rounded-2xl shadow-2xl ring-1 ring-white/10" : "relative h-full w-full"}>
              {Math.abs(i - activeIndex) <= MOBILE_WINDOW && (
                <ReelCard
                  reel={reel}
                  shareBase={shareBase}
                  storeSlug={storeSlug}
                  isActive={i === activeIndex}
                  preloadHint={preloadFor(i, activeIndex)}
                />
              )}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex h-16 snap-start items-center justify-center">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-white/30 border-t-white" />
          </div>
        )}
        {!cursor && (
          <div className="flex h-16 snap-start items-center justify-center">
            <p className="text-xs text-white/50">You&apos;ve seen all reels</p>
          </div>
        )}
      </div>

      {/* Computers: up / down buttons beside the player */}
      {isDesktop && (
        <div className="pointer-events-none fixed right-8 top-1/2 z-30 flex -translate-y-1/2 flex-col gap-3">
          {([[-1, "Previous reel", "M18 15l-6-6-6 6"], [1, "Next reel", "M6 9l6 6 6-6"]] as const).map(([d, label, path]) => (
            <button
              key={label}
              type="button"
              onClick={() => go(d)}
              disabled={d === -1 ? activeIndex === 0 : activeIndex >= reels.length - 1}
              aria-label={label}
              className="pointer-events-auto flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur transition hover:bg-white/20 disabled:opacity-30"
            >
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={path} /></svg>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
