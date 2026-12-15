"use client";

// One reel, laid out like Instagram Reels: full-screen video, a thin
// progress line at the top, the store and caption at the bottom left, round
// actions down the right edge, and a floating "add to cart" card for the
// products in the video (swipe sideways when there are several). Tapping the
// card opens the product's details over the video (ReelProductSheet).
import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronRight, Eye, Pause, Play, Send, ShoppingBag, Volume2, VolumeX } from "lucide-react";
import { useCart } from "./CartProvider";
import ShareSheet from "./ShareSheet";
import ReelProductSheet from "./ReelProductSheet";
import type { Reel, ReelProduct } from "@/types";

interface Props {
  reel: Reel;
  shareBase: string;
  /** The store's slug (for product details); falls back to the reel's own */
  storeSlug?: string;
  isActive?: boolean;
  /** "auto" for adjacent reels so they pre-buffer; "none" for distant ones */
  preloadHint?: "none" | "metadata" | "auto";
}

const naira = (n: number) => `₦${Math.round(Number(n) || 0).toLocaleString("en-NG")}`;

// Muted by default (browsers block autoplay with sound); once a shopper turns
// sound on, every next reel plays with sound too, like Instagram.
let soundOn = false;

export default function ReelCard({ reel, shareBase, storeSlug, isActive = false, preloadHint = "metadata" }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(!soundOn);
  const [playing, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [progress, setProgress] = useState(0);
  const [flash, setFlash] = useState<"play" | "pause" | null>(null);
  const [captionOpen, setCaptionOpen] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [detail, setDetail] = useState<ReelProduct | null>(null);
  const [current, setCurrent] = useState(0);
  const [addedId, setAddedId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const viewTracked = useRef(false);
  const { addItem } = useCart();

  const products = reel.products ?? [];
  const slug = storeSlug ?? reel.store_slug ?? null;
  const shareUrl = typeof window !== "undefined" ? `${window.location.origin}${shareBase}/reels/${reel.id}` : `${shareBase}/reels/${reel.id}`;

  const trackView = useCallback(() => {
    if (viewTracked.current) return;
    viewTracked.current = true;
    const sessionId = sessionStorage.getItem("sf_session") ?? undefined;
    fetch(`/api/reels/${reel.id}/view`, { method: "POST", headers: sessionId ? { "x-session-id": sessionId } : {} }).catch(() => {});
  }, [reel.id]);

  // Play when this reel is on screen, stop (and rewind) when it leaves
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (isActive) {
      v.muted = !soundOn;
      setMuted(!soundOn);
      if (v.readyState < 3) setBuffering(true);
      v.play().then(() => { setPlaying(true); setBuffering(false); }).catch(() => setPlaying(false));
      trackView();
    } else {
      v.pause();
      v.currentTime = 0;
      setPlaying(false);
      setBuffering(false);
      setProgress(0);
      setDetail(null);
    }
  }, [isActive, trackView]);

  // Pause underneath the product sheet, carry on after
  useEffect(() => {
    const v = videoRef.current;
    if (!v || !isActive) return;
    if (detail || showShare) v.pause();
    else v.play().then(() => setPlaying(true)).catch(() => {});
  }, [detail, showShare, isActive]);

  function togglePlay() {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      v.play().then(() => setPlaying(true)).catch(() => {});
      setFlash("play");
    } else {
      v.pause();
      setPlaying(false);
      setFlash("pause");
    }
    setTimeout(() => setFlash(null), 550);
  }

  function toggleMute() {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    soundOn = !v.muted;
    setMuted(v.muted);
  }

  function showToast(text: string) {
    setToast(text);
    setTimeout(() => setToast(null), 2600);
  }

  function quickAdd(p: ReelProduct) {
    // Sizes to pick: open the details instead of guessing one
    if (p.has_sizes) return setDetail(p);
    if (p.stock_quantity <= 0) return;
    addItem({ product_id: p.product_id, name: p.name, price: Number(p.price), image_url: p.image_url ?? undefined, stock_quantity: p.stock_quantity });
    setAddedId(p.product_id);
    setTimeout(() => setAddedId(null), 1600);
    showToast(`${p.name} added to your cart`);
  }

  const openCart = () => window.dispatchEvent(new CustomEvent("sf:open-cart"));
  const caption = [reel.title, reel.description].filter(Boolean).join(" · ");

  return (
    <div className="relative h-full w-full select-none overflow-hidden bg-black">
      <video
        ref={videoRef}
        src={reel.video_url}
        poster={reel.thumbnail_url ?? undefined}
        className="absolute inset-0 h-full w-full object-cover"
        loop
        muted={muted}
        playsInline
        preload={isActive ? "auto" : preloadHint}
        onWaiting={() => isActive && setBuffering(true)}
        onPlaying={() => setBuffering(false)}
        onCanPlay={() => isActive && setBuffering(false)}
        onTimeUpdate={(e) => {
          const v = e.currentTarget;
          if (v.duration) setProgress(v.currentTime / v.duration);
        }}
        onClick={togglePlay}
      />

      {/* Progress line (top) */}
      <div className="absolute inset-x-0 top-0 z-20 h-[3px] bg-white/20">
        <div className="h-full bg-white transition-[width] duration-200 ease-linear" style={{ width: `${progress * 100}%` }} />
      </div>

      {/* Shade so text reads on any video */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/5 to-black/30" />

      {/* Play / pause flash, and a calm paused state */}
      <AnimatePresence>
        {flash && (
          <motion.div key={flash} className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.3 }} transition={{ duration: 0.25 }}>
            <span className="flex h-20 w-20 items-center justify-center rounded-full bg-black/40 backdrop-blur">
              {flash === "play" ? <Play className="ml-1 h-9 w-9 fill-white text-white" /> : <Pause className="h-9 w-9 fill-white text-white" />}
            </span>
          </motion.div>
        )}
      </AnimatePresence>
      {!playing && !buffering && !flash && !detail && (
        <button type="button" onClick={togglePlay} aria-label="Play" className="absolute inset-0 z-10 flex items-center justify-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-black/35 backdrop-blur">
            <Play className="ml-1 h-7 w-7 fill-white text-white" />
          </span>
        </button>
      )}
      {buffering && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
          <span className="h-11 w-11 animate-spin rounded-full border-[3px] border-white/25 border-t-white" />
        </div>
      )}

      {/* Right-hand actions */}
      <div className="absolute bottom-44 right-2.5 z-20 flex flex-col items-center gap-5">
        <RailButton label={muted ? "Sound off" : "Sound on"} onClick={toggleMute}>
          {muted ? <VolumeX className="h-6 w-6" /> : <Volume2 className="h-6 w-6" />}
        </RailButton>
        <div className="flex flex-col items-center gap-1 text-white" aria-label={`${reel.view_count} views`}>
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-black/25 backdrop-blur-sm">
            <Eye className="h-6 w-6" />
          </span>
          <span className="text-[11px] font-semibold drop-shadow">{reel.view_count >= 1000 ? `${(reel.view_count / 1000).toFixed(1)}k` : reel.view_count}</span>
        </div>
        <RailButton label="Share" onClick={() => setShowShare(true)}>
          <Send className="h-6 w-6 -rotate-12" />
        </RailButton>
        {products.length > 0 && (
          <RailButton label={`${products.length} ${products.length === 1 ? "item" : "items"}`} onClick={() => setDetail(products[current] ?? products[0])}>
            <ShoppingBag className="h-6 w-6" />
          </RailButton>
        )}
      </div>

      {/* Store + caption */}
      <div className={`absolute inset-x-0 z-20 px-4 ${products.length ? "bottom-[7.25rem]" : "bottom-5"} pr-16`}>
        {reel.store_name && (
          <div className="mb-2 flex items-center gap-2">
            <span className="relative h-8 w-8 overflow-hidden rounded-full bg-white/20 ring-2 ring-white/80">
              {reel.store_logo ? <Image src={reel.store_logo} alt="" fill sizes="32px" className="object-cover" /> : <span className="flex h-full w-full items-center justify-center text-xs font-bold text-white">{reel.store_name[0]}</span>}
            </span>
            <span className="text-[14px] font-bold text-white drop-shadow">{reel.store_name}</span>
          </div>
        )}
        {caption && (
          <button type="button" onClick={() => setCaptionOpen((v) => !v)} className="block w-full text-left text-[13.5px] leading-snug text-white/95 drop-shadow">
            <span className={captionOpen ? "" : "line-clamp-2"}>{caption}</span>
            {!captionOpen && caption.length > 90 && <span className="font-semibold text-white/70"> …more</span>}
          </button>
        )}
      </div>

      {/* Floating add to cart (swipe between products) */}
      {products.length > 0 && (
        <div className="absolute inset-x-0 bottom-4 z-30">
          <div
            className="no-scrollbar flex snap-x snap-mandatory gap-2 overflow-x-auto px-3"
            onScroll={(e) => {
              const el = e.currentTarget;
              setCurrent(Math.round(el.scrollLeft / Math.max(1, el.clientWidth * 0.86)));
            }}
          >
            {products.map((p) => {
              const out = p.stock_quantity <= 0;
              const added = addedId === p.product_id;
              return (
                <div key={p.product_id} className={`flex shrink-0 snap-center items-center gap-3 rounded-2xl bg-white/95 p-2 pr-2.5 shadow-[0_10px_30px_-10px_rgba(0,0,0,0.6)] backdrop-blur dark:bg-zinc-900/95 ${products.length > 1 ? "w-[86%]" : "w-full"}`}>
                  <button type="button" onClick={() => setDetail(p)} className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-label={`See details for ${p.name}`}>
                    <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-zinc-100 dark:bg-zinc-800">
                      {p.image_url && <Image src={p.image_url} alt="" fill sizes="48px" className="object-cover" />}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[13.5px] font-semibold text-zinc-900 dark:text-white">{p.name}</span>
                      <span className="flex items-center gap-1 text-[13px] font-black" style={{ color: "var(--sf-accent)" }}>
                        {naira(p.price)}
                        <span className="flex items-center text-[11px] font-semibold text-zinc-400">· Details <ChevronRight className="h-3 w-3" /></span>
                      </span>
                    </span>
                  </button>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.92 }}
                    onClick={() => quickAdd(p)}
                    disabled={out}
                    className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-[13px] font-bold disabled:bg-zinc-200 disabled:text-zinc-500"
                    style={out ? undefined : { background: "var(--sf-accent)", color: "var(--sf-on-accent, #fff)" }}
                  >
                    {out ? "Sold out" : added ? <><Check className="h-4 w-4" /> Added</> : p.has_sizes ? "Choose size" : <><ShoppingBag className="h-4 w-4" /> Add</>}
                  </motion.button>
                </div>
              );
            })}
          </div>
          {products.length > 1 && (
            <div className="mt-2 flex justify-center gap-1.5">
              {products.map((p, i) => (
                <span key={p.product_id} className={`h-1.5 rounded-full transition-all ${i === current ? "w-4 bg-white" : "w-1.5 bg-white/50"}`} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* "Added to cart" toast */}
      <AnimatePresence>
        {toast && (
          <motion.div key="toast" className="absolute inset-x-3 top-5 z-40 flex items-center gap-3 rounded-2xl bg-zinc-900/90 px-4 py-3 text-white shadow-xl backdrop-blur" initial={{ y: -20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -20, opacity: 0 }}>
            <Check className="h-5 w-5 shrink-0 text-emerald-400" />
            <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold">{toast}</span>
            <button type="button" onClick={openCart} className="shrink-0 rounded-lg bg-white px-3 py-1.5 text-[12.5px] font-bold text-zinc-900">
              View cart
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <ReelProductSheet product={detail} storeSlug={slug} shareBase={shareBase} onClose={() => setDetail(null)} onAdded={(name) => showToast(`${name} added to your cart`)} />

      {showShare && <ShareSheet url={shareUrl} title={reel.title} onClose={() => setShowShare(false)} />}
    </div>
  );
}

function RailButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="flex flex-col items-center gap-1 text-white" aria-label={label}>
      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-black/25 backdrop-blur-sm transition active:scale-90">{children}</span>
      <span className="max-w-[4.5rem] truncate text-[11px] font-semibold drop-shadow">{label}</span>
    </button>
  );
}
