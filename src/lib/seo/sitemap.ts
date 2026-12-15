// src/lib/seo/sitemap.ts
//
// Pure sitemap helpers, Google's 50,000-URL cap enforcement, and core platform
// route definitions. Kept free of Prisma/Next runtime imports for unit testing.

import type { MetadataRoute } from "next";
import { canonicalUrl, SITE_URL } from "./config";

/** Google Search Central hard cap per single sitemap file. */
export const SITEMAP_MAX_URLS = 50_000;

export interface CoreSitemapRoute {
  readonly pathname: string;
  readonly changeFrequency: NonNullable<
    MetadataRoute.Sitemap[number]["changeFrequency"]
  >;
  readonly priority: number;
}

export const CORE_PLATFORM_ROUTES: readonly CoreSitemapRoute[] = [
  { pathname: "/", changeFrequency: "daily", priority: 1.0 },
  { pathname: "/explore", changeFrequency: "hourly", priority: 0.9 },
  { pathname: "/pricing", changeFrequency: "weekly", priority: 0.8 },
  { pathname: "/about", changeFrequency: "monthly", priority: 0.6 },
  { pathname: "/terms", changeFrequency: "monthly", priority: 0.3 },
  { pathname: "/privacy", changeFrequency: "monthly", priority: 0.3 },
] as const;

export function buildCoreSitemapEntries(
  baseUrl: string = SITE_URL,
): MetadataRoute.Sitemap {
  return CORE_PLATFORM_ROUTES.map((route) => ({
    url: canonicalUrl(route.pathname, baseUrl),
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));
}

/**
 * Slices a sitemap entry list so it never exceeds Google's 50,000-URL cap.
 */
export function enforceSitemapUrlCap<T>(
  entries: readonly T[],
  maxUrls: number = SITEMAP_MAX_URLS,
): T[] {
  const safeLimit = Math.max(0, Math.floor(maxUrls));
  if (entries.length <= safeLimit) {
    return [...entries];
  }
  return entries.slice(0, safeLimit);
}

/**
 * Computes remaining URL budgets so core routes and storefronts are always
 * prioritized ahead of products within a single 50k sitemap cap.
 */
export function computeRemainingSitemapBudget(
  usedCount: number,
  maxUrls: number = SITEMAP_MAX_URLS,
): number {
  const safeLimit = Math.max(0, Math.floor(maxUrls));
  return Math.max(0, safeLimit - Math.max(0, Math.floor(usedCount)));
}

/**
 * Helper for future `generateSitemaps` sharding once total URLs exceed 50,000.
 */
export function computeSitemapChunkCount(
  totalUrls: number,
  maxUrls: number = SITEMAP_MAX_URLS,
): number {
  const safeLimit = Math.max(1, Math.floor(maxUrls));
  if (totalUrls <= 0) return 1;
  return Math.ceil(totalUrls / safeLimit);
}
