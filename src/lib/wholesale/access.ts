// src/lib/wholesale/access.ts
// Server-side wholesale & reseller plan gating.
// Reuses the subscription status rules from src/lib/admin/subscriptions-shared.ts
// (matching src/lib/template-access.ts) so expired, canceled, and past-due
// GROW/PRO stores fall back strictly to FREE tier limits.

import { prisma } from "@/src/lib/prisma";
import {
  computeSubscriptionStatus,
  type StorePlanValue,
  type StorePlanStatusValue,
} from "@/src/lib/admin/subscriptions-shared";

export const FREE_MAX_CLONED_PRODUCTS = 5;
export const WHOLESALE_UPGRADE_URL = "/dashboard/subscription";
export const WHOLESALER_NOT_APPROVED_CODE = "WHOLESALER_NOT_APPROVED";
export const WHOLESALER_NOT_APPROVED_ERROR =
  "Your store is not approved as a wholesaler. Contact SellExplore support to request wholesaler approval.";

export const WHOLESALE_LOCKED_FEATURES = [
  "UNLIMITED_CLONED_PRODUCTS",
  "AUTO_SYNC_STOCK",
  "AUTO_SYNC_PRICE",
  "UNLIMITED_MANUAL_PULL",
] as const;

export type WholesaleLockedFeature = (typeof WHOLESALE_LOCKED_FEATURES)[number];

export interface WholesaleStoreSubscriptionInput {
  plan: StorePlanValue;
  planStatus?: string | null;
  planExpiresAt?: Date | string | null;
  isApprovedWholesaler?: boolean | null;
  nowMs?: number;
}

export interface WholesaleResellerAccess {
  planTier: StorePlanValue;
  rawPlan: StorePlanValue;
  isApprovedWholesaler: boolean;
  maxClonedProducts: number | null;
  currentClonedCount: number;
  remainingClonedSlots: number | null;
  canAutoSync: boolean;
  canAutoSyncStock: boolean;
  canAutoSyncPrice: boolean;
  lockedFeatures: WholesaleLockedFeature[];
  canCloneMore: boolean;
  upgradeUrl: string;
}

export interface WholesaleWholesalerAccess {
  planTier: StorePlanValue;
  isApprovedWholesaler: boolean;
  canEnableWholesaleSource: boolean;
  canSetWholesalePrice: boolean;
  canShareCloneLink: boolean;
  canManageResellers: boolean;
  maxResellers: null;
  maxWholesaleProducts: null;
}

export interface WholesaleAccessDbClient {
  store: {
    findUnique(args: {
      where: { id: string };
      select: {
        plan?: true;
        planStatus?: true;
        planExpiresAt?: true;
        isApprovedWholesaler?: true;
      };
    }): Promise<{
      plan?: string;
      planStatus?: string;
      planExpiresAt?: Date | null;
      isApprovedWholesaler?: boolean;
    } | null>;
  };
  product: {
    count(args: {
      where: { storeId: string; sourceProductId: { not: null } };
    }): Promise<number>;
  };
}

export type ApprovedWholesalerCheckResult =
  | { approved: true; storeId: string }
  | {
      approved: false;
      code: "NO_STORE" | typeof WHOLESALER_NOT_APPROVED_CODE;
      status: 404 | 403;
      error: string;
    };

/**
 * Pure check determining whether a store has an active paid reseller plan
 * (GROW or PRO) for unlimited cloned products.
 */
export function isActivePaidWholesalePlan(
  store: WholesaleStoreSubscriptionInput,
): boolean {
  if (store.plan !== "GROW" && store.plan !== "PRO") {
    return false;
  }

  const status = computeSubscriptionStatus({
    plan: store.plan,
    planStatus: (store.planStatus as StorePlanStatusValue) || "ACTIVE",
    planExpiresAt: store.planExpiresAt ?? null,
    nowMs: store.nowMs,
  });

  return (
    status === "active" ||
    status === "expiring_soon" ||
    status === "manual_override"
  );
}

/**
 * Pure check determining whether a store subscription qualifies for automatic
 * wholesale live stock/price sync. Only active, expiring-soon, or
 * manually-overridden PRO plans qualify.
 */
export function hasActiveWholesaleLiveSyncPlan(
  store: WholesaleStoreSubscriptionInput,
): boolean {
  if (store.plan !== "PRO") {
    return false;
  }

  return isActivePaidWholesalePlan(store);
}

/**
 * Computes explicit reseller capabilities and UI gating payload for a store.
 */
export function evaluateWholesaleResellerAccess(params: {
  store: WholesaleStoreSubscriptionInput;
  currentClonedCount: number;
}): WholesaleResellerAccess {
  const safeCount = Math.max(
    0,
    Number.isFinite(params.currentClonedCount)
      ? Math.floor(params.currentClonedCount)
      : 0,
  );
  const rawPlan = params.store.plan;
  const isApprovedWholesaler = params.store.isApprovedWholesaler === true;
  const hasPaidPlan = isActivePaidWholesalePlan(params.store);
  const qualifiesForLiveSync = hasActiveWholesaleLiveSyncPlan(params.store);

  if (hasPaidPlan) {
    return {
      planTier: rawPlan,
      rawPlan,
      isApprovedWholesaler,
      maxClonedProducts: null,
      currentClonedCount: safeCount,
      remainingClonedSlots: null,
      canAutoSync: qualifiesForLiveSync,
      canAutoSyncStock: qualifiesForLiveSync,
      canAutoSyncPrice: qualifiesForLiveSync,
      lockedFeatures: qualifiesForLiveSync
        ? []
        : ["AUTO_SYNC_STOCK", "AUTO_SYNC_PRICE"],
      canCloneMore: true,
      upgradeUrl: WHOLESALE_UPGRADE_URL,
    };
  }

  const remainingClonedSlots = Math.max(0, FREE_MAX_CLONED_PRODUCTS - safeCount);

  return {
    planTier: "FREE",
    rawPlan,
    isApprovedWholesaler,
    maxClonedProducts: FREE_MAX_CLONED_PRODUCTS,
    currentClonedCount: safeCount,
    remainingClonedSlots,
    canAutoSync: false,
    canAutoSyncStock: false,
    canAutoSyncPrice: false,
    lockedFeatures: [...WHOLESALE_LOCKED_FEATURES],
    canCloneMore: safeCount < FREE_MAX_CLONED_PRODUCTS,
    upgradeUrl: WHOLESALE_UPGRADE_URL,
  };
}

/**
 * Approved wholesalers across ALL tiers (including FREE) get unlimited
 * wholesale source toggles, optional wholesale pricing, `/wholesale/[storeSlug]`
 * links, and reseller pause/revoke controls. Unapproved stores are locked out
 * of wholesaler tools until an admin grants approval.
 */
export function evaluateWholesalerAccess(
  store: WholesaleStoreSubscriptionInput,
): WholesaleWholesalerAccess {
  const isApprovedWholesaler = store.isApprovedWholesaler === true;
  return {
    planTier: store.plan,
    isApprovedWholesaler,
    canEnableWholesaleSource: isApprovedWholesaler,
    canSetWholesalePrice: isApprovedWholesaler,
    canShareCloneLink: isApprovedWholesaler,
    canManageResellers: isApprovedWholesaler,
    maxResellers: null,
    maxWholesaleProducts: null,
  };
}

/**
 * Enforces plan-level lock on `autoSyncStock` and `autoSyncPrice`:
 * FREE and GROW (or expired PRO) stores are locked to manual snapshots.
 */
export function enforceResellerSyncFlags(
  access: Pick<WholesaleResellerAccess, "canAutoSync">,
  requested: { autoSyncStock?: boolean; autoSyncPrice?: boolean },
): { autoSyncStock: boolean; autoSyncPrice: boolean; clamped: boolean } {
  const reqStock = Boolean(requested.autoSyncStock);
  const reqPrice = Boolean(requested.autoSyncPrice);

  if (!access.canAutoSync) {
    return {
      autoSyncStock: false,
      autoSyncPrice: false,
      clamped: reqStock || reqPrice,
    };
  }

  return {
    autoSyncStock: reqStock,
    autoSyncPrice: reqPrice,
    clamped: false,
  };
}

/**
 * Computes how many new cloned products a reseller may add in the current batch
 * given their active cloned product count and tier cap.
 */
export function computeAllowedCloneCount(
  access: Pick<WholesaleResellerAccess, "maxClonedProducts" | "currentClonedCount">,
  requestedNewCount: number,
): {
  allowed: boolean;
  allowedNewCount: number;
  remainingSlots: number | null;
  exceededBy: number;
} {
  const safeRequested = Math.max(
    0,
    Number.isFinite(requestedNewCount) ? Math.floor(requestedNewCount) : 0,
  );

  if (access.maxClonedProducts === null) {
    return {
      allowed: true,
      allowedNewCount: safeRequested,
      remainingSlots: null,
      exceededBy: 0,
    };
  }

  const remainingSlots = Math.max(
    0,
    access.maxClonedProducts - access.currentClonedCount,
  );
  const allowedNewCount = Math.min(safeRequested, remainingSlots);
  const exceededBy = Math.max(0, safeRequested - remainingSlots);

  return {
    allowed: exceededBy === 0,
    allowedNewCount,
    remainingSlots,
    exceededBy,
  };
}

/**
 * Queries the database to compute live reseller wholesale access & limits for
 * `storeId`. Counts all cloned products (`sourceProductId IS NOT NULL`) so
 * toggling availability cannot bypass the 5-product Free-tier cap.
 */
export async function getWholesaleResellerAccess(
  storeId: string,
  db: WholesaleAccessDbClient = prisma,
): Promise<WholesaleResellerAccess> {
  const [store, currentClonedCount] = await Promise.all([
    db.store.findUnique({
      where: { id: storeId },
      select: {
        plan: true,
        planStatus: true,
        planExpiresAt: true,
        isApprovedWholesaler: true,
      },
    }),
    db.product.count({
      where: {
        storeId,
        sourceProductId: { not: null },
      },
    }),
  ]);

  if (!store) {
    return evaluateWholesaleResellerAccess({
      store: {
        plan: "FREE",
        planStatus: "ACTIVE",
        planExpiresAt: null,
        isApprovedWholesaler: false,
      },
      currentClonedCount,
    });
  }

  return evaluateWholesaleResellerAccess({
    store: {
      plan: (store.plan ?? "FREE") as StorePlanValue,
      planStatus: store.planStatus,
      planExpiresAt: store.planExpiresAt,
      isApprovedWholesaler: store.isApprovedWholesaler === true,
    },
    currentClonedCount,
  });
}

/**
 * Queries the database to compute wholesaler entitlement for `storeId`.
 */
export async function getWholesaleWholesalerAccess(
  storeId: string,
  db: Pick<WholesaleAccessDbClient, "store"> = prisma,
): Promise<WholesaleWholesalerAccess> {
  const store = await db.store.findUnique({
    where: { id: storeId },
    select: {
      plan: true,
      planStatus: true,
      planExpiresAt: true,
      isApprovedWholesaler: true,
    },
  });

  if (!store) {
    return evaluateWholesalerAccess({
      plan: "FREE",
      planStatus: "ACTIVE",
      planExpiresAt: null,
      isApprovedWholesaler: false,
    });
  }

  return evaluateWholesalerAccess({
    plan: (store.plan ?? "FREE") as StorePlanValue,
    planStatus: store.planStatus,
    planExpiresAt: store.planExpiresAt,
    isApprovedWholesaler: store.isApprovedWholesaler === true,
  });
}

/**
 * Server-side guard verifying that `storeId` is an admin-approved wholesaler
 * before permitting any wholesaler-side mutation.
 */
export async function requireApprovedWholesalerStore(
  storeId: string,
  db: Pick<WholesaleAccessDbClient, "store"> = prisma,
): Promise<ApprovedWholesalerCheckResult> {
  const store = await db.store.findUnique({
    where: { id: storeId },
    select: { isApprovedWholesaler: true },
  });

  if (!store) {
    return {
      approved: false,
      code: "NO_STORE",
      status: 404,
      error: "Store not found.",
    };
  }

  if (store.isApprovedWholesaler !== true) {
    return {
      approved: false,
      code: WHOLESALER_NOT_APPROVED_CODE,
      status: 403,
      error: WHOLESALER_NOT_APPROVED_ERROR,
    };
  }

  return { approved: true, storeId };
}

/**
 * Convenience DB check used by live sync to verify whether a reseller store
 * currently qualifies for automatic stock/price updates.
 */
export async function doesStoreQualifyForWholesaleAutoSync(
  storeId: string,
  db: WholesaleAccessDbClient = prisma,
): Promise<boolean> {
  const store = await db.store.findUnique({
    where: { id: storeId },
    select: {
      plan: true,
      planStatus: true,
      planExpiresAt: true,
    },
  });
  if (!store) return false;
  return hasActiveWholesaleLiveSyncPlan({
    plan: (store.plan ?? "FREE") as StorePlanValue,
    planStatus: store.planStatus,
    planExpiresAt: store.planExpiresAt,
  });
}
