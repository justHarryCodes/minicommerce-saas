import { BRAND_PHOTOS } from "@/lib/brand-photos";

// Photography and sample products for the landing page's screens.
// Unsplash resizes by URL (see lib/image-loader.ts), so one id serves every size.

const U = (id: string, w = 800, h = 800) =>
  `https://images.unsplash.com/${id}?w=${w}&h=${h}&fit=crop&q=75`;

// Duka's own pictures (lib/brand-photos.ts): people shown on the landing page
// are never stock models presented as Duka sellers
export const PHOTO = {
  founder: BRAND_PHOTOS.packingOrders,
  boutique: BRAND_PHOTOS.brand,
  team: BRAND_PHOTOS.growth,
  maker: BRAND_PHOTOS.addFirstProduct,
  rack: BRAND_PHOTOS.ownDomain,
  share: BRAND_PHOTOS.shareLink,
};

export type SampleProduct = { name: string; price: number; was?: number; img: string };

export const PRODUCTS: SampleProduct[] = [
  { name: "Red top-handle bag", price: 38500, was: 45000, img: U("photo-1584917865442-de89df76afd3", 500, 500) },
  { name: "Glow makeup kit", price: 18500, img: U("photo-1596462502278-27bfdc403348", 500, 500) },
  { name: "Studio headphones", price: 54000, img: U("photo-1505740420928-5e560c06d30e", 500, 500) },
  { name: "Bomber jacket", price: 26000, was: 32000, img: U("photo-1591047139829-d91aecb6caea", 500, 500) },
  { name: "Vitamin C serum", price: 9800, img: U("photo-1608571423902-eed4a5ad8108", 500, 500) },
  { name: "Minimal smartwatch", price: 45000, img: U("photo-1523275335684-37898b6baf30", 500, 500) },
];

export const naira = (n: number) => `₦${n.toLocaleString("en-NG")}`;
