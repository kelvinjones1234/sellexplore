// src/lib/seo/config.ts
//
// Shared SEO & AI-agent discovery constants, canonical URL normalization,
// robots metadata presets, and crawl-policy path lists for Riff Commerce.
// Pure TypeScript (no Prisma or Next.js runtime dependencies) so it can be
// imported safely by Server Components, Route Handlers, and unit tests.

import { RIFF_BRAND_ASSETS } from "../brand/logo";

export const DEFAULT_SITE_URL = "https://riff.shop";
export const SITE_NAME = "Riff";
export const LEGAL_NAME = "Riff Commerce";
export const SITE_DESCRIPTION =
  "Create an online store in minutes. Sell to customers across Nigeria with direct online payments, WhatsApp ordering, and built-in delivery.";
export const DEFAULT_SUPPORT_EMAIL = "support@riff.shop";
export const DEFAULT_CURRENCY = "NGN";
export const DEFAULT_COUNTRY_CODE = "NG";

/**
 * Resolves the canonical platform origin from `NEXT_PUBLIC_APP_URL` (or an
 * explicit override), falling back to `https://riff.shop` and stripping
 * trailing slashes.
 */
export function resolveSiteUrl(rawUrl?: string | null): string {
  const candidate = (rawUrl ?? "").trim();
  if (!candidate) {
    return DEFAULT_SITE_URL;
  }

  try {
    const withScheme = /^https?:\/\//i.test(candidate)
      ? candidate
      : `https://${candidate}`;
    const parsed = new URL(withScheme);
    const origin = parsed.origin.toLowerCase();
    const cleanPath = parsed.pathname.replace(/\/+$/, "").toLowerCase();
    return cleanPath && cleanPath !== "/" ? `${origin}${cleanPath}` : origin;
  } catch {
    return DEFAULT_SITE_URL;
  }
}

export const SITE_URL = resolveSiteUrl(process.env.NEXT_PUBLIC_APP_URL);

/**
 * Resolves the apex domain (without protocol or leading `www.`) used for
 * vendor storefront subdomains, derived from `NEXT_PUBLIC_SITE_DOMAIN` when
 * explicitly set or otherwise from `SITE_URL`.
 */
export function resolveSiteDomain(
  siteUrl: string = SITE_URL,
  configuredDomain?: string | null,
): string {
  const explicit = (configuredDomain ?? "").trim().toLowerCase();
  if (explicit) {
    return explicit.replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "");
  }

  try {
    const parsed = new URL(siteUrl);
    return parsed.host.toLowerCase().replace(/^www\./, "");
  } catch {
    return "riff.shop";
  }
}

export const SITE_DOMAIN = resolveSiteDomain(
  SITE_URL,
  process.env.NEXT_PUBLIC_SITE_DOMAIN,
);

export const SITE_LOGO_URL = `${SITE_URL}${RIFF_BRAND_ASSETS.logoSchemaPng}`;
export const SITE_LOGO_ORANGE_SVG_URL = `${SITE_URL}${RIFF_BRAND_ASSETS.logoOrangeSvg}`;
export const SITE_LOGO_WHITE_SVG_URL = `${SITE_URL}${RIFF_BRAND_ASSETS.logoWhiteSvg}`;
export const SITE_LOGO_ORANGE_PNG_URL = `${SITE_URL}${RIFF_BRAND_ASSETS.logoOrangePng}`;
export const SITE_LOGO_WHITE_PNG_URL = `${SITE_URL}${RIFF_BRAND_ASSETS.logoWhitePng}`;
export const SITE_ICON_URL = `${SITE_URL}${RIFF_BRAND_ASSETS.icon512}`;

export const NOINDEX_ROBOTS = {
  index: false,
  follow: false,
} as const;

export const INDEX_ROBOTS = {
  index: true,
  follow: true,
} as const;

/**
 * Search and live AI retrieval user-agents explicitly permitted to crawl
 * public Riff storefronts, catalog pages, and discovery feeds.
 */
export const AI_SEARCH_USER_AGENTS = [
  "Googlebot",
  "Bingbot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "Claude-SearchBot",
  "Claude-User",
  "PerplexityBot",
  "Perplexity-User",
  "Applebot",
] as const;

/**
 * Private, transactional, auth, and duplicate-trap paths disallowed across
 * all crawlers in `robots.txt`.
 */
export const ROBOTS_DISALLOW_PATHS = [
  "/api/",
  "/admin/",
  "/dashboard/",
  "/onboarding/",
  "/auth/",
  "/login",
  "/register",
  "/signin",
  "/signup",
  "/password-recovery/",
  "/checkout/",
  "/orders/",
  "/order/",
  "/pay/",
  "/invoice/",
  "/clone/",
  "/supply/",
] as const;

/**
 * Normalizes a pathname (or full URL) into a canonical absolute URL:
 * - Lowercases scheme, host, and pathname
 * - Collapses duplicate path slashes
 * - Strips trailing slashes (except root `/`)
 * - Strips all tracking, filter, and pagination query params plus fragments
 */
export function canonicalUrl(
  pathname: string,
  baseUrl: string = SITE_URL,
): string {
  const normalizedBase = resolveSiteUrl(baseUrl);
  const raw = (pathname ?? "").trim();

  if (!raw || raw === "/") {
    return `${normalizedBase}/`;
  }

  let parsed: URL;
  try {
    if (/^https?:\/\//i.test(raw)) {
      parsed = new URL(raw);
    } else {
      const prefixed = raw.startsWith("/") ? raw : `/${raw}`;
      parsed = new URL(prefixed, `${normalizedBase}/`);
    }
  } catch {
    return `${normalizedBase}/`;
  }

  const origin = parsed.origin.toLowerCase();
  const collapsedPath = parsed.pathname.replace(/\/{2,}/g, "/").toLowerCase();
  const strippedPath =
    collapsedPath === "/" ? "/" : collapsedPath.replace(/\/+$/, "");

  return strippedPath === "/" ? `${origin}/` : `${origin}${strippedPath}`;
}

/**
 * Builds the canonical storefront origin URL for a vendor slug
 * (`https://{storeSlug}.{domain}/`).
 */
export function storeCanonicalUrl(
  storeSlug: string,
  baseUrl: string = SITE_URL,
  configuredDomain: string | null | undefined = process.env.NEXT_PUBLIC_SITE_DOMAIN,
): string {
  const normalizedBase = resolveSiteUrl(baseUrl);
  const slug = storeSlug.trim().toLowerCase();
  const protocol = normalizedBase.startsWith("http://") ? "http:" : "https:";
  const domain = resolveSiteDomain(normalizedBase, configuredDomain);
  return `${protocol}//${encodeURIComponent(slug)}.${domain}/`;
}

/**
 * Builds the canonical product detail URL on a vendor's storefront
 * (`https://{storeSlug}.{domain}/p/{productSlug}`).
 */
export function productCanonicalUrl(
  storeSlug: string,
  productSlug: string,
  baseUrl: string = SITE_URL,
  configuredDomain: string | null | undefined = process.env.NEXT_PUBLIC_SITE_DOMAIN,
): string {
  const storeOrigin = storeCanonicalUrl(storeSlug, baseUrl, configuredDomain).replace(
    /\/+$/,
    "",
  );
  const normalizedProduct = productSlug.trim().toLowerCase();
  return `${storeOrigin}/p/${encodeURIComponent(normalizedProduct)}`;
}

/**
 * Builds the canonical category collection URL on a vendor's storefront
 * (`https://{storeSlug}.{domain}/categories/{categorySlug}`).
 */
export function categoryCanonicalUrl(
  storeSlug: string,
  categorySlug: string,
  baseUrl: string = SITE_URL,
  configuredDomain: string | null | undefined = process.env.NEXT_PUBLIC_SITE_DOMAIN,
): string {
  const storeOrigin = storeCanonicalUrl(storeSlug, baseUrl, configuredDomain).replace(
    /\/+$/,
    "",
  );
  const normalizedCategory = categorySlug.trim().toLowerCase();
  return `${storeOrigin}/categories/${encodeURIComponent(normalizedCategory)}`;
}
