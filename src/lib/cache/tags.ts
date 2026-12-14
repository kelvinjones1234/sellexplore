// Centralized, strictly typed cache tag registry.
// All cached readers and post-commit invalidators must reference this factory
// so tag strings can never drift across modules.

function normalizeSegment(value: string): string {
  return value.trim().toLowerCase();
}

export const CACHE_TAGS = {
  /** Lightweight slug -> public store shell resolution. */
  storeBySlug: (slug: string) => `store:slug:${normalizeSegment(slug)}`,
  /** Store settings, theme, navigation, and maintenance mode. */
  storeConfig: (storeId: string) => `store:${storeId}:config`,
  /** Live published storefront page layouts. */
  storePages: (storeId: string) => `store:${storeId}:pages`,
  /** Available public products for a store. */
  storeProducts: (storeId: string) => `store:${storeId}:products`,
  /** Single public product detail page by store + product slug. */
  storeProduct: (storeId: string, productSlug: string) =>
    `store:${storeId}:product:${normalizeSegment(productSlug)}`,
  /** Public product categories for a store. */
  storeCategories: (storeId: string) => `store:${storeId}:categories`,
  /** Active delivery areas for a store's public checkout. */
  storeDeliveryAreas: (storeId: string) => `store:${storeId}:delivery-areas`,
  /** Public Explore marketplace listings (featured stores, niches, banners). */
  exploreFeed: () => "explore:feed",
  /** Vendor analytics dashboard payloads (per store, all ranges). */
  vendorAnalytics: (storeId: string) => `analytics:${storeId}`,
  /** Admin platform analytics dashboard payloads. */
  adminAnalytics: () => "admin:analytics",
  /** Wholesale catalog & reseller linkage state for a store. */
  wholesaleStore: (storeId: string) => `wholesale:store:${storeId}`,
  /** Admin wholesale management overview and detail views. */
  adminWholesale: () => "admin:wholesale",
  /** Active registered system storefront templates. */
  platformTemplates: () => "platform:templates",
  /** Global PlatformSettings singleton + PlanConfig rows (/admin/settings). */
  platformSettings: () => "platform-settings",
} as const;
