// Plain helpers for Signature theme homepages (safe on server and client).
import type { Product } from "@/types";

export const imageOf = (p?: Product) => (p ? (p.images?.[0] ?? p.image_url ?? null) : null);

export const hms = (left: number | null) =>
  left === null ? ["--", "--", "--"] : [Math.floor(left / 3600), Math.floor((left % 3600) / 60), left % 60].map((n) => String(n).padStart(2, "0"));

/** Was-price and percent off, when the product is discounted. */
export const discountOf = (p: Product) => {
  const was = p.compare_price ?? p.comparePrice;
  return was && was > p.price ? { was, off: Math.round((1 - p.price / was) * 100) } : null;
};

/** wa.me link for the store (inert "#" on demo stores without a number). */
export const whatsappLink = (number: string | null | undefined, demo?: boolean, text?: string) =>
  number ? `https://wa.me/${number.replace(/[^0-9]/g, "")}${text ? `?text=${encodeURIComponent(text)}` : ""}` : demo ? "#" : null;

/** Props for an <a> that may open WhatsApp in a new tab. */
export const external = (href: string) => (href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {});
