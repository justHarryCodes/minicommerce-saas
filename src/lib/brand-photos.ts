// Duka's own marketing pictures (made for Duka, owned by Duka). Use these
// for the website, campaigns and emails instead of stock or Creative Commons
// photos, so there is nothing to credit and no licence to break.
//
// The files are in public/ (originals) and on R2 in ready-made sizes, which
// is what pages and emails load. Browser-safe.
//
// Note: grant.jpg (the original) shows "₦500,000 received". The website uses
// a crop without that card ("grantWinner") so the picture never promises an
// amount a round doesn't pay. Only use the original when it matches.

import { mediaBase } from "./media";

const r2 = (id: string) => `${mediaBase()}/i/${id}/1600.webp`;

export const BRAND_PHOTOS = {
  // Campaign scenes (public/campaign)
  addFirstProduct: r2("duka-addfirstproduct"),
  brand: r2("duka-brand"),
  celebrate: r2("duka-celebrate"),
  dukaPay: r2("duka-dukapay"),
  festive: r2("duka-festive"),
  growth: r2("duka-growth"),
  money: r2("duka-money"),
  ownDomain: r2("duka-owndomain"),
  search: r2("duka-search"),
  shareLink: r2("duka-sharelink"),
  subscription: r2("duka-subscription"),
  trophy: r2("duka-trophy"),
  whatsapp: r2("duka-whatsapp"),
  // People
  grantWinner: r2("duka-grant-winner"),
  entrepreneur: r2("duka-entrepreneur"),
  packingOrders: r2("duka-packing-orders"),
} as const;

export type BrandPhotoKey = keyof typeof BRAND_PHOTOS;
