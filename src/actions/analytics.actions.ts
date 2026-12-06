"use server";

import { prisma } from "@/src/lib/prisma";
import { requireAuthStore, type AuthErrorCode } from "@/src/lib/auth/session";
import { checkRateLimit } from "@/src/lib/auth/rate-limit";
import { errorMessage } from "@/src/lib/error-message";
import { hasActiveProTemplatePlan } from "@/src/lib/template-access";
import type { StorePlanValue } from "@/src/lib/admin/subscriptions-shared";
import {
  invalidateStoreShell,
  invalidateVendorAnalytics,
} from "@/src/lib/cache/invalidate";
import {
  validatePixelIds,
  type PixelIdsInput,
  type SanitizedPixelIds,
} from "@/src/lib/analytics/format";

export type UpdateStorePixelsResult =
  | {
      success: true;
      pixels: SanitizedPixelIds;
    }
  | {
      success: false;
      error: string;
      code:
        | AuthErrorCode
        | "PLAN_REQUIRED"
        | "VALIDATION_ERROR"
        | "STORE_SUSPENDED"
        | "INTERNAL_ERROR";
      fieldErrors?: Partial<Record<keyof PixelIdsInput, string>>;
    };

export type RefreshAnalyticsResult =
  | {
      success: true;
      refreshedAt: string;
    }
  | {
      success: false;
      error: string;
      code: AuthErrorCode | "RATE_LIMITED";
      retryAfterSeconds?: number;
    };

/**
 * Updates optional storefront ad pixel IDs (Meta, TikTok, GA4) for the
 * authenticated seller's store. Enforces Grow/Pro plan server-side, applies
 * strict regex validation via `validatePixelIds`, and invalidates storefront +
 * analytics caches.
 */
export async function updateStoreAnalyticsPixelsAction(
  input: PixelIdsInput,
): Promise<UpdateStorePixelsResult> {
  const auth = await requireAuthStore();
  if (!auth.success) {
    return auth;
  }

  try {
    const store = await prisma.store.findUnique({
      where: { id: auth.store.id },
      select: {
        id: true,
        slug: true,
        plan: true,
        planStatus: true,
        planExpiresAt: true,
        suspendedAt: true,
      },
    });

    if (!store) {
      return {
        success: false,
        error: "No store found for this user.",
        code: "NO_STORE",
      };
    }

    if (store.suspendedAt) {
      return {
        success: false,
        error: "Your store is currently suspended.",
        code: "STORE_SUSPENDED",
      };
    }

    const hasPro = hasActiveProTemplatePlan({
      plan: store.plan as StorePlanValue,
      planStatus: store.planStatus,
      planExpiresAt: store.planExpiresAt,
    });

    if (!hasPro) {
      return {
        success: false,
        error: "Tracking pixels require an active Grow or Pro plan.",
        code: "PLAN_REQUIRED",
      };
    }

    const validation = validatePixelIds(input);
    if (!validation.valid) {
      return {
        success: false,
        error: "Please check your pixel ID format.",
        code: "VALIDATION_ERROR",
        fieldErrors: validation.errors,
      };
    }

    const updated = await prisma.store.update({
      where: { id: store.id },
      data: {
        metaPixelId: validation.values.metaPixelId,
        tiktokPixelId: validation.values.tiktokPixelId,
        ga4MeasurementId: validation.values.ga4MeasurementId,
      },
      select: {
        metaPixelId: true,
        tiktokPixelId: true,
        ga4MeasurementId: true,
      },
    });

    invalidateStoreShell(store.id, store.slug, { source: "action" });
    invalidateVendorAnalytics(store.id, { source: "action" });

    return {
      success: true,
      pixels: {
        metaPixelId: updated.metaPixelId ?? null,
        tiktokPixelId: updated.tiktokPixelId ?? null,
        ga4MeasurementId: updated.ga4MeasurementId ?? null,
      },
    };
  } catch (error) {
    return {
      success: false,
      error: errorMessage(error, "Could not update tracking pixels."),
      code: "INTERNAL_ERROR",
    };
  }
}

/**
 * Rate-limited manual refresh action that immediately invalidates
 * `analytics:<storeId>` for the authenticated seller's store.
 */
export async function refreshVendorAnalyticsAction(): Promise<RefreshAnalyticsResult> {
  const auth = await requireAuthStore();
  if (!auth.success) {
    return auth;
  }

  const rate = checkRateLimit("analytics:refresh", auth.store.id, 6, 60_000);
  if (!rate.allowed) {
    return {
      success: false,
      error: "Please wait a few seconds before refreshing again.",
      code: "RATE_LIMITED",
      retryAfterSeconds: rate.retryAfterSeconds,
    };
  } 

  invalidateVendorAnalytics(auth.store.id, { source: "action" });
  return {
    success: true,
    refreshedAt: new Date().toISOString(),
  };
}
