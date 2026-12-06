"use server";

import { prisma } from "@/src/lib/prisma";
import { requireAdmin } from "@/src/lib/admin/auth";
import {
  ADMIN_AUDIT_ACTIONS,
  ADMIN_AUDIT_TARGETS,
  logAdminAction,
} from "@/src/lib/admin/audit";
import {
  ADMIN_ANALYTICS_CACHE_TAG,
  isAdminPixelProvider,
  type AdminPixelProvider,
} from "@/src/lib/admin/analytics-shared";
import { isAuthError, type AuthErrorCode } from "@/src/lib/auth/session";
import {
  invalidateAdminAnalytics,
  invalidateStoreShell,
  invalidateVendorAnalytics,
} from "@/src/lib/cache/invalidate";
import { CACHE_TAGS } from "@/src/lib/cache/tags";
import { errorMessage } from "@/src/lib/error-message";

export type AdminAnalyticsActionErrorCode =
  | AuthErrorCode
  | "VALIDATION_ERROR"
  | "NOT_FOUND"
  | "INTERNAL_ERROR";

export interface AdminAnalyticsActionError {
  success: false;
  error: string;
  code: AdminAnalyticsActionErrorCode;
}

export type RefreshAdminAnalyticsResult =
  | {
      success: true;
      tag: string;
      refreshedAt: string;
    }
  | AdminAnalyticsActionError;

export type RefreshStoreAnalyticsCacheResult =
  | {
      success: true;
      storeId: string;
      tag: string;
      refreshedAt: string;
    }
  | AdminAnalyticsActionError;

export type ClearStoreBrokenPixelResult =
  | {
      success: true;
      storeId: string;
      provider: AdminPixelProvider;
      previousValue: string | null;
      clearedAt: string;
    }
  | AdminAnalyticsActionError;

const PIXEL_PROVIDER_COLUMN = {
  meta: "metaPixelId",
  tiktok: "tiktokPixelId",
  ga4: "ga4MeasurementId",
} as const satisfies Record<
  AdminPixelProvider,
  "metaPixelId" | "tiktokPixelId" | "ga4MeasurementId"
>;

function mapActionError(
  error: unknown,
  fallback: string,
): AdminAnalyticsActionError {
  if (isAuthError(error)) {
    return {
      success: false,
      error: error.message,
      code: error.code,
    };
  }
  return {
    success: false,
    error: errorMessage(error, fallback),
    code: "INTERNAL_ERROR",
  };
}

/**
 * Revalidates the platform-wide `admin:analytics` cache tag.
 * Strictly guarded by admin RBAC before invalidating any cache.
 */
export async function refreshAdminAnalyticsAction(): Promise<RefreshAdminAnalyticsResult> {
  try {
    await requireAdmin();
    invalidateAdminAnalytics({ source: "action" });
    return {
      success: true,
      tag: ADMIN_ANALYTICS_CACHE_TAG,
      refreshedAt: new Date().toISOString(),
    };
  } catch (error) {
    return mapActionError(error, "Could not refresh platform analytics cache.");
  }
}

/**
 * Revalidates `analytics:<storeId>` for debugging stale vendor dashboards.
 * Strictly guarded by admin RBAC before touching Prisma or cache tags.
 */
export async function refreshStoreAnalyticsCacheAction(
  storeId: string,
): Promise<RefreshStoreAnalyticsCacheResult> {
  try {
    await requireAdmin();

    const trimmedStoreId = typeof storeId === "string" ? storeId.trim() : "";
    if (!trimmedStoreId) {
      return {
        success: false,
        error: "A valid store ID is required.",
        code: "VALIDATION_ERROR",
      };
    }

    const store = await prisma.store.findUnique({
      where: { id: trimmedStoreId },
      select: { id: true },
    });

    if (!store) {
      return {
        success: false,
        error: "Store not found.",
        code: "NOT_FOUND",
      };
    }

    invalidateVendorAnalytics(store.id, { source: "action" });
    return {
      success: true,
      storeId: store.id,
      tag: CACHE_TAGS.vendorAnalytics(store.id),
      refreshedAt: new Date().toISOString(),
    };
  } catch (error) {
    return mapActionError(error, "Could not refresh store analytics cache.");
  }
}

/**
 * Clears a misconfigured Meta, TikTok, or GA4 pixel ID on a store, invalidates
 * its storefront + analytics caches, and records an append-only admin audit log.
 * Strictly guarded by admin RBAC before touching Prisma.
 */
export async function clearStoreBrokenPixelAction(
  storeId: string,
  provider: AdminPixelProvider,
): Promise<ClearStoreBrokenPixelResult> {
  try {
    const actor = await requireAdmin();

    const trimmedStoreId = typeof storeId === "string" ? storeId.trim() : "";
    if (!trimmedStoreId) {
      return {
        success: false,
        error: "A valid store ID is required.",
        code: "VALIDATION_ERROR",
      };
    }

    if (!isAdminPixelProvider(provider)) {
      return {
        success: false,
        error: "Pixel provider must be 'meta', 'tiktok', or 'ga4'.",
        code: "VALIDATION_ERROR",
      };
    }

    const store = await prisma.store.findUnique({
      where: { id: trimmedStoreId },
      select: {
        id: true,
        store_name: true,
        slug: true,
        metaPixelId: true,
        tiktokPixelId: true,
        ga4MeasurementId: true,
      },
    });

    if (!store) {
      return {
        success: false,
        error: "Store not found.",
        code: "NOT_FOUND",
      };
    }

    const field = PIXEL_PROVIDER_COLUMN[provider];
    const previousValue = store[field] ?? null;

    await prisma.store.update({
      where: { id: store.id },
      data: {
        [field]: null,
      },
      select: { id: true },
    });

    invalidateStoreShell(store.id, store.slug, { source: "action" });
    invalidateVendorAnalytics(store.id, { source: "action" });
    invalidateAdminAnalytics({ source: "action" });

    await logAdminAction({
      actorId: actor.id,
      action: ADMIN_AUDIT_ACTIONS.STORE_PIXEL_CLEARED,
      targetType: ADMIN_AUDIT_TARGETS.STORE,
      targetId: store.id,
      metadata: {
        storeName: store.store_name,
        storeSlug: store.slug,
        provider,
        field,
        previousValue,
        clearedValue: null,
      },
    });

    return {
      success: true,
      storeId: store.id,
      provider,
      previousValue,
      clearedAt: new Date().toISOString(),
    };
  } catch (error) {
    return mapActionError(error, "Could not clear store pixel configuration.");
  }
}
