import { revalidateTag, updateTag } from "next/cache";
import { CACHE_TAGS } from "./tags";

export type InvalidationSource = "action" | "route";

/**
 * Purges one or more cache tags using the appropriate Next.js invalidation API:
 * - `"action"` uses `updateTag(tag)` for immediate read-your-own-writes consistency.
 * - `"route"` uses `revalidateTag(tag, { expire: 0 })` for Route Handlers,
 *   webhooks, and HTTP cron endpoints.
 *
 * When invoked outside an HTTP/Action request context (e.g. an in-process
 * `setInterval` background sweep in `instrumentation.ts`), missing request-store
 * errors are ignored cleanly so background timers never crash.
 */
function purgeTags(
  tags: Iterable<string>,
  source: InvalidationSource = "action",
): void {
  const uniqueTags = new Set<string>();
  for (const tag of tags) {
    if (tag && tag.trim().length > 0) {
      uniqueTags.add(tag);
    }
  }

  for (const tag of uniqueTags) {
    try {
      if (source === "action") {
        updateTag(tag);
      } else {
        revalidateTag(tag, { expire: 0 });
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : "";
      if (
        msg.includes("staticGenerationAsyncStorage") ||
        msg.includes("workAsyncStorage") ||
        msg.includes("requestAsyncStorage") ||
        msg.includes("outside a request")
      ) {
        continue;
      }
      throw error;
    }
  }
}

export function invalidateStoreShell(
  storeId: string,
  slug: string,
  options?: {
    previousSlug?: string | null;
    affectsExplore?: boolean;
    source?: InvalidationSource;
  },
): void {
  const tags: string[] = [
    CACHE_TAGS.storeBySlug(slug),
    CACHE_TAGS.storeConfig(storeId),
  ];
  if (options?.previousSlug && options.previousSlug !== slug) {
    tags.push(CACHE_TAGS.storeBySlug(options.previousSlug));
  }
  if (options?.affectsExplore) {
    tags.push(CACHE_TAGS.exploreFeed());
  }
  purgeTags(tags, options?.source ?? "action");
}

export function invalidateStoreDesign(
  storeId: string,
  options?: { source?: InvalidationSource },
): void {
  purgeTags(
    [CACHE_TAGS.storeConfig(storeId), CACHE_TAGS.storePages(storeId)],
    options?.source ?? "action",
  );
}

export function invalidateProduct(
  storeId: string,
  options?: {
    productSlug?: string | null;
    previousSlug?: string | null;
    productSlugs?: string[];
    affectsExplore?: boolean;
    source?: InvalidationSource;
  },
): void {
  const tags: string[] = [CACHE_TAGS.storeProducts(storeId)];
  if (options?.productSlug) {
    tags.push(CACHE_TAGS.storeProduct(storeId, options.productSlug));
  }
  if (options?.previousSlug) {
    tags.push(CACHE_TAGS.storeProduct(storeId, options.previousSlug));
  }
  if (Array.isArray(options?.productSlugs)) {
    for (const slug of options.productSlugs) {
      if (slug) tags.push(CACHE_TAGS.storeProduct(storeId, slug));
    }
  }
  if (options?.affectsExplore) {
    tags.push(CACHE_TAGS.exploreFeed());
  }
  purgeTags(tags, options?.source ?? "action");
}

export function invalidateCategories(
  storeId: string,
  options?: { source?: InvalidationSource },
): void {
  purgeTags(
    [CACHE_TAGS.storeCategories(storeId), CACHE_TAGS.storeProducts(storeId)],
    options?.source ?? "action",
  );
}

export function invalidateDeliveryAreas(
  storeId: string,
  options?: { source?: InvalidationSource },
): void {
  purgeTags(
    [CACHE_TAGS.storeDeliveryAreas(storeId)],
    options?.source ?? "action",
  );
}

export function invalidateExplore(
  options?: { source?: InvalidationSource },
): void {
  purgeTags([CACHE_TAGS.exploreFeed()], options?.source ?? "action");
}

/** Seller analytics read model (60s cache) — call after any order mutation. */
export function invalidateVendorAnalytics(
  storeId: string,
  options?: { source?: InvalidationSource },
): void {
  purgeTags([CACHE_TAGS.vendorAnalytics(storeId)], options?.source ?? "action");
}

/** Admin platform analytics read model (short-TTL cache). */
export function invalidateAdminAnalytics(
  options?: { source?: InvalidationSource },
): void {
  purgeTags([CACHE_TAGS.adminAnalytics()], options?.source ?? "action");
}

/** Wholesale catalog & reseller state for a specific store (wholesaler or reseller). */
export function invalidateWholesaleStore(
  storeId: string,
  options?: { source?: InvalidationSource },
): void {
  purgeTags([CACHE_TAGS.wholesaleStore(storeId)], options?.source ?? "action");
}

/** Admin wholesale overview & management cache tag. */
export function invalidateAdminWholesale(
  options?: { source?: InvalidationSource },
): void {
  purgeTags([CACHE_TAGS.adminWholesale()], options?.source ?? "action");
}

export function invalidateTemplates(
  options?: { source?: InvalidationSource },
): void {
  purgeTags([CACHE_TAGS.platformTemplates()], options?.source ?? "action");
}

/** PlatformSettings singleton + PlanConfig rows (/admin/settings writes). */
export function invalidatePlatformSettings(
  options?: { source?: InvalidationSource },
): void {
  purgeTags([CACHE_TAGS.platformSettings()], options?.source ?? "action");
}
