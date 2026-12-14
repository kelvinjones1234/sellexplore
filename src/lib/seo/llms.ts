// src/lib/seo/llms.ts
//
// Pure Markdown formatters and response headers for `/llms.txt` and
// `/[store]/llms.txt` (AI agent context maps).

import { RIFF_BRAND_ASSETS, RIFF_BRAND_COLORS } from "../brand/logo";
import {
  canonicalUrl,
  DEFAULT_CURRENCY,
  LEGAL_NAME,
  productCanonicalUrl,
  SITE_DESCRIPTION,
  SITE_URL,
  storeCanonicalUrl,
} from "./config";

export const LLMS_CONTENT_TYPE = "text/plain; charset=utf-8";
export const LLMS_CACHE_CONTROL =
  "public, s-maxage=3600, stale-while-revalidate=86400";
export const LLMS_STORE_MAX_PRODUCTS = 50;
export const LLMS_PLATFORM_MAX_CATEGORIES = 20;
export const LLMS_PLATFORM_MAX_STORES = 30;

export interface LlmsCategorySummary {
  name: string;
  slug: string;
  description?: string | null;
  productCount?: number;
}

export interface LlmsStoreSummary {
  slug: string;
  name: string;
  location?: string | null;
  description?: string | null;
  nicheName?: string | null;
  productCount: number;
}

export interface PlatformLlmsInput {
  categories: readonly LlmsCategorySummary[];
  stores: readonly LlmsStoreSummary[];
  baseUrl?: string;
}

export interface LlmsStoreDetail {
  slug: string;
  name: string;
  bio?: string | null;
  location?: string | null;
  address?: string | null;
  nicheName?: string | null;
}

export interface LlmsStoreProduct {
  slug: string;
  name: string;
  price: number;
  discountPrice?: number | null;
  categoryName?: string | null;
  quantity: number;
}

export interface StoreLlmsInput {
  store: LlmsStoreDetail;
  checkoutMethods: readonly string[];
  products: readonly LlmsStoreProduct[];
  baseUrl?: string;
}

function sanitizeLine(value: string | null | undefined, maxLen = 220): string {
  if (!value) return "";
  const singleLine = value.replace(/\s+/g, " ").trim();
  if (singleLine.length <= maxLen) return singleLine;
  return `${singleLine.slice(0, maxLen - 1).trimEnd()}…`;
}

export function formatNgnPrice(amount: number): string {
  const safe = Number.isFinite(amount) && amount >= 0 ? amount : 0;
  const formatted = safe.toLocaleString("en-NG", {
    minimumFractionDigits: Number.isInteger(safe) ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `${DEFAULT_CURRENCY} ${formatted}`;
}

export function resolveEffectiveProductPrice(
  price: number,
  discountPrice?: number | null,
): number {
  if (
    typeof discountPrice === "number" &&
    Number.isFinite(discountPrice) &&
    discountPrice > 0 &&
    discountPrice < price
  ) {
    return discountPrice;
  }
  return Number.isFinite(price) ? price : 0;
}

export function buildPlatformLlmsTxt({
  categories,
  stores,
  baseUrl = SITE_URL,
}: PlatformLlmsInput): string {
  const lines: string[] = [
    `# ${LEGAL_NAME}`,
    "",
    `> ${SITE_DESCRIPTION}`,
    "",
    `${LEGAL_NAME} is a Nigerian multi-vendor commerce platform where independent brands run hosted storefronts with direct NGN online checkout and WhatsApp ordering.`,
    "",
    "## Core Platform",
    `- [Home](${canonicalUrl("/", baseUrl)}): Platform overview and seller onboarding`,
    `- [Explore Marketplace](${canonicalUrl("/explore", baseUrl)}): Discover verified Nigerian stores and products`,
    `- [Pricing](${canonicalUrl("/pricing", baseUrl)}): Free, Grow, and Pro storefront plans`,
    `- [Sitemap](${canonicalUrl("/sitemap.xml", baseUrl)}): Dynamic XML index of active storefronts and products`,
    "",
    "## Brand & Media Assets",
    `- [Official Orange Logo (SVG, 405x310, for light backgrounds)](${canonicalUrl(RIFF_BRAND_ASSETS.logoOrangeSvg, baseUrl)})`,
    `- [Official White Logo (SVG, 405x310, for dark or orange backgrounds)](${canonicalUrl(RIFF_BRAND_ASSETS.logoWhiteSvg, baseUrl)})`,
    `- [Official Orange Logo (PNG, 810x620, transparent)](${canonicalUrl(RIFF_BRAND_ASSETS.logoOrangePng, baseUrl)})`,
    `- [Official White Logo (PNG, 810x620, transparent)](${canonicalUrl(RIFF_BRAND_ASSETS.logoWhitePng, baseUrl)})`,
    `- [Square Brand Logo (PNG, 800x800, Schema.org & avatars)](${canonicalUrl(RIFF_BRAND_ASSETS.logoSchemaPng, baseUrl)})`,
    `- [App Icon (PNG, 512x512, white mark on ${RIFF_BRAND_COLORS.orange})](${canonicalUrl(RIFF_BRAND_ASSETS.icon512, baseUrl)})`,
    `- [Social Share Card (PNG, 1200x630)](${canonicalUrl(RIFF_BRAND_ASSETS.ogImage, baseUrl)})`,
    `- Brand Palette: Primary Orange ${RIFF_BRAND_COLORS.orange}, Hero Dark Orange ${RIFF_BRAND_COLORS.darkHero}, Canvas ${RIFF_BRAND_COLORS.canvas}`,
  ];

  if (categories.length > 0) {
    lines.push("", "## Active Categories");
    for (const category of categories.slice(0, LLMS_PLATFORM_MAX_CATEGORIES)) {
      const url = canonicalUrl(`/explore/${category.slug}`, baseUrl);
      const desc = sanitizeLine(category.description, 140);
      const countLabel =
        typeof category.productCount === "number" && category.productCount > 0
          ? ` (${category.productCount} products)`
          : "";
      const suffix = desc ? `: ${desc}` : "";
      lines.push(`- [${sanitizeLine(category.name, 80)}](${url})${countLabel}${suffix}`);
    }
  }

  if (stores.length > 0) {
    lines.push("", "## Top Active Storefronts");
    for (const store of stores.slice(0, LLMS_PLATFORM_MAX_STORES)) {
      const storeUrl = storeCanonicalUrl(store.slug, baseUrl);
      const llmsUrl = canonicalUrl(`/${store.slug}/llms.txt`, baseUrl);
      const metaParts: string[] = [];
      if (store.nicheName) metaParts.push(sanitizeLine(store.nicheName, 60));
      if (store.location) metaParts.push(sanitizeLine(store.location, 60));
      metaParts.push(
        `${store.productCount} ${store.productCount === 1 ? "product" : "products"}`,
      );
      const desc = sanitizeLine(store.description, 120);
      const detail = desc ? ` — ${desc}` : "";
      lines.push(
        `- [${sanitizeLine(store.name, 80)}](${storeUrl}) (${metaParts.join(" · ")})${detail} | [Catalog Summary](${llmsUrl})`,
      );
    }
  }

  lines.push("");
  return lines.join("\n");
}

export function buildStoreLlmsTxt({
  store,
  checkoutMethods,
  products,
  baseUrl = SITE_URL,
}: StoreLlmsInput): string {
  const storeName = sanitizeLine(store.name, 100);
  const storeUrl = storeCanonicalUrl(store.slug, baseUrl);
  const bio = sanitizeLine(store.bio, 300);
  const location = sanitizeLine(store.location, 120);
  const address = sanitizeLine(store.address, 180);
  const niche = sanitizeLine(store.nicheName, 80);

  const lines: string[] = [`# ${storeName}`, ""];

  if (bio) {
    lines.push(`> ${bio}`, "");
  }

  lines.push("## Store Details");
  lines.push(`- Storefront: ${storeUrl}`);
  lines.push(`- Platform: ${LEGAL_NAME} (${canonicalUrl("/", baseUrl)})`);
  if (niche) {
    lines.push(`- Category: ${niche}`);
  }
  if (location) {
    lines.push(`- Location: ${location}`);
  }
  if (address && address.toLowerCase() !== location.toLowerCase()) {
    lines.push(`- Address: ${address}`);
  }
  lines.push(`- Currency: ${DEFAULT_CURRENCY}`);
  lines.push(
    `- Checkout Methods: ${
      checkoutMethods.length > 0
        ? checkoutMethods.join(", ")
        : "Storefront inquiry"
    }`,
  );

  const cappedProducts = products.slice(0, LLMS_STORE_MAX_PRODUCTS);
  lines.push("", `## In-Stock Catalog (${cappedProducts.length})`);

  for (const product of cappedProducts) {
    const productUrl = productCanonicalUrl(store.slug, product.slug, baseUrl);
    const effectivePrice = resolveEffectiveProductPrice(
      product.price,
      product.discountPrice,
    );
    const priceText = formatNgnPrice(effectivePrice);
    const categoryText = product.categoryName
      ? ` · ${sanitizeLine(product.categoryName, 60)}`
      : "";
    lines.push(
      `- [${sanitizeLine(product.name, 100)}](${productUrl}) — ${priceText}${categoryText} (In Stock)`,
    );
  }

  lines.push("");
  return lines.join("\n");
}
