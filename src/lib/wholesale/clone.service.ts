// src/lib/wholesale/clone.service.ts
// Idempotent, chunked catalog clone service.
// Enforces requireAuthStore() (never trusting client-supplied resellerStoreId),
// sliding-window rate limiting, plan limits (Free 5-product snapshot vs GROW/PRO
// unlimited), category mapping via slugifyCategory, unique product slugs, Image URL
// reuse (no R2 re-upload), ProductOption copy, and post-commit cache invalidation.

import { prisma } from "@/src/lib/prisma";
import { checkRateLimit, type RateLimitResult } from "@/src/lib/auth/rate-limit";
import {
  invalidateCategories,
  invalidateProduct,
  type InvalidationSource,
} from "@/src/lib/cache/invalidate";
import { makeUniqueProductSlug } from "@/src/lib/product-slug";
import { slugifyCategory } from "@/src/lib/slugs";
import {
  assertStoreNotSuspended,
  StoreSuspendedError,
} from "@/src/lib/store-suspension";
import {
  computeAllowedCloneCount,
  enforceResellerSyncFlags,
  getWholesaleResellerAccess,
  WHOLESALE_UPGRADE_URL,
  type WholesaleAccessDbClient,
  type WholesaleResellerAccess,
} from "./access";
import {
  computeResellerPrice,
  resolveWholesaleBasePrice,
  validateMarkupConfig,
  type NumericPriceInput,
  type WholesaleMarkupType,
  type WholesaleRoundTo,
} from "./pricing";
import {
  validateCloneEligibility,
  type CloneEligibilityDenialCode,
  type WholesaleLinkStatusValue,
} from "./validation";

export const CLONE_CHUNK_SIZE = 20;
export const CLONE_RATE_LIMIT_MAX = 10;
export const CLONE_RATE_LIMIT_WINDOW_MS = 60_000;

export type CloneServiceErrorCode =
  | "UNAUTHENTICATED"
  | "NO_STORE"
  | "STORE_SUSPENDED"
  | "RATE_LIMITED"
  | "WHOLESALE_CLONING_DISABLED"
  | "WHOLESALER_NOT_FOUND"
  | "NO_ELIGIBLE_PRODUCTS"
  | "FREE_CLONE_LIMIT_REACHED"
  | "INVALID_BASE_PRICE"
  | "INVALID_MARKUP_TYPE"
  | "INVALID_MARKUP_VALUE"
  | "INVALID_ROUND_TO"
  | "PRICE_EXCEEDS_MAX"
  | CloneEligibilityDenialCode;

export interface CloneWholesaleCatalogInput {
  wholesalerStoreId?: string;
  wholesalerStoreSlug?: string;
  wholesaleCode?: string | null;
  productIds?: string[];
  markupType: WholesaleMarkupType;
  markupValue: NumericPriceInput;
  roundTo?: WholesaleRoundTo;
  autoSyncStock?: boolean;
  autoSyncPrice?: boolean;
  refreshExisting?: boolean;
  refreshPrices?: boolean;
  chunkSize?: number;
  invalidationSource?: InvalidationSource;
}

export type CloneWholesaleCatalogResult =
  | {
      success: true;
      linkId: string;
      wholesalerStoreId: string;
      resellerStoreId: string;
      clonedCount: number;
      refreshedCount: number;
      skippedExistingCount: number;
      skippedPlanLimitCount: number;
      createdCategoryCount: number;
      clonedProductIds: string[];
      limitReached: boolean;
      access: WholesaleResellerAccess;
    }
  | {
      success: false;
      error: string;
      code: CloneServiceErrorCode;
      requiresUpgrade?: boolean;
      upgradeUrl?: string;
      retryAfterSeconds?: number;
      access?: WholesaleResellerAccess;
    };

export interface SourceProductForClone {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  price: NumericPriceInput;
  wholesalePrice: NumericPriceInput | null;
  quantity: number;
  availability: boolean;
  extraInfo: string | null;
  allowResellerClone: boolean;
  sourceProductId: string | null;
  adminUnlistedAt: Date | null;
  exploreCategoryId: string | null;
  category: {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    image: string | null;
  } | null;
  images: Array<{
    url: string;
    isThumbnail: boolean;
    order: number;
  }>;
  options: Array<{
    options: string[];
    note: string | null;
  }>;
}

export interface ExistingCloneRecord {
  id: string;
  slug: string;
  sourceProductId: string | null;
  syncStock: boolean;
  syncPrice: boolean;
  markupTypeOverride: WholesaleMarkupType | null;
  markupValueOverride: NumericPriceInput | null;
}

export interface CloneServiceDbClient extends WholesaleAccessDbClient {
  store: WholesaleAccessDbClient["store"] & {
    findFirst(args: {
      where: { id?: string; slug?: string };
      select: {
        id: true;
        slug: true;
        store_name: true;
        isApprovedWholesaler: true;
        isWholesaleSource: true;
        suspendedAt: true;
        maintenanceMode: true;
        wholesaleCode: true;
      };
    }): Promise<{
      id: string;
      slug: string;
      store_name: string;
      isApprovedWholesaler: boolean;
      isWholesaleSource: boolean;
      suspendedAt: Date | null;
      maintenanceMode: boolean;
      wholesaleCode: string | null;
    } | null>;
  };
  wholesaleResellerLink: {
    findUnique(args: {
      where: {
        wholesalerStoreId_resellerStoreId: {
          wholesalerStoreId: string;
          resellerStoreId: string;
        };
      };
      select: { id: true; status: true };
    }): Promise<{ id: string; status: WholesaleLinkStatusValue } | null>;
    upsert(args: {
      where: {
        wholesalerStoreId_resellerStoreId: {
          wholesalerStoreId: string;
          resellerStoreId: string;
        };
      };
      create: {
        wholesalerStoreId: string;
        resellerStoreId: string;
        markupType: WholesaleMarkupType;
        markupValue: number;
        roundTo: number;
        autoSyncStock: boolean;
        autoSyncPrice: boolean;
        status: "ACTIVE";
        lastSyncedAt: Date;
      };
      update: {
        markupType: WholesaleMarkupType;
        markupValue: number;
        roundTo: number;
        autoSyncStock: boolean;
        autoSyncPrice: boolean;
        status: "ACTIVE";
        lastSyncedAt: Date;
      };
      select: { id: true };
    }): Promise<{ id: string }>;
  };
  productCategory: {
    findMany(args: {
      where: { storeId: string };
      select: { id: true; name: true; slug: true };
    }): Promise<Array<{ id: string; name: string; slug: string }>>;
    create(args: {
      data: {
        name: string;
        slug: string;
        description: string | null;
        image: string | null;
        storeId: string;
      };
      select: { id: true; name: true; slug: true };
    }): Promise<{ id: string; name: string; slug: string }>;
  };
  product: WholesaleAccessDbClient["product"] & {
    findMany(args: Record<string, unknown>): Promise<unknown[]>;
    create(args: Record<string, unknown>): Promise<{ id: string; slug: string }>;
    update(args: Record<string, unknown>): Promise<{ id: string; slug: string }>;
  };
  productSlugHistory: {
    findMany(args: {
      where: Record<string, unknown>;
      select: { slug: true };
    }): Promise<Array<{ slug: string }>>;
  };
}

export interface CloneServiceDeps {
  db?: CloneServiceDbClient;
  requireAuthStore?: () => Promise<
    | {
        success: true;
        user: { id: string };
        store: { id: string; slug: string | null };
      }
    | {
        success: false;
        error: string;
        code: "UNAUTHENTICATED" | "FORBIDDEN" | "NO_STORE";
      }
  >;
  assertStoreNotSuspended?: (storeId: string) => Promise<void>;
  checkRateLimit?: (
    bucket: string,
    key: string,
    maxAttempts: number,
    windowMs: number,
  ) => RateLimitResult;
  makeUniqueProductSlug?: (
    db: CloneServiceDbClient,
    storeId: string,
    name: string,
    options?: { reservedInBatch?: Set<string> },
  ) => Promise<string>;
  invalidateProduct?: typeof invalidateProduct;
  invalidateCategories?: typeof invalidateCategories;
}

function clampChunkSize(raw?: number): number {
  if (typeof raw !== "number" || !Number.isFinite(raw)) {
    return CLONE_CHUNK_SIZE;
  }
  return Math.min(20, Math.max(1, Math.floor(raw)));
}

function chunkArray<T>(items: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

function isUniqueConstraintError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  return (error as { code?: unknown }).code === "P2002";
}

function nextUniqueCategorySlug(
  baseSlug: string,
  takenSlugs: Set<string>,
): string {
  if (!takenSlugs.has(baseSlug)) {
    takenSlugs.add(baseSlug);
    return baseSlug;
  }
  let counter = 2;
  while (takenSlugs.has(`${baseSlug}-${counter}`)) {
    counter += 1;
  }
  const candidate = `${baseSlug}-${counter}`;
  takenSlugs.add(candidate);
  return candidate;
}

async function ensureResellerCategories(
  db: CloneServiceDbClient,
  resellerStoreId: string,
  sourceProducts: readonly SourceProductForClone[],
): Promise<{
  categoryIdBySourceCategoryId: Map<string, string>;
  createdCategoryCount: number;
}> {
  const existing = await db.productCategory.findMany({
    where: { storeId: resellerStoreId },
    select: { id: true, name: true, slug: true },
  });

  const bySlug = new Map<string, string>();
  const byLowerName = new Map<string, string>();
  const takenSlugs = new Set<string>();

  for (const cat of existing) {
    const slugKey = cat.slug.trim().toLowerCase();
    const nameKey = cat.name.trim().toLowerCase();
    if (slugKey) {
      bySlug.set(slugKey, cat.id);
      takenSlugs.add(slugKey);
    }
    if (nameKey) {
      byLowerName.set(nameKey, cat.id);
    }
  }

  const categoryIdBySourceCategoryId = new Map<string, string>();
  let createdCategoryCount = 0;

  const ensureCategory = async (cat: {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    image: string | null;
  }): Promise<string> => {
    const existingMapped = categoryIdBySourceCategoryId.get(cat.id);
    if (existingMapped) return existingMapped;

    const cleanName = cat.name.trim() || "Wholesale";
    const nameKey = cleanName.toLowerCase();
    const baseSlug = slugifyCategory(cleanName);

    const matchedId = byLowerName.get(nameKey) ?? bySlug.get(baseSlug);
    if (matchedId) {
      categoryIdBySourceCategoryId.set(cat.id, matchedId);
      return matchedId;
    }

    const uniqueSlug = nextUniqueCategorySlug(baseSlug, takenSlugs);
    try {
      const created = await db.productCategory.create({
        data: {
          name: cleanName,
          slug: uniqueSlug,
          description: cat.description ?? null,
          image: cat.image ?? null,
          storeId: resellerStoreId,
        },
        select: { id: true, name: true, slug: true },
      });
      byLowerName.set(created.name.trim().toLowerCase(), created.id);
      bySlug.set(created.slug.trim().toLowerCase(), created.id);
      categoryIdBySourceCategoryId.set(cat.id, created.id);
      createdCategoryCount += 1;
      return created.id;
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        const refreshed = await db.productCategory.findMany({
          where: { storeId: resellerStoreId },
          select: { id: true, name: true, slug: true },
        });
        for (const r of refreshed) {
          byLowerName.set(r.name.trim().toLowerCase(), r.id);
          bySlug.set(r.slug.trim().toLowerCase(), r.id);
        }
        const retryId = byLowerName.get(nameKey) ?? bySlug.get(baseSlug);
        if (retryId) {
          categoryIdBySourceCategoryId.set(cat.id, retryId);
          return retryId;
        }
      }
      throw error;
    }
  };

  for (const src of sourceProducts) {
    if (src.category) {
      await ensureCategory(src.category);
    } else {
      await ensureCategory({
        id: "__fallback_wholesale__",
        name: "Wholesale",
        slug: "wholesale",
        description: null,
        image: null,
      });
    }
  }

  return { categoryIdBySourceCategoryId, createdCategoryCount };
}

/**
 * Core clone execution scoped to an already-authenticated `resellerStoreId`.
 * Reused by `cloneWholesaleCatalog` and `syncResellerLinkCatalog`.
 */
export async function executeCatalogCloneForReseller(
  resellerStoreId: string,
  input: CloneWholesaleCatalogInput,
  deps: CloneServiceDeps = {},
): Promise<CloneWholesaleCatalogResult> {
  const db = (deps.db ?? (prisma as unknown as CloneServiceDbClient));
  const slugGenerator =
    deps.makeUniqueProductSlug ??
    ((client, sId, name, opts) =>
      makeUniqueProductSlug(
        client as unknown as Parameters<typeof makeUniqueProductSlug>[0],
        sId,
        name,
        opts,
      ));
  const purgeProductCache = deps.invalidateProduct ?? invalidateProduct;
  const purgeCategoryCache = deps.invalidateCategories ?? invalidateCategories;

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

  const lookupId = input.wholesalerStoreId?.trim() || undefined;
  const lookupSlug = input.wholesalerStoreSlug?.trim().toLowerCase() || undefined;
  if (!lookupId && !lookupSlug) {
    return {
      success: false,
      error: "Wholesaler store identifier is required.",
      code: "WHOLESALER_NOT_FOUND",
    };
  }

  const wholesalerStore = await db.store.findFirst({
    where: lookupId ? { id: lookupId } : { slug: lookupSlug },
    select: {
      id: true,
      slug: true,
      store_name: true,
      isApprovedWholesaler: true,
      isWholesaleSource: true,
      suspendedAt: true,
      maintenanceMode: true,
      wholesaleCode: true,
    },
  });

  if (!wholesalerStore) {
    return {
      success: false,
      error: "Wholesaler store not found.",
      code: "WHOLESALER_NOT_FOUND",
    };
  }

  const existingLink = await db.wholesaleResellerLink.findUnique({
    where: {
      wholesalerStoreId_resellerStoreId: {
        wholesalerStoreId: wholesalerStore.id,
        resellerStoreId,
      },
    },
    select: { id: true, status: true },
  });

  const storeEligibility = validateCloneEligibility({
    wholesalerStore,
    resellerStoreId,
    providedWholesaleCode: input.wholesaleCode,
    existingLinkStatus: existingLink?.status ?? null,
  });
  if (!storeEligibility.eligible) {
    return {
      success: false,
      error: storeEligibility.reason,
      code: storeEligibility.code,
    };
  }

  const access = await getWholesaleResellerAccess(resellerStoreId, db);
  const { autoSyncStock: effectiveAutoSyncStock, autoSyncPrice: effectiveAutoSyncPrice } =
    enforceResellerSyncFlags(access, {
      autoSyncStock: input.autoSyncStock ?? true,
      autoSyncPrice: input.autoSyncPrice ?? false,
    });

  const requestedProductIds = Array.isArray(input.productIds)
    ? [...new Set(input.productIds.map((id) => id.trim()).filter(Boolean))]
    : null;

  if (requestedProductIds !== null && requestedProductIds.length === 0) {
    return {
      success: false,
      error: "Select at least one product to import.",
      code: "NO_ELIGIBLE_PRODUCTS",
    };
  }

  const rawSourceProducts = (await db.product.findMany({
    where: {
      storeId: wholesalerStore.id,
      allowResellerClone: true,
      sourceProductId: null,
      adminUnlistedAt: null,
      ...(requestedProductIds ? { id: { in: requestedProductIds } } : {}),
    },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      price: true,
      wholesalePrice: true,
      quantity: true,
      availability: true,
      extraInfo: true,
      allowResellerClone: true,
      sourceProductId: true,
      adminUnlistedAt: true,
      exploreCategoryId: true,
      category: {
        select: {
          id: true,
          name: true,
          slug: true,
          description: true,
          image: true,
        },
      },
      images: {
        orderBy: { order: "asc" },
        select: {
          url: true,
          isThumbnail: true,
          order: true,
        },
      },
      options: {
        select: {
          options: true,
          note: true,
        },
      },
    },
  })) as SourceProductForClone[];

  const eligibleSourceProducts = rawSourceProducts.filter((src) => {
    const check = validateCloneEligibility({
      wholesalerStore,
      resellerStoreId,
      providedWholesaleCode: input.wholesaleCode,
      existingLinkStatus: existingLink?.status ?? null,
      product: {
        id: src.id,
        allowResellerClone: src.allowResellerClone,
        sourceProductId: src.sourceProductId,
        adminUnlistedAt: src.adminUnlistedAt,
      },
    });
    return check.eligible;
  });

  if (eligibleSourceProducts.length === 0) {
    return {
      success: false,
      error: "No eligible wholesale products were found to import.",
      code: "NO_ELIGIBLE_PRODUCTS",
    };
  }

  const existingClones = (await db.product.findMany({
    where: {
      storeId: resellerStoreId,
      sourceProductId: { in: eligibleSourceProducts.map((p) => p.id) },
    },
    select: {
      id: true,
      slug: true,
      sourceProductId: true,
      syncStock: true,
      syncPrice: true,
      markupTypeOverride: true,
      markupValueOverride: true,
    },
  })) as ExistingCloneRecord[];

  const existingBySourceId = new Map<string, ExistingCloneRecord>();
  for (const clone of existingClones) {
    if (clone.sourceProductId) {
      existingBySourceId.set(clone.sourceProductId, clone);
    }
  }

  const newCandidates: SourceProductForClone[] = [];
  const alreadyClonedPairs: Array<{
    source: SourceProductForClone;
    clone: ExistingCloneRecord;
  }> = [];

  for (const src of eligibleSourceProducts) {
    const existingClone = existingBySourceId.get(src.id);
    if (existingClone) {
      alreadyClonedPairs.push({ source: src, clone: existingClone });
    } else {
      newCandidates.push(src);
    }
  }

  const allowedQuota = computeAllowedCloneCount(access, newCandidates.length);
  if (
    access.maxClonedProducts !== null &&
    allowedQuota.allowedNewCount === 0 &&
    newCandidates.length > 0 &&
    !(input.refreshExisting && alreadyClonedPairs.length > 0)
  ) {
    return {
      success: false,
      error: `Free plan allows up to ${access.maxClonedProducts} imported products. Upgrade to Grow or Pro for unlimited wholesale imports.`,
      code: "FREE_CLONE_LIMIT_REACHED",
      requiresUpgrade: true,
      upgradeUrl: WHOLESALE_UPGRADE_URL,
      access,
    };
  }

  const productsToClone = newCandidates.slice(0, allowedQuota.allowedNewCount);
  const skippedPlanLimitCount = newCandidates.length - productsToClone.length;

  const now = new Date();
  const link = await db.wholesaleResellerLink.upsert({
    where: {
      wholesalerStoreId_resellerStoreId: {
        wholesalerStoreId: wholesalerStore.id,
        resellerStoreId,
      },
    },
    create: {
      wholesalerStoreId: wholesalerStore.id,
      resellerStoreId,
      markupType: markupCheck.markupType,
      markupValue: markupCheck.markupValue,
      roundTo: markupCheck.roundTo,
      autoSyncStock: effectiveAutoSyncStock,
      autoSyncPrice: effectiveAutoSyncPrice,
      status: "ACTIVE",
      lastSyncedAt: now,
    },
    update: {
      markupType: markupCheck.markupType,
      markupValue: markupCheck.markupValue,
      roundTo: markupCheck.roundTo,
      autoSyncStock: effectiveAutoSyncStock,
      autoSyncPrice: effectiveAutoSyncPrice,
      status: "ACTIVE",
      lastSyncedAt: now,
    },
    select: { id: true },
  });

  const chunkSize = clampChunkSize(input.chunkSize);
  const touchedSlugs = new Set<string>();
  const clonedProductIds: string[] = [];
  let skippedExistingCount = input.refreshExisting ? 0 : alreadyClonedPairs.length;
  let refreshedCount = 0;
  let createdCategoryCount = 0;

  if (productsToClone.length > 0) {
    const categoryMapResult = await ensureResellerCategories(
      db,
      resellerStoreId,
      productsToClone,
    );
    createdCategoryCount = categoryMapResult.createdCategoryCount;
    const fallbackCategoryId = categoryMapResult.categoryIdBySourceCategoryId.get(
      "__fallback_wholesale__",
    );

    const reservedSlugs = new Set<string>();
    const chunks = chunkArray(productsToClone, chunkSize);

    for (const chunk of chunks) {
      for (const src of chunk) {
        const baseCost = resolveWholesaleBasePrice(src.price, src.wholesalePrice);
        const retailPrice = computeResellerPrice(
          baseCost,
          markupCheck.markupType,
          markupCheck.markupValue,
          markupCheck.roundTo,
        );
        const categoryId =
          (src.category
            ? categoryMapResult.categoryIdBySourceCategoryId.get(src.category.id)
            : undefined) ?? fallbackCategoryId;

        if (!categoryId) {
          throw new Error("Could not resolve reseller category for cloned product.");
        }

        const safeQuantity = Math.max(0, src.quantity);
        const uniqueSlug = await slugGenerator(db, resellerStoreId, src.name, {
          reservedInBatch: reservedSlugs,
        });

        try {
          const created = await db.product.create({
            data: {
              name: src.name,
              slug: uniqueSlug,
              description: src.description,
              price: retailPrice,
              discountPrice: null,
              quantity: safeQuantity,
              availability: src.availability && safeQuantity > 0,
              featured: false,
              hotDeal: false,
              recent: false,
              extraInfo: src.extraInfo,
              exploreCategoryId: src.exploreCategoryId ?? null,
              storeId: resellerStoreId,
              categoryId,
              allowResellerClone: false,
              wholesalePrice: null,
              sourceProductId: src.id,
              sourceStoreId: wholesalerStore.id,
              syncStock: effectiveAutoSyncStock,
              syncPrice: effectiveAutoSyncPrice,
              markupTypeOverride: null,
              markupValueOverride: null,
              lastSyncedAt: now,
              images:
                src.images.length > 0
                  ? {
                      create: src.images.map((img, idx) => ({
                        url: img.url,
                        isThumbnail: img.isThumbnail,
                        order: img.order ?? idx,
                      })),
                    }
                  : undefined,
              options:
                src.options.length > 0
                  ? {
                      create: src.options.map((opt) => ({
                        options: [...opt.options],
                        asTemplate: false,
                        templateName: null,
                        note: opt.note ?? null,
                      })),
                    }
                  : undefined,
            },
            select: { id: true, slug: true },
          });

          clonedProductIds.push(created.id);
          touchedSlugs.add(created.slug);
        } catch (error) {
          // Concurrent duplicate clone guarded by partial unique index (storeId, sourceProductId)
          if (isUniqueConstraintError(error)) {
            skippedExistingCount += 1;
            continue;
          }
          throw error;
        }
      }
    }
  }

  if (input.refreshExisting && alreadyClonedPairs.length > 0) {
    const refreshChunks = chunkArray(alreadyClonedPairs, chunkSize);
    for (const chunk of refreshChunks) {
      for (const { source, clone } of chunk) {
        const safeQuantity = Math.max(0, source.quantity);
        const shouldRefreshPrice =
          Boolean(input.refreshPrices) ||
          (effectiveAutoSyncPrice && clone.syncPrice);

        const updateData: Record<string, unknown> = {
          quantity: safeQuantity,
          availability: source.availability && safeQuantity > 0,
          syncStock: effectiveAutoSyncStock,
          syncPrice: effectiveAutoSyncPrice,
          lastSyncedAt: now,
        };

        if (shouldRefreshPrice) {
          const effType = clone.markupTypeOverride ?? markupCheck.markupType;
          const effVal = clone.markupValueOverride ?? markupCheck.markupValue;
          const baseCost = resolveWholesaleBasePrice(
            source.price,
            source.wholesalePrice,
          );
          updateData.price = computeResellerPrice(
            baseCost,
            effType,
            effVal,
            markupCheck.roundTo,
          );
        }

        const updated = await db.product.update({
          where: { id: clone.id },
          data: updateData,
          select: { id: true, slug: true },
        });
        touchedSlugs.add(updated.slug);
        refreshedCount += 1;
      }
    }
  }

  const invalidationSource = input.invalidationSource ?? "action";
  if (createdCategoryCount > 0) {
    purgeCategoryCache(resellerStoreId, { source: invalidationSource });
  }
  if (touchedSlugs.size > 0) {
    purgeProductCache(resellerStoreId, {
      productSlugs: [...touchedSlugs],
      affectsExplore: true,
      source: invalidationSource,
    });
  }

  const updatedAccess = await getWholesaleResellerAccess(resellerStoreId, db);

  return {
    success: true,
    linkId: link.id,
    wholesalerStoreId: wholesalerStore.id,
    resellerStoreId,
    clonedCount: clonedProductIds.length,
    refreshedCount,
    skippedExistingCount,
    skippedPlanLimitCount,
    createdCategoryCount,
    clonedProductIds,
    limitReached:
      skippedPlanLimitCount > 0 ||
      (updatedAccess.maxClonedProducts !== null &&
        updatedAccess.remainingClonedSlots === 0),
    access: updatedAccess,
  };
}

/**
 * Authenticated, rate-limited entrypoint for cloning a wholesaler's catalog
 * into the caller's own store (`requireAuthStore()` is always authoritative).
 */
export async function cloneWholesaleCatalog(
  input: CloneWholesaleCatalogInput,
  deps: CloneServiceDeps = {},
): Promise<CloneWholesaleCatalogResult> {
  const resolveAuth =
    deps.requireAuthStore ??
    (async () => {
      const { requireAuthStore } = await import("@/src/lib/auth/session");
      return requireAuthStore();
    });
  const auth = await resolveAuth();
  if (!auth.success) {
    return {
      success: false,
      error: auth.error,
      code: auth.code === "NO_STORE" ? "NO_STORE" : "UNAUTHENTICATED",
    };
  }

  const resellerStoreId = auth.store.id;

  const ensureNotSuspended =
    deps.assertStoreNotSuspended ?? assertStoreNotSuspended;
  try {
    await ensureNotSuspended(resellerStoreId);
  } catch (error) {
    if (error instanceof StoreSuspendedError) {
      return {
        success: false,
        error: error.message,
        code: "STORE_SUSPENDED",
      };
    }
    throw error;
  }

  const rateLimiter = deps.checkRateLimit ?? checkRateLimit;
  const rl = rateLimiter(
    "wholesale:clone",
    resellerStoreId,
    CLONE_RATE_LIMIT_MAX,
    CLONE_RATE_LIMIT_WINDOW_MS,
  );
  if (!rl.allowed) {
    return {
      success: false,
      error: "Too many import attempts. Please wait a moment and try again.",
      code: "RATE_LIMITED",
      retryAfterSeconds: rl.retryAfterSeconds,
    };
  }

  return executeCatalogCloneForReseller(resellerStoreId, input, deps);
}
