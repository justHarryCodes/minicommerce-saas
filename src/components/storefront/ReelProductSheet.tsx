"use client";

// Product details from a reel, without leaving the video: photos, price,
// description, size and "Add to cart". Slides up over the reel like
// Instagram's product sheet; the reel keeps its place underneath.
import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ShoppingBag, X } from "lucide-react";
import { useCart } from "./CartProvider";
import type { ReelProduct } from "@/types";
import type { ReelProductDetail } from "@/app/api/storefront/[slug]/products/[productId]/route";

const naira = (n: number) => `₦${Math.round(n).toLocaleString("en-NG")}`;

export default function ReelProductSheet({
  product,
  storeSlug,
  shareBase,
  onClose,
  onAdded,
}: {
  product: ReelProduct | null;
  storeSlug: string | null;
  shareBase: string;
  onClose: () => void;
  onAdded: (name: string) => void;
}) {
  const [detail, setDetail] = useState<ReelProductDetail | null>(null);
  const [failed, setFailed] = useState(false);
  const [size, setSize] = useState<string | null>(null);
  const [photo, setPhoto] = useState(0);
  const [added, setAdded] = useState(false);
  const { addItem } = useCart();

  useEffect(() => {
    if (!product) return;
    setDetail(null);
    setFailed(false);
    setSize(null);
    setPhoto(0);
    setAdded(false);
    if (!storeSlug) {
      setFailed(true);
      return;
    }
    const ctl = new AbortController();
    fetch(`/api/storefront/${storeSlug}/products/${product.product_id}`, { signal: ctl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: ReelProductDetail) => setDetail(d))
      .catch(() => !ctl.signal.aborted && setFailed(true));
    return () => ctl.abort();
  }, [product, storeSlug]);

  // Close with Escape
  useEffect(() => {
    if (!product) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [product, onClose]);

  const p = product;
  const images = detail?.images.length ? detail.images : p?.image_url ? [p.image_url] : [];
  const chosen = detail?.sizes.find((s) => s.label === size) ?? null;
  const price = chosen?.price ?? detail?.price ?? p?.price ?? 0;
  const stock = detail?.has_sizes ? (chosen ? chosen.stock_quantity : detail.sizes.reduce((n, s) => n + s.stock_quantity, 0)) : (detail?.stock_quantity ?? p?.stock_quantity ?? 0);
  // Sizes we couldn't load: send them to the full page rather than add without a size
  const sizesUnknown = !detail && failed && !!p?.has_sizes;
  const needsSize = (!!detail?.has_sizes && !chosen) || sizesUnknown;
  const off = detail?.compare_price && detail.compare_price > price ? Math.round((1 - price / detail.compare_price) * 100) : 0;
  const productHref = p ? `${shareBase}/products/${detail?.slug ?? p.slug ?? p.product_id}` : "#";

  function add() {
    if (!p || needsSize || stock <= 0) return;
    addItem({
      product_id: p.product_id,
      name: p.name,
      price,
      image_url: (chosen?.image_url ?? images[0]) || undefined,
      stock_quantity: chosen ? chosen.stock_quantity : stock,
      size: chosen?.label ?? null,
    });
    setAdded(true);
    onAdded(p.name);
    setTimeout(onClose, 650);
  }

  return (
    <AnimatePresence>
      {p && (
        <>
          <motion.div key="bg" className="absolute inset-0 z-40 bg-black/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            key="sheet"
            role="dialog"
            aria-modal="true"
            aria-label={p.name}
            className="absolute inset-x-0 bottom-0 z-50 max-h-[82%] overflow-y-auto rounded-t-[1.5rem] bg-white text-zinc-900 dark:bg-zinc-900 dark:text-white"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 320, damping: 32 }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, info) => info.offset.y > 120 && onClose()}
          >
            <div className="sticky top-0 z-10 flex items-center justify-between bg-white/90 px-4 pb-2 pt-2.5 backdrop-blur dark:bg-zinc-900/90">
              <span className="mx-auto h-1.5 w-10 rounded-full bg-zinc-300 dark:bg-zinc-700" />
              <button type="button" onClick={onClose} aria-label="Close" className="absolute right-3 top-2 rounded-full p-1.5 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800">
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Photos: swipe sideways */}
            <div className="no-scrollbar flex snap-x snap-mandatory gap-2 overflow-x-auto px-4" onScroll={(e) => setPhoto(Math.round(e.currentTarget.scrollLeft / (e.currentTarget.clientWidth * 0.78)))}>
              {(images.length ? images : [null]).map((src, i) => (
                <div key={i} className="relative aspect-square w-[78%] shrink-0 snap-center overflow-hidden rounded-2xl bg-zinc-100 dark:bg-zinc-800">
                  {src ? <Image src={src} alt={i === 0 ? p.name : ""} fill sizes="320px" className="object-cover" /> : <ShoppingBag className="absolute left-1/2 top-1/2 h-10 w-10 -translate-x-1/2 -translate-y-1/2 text-zinc-300" />}
                  {i === 0 && off > 0 && <span className="absolute left-2 top-2 rounded-full bg-red-600 px-2 py-0.5 text-[11px] font-black text-white">-{off}%</span>}
                </div>
              ))}
            </div>
            {images.length > 1 && (
              <div className="mt-2 flex justify-center gap-1.5">
                {images.map((_, i) => (
                  <span key={i} className={`h-1.5 rounded-full transition-all ${i === photo ? "w-4 bg-zinc-800 dark:bg-white" : "w-1.5 bg-zinc-300 dark:bg-zinc-700"}`} />
                ))}
              </div>
            )}

            <div className="px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4">
              <h3 className="text-lg font-bold leading-snug">{p.name}</h3>
              <p className="mt-1 flex items-baseline gap-2">
                <span className="text-xl font-black" style={{ color: "var(--sf-accent)" }}>{naira(price)}</span>
                {off > 0 && <span className="text-sm text-zinc-400 line-through">{naira(detail!.compare_price!)}</span>}
              </p>
              <p className={`mt-1 text-[12.5px] font-semibold ${stock > 0 ? "text-emerald-600" : "text-red-600"}`}>
                {!detail && !failed ? " " : stock <= 0 ? "Sold out" : stock <= 5 ? `Only ${stock} left` : "In stock"}
              </p>

              {detail?.has_sizes && (
                <div className="mt-4">
                  <p className="text-[13px] font-semibold text-zinc-600 dark:text-zinc-300">Choose a size</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {detail.sizes.map((s) => {
                      const on = size === s.label;
                      const out = s.stock_quantity <= 0;
                      return (
                        <button
                          key={s.label}
                          type="button"
                          disabled={out}
                          onClick={() => setSize(s.label)}
                          aria-pressed={on}
                          className={`min-w-[3rem] rounded-xl border px-3 py-2 text-sm font-semibold transition ${on ? "border-transparent text-white" : "border-zinc-200 dark:border-zinc-700"} ${out ? "cursor-not-allowed opacity-40 line-through" : ""}`}
                          style={on ? { background: "var(--sf-accent)", color: "var(--sf-on-accent, #fff)" } : undefined}
                        >
                          {s.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {detail?.description && <p className="mt-4 line-clamp-5 text-[14px] leading-relaxed text-zinc-600 dark:text-zinc-300">{detail.description}</p>}
              {failed && (
                <p className="mt-3 text-[13px] text-zinc-500">
                  {sizesUnknown ? "Couldn't load the sizes here. Open the full page to pick yours." : "Couldn't load all the details. You can still add it or open the full page."}
                </p>
              )}

              <div className="mt-5 flex gap-2">
                <button
                  type="button"
                  onClick={add}
                  disabled={stock <= 0 || needsSize || added || (!detail && !failed)}
                  className="flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl text-[15px] font-bold transition disabled:opacity-50"
                  style={{ background: "var(--sf-accent)", color: "var(--sf-on-accent, #fff)" }}
                >
                  {added ? (
                    <>
                      <Check className="h-5 w-5" /> Added
                    </>
                  ) : stock <= 0 ? (
                    "Sold out"
                  ) : sizesUnknown ? (
                    "Pick a size on the full page"
                  ) : needsSize ? (
                    "Choose a size"
                  ) : (
                    <>
                      <ShoppingBag className="h-5 w-5" /> Add to cart
                    </>
                  )}
                </button>
                <Link href={productHref} className="flex h-12 items-center rounded-2xl border border-zinc-200 px-4 text-sm font-semibold dark:border-zinc-700">
                  Full details
                </Link>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
