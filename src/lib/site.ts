// Central site constants.
//
// NEXT_PUBLIC_SITE_DOMAIN lets you switch between production and development.
//   - Production: sellexplore.shop
//   - Development: localhost:3000
// Storefronts live on a subdomain of this base domain.
const SITE_DOMAIN = process.env.NEXT_PUBLIC_SITE_DOMAIN || "sellexplore.shop";

const PROTOCOL = process.env.NODE_ENV === "development" ? "http" : "https";

/** `storeName.sellexplore.shop` (base storefront URL, no protocol) */
export function getStoreDomain(storeSlug: string): string {
  return `${storeSlug}.${SITE_DOMAIN}`;
}

/** Full storefront URL for a store. */
export function getStoreUrl(storeSlug: string): string {
  return `${PROTOCOL}://${getStoreDomain(storeSlug)}/`;
}

/** Full product URL inside a store. `productSlug` is the SEO slug, never the CUID. */
export function getProductUrl(storeSlug: string, productSlug: string): string {
  return `${PROTOCOL}://${getStoreDomain(storeSlug)}/product/${productSlug}`;
}

/** Base domain (the apex domain, no subdomain). */
export function getApexDomain(): string {
  return SITE_DOMAIN;
}