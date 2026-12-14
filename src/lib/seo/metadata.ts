// src/lib/seo/metadata.ts
//
// Pure metadata builders for Riff Commerce (titles, 140-160 char descriptions,
// OpenGraph image fallbacks, storefront robots guards, and social link helpers).
// Free of Prisma or Next.js runtime imports so unit tests can import directly.

import {
  canonicalUrl,
  INDEX_ROBOTS,
  NOINDEX_ROBOTS,
  SITE_NAME,
  SITE_URL,
} from "./config";
import { resolveEffectiveProductPrice } from "./llms";

export const DEFAULT_OG_IMAGE_PATH = "/opengraph-image";
export const DEFAULT_OG_IMAGE_WIDTH = 1200;
export const DEFAULT_OG_IMAGE_HEIGHT = 630;

export const ROOT_TITLE_DEFAULT =
  "Riff — Instant Storefronts & Live Wholesale Stock";
export const ROOT_TITLE_TEMPLATE = `%s | ${SITE_NAME}`;
export const ROOT_META_DESCRIPTION =
  "Launch an instant online storefront on Riff. Sync live wholesale stock, accept direct NGN payments or WhatsApp orders, and grow across Nigeria.";

export interface FallbackOgImage {
  url: string;
  width: number;
  height: number;
  alt: string;
}

export function buildFallbackOgImage(
  alt: string = ROOT_TITLE_DEFAULT,
  baseUrl: string = SITE_URL,
): FallbackOgImage {
  return {
    url: canonicalUrl(DEFAULT_OG_IMAGE_PATH, baseUrl),
    width: DEFAULT_OG_IMAGE_WIDTH,
    height: DEFAULT_OG_IMAGE_HEIGHT,
    alt,
  };
}

export function stripHtmlAndNormalizeWhitespace(
  raw?: string | null,
): string {
  if (typeof raw !== "string") return "";
  return raw
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function trimOnWordBoundary(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  const slice = text.slice(0, Math.max(1, maxLen - 1));
  const lastSpace = slice.lastIndexOf(" ");
  const base =
    lastSpace > Math.floor(maxLen * 0.55) ? slice.slice(0, lastSpace) : slice;
  return `${base.replace(/[,.;:!?-]+$/, "").trimEnd()}…`;
}

export function fitMetaDescription(
  primary: string | null | undefined,
  fallbackSuffix: string,
  fallbackDefault: string,
  minLen = 140,
  maxLen = 160,
): string {
  const cleanPrimary = stripHtmlAndNormalizeWhitespace(primary);
  const cleanSuffix = stripHtmlAndNormalizeWhitespace(fallbackSuffix);
  const cleanDefault = stripHtmlAndNormalizeWhitespace(fallbackDefault);

  if (!cleanPrimary) {
    return trimOnWordBoundary(cleanDefault, maxLen);
  }

  if (cleanPrimary.length >= minLen && cleanPrimary.length <= maxLen) {
    return cleanPrimary;
  }

  if (cleanPrimary.length > maxLen) {
    return trimOnWordBoundary(cleanPrimary, maxLen);
  }

  if (!cleanSuffix) {
    return cleanPrimary;
  }

  const separator = /[.!?]$/.test(cleanPrimary) ? " " : ". ";
  const combined = `${cleanPrimary}${separator}${cleanSuffix}`;
  if (combined.length >= minLen && combined.length <= maxLen) {
    return combined;
  }
  if (combined.length < minLen) {
    const padding = ` Fast checkout and reliable delivery across Nigeria.`;
    const padded = `${combined}${padding}`;
    return padded.length <= maxLen ? padded : trimOnWordBoundary(padded, maxLen);
  }

  return trimOnWordBoundary(combined, maxLen);
}

export function buildStoreMetaTitle(storeName: string): string {
  return `${storeName.trim()} — Shop Online | ${SITE_NAME}`;
}

export function buildStoreMetaDescription(input: {
  name: string;
  description?: string | null;
  about?: string | null;
  location?: string | null;
}): string {
  const name = stripHtmlAndNormalizeWhitespace(input.name) || SITE_NAME;
  const location = stripHtmlAndNormalizeWhitespace(input.location);
  const primary =
    stripHtmlAndNormalizeWhitespace(input.description) ||
    stripHtmlAndNormalizeWhitespace(input.about);

  const locationClause = location ? ` in ${location}` : "";
  const fallbackDefault = `Shop verified products from ${name}${locationClause} on ${SITE_NAME}. Enjoy instant checkout with direct NGN payments, WhatsApp ordering, and delivery.`;
  const fallbackSuffix = `Shop ${name}${locationClause} on ${SITE_NAME} with direct NGN online payments, WhatsApp ordering, and nationwide delivery.`;

  return fitMetaDescription(primary, fallbackSuffix, fallbackDefault);
}

export function buildStoreRobots(input: {
  publishedProductCount: number;
  maintenanceMode?: boolean;
  suspendedAt?: string | Date | null;
  isDraftPreview?: boolean;
}): { index: boolean; follow: boolean } {
  if (input.isDraftPreview) {
    return { ...NOINDEX_ROBOTS };
  }
  if (
    input.publishedProductCount <= 0 ||
    Boolean(input.maintenanceMode) ||
    Boolean(input.suspendedAt)
  ) {
    return { index: false, follow: true };
  }
  return { ...INDEX_ROBOTS };
}

function formatNairaNumber(amount: number): string {
  const safe = Number.isFinite(amount) && amount >= 0 ? amount : 0;
  return safe.toLocaleString("en-NG", {
    minimumFractionDigits: Number.isInteger(safe) ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

export function buildProductMetaTitle(input: {
  productName: string;
  price: number;
  discountPrice?: number | null;
  storeName: string;
}): string {
  const effectivePrice = resolveEffectiveProductPrice(
    input.price,
    input.discountPrice,
  );
  const formatted = formatNairaNumber(effectivePrice);
  return `${input.productName.trim()} — ₦${formatted} | ${input.storeName.trim()}`;
}

export function buildProductMetaDescription(input: {
  name: string;
  description?: string | null;
  price: number;
  discountPrice?: number | null;
  storeName: string;
  categoryName?: string | null;
  location?: string | null;
}): string {
  const name = stripHtmlAndNormalizeWhitespace(input.name);
  const storeName = stripHtmlAndNormalizeWhitespace(input.storeName);
  const category = stripHtmlAndNormalizeWhitespace(input.categoryName);
  const location = stripHtmlAndNormalizeWhitespace(input.location);
  const effectivePrice = resolveEffectiveProductPrice(
    input.price,
    input.discountPrice,
  );
  const formatted = formatNairaNumber(effectivePrice);

  const categoryClause = category ? ` in ${category}` : "";
  const locationClause = location ? ` from ${location}` : "";
  const fallbackDefault = `Buy ${name}${categoryClause} for ₦${formatted} from ${storeName}${locationClause} on ${SITE_NAME}. Instant online checkout via NGN or WhatsApp.`;
  const fallbackSuffix = `Buy now for ₦${formatted} from ${storeName} on ${SITE_NAME} with direct NGN online checkout, WhatsApp ordering, and delivery.`;

  return fitMetaDescription(input.description, fallbackSuffix, fallbackDefault);
}

export function extractStoreSocialUrls(socialLinks: unknown): string[] {
  if (
    !socialLinks ||
    typeof socialLinks !== "object" ||
    Array.isArray(socialLinks)
  ) {
    return [];
  }

  const seen = new Set<string>();
  const urls: string[] = [];

  for (const rawValue of Object.values(
    socialLinks as Record<string, unknown>,
  )) {
    if (typeof rawValue !== "string") continue;
    const trimmed = rawValue.trim();
    if (!/^https?:\/\//i.test(trimmed)) continue;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") continue;
      const normalized = parsed.toString();
      if (!seen.has(normalized)) {
        seen.add(normalized);
        urls.push(normalized);
      }
    } catch {
      // Ignore malformed URLs
    }
  }

  return urls;
}
