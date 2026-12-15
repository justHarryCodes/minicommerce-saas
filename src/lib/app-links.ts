// Duka links that open in the Duka app when it's installed, and fall back to
// the store's own website when it isn't:
//   https://dukanigeria.com/p/<store>/<productId>   a product
//   https://dukanigeria.com/s/<store>               a store
// Only these short paths open the app. Storefront links (<slug>.dukanigeria.com)
// stay on the web, so a vendor's own customers always get the vendor's site.

export const APP_PACKAGE = "com.awarizon.dukavendors";
export const APP_BUNDLE_ID = "com.awarizon.dukavendors";
export const APP_LINK_PATHS = ["/p/", "/s/"];

const SLUG = /^[a-z0-9-]{1,80}$/i;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function rootDomain(): string {
  return (process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "dukanigeria.com").toLowerCase().replace(/^www\./, "");
}

/** Where a short link goes without the app: the store's website, tagged as from Duka. */
export function webFallback(store: string, productId?: string): string | null {
  if (!SLUG.test(store)) return null;
  if (productId !== undefined && !UUID.test(productId)) return null;
  const base = `https://${store.toLowerCase()}.${rootDomain()}`;
  return `${base}${productId ? `/products/${productId}` : ""}?utm_source=duka`;
}

/** SHA-256 signing-key fingerprints for Android App Links (comma-separated env) */
export function androidFingerprints(): string[] {
  return (process.env.ANDROID_APP_SHA256 ?? "")
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter((s) => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(s));
}
