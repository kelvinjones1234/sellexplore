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

/** Full URL for the apex platform domain (used for dashboard onboarding redirects). */
export function getApexUrl(): string {
  const configured = (process.env.NEXT_PUBLIC_APP_URL ?? "").trim().replace(/\/+$/, "");
  if (configured && process.env.NODE_ENV !== "development") {
    return configured;
  }
  return `${PROTOCOL}://${SITE_DOMAIN}`;
}

/** Signed display-only checkout status URL on a vendor's storefront. */
export function buildOrderStatusUrl(
  storeSlug: string,
  orderId: string,
  token: string,
  extra?: { cancelled?: boolean },
): string {
  const base = `${PROTOCOL}://${getStoreDomain(storeSlug)}/checkout/status`;
  const params = new URLSearchParams({ order: orderId, token });
  if (extra?.cancelled) params.set("cancelled", "1");
  return `${base}?${params.toString()}`;
}

/** Signed direct payment link for WhatsApp / unpaid order collection. */
export function buildOrderPaymentUrl(
  storeSlug: string,
  orderId: string,
  token: string,
): string {
  const base = `${PROTOCOL}://${getStoreDomain(storeSlug)}/pay/${encodeURIComponent(orderId)}`;
  const params = new URLSearchParams({ token });
  return `${base}?${params.toString()}`;
}
