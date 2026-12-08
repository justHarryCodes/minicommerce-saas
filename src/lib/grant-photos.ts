// Photos on the Vendor Grant page and the homepage grant section. All are
// Duka's own pictures (lib/brand-photos.ts), so nothing needs a credit and no
// licence applies. They are illustrations, not past grant recipients: the
// page says so, and none of them shows a grant amount.

import { BRAND_PHOTOS } from "./brand-photos";

export interface GrantPhoto {
  src: string;
  alt: string;
}

export const GRANT_PHOTOS = {
  trader: { src: BRAND_PHOTOS.grantWinner, alt: "A business owner smiling at good news on his phone" },
  market: { src: BRAND_PHOTOS.money, alt: "A store's sales rising on the Duka dashboard" },
  chat: { src: BRAND_PHOTOS.shareLink, alt: "A store link being shared from a phone" },
  fashion: { src: BRAND_PHOTOS.brand, alt: "A branded product shown in a Duka store" },
  phones: { src: BRAND_PHOTOS.entrepreneur, alt: "A business owner working on his online store" },
  street: { src: BRAND_PHOTOS.packingOrders, alt: "A business owner packing customer orders" },
  payment: { src: BRAND_PHOTOS.growth, alt: "A shop with an arrow showing growth" },
  shoes: { src: BRAND_PHOTOS.addFirstProduct, alt: "A first product added to a Duka store" },
} satisfies Record<string, GrantPhoto>;

export type GrantPhotoKey = keyof typeof GRANT_PHOTOS;
