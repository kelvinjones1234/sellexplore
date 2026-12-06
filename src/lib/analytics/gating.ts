// Pure server-side plan gating for vendor analytics. Mirrors
// `hasActiveProTemplatePlan` in src/lib/template-access.ts: only active,
// expiring-soon, or manually-overridden GROW/PRO subscriptions unlock Pro
// analytics. Locked modules are stripped from the payload entirely (never
// merely hidden client-side) and reported via `lockedFeatures`.

import { deriveNextBestActions } from "./insights";
import {
  PRO_ANALYTICS_FEATURES,
  type AnalyticsFeatureKey,
  type AnalyticsRangePreset,
  type VendorAnalyticsPayload,
} from "./shared";

export const FREE_RANGE_PRESETS: readonly AnalyticsRangePreset[] = [
  "today",
  "7d",
];

export const FREE_TOP_PRODUCTS_LIMIT = 5;
export const FREE_RECOVERY_PREVIEW_LIMIT = 3;

export function isRangeAllowedForPlan(
  preset: AnalyticsRangePreset,
  hasProAnalytics: boolean,
): boolean {
  return hasProAnalytics || FREE_RANGE_PRESETS.includes(preset);
}

/** Free stores asking for 30d/90d/custom fall back to 7d. */
export function clampRangeForPlan(
  preset: AnalyticsRangePreset,
  hasProAnalytics: boolean,
): { effective: AnalyticsRangePreset; locked: boolean } {
  if (isRangeAllowedForPlan(preset, hasProAnalytics)) {
    return { effective: preset, locked: false };
  }
  return { effective: "7d", locked: true };
}

export function getLockedFeatures(
  hasProAnalytics: boolean,
): AnalyticsFeatureKey[] {
  return hasProAnalytics ? [] : [...PRO_ANALYTICS_FEATURES];
}

export function canUseAnalyticsFeature(
  feature: AnalyticsFeatureKey,
  hasProAnalytics: boolean,
): boolean {
  return hasProAnalytics || !PRO_ANALYTICS_FEATURES.includes(feature);
}

/**
 * Removes every Pro-only module from a fully computed payload. Applied as the
 * final step on the server so Free responses can never leak locked data.
 */
export function applyPlanGating(
  payload: VendorAnalyticsPayload,
  hasProAnalytics: boolean,
): VendorAnalyticsPayload {
  if (hasProAnalytics) {
    const unlocked: VendorAnalyticsPayload = {
      ...payload,
      lockedFeatures: [],
    };
    return {
      ...unlocked,
      nextBestActions: deriveNextBestActions(unlocked),
    };
  }

  const stripPrevious = <T extends { previous: number | null; changePercent: number | null }>(
    kpi: T,
  ): T => ({ ...kpi, previous: null, changePercent: null });

  const topItems = [...payload.products.items]
    .sort((a, b) => b.revenue - a.revenue || b.views - a.views)
    .slice(0, FREE_TOP_PRODUCTS_LIMIT)
    .map((item) => ({ ...item, opportunityFlag: null }));

  const recoveryPreview = payload.recovery
    ? {
        orders: payload.recovery.orders.slice(0, FREE_RECOVERY_PREVIEW_LIMIT),
        totalUnpaidAmount: payload.recovery.totalUnpaidAmount,
        count: payload.recovery.count,
        truncatedForFreeTier:
          payload.recovery.count > FREE_RECOVERY_PREVIEW_LIMIT,
      }
    : null;

  const gated: VendorAnalyticsPayload = {
    ...payload,
    lockedFeatures: getLockedFeatures(false),
    kpis: {
      totalSales: stripPrevious(payload.kpis.totalSales),
      netSales: stripPrevious(payload.kpis.netSales),
      paidRevenue: stripPrevious(payload.kpis.paidRevenue),
      pendingRevenue: stripPrevious(payload.kpis.pendingRevenue),
      orders: stripPrevious(payload.kpis.orders),
      sessions: stripPrevious(payload.kpis.sessions),
      uniqueVisitors: stripPrevious(payload.kpis.uniqueVisitors),
      whatsappClicks: stripPrevious(payload.kpis.whatsappClicks),
      orderConversionRate: stripPrevious(payload.kpis.orderConversionRate),
      whatsappConversionRate: stripPrevious(payload.kpis.whatsappConversionRate),
      averageOrderValue: stripPrevious(payload.kpis.averageOrderValue),
      repeatCustomerRate: stripPrevious(payload.kpis.repeatCustomerRate),
    },
    previousSeries: null,
    peakHours: null,
    traffic: null,
    recovery: recoveryPreview,
    products: {
      items: topItems,
      totalCount: payload.products.totalCount,
      truncatedForFreeTier: payload.products.totalCount > topItems.length,
    },
  };

  return {
    ...gated,
    nextBestActions: deriveNextBestActions(gated),
  };
}
