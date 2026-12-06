// src/lib/wholesale/sync.service.ts
// Live stock & optional price sync engine for wholesale-cloned products.
// Pure/DB-injectable so Node unit tests run without Next.js server bindings;
// non-blocking `after()` scheduling lives in `src/lib/wholesale/sync-scheduler.ts`.

import { prisma } from "@/src/lib/prisma";
import {
  invalidateProduct,
  type InvalidationSource,
} from "@/src/lib/cache/invalidate";
import {
  enforceResellerSyncFlags,
  getWholesaleResellerAccess,
  hasActiveWholesaleLiveSyncPlan,
  type WholesaleResellerAccess,
} from "./access";
import {
  executeCatalogCloneForReseller,
  type CloneServiceDbClient,
  type CloneServiceDeps,
} from "./clone.service";
import {
  computeResellerPrice,
  isValidWholesaleRoundTo,
  resolveWholesaleBasePrice,
  validateMarkupConfig,
  type NumericPriceInput,
  type WholesaleMarkupType,
  type WholesaleRoundTo,
} from "./pricing";
import {
  validateCloneEligibility,
  type WholesaleLinkStatusValue,
} from "./validation";

export const SYNC_BATCH_SIZE = 20;

export interface SyncSourceProductRecord {
  id: string;
  storeId: string;
  price: NumericPriceInput;
  wholesalePrice: NumericPriceInput | null;
  quantity: number;
  availability: boolean;
  allowResellerClone: boolean;
  adminUnlistedAt: Date | null;
  store: {
    id: string;
    isApprovedWholesaler: boolean;
    isWholesaleSource: boolean;
    suspendedAt: Date | null;
    maintenanceMode: boolean;
  };
}

export interface SyncCloneRecord {
  id: string;
  storeId: string;
  slug: string;
  price: NumericPriceInput;
  quantity: number;
  availability: boolean;
  sourceProductId: string | null;
  sourceStoreId: string | null;
  syncStock: boolean;
  syncPrice: boolean;
  markupTypeOverride: WholesaleMarkupType | null;
  markupValueOverride: NumericPriceInput | null;
  store: {
    id: string;
    plan: string;
    planStatus: string;
    planExpiresAt: Date | null;
  };
}

export interface SyncLinkRecord {
  id: string;
  wholesalerStoreId: string;
  resellerStoreId: string;
  markupType: WholesaleMarkupType;
  markupValue: NumericPriceInput;
  roundTo: number;
  autoSyncStock: boolean;
  autoSyncPrice: boolean;
  status: WholesaleLinkStatusValue;
}

export interface SyncClonedProductsOptions {
  includePriceSync?: boolean;
  sourceDeleted?: boolean;
  sourceStoreId?: string;
  affectedCloneIds?: readonly string[];
  batchSize?: number;
  invalidationSource?: InvalidationSource;
  db?: SyncServiceDbClient;
  invalidateProduct?: typeof invalidateProduct;
}

export interface SyncSourceResult {
  sourceProductId: string;
  syncedCount: number;
  skippedCount: number;
  affectedStoreIds: string[];
  affectedProductIds: string[];
}

export interface SyncServiceDbClient extends CloneServiceDbClient {
  store: CloneServiceDbClient["store"] & {
    findFirst(args: Record<string, unknown>): Promise<Record<string, unknown> | null>;
  };
  wholesaleResellerLink: CloneServiceDbClient["wholesaleResellerLink"] & {
    findFirst(args: Record<string, unknown>): Promise<Record<string, unknown> | null>;
    findMany(args: Record<string, unknown>): Promise<SyncLinkRecord[]>;
    update(args: Record<string, unknown>): Promise<Record<string, unknown>>;
    updateMany(args: Record<string, unknown>): Promise<{ count: number }>;
  };
  product: CloneServiceDbClient["product"] & {
    findUnique(args: Record<string, unknown>): Promise<Record<string, unknown> | null>;
    updateMany(args: Record<string, unknown>): Promise<{ count: number }>;
  };
}

function clampBatchSize(raw?: number): number {
  if (typeof raw !== "number" || !Number.isFinite(raw)) {
    return SYNC_BATCH_SIZE;
  }
  return Math.min(50, Math.max(1, Math.floor(raw)));
}

function chunkItems<T>(items: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

function numericEquals(a: NumericPriceInput, b: number): boolean {
  const numA = typeof a === "number" ? a : Number(a.toString());
  return Number.isFinite(numA) && Math.abs(numA - b) < 0.0001;
}

export interface ComputeSyncUpdateResult {
  shouldUpdate: boolean;
  data?: {
    quantity?: number;
    availability?: boolean;
    price?: number;
    lastSyncedAt: Date;
  };
  changedFields: Array<"quantity" | "availability" | "price">;
}

/**
 * Pure decision function determining whether a cloned product should be
 * updated for a wholesaler mutation, enforcing link status (`ACTIVE`),
 * GROW/PRO live-sync plan eligibility, `syncStock`/`syncPrice` flags,
 * source-unavailable fallback (`quantity: 0, availability: false`), and
 * markup + per-product override pricing.
 */
export function computeClonedProductSyncUpdate(params: {
  source: SyncSourceProductRecord | null;
  clone: Pick<
    SyncCloneRecord,
    | "price"
    | "quantity"
    | "availability"
    | "syncStock"
    | "syncPrice"
    | "markupTypeOverride"
    | "markupValueOverride"
  >;
  link: SyncLinkRecord | null | undefined;
  resellerStore: {
    plan: "FREE" | "GROW" | "PRO";
    planStatus?: string | null;
    planExpiresAt?: Date | string | null;
  };
  includePriceSync?: boolean;
  now?: Date;
  nowMs?: number;
}): ComputeSyncUpdateResult {
  const { source, clone, link, resellerStore } = params;
  const now = params.now ?? new Date();

  if (!link || link.status !== "ACTIVE") {
    return { shouldUpdate: false, changedFields: [] };
  }

  if (
    !hasActiveWholesaleLiveSyncPlan({
      plan: resellerStore.plan,
      planStatus: resellerStore.planStatus,
      planExpiresAt: resellerStore.planExpiresAt,
      nowMs: params.nowMs,
    })
  ) {
    return { shouldUpdate: false, changedFields: [] };
  }

  const shouldSyncStock = link.autoSyncStock && clone.syncStock;
  const shouldSyncPrice =
    params.includePriceSync !== false && link.autoSyncPrice && clone.syncPrice;

  if (!shouldSyncStock && !shouldSyncPrice) {
    return { shouldUpdate: false, changedFields: [] };
  }

  const sourceUnavailable =
    source === null ||
    source.adminUnlistedAt != null ||
    !source.allowResellerClone ||
    !source.availability ||
    !source.store.isApprovedWholesaler ||
    !source.store.isWholesaleSource ||
    source.store.suspendedAt != null ||
    source.store.maintenanceMode === true;

  const data: {
    quantity?: number;
    availability?: boolean;
    price?: number;
    lastSyncedAt: Date;
  } = { lastSyncedAt: now };
  const changedFields: Array<"quantity" | "availability" | "price"> = [];

  if (shouldSyncStock) {
    const nextQty = sourceUnavailable ? 0 : Math.max(0, source.quantity);
    const nextAvail = sourceUnavailable
      ? false
      : source.availability && nextQty > 0;

    data.quantity = nextQty;
    data.availability = nextAvail;

    if (clone.quantity !== nextQty) {
      changedFields.push("quantity");
    }
    if (clone.availability !== nextAvail) {
      changedFields.push("availability");
    }
  }

  if (shouldSyncPrice && !sourceUnavailable && source !== null) {
    const markupType = clone.markupTypeOverride ?? link.markupType;
    const markupValue = clone.markupValueOverride ?? link.markupValue;
    const roundTo: WholesaleRoundTo = isValidWholesaleRoundTo(link.roundTo)
      ? link.roundTo
      : 0;
    const baseCost = resolveWholesaleBasePrice(
      source.price,
      source.wholesalePrice,
    );
    const nextPrice = computeResellerPrice(
      baseCost,
      markupType,
      markupValue,
      roundTo,
    );

    data.price = nextPrice;
    if (!numericEquals(clone.price, nextPrice)) {
      changedFields.push("price");
    }
  }

  if (
    data.quantity === undefined &&
    data.availability === undefined &&
    data.price === undefined
  ) {
    return { shouldUpdate: false, changedFields: [] };
  }

  return {
    shouldUpdate: true,
    data,
    changedFields,
  };
}

/**
 * Propagates wholesaler stock, availability, or price changes to all eligible
 * active GROW/PRO reseller clones in bounded batches and invalidates their
 * storefront caches. When a source product is archived, unlisted, disallowed,
 * or deleted, cloned copies are marked out-of-stock/unavailable rather than
 * deleted (preserving order history).
 */
export async function syncClonedProductsForSource(
  sourceProductId: string,
  options: SyncClonedProductsOptions = {},
): Promise<SyncSourceResult> {
  const db =
    options.db ?? (prisma as unknown as SyncServiceDbClient);
  const purgeProductCache = options.invalidateProduct ?? invalidateProduct;
  const invSource = options.invalidationSource ?? "route";
  const batchSize = clampBatchSize(options.batchSize);

  const cleanSourceId = sourceProductId?.trim();
  if (!cleanSourceId && !options.affectedCloneIds?.length) {
    return {
      sourceProductId: sourceProductId ?? "",
      syncedCount: 0,
      skippedCount: 0,
      affectedStoreIds: [],
      affectedProductIds: [],
    };
  }

  const isDeletedMode =
    Boolean(options.sourceDeleted) &&
    Boolean(options.affectedCloneIds?.length) &&
    Boolean(options.sourceStoreId);

  const source = isDeletedMode
    ? null
    : ((await db.product.findUnique({
        where: { id: cleanSourceId },
        select: {
          id: true,
          storeId: true,
          price: true,
          wholesalePrice: true,
          quantity: true,
          availability: true,
          allowResellerClone: true,
          adminUnlistedAt: true,
          store: {
            select: {
              id: true,
              isApprovedWholesaler: true,
              isWholesaleSource: true,
              suspendedAt: true,
              maintenanceMode: true,
            },
          },
        },
      })) as SyncSourceProductRecord | null);

  const resolvedWholesalerStoreId =
    options.sourceStoreId ?? source?.storeId ?? null;

  const cloneWhere = isDeletedMode
    ? { id: { in: [...options.affectedCloneIds!] } }
    : { sourceProductId: cleanSourceId };

  const clones = (await db.product.findMany({
    where: cloneWhere,
    select: {
      id: true,
      storeId: true,
      slug: true,
      price: true,
      quantity: true,
      availability: true,
      sourceProductId: true,
      sourceStoreId: true,
      syncStock: true,
      syncPrice: true,
      markupTypeOverride: true,
      markupValueOverride: true,
      store: {
        select: {
          id: true,
          plan: true,
          planStatus: true,
          planExpiresAt: true,
        },
      },
    },
  })) as SyncCloneRecord[];

  if (clones.length === 0) {
    return {
      sourceProductId: cleanSourceId,
      syncedCount: 0,
      skippedCount: 0,
      affectedStoreIds: [],
      affectedProductIds: [],
    };
  }

  const resellerStoreIds = [...new Set(clones.map((c) => c.storeId))];
  const sourceStoreFilterIds = [
    ...new Set(
      [
        resolvedWholesalerStoreId,
        ...clones.map((c) => c.sourceStoreId),
      ].filter((id): id is string => Boolean(id)),
    ),
  ];

  const links = await db.wholesaleResellerLink.findMany({
    where: {
      resellerStoreId: { in: resellerStoreIds },
      ...(sourceStoreFilterIds.length > 0
        ? { wholesalerStoreId: { in: sourceStoreFilterIds } }
        : {}),
    },
    select: {
      id: true,
      wholesalerStoreId: true,
      resellerStoreId: true,
      markupType: true,
      markupValue: true,
      roundTo: true,
      autoSyncStock: true,
      autoSyncPrice: true,
      status: true,
    },
  });

  const linkByPair = new Map<string, SyncLinkRecord>();
  for (const link of links) {
    linkByPair.set(`${link.wholesalerStoreId}:${link.resellerStoreId}`, link);
  }

  const now = new Date();
  const pendingUpdates: Array<{
    clone: SyncCloneRecord;
    link: SyncLinkRecord;
    data: {
      quantity?: number;
      availability?: boolean;
      price?: number;
      lastSyncedAt: Date;
    };
  }> = [];

  let skippedCount = 0;

  for (const clone of clones) {
    const wholesalerId = clone.sourceStoreId ?? resolvedWholesalerStoreId;
    const link = wholesalerId
      ? linkByPair.get(`${wholesalerId}:${clone.storeId}`)
      : undefined;

    const decision = computeClonedProductSyncUpdate({
      source,
      clone,
      link,
      resellerStore: {
        plan: clone.store.plan as "FREE" | "GROW" | "PRO",
        planStatus: clone.store.planStatus,
        planExpiresAt: clone.store.planExpiresAt,
      },
      includePriceSync: options.includePriceSync,
      now,
    });

    if (!decision.shouldUpdate || !decision.data || !link) {
      skippedCount += 1;
      continue;
    }

    pendingUpdates.push({ clone, link, data: decision.data });
  }

  const touchedSlugsByStore = new Map<string, Set<string>>();
  const touchedLinkIds = new Set<string>();
  const affectedProductIds: string[] = [];

  for (const batch of chunkItems(pendingUpdates, batchSize)) {
    for (const item of batch) {
      await db.product.updateMany({
        where: { id: item.clone.id, storeId: item.clone.storeId },
        data: item.data,
      });

      affectedProductIds.push(item.clone.id);
      touchedLinkIds.add(item.link.id);

      let slugSet = touchedSlugsByStore.get(item.clone.storeId);
      if (!slugSet) {
        slugSet = new Set<string>();
        touchedSlugsByStore.set(item.clone.storeId, slugSet);
      }
      if (item.clone.slug) {
        slugSet.add(item.clone.slug);
      }
    }
  }

  if (touchedLinkIds.size > 0) {
    for (const linkBatch of chunkItems([...touchedLinkIds], batchSize)) {
      await db.wholesaleResellerLink.updateMany({
        where: { id: { in: linkBatch } },
        data: { lastSyncedAt: now },
      });
    }
  }

  const affectedStoreIds = [...touchedSlugsByStore.keys()];
  for (const storeBatch of chunkItems(affectedStoreIds, batchSize)) {
    for (const storeId of storeBatch) {
      const slugs = touchedSlugsByStore.get(storeId);
      purgeProductCache(storeId, {
        productSlugs: slugs ? [...slugs] : [],
        affectsExplore: true,
        source: invSource,
      });
    }
  }

  return {
    sourceProductId: cleanSourceId,
    syncedCount: affectedProductIds.length,
    skippedCount,
    affectedStoreIds,
    affectedProductIds,
  };
}

/**
 * Syncs multiple source products in sequence using bounded batching.
 */
export async function syncClonedProductsForSources(
  sourceProductIds: readonly string[],
  options: SyncClonedProductsOptions = {},
): Promise<{
  totalSyncedCount: number;
  affectedStoreIds: string[];
  results: SyncSourceResult[];
}> {
  const uniqueIds = [
    ...new Set(sourceProductIds.map((id) => id.trim()).filter(Boolean)),
  ];
  const results: SyncSourceResult[] = [];
  const storeSet = new Set<string>();
  let totalSyncedCount = 0;

  for (const id of uniqueIds) {
    const res = await syncClonedProductsForSource(id, options);
    results.push(res);
    totalSyncedCount += res.syncedCount;
    for (const storeId of res.affectedStoreIds) {
      storeSet.add(storeId);
    }
  }

  return {
    totalSyncedCount,
    affectedStoreIds: [...storeSet],
    results,
  };
}

/**
 * Checks if `storeId` is a wholesale source store; if so, syncs stock changes
 * for any ordered source products to active GROW/PRO reseller clones.
 */
export async function syncWholesaleOrderStockChange(
  storeId: string,
  productIds: readonly string[],
  options: SyncClonedProductsOptions = {},
): Promise<{ skippedNotWholesale: boolean; totalSyncedCount: number }> {
  const db = options.db ?? (prisma as unknown as SyncServiceDbClient);
  const uniqueProductIds = [
    ...new Set(productIds.map((id) => id.trim()).filter(Boolean)),
  ];
  if (!storeId || uniqueProductIds.length === 0) {
    return { skippedNotWholesale: true, totalSyncedCount: 0 };
  }

  const store = (await db.store.findFirst({
    where: { id: storeId },
    select: { id: true, isApprovedWholesaler: true, isWholesaleSource: true },
  })) as {
    id: string;
    isApprovedWholesaler: boolean;
    isWholesaleSource: boolean;
  } | null;

  if (!store?.isApprovedWholesaler || !store?.isWholesaleSource) {
    return { skippedNotWholesale: true, totalSyncedCount: 0 };
  }

  const summary = await syncClonedProductsForSources(uniqueProductIds, {
    ...options,
    includePriceSync: false,
    invalidationSource: options.invalidationSource ?? "route",
    db,
  });

  return {
    skippedNotWholesale: false,
    totalSyncedCount: summary.totalSyncedCount,
  };
}

/**
 * Syncs all cloned copies sourced from `wholesalerStoreId` (e.g. when the
 * wholesaler toggles `isWholesaleSource` on or off).
 */
export async function syncAllSourceProductsForWholesaler(
  wholesalerStoreId: string,
  options: SyncClonedProductsOptions = {},
): Promise<{ totalSyncedCount: number; sourceProductCount: number }> {
  const db = options.db ?? (prisma as unknown as SyncServiceDbClient);
  const clones = (await db.product.findMany({
    where: {
      sourceStoreId: wholesalerStoreId,
      sourceProductId: { not: null },
    },
    select: { sourceProductId: true },
  })) as Array<{ sourceProductId: string | null }>;

  const sourceIds = [
    ...new Set(
      clones
        .map((c) => c.sourceProductId)
        .filter((id): id is string => Boolean(id)),
    ),
  ];

  if (sourceIds.length === 0) {
    return { totalSyncedCount: 0, sourceProductCount: 0 };
  }

  const summary = await syncClonedProductsForSources(sourceIds, {
    ...options,
    db,
  });

  return {
    totalSyncedCount: summary.totalSyncedCount,
    sourceProductCount: sourceIds.length,
  };
}

export type SyncResellerLinkResult =
  | {
      success: true;
      linkId: string;
      syncedExistingCount: number;
      pulledNewCount: number;
      markedUnavailableCount: number;
      skippedPlanLimitCount: number;
      limitReached: boolean;
      access: WholesaleResellerAccess;
    }
  | {
      success: false;
      error: string;
      code: string;
      requiresUpgrade?: boolean;
      upgradeUrl?: string;
    };

/**
 * Powers the reseller's manual 1-tap "Sync Now & Pull New Products" action:
 * 1. Refreshes stock/availability (and prices when enabled) on existing cloned
 *    items from this supplier (marking deleted/unlisted/disallowed sources OOS).
 * 2. Pulls any newly added eligible wholesaler products (capped at 5 total
 *    for FREE stores, unlimited for GROW/PRO).
 */
export async function syncResellerLinkCatalog(
  resellerStoreId: string,
  linkId: string,
  options: {
    invalidationSource?: InvalidationSource;
    db?: SyncServiceDbClient;
    cloneDeps?: CloneServiceDeps;
    invalidateProduct?: typeof invalidateProduct;
  } = {},
): Promise<SyncResellerLinkResult> {
  const db = options.db ?? (prisma as unknown as SyncServiceDbClient);
  const purgeProductCache = options.invalidateProduct ?? invalidateProduct;
  const invSource = options.invalidationSource ?? "action";

  const link = (await db.wholesaleResellerLink.findFirst({
    where: { id: linkId, resellerStoreId },
    select: {
      id: true,
      wholesalerStoreId: true,
      resellerStoreId: true,
      markupType: true,
      markupValue: true,
      roundTo: true,
      autoSyncStock: true,
      autoSyncPrice: true,
      status: true,
      wholesalerStore: {
        select: {
          id: true,
          slug: true,
          isApprovedWholesaler: true,
          isWholesaleSource: true,
          suspendedAt: true,
          maintenanceMode: true,
          wholesaleCode: true,
        },
      },
    },
  })) as
    | (SyncLinkRecord & {
        wholesalerStore: {
          id: string;
          slug: string;
          isApprovedWholesaler: boolean;
          isWholesaleSource: boolean;
          suspendedAt: Date | null;
          maintenanceMode: boolean;
          wholesaleCode: string | null;
        };
      })
    | null;

  if (!link) {
    return {
      success: false,
      error: "Wholesale connection not found.",
      code: "LINK_NOT_FOUND",
    };
  }

  const eligibility = validateCloneEligibility({
    wholesalerStore: link.wholesalerStore,
    resellerStoreId,
    providedWholesaleCode: link.wholesalerStore.wholesaleCode,
    existingLinkStatus: link.status,
  });
  if (!eligibility.eligible) {
    return {
      success: false,
      error: eligibility.reason,
      code: eligibility.code,
    };
  }

  const preAccess = await getWholesaleResellerAccess(resellerStoreId, db);
  const effectiveSyncFlags = enforceResellerSyncFlags(preAccess, {
    autoSyncStock: link.autoSyncStock,
    autoSyncPrice: link.autoSyncPrice,
  });

  const existingClones = (await db.product.findMany({
    where: {
      storeId: resellerStoreId,
      sourceStoreId: link.wholesalerStoreId,
    },
    select: {
      id: true,
      slug: true,
      price: true,
      quantity: true,
      availability: true,
      syncStock: true,
      syncPrice: true,
      markupTypeOverride: true,
      markupValueOverride: true,
      sourceProduct: {
        select: {
          id: true,
          price: true,
          wholesalePrice: true,
          quantity: true,
          availability: true,
          allowResellerClone: true,
          adminUnlistedAt: true,
        },
      },
    },
  })) as Array<{
    id: string;
    slug: string;
    price: NumericPriceInput;
    quantity: number;
    availability: boolean;
    syncStock: boolean;
    syncPrice: boolean;
    markupTypeOverride: WholesaleMarkupType | null;
    markupValueOverride: NumericPriceInput | null;
    sourceProduct: {
      id: string;
      price: NumericPriceInput;
      wholesalePrice: NumericPriceInput | null;
      quantity: number;
      availability: boolean;
      allowResellerClone: boolean;
      adminUnlistedAt: Date | null;
    } | null;
  }>;

  const now = new Date();
  const roundTo: WholesaleRoundTo = isValidWholesaleRoundTo(link.roundTo)
    ? link.roundTo
    : 0;
  const touchedSlugs = new Set<string>();
  let syncedExistingCount = 0;
  let markedUnavailableCount = 0;

  for (const batch of chunkItems(existingClones, SYNC_BATCH_SIZE)) {
    for (const clone of batch) {
      const src = clone.sourceProduct;
      const unavailable =
        !src ||
        src.adminUnlistedAt != null ||
        !src.allowResellerClone ||
        !src.availability;

      const nextQty = unavailable ? 0 : Math.max(0, src.quantity);
      const nextAvail = unavailable ? false : src.availability && nextQty > 0;
      const data: Record<string, unknown> = {
        quantity: nextQty,
        availability: nextAvail,
        lastSyncedAt: now,
      };

      if (!unavailable && src && effectiveSyncFlags.autoSyncPrice && clone.syncPrice) {
        const effType = clone.markupTypeOverride ?? link.markupType;
        const effVal = clone.markupValueOverride ?? link.markupValue;
        const baseCost = resolveWholesaleBasePrice(src.price, src.wholesalePrice);
        data.price = computeResellerPrice(baseCost, effType, effVal, roundTo);
      }

      await db.product.updateMany({
        where: { id: clone.id, storeId: resellerStoreId },
        data,
      });

      touchedSlugs.add(clone.slug);
      syncedExistingCount += 1;
      if (unavailable) {
        markedUnavailableCount += 1;
      }
    }
  }

  let pulledNewCount = 0;
  let skippedPlanLimitCount = 0;
  let limitReached = false;

  const cloneOutcome = await executeCatalogCloneForReseller(
    resellerStoreId,
    {
      wholesalerStoreId: link.wholesalerStoreId,
      wholesaleCode: link.wholesalerStore.wholesaleCode,
      markupType: link.markupType,
      markupValue: link.markupValue,
      roundTo,
      autoSyncStock: effectiveSyncFlags.autoSyncStock,
      autoSyncPrice: effectiveSyncFlags.autoSyncPrice,
      refreshExisting: false,
      invalidationSource: invSource,
    },
    {
      db,
      invalidateProduct: purgeProductCache,
      ...options.cloneDeps,
    },
  );

  if (cloneOutcome.success) {
    pulledNewCount = cloneOutcome.clonedCount;
    skippedPlanLimitCount = cloneOutcome.skippedPlanLimitCount;
    limitReached = cloneOutcome.limitReached;
  } else if (cloneOutcome.code === "FREE_CLONE_LIMIT_REACHED") {
    limitReached = true;
  } else if (cloneOutcome.code !== "NO_ELIGIBLE_PRODUCTS") {
    return {
      success: false,
      error: cloneOutcome.error,
      code: cloneOutcome.code,
      requiresUpgrade: cloneOutcome.requiresUpgrade,
      upgradeUrl: cloneOutcome.upgradeUrl,
    };
  }

  await db.wholesaleResellerLink.updateMany({
    where: { id: link.id, resellerStoreId },
    data: {
      lastSyncedAt: now,
      ...(effectiveSyncFlags.clamped
        ? { autoSyncStock: false, autoSyncPrice: false }
        : {}),
    },
  });

  if (touchedSlugs.size > 0) {
    purgeProductCache(resellerStoreId, {
      productSlugs: [...touchedSlugs],
      affectsExplore: true,
      source: invSource,
    });
  }

  const access = await getWholesaleResellerAccess(resellerStoreId, db);

  return {
    success: true,
    linkId: link.id,
    syncedExistingCount,
    pulledNewCount,
    markedUnavailableCount,
    skippedPlanLimitCount,
    limitReached:
      limitReached ||
      (access.maxClonedProducts !== null && access.remainingClonedSlots === 0),
    access,
  };
}

export interface RecalculateLinkPricesInput {
  markupType: WholesaleMarkupType;
  markupValue: NumericPriceInput;
  roundTo?: WholesaleRoundTo;
  autoSyncStock?: boolean;
  autoSyncPrice?: boolean;
  overridePerProductOverrides?: boolean;
}

export type RecalculateLinkPricesResult =
  | {
      success: true;
      linkId: string;
      updatedCount: number;
      skippedCount: number;
      markupType: WholesaleMarkupType;
      markupValue: number;
      roundTo: WholesaleRoundTo;
      autoSyncStock: boolean;
      autoSyncPrice: boolean;
      access: WholesaleResellerAccess;
    }
  | {
      success: false;
      error: string;
      code: string;
    };

/**
 * Updates a reseller link's markup/rounding/sync preferences and recalculates
 * retail prices on existing cloned products from that supplier in bounded
 * batches (respecting per-product markup overrides unless explicitly forced).
 */
export async function recalculateResellerLinkPrices(
  resellerStoreId: string,
  linkId: string,
  input: RecalculateLinkPricesInput,
  options: {
    invalidationSource?: InvalidationSource;
    db?: SyncServiceDbClient;
    invalidateProduct?: typeof invalidateProduct;
  } = {},
): Promise<RecalculateLinkPricesResult> {
  const db = options.db ?? (prisma as unknown as SyncServiceDbClient);
  const purgeProductCache = options.invalidateProduct ?? invalidateProduct;
  const invSource = options.invalidationSource ?? "action";

  const markupCheck = validateMarkupConfig({
    markupType: input.markupType,
    markupValue: input.markupValue,
    roundTo: input.roundTo ?? 0,
  });
  if (!markupCheck.valid) {
    return {
      success: false,
      error: markupCheck.reason,
      code: markupCheck.code,
    };
  }

  const link = (await db.wholesaleResellerLink.findFirst({
    where: { id: linkId, resellerStoreId },
    select: {
      id: true,
      wholesalerStoreId: true,
      resellerStoreId: true,
      autoSyncStock: true,
      autoSyncPrice: true,
      status: true,
    },
  })) as {
    id: string;
    wholesalerStoreId: string;
    resellerStoreId: string;
    autoSyncStock: boolean;
    autoSyncPrice: boolean;
    status: WholesaleLinkStatusValue;
  } | null;

  if (!link) {
    return {
      success: false,
      error: "Wholesale connection not found.",
      code: "LINK_NOT_FOUND",
    };
  }

  const access = await getWholesaleResellerAccess(resellerStoreId, db);
  const syncFlags = enforceResellerSyncFlags(access, {
    autoSyncStock: input.autoSyncStock ?? link.autoSyncStock,
    autoSyncPrice: input.autoSyncPrice ?? link.autoSyncPrice,
  });

  const now = new Date();
  await db.wholesaleResellerLink.updateMany({
    where: { id: link.id, resellerStoreId },
    data: {
      markupType: markupCheck.markupType,
      markupValue: markupCheck.markupValue,
      roundTo: markupCheck.roundTo,
      autoSyncStock: syncFlags.autoSyncStock,
      autoSyncPrice: syncFlags.autoSyncPrice,
      lastSyncedAt: now,
    },
  });

  const clones = (await db.product.findMany({
    where: {
      storeId: resellerStoreId,
      sourceStoreId: link.wholesalerStoreId,
    },
    select: {
      id: true,
      slug: true,
      markupTypeOverride: true,
      markupValueOverride: true,
      sourceProduct: {
        select: {
          id: true,
          price: true,
          wholesalePrice: true,
        },
      },
    },
  })) as Array<{
    id: string;
    slug: string;
    markupTypeOverride: WholesaleMarkupType | null;
    markupValueOverride: NumericPriceInput | null;
    sourceProduct: {
      id: string;
      price: NumericPriceInput;
      wholesalePrice: NumericPriceInput | null;
    } | null;
  }>;

  let updatedCount = 0;
  let skippedCount = 0;
  const touchedSlugs = new Set<string>();

  for (const batch of chunkItems(clones, SYNC_BATCH_SIZE)) {
    for (const clone of batch) {
      if (!clone.sourceProduct) {
        await db.product.updateMany({
          where: { id: clone.id, storeId: resellerStoreId },
          data: {
            syncStock: syncFlags.autoSyncStock,
            syncPrice: syncFlags.autoSyncPrice,
          },
        });
        skippedCount += 1;
        continue;
      }

      const useOverride = !input.overridePerProductOverrides;
      const effectiveType =
        useOverride && clone.markupTypeOverride
          ? clone.markupTypeOverride
          : markupCheck.markupType;
      const effectiveValue =
        useOverride && clone.markupValueOverride != null
          ? clone.markupValueOverride
          : markupCheck.markupValue;

      const baseCost = resolveWholesaleBasePrice(
        clone.sourceProduct.price,
        clone.sourceProduct.wholesalePrice,
      );
      const nextPrice = computeResellerPrice(
        baseCost,
        effectiveType,
        effectiveValue,
        markupCheck.roundTo,
      );

      await db.product.updateMany({
        where: { id: clone.id, storeId: resellerStoreId },
        data: {
          price: nextPrice,
          syncStock: syncFlags.autoSyncStock,
          syncPrice: syncFlags.autoSyncPrice,
          ...(input.overridePerProductOverrides
            ? { markupTypeOverride: null, markupValueOverride: null }
            : {}),
          lastSyncedAt: now,
        },
      });

      touchedSlugs.add(clone.slug);
      updatedCount += 1;
    }
  }

  if (touchedSlugs.size > 0) {
    purgeProductCache(resellerStoreId, {
      productSlugs: [...touchedSlugs],
      affectsExplore: true,
      source: invSource,
    });
  }

  return {
    success: true,
    linkId: link.id,
    updatedCount,
    skippedCount,
    markupType: markupCheck.markupType,
    markupValue: markupCheck.markupValue,
    roundTo: markupCheck.roundTo,
    autoSyncStock: syncFlags.autoSyncStock,
    autoSyncPrice: syncFlags.autoSyncPrice,
    access,
  };
}
