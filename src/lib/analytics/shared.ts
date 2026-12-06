// Pure shared constants, DTO types, formatting helpers, and mathematical
// derivations for SellExplore Vendor Analytics. Safe for client & server use.

import { computeDeltaPct } from "./format";
import type { NextBestAction } from "./insights";
import {
  getProductOpportunityMeta,
  type ProductOpportunitySignal,
} from "./opportunities";

export const ANALYTICS_EVENT_TYPES = [
  "PAGE_VIEW",
  "PRODUCT_VIEW",
  "CATEGORY_VIEW",
  "ADD_TO_CART",
  "WHATSAPP_CLICK",
  "CHECKOUT_START",
  "STORE_SEARCH",
] as const;

export type AnalyticsEventType = (typeof ANALYTICS_EVENT_TYPES)[number];

export const TRAFFIC_SOURCES = [
  "EXPLORE",
  "POOLED_ADS",
  "WHATSAPP",
  "INSTAGRAM",
  "TIKTOK",
  "FACEBOOK",
  "X",
  "SEARCH",
  "DIRECT",
  "REFERRAL",
] as const;

export type TrafficSource = (typeof TRAFFIC_SOURCES)[number];

export const TRAFFIC_SOURCE_LABELS: Record<TrafficSource, string> = {
  EXPLORE: "Explore",
  POOLED_ADS: "Pooled Ads",
  WHATSAPP: "WhatsApp",
  INSTAGRAM: "Instagram",
  TIKTOK: "TikTok",
  FACEBOOK: "Facebook",
  X: "X",
  SEARCH: "Search",
  DIRECT: "Direct",
  REFERRAL: "Referral",
};

export const TRAFFIC_SOURCE_COLORS: Record<TrafficSource, string> = {
  EXPLORE: "#BC5633",
  POOLED_ADS: "#332f2d",
  WHATSAPP: "#16794f",
  INSTAGRAM: "#b45309",
  TIKTOK: "#0f0e0d",
  FACEBOOK: "#4b5563",
  X: "#6e6a68",
  SEARCH: "#2563eb",
  DIRECT: "#787574",
  REFERRAL: "#9a9694",
};

export const DEVICE_TYPES = ["MOBILE", "DESKTOP", "TABLET"] as const;
export type AnalyticsDeviceType = (typeof DEVICE_TYPES)[number];

export const ANALYTICS_RANGES = [
  "today",
  "7d",
  "30d",
  "90d",
  "custom",
] as const;

export type AnalyticsRangePreset = (typeof ANALYTICS_RANGES)[number];

export const ALL_ANALYTICS_FEATURES = [
  "extended_ranges",
  "period_comparison",
  "conversion_funnel",
  "peak_hours",
  "traffic_attribution",
  "opportunity_flags",
  "full_product_table",
  "csv_export",
  "unpaid_recovery",
  "ad_pixels",
] as const;

export type AnalyticsFeatureKey = (typeof ALL_ANALYTICS_FEATURES)[number];

export const PRO_ANALYTICS_FEATURES: readonly AnalyticsFeatureKey[] = [
  "extended_ranges",
  "period_comparison",
  "peak_hours",
  "traffic_attribution",
  "opportunity_flags",
  "full_product_table",
  "csv_export",
  "ad_pixels",
] as const;

export type ProductOpportunityFlag =
  | ProductOpportunitySignal
  | "LOW_STOCK_HIGH_DEMAND";

export interface FunnelStageItem {
  key: "sessions" | "product_views" | "add_to_cart" | "whatsapp_checkout" | "orders";
  label: string;
  count: number;
  percentOfSessions: number;
  conversionFromPrevious: number | null;
  dropOffFromPrevious: number | null;
}

export interface AnalyticsKpiValue {
  value: number;
  previous: number | null;
  changePercent: number | null;
}

export interface AnalyticsSeriesPoint {
  bucket: string;
  label: string;
  sales: number;
  orders: number;
  sessions: number;
  whatsappClicks: number;
}

export interface AnalyticsTrafficChannelRow {
  source: TrafficSource;
  label: string;
  sessions: number;
  whatsappClicks: number;
  checkoutStarts: number;
  orders: number;
  revenue: number;
  conversionRate: number;
  sharePercent: number;
}

export interface AnalyticsCampaignRow {
  campaign: string;
  source: TrafficSource;
  sessions: number;
  whatsappClicks: number;
  checkoutStarts: number;
  conversionRate: number;
}

export interface AnalyticsProductRow {
  productId: string;
  name: string;
  slug: string;
  imageUrl: string | null;
  views: number;
  cartAdds: number;
  whatsappClicks: number;
  unitsSold: number;
  revenue: number;
  conversionRate: number;
  whatsappRate: number;
  stockQuantity: number;
  availability: boolean;
  opportunityFlag: ProductOpportunityFlag | null;
}

export interface AnalyticsDeviceSlice {
  device: AnalyticsDeviceType;
  label: string;
  sessions: number;
  sharePercent: number;
}

export interface AnalyticsLandingPageRow {
  path: string;
  sessions: number;
  sharePercent: number;
}

export interface AnalyticsRegionRow {
  label: string;
  country: string;
  region: string | null;
  sessions: number;
  sharePercent: number;
}

export interface AnalyticsRecoveryOrder {
  orderId: string;
  reference: string;
  customerName: string;
  customerPhone: string;
  total: number;
  paymentStatus: "pending" | "failed";
  itemCount: number;
  primaryItemName: string | null;
  createdAt: string;
  minutesUnpaid: number;
  paymentUrl: string;
  whatsappUrl: string;
}

export interface AnalyticsRecoveryPayload {
  orders: AnalyticsRecoveryOrder[];
  totalUnpaidAmount: number;
  count: number;
  truncatedForFreeTier?: boolean;
}

export interface AnalyticsPeakHourBucket {
  hour: number;
  label: string;
  sessions: number;
  whatsappClicks: number;
  orders: number;
}

export interface AnalyticsTrackingHealth {
  isTrackingActive: boolean;
  lastEventAt: string | null;
  lastUpdatedAt: string;
  totalLifetimeEvents: number;
}

export interface AnalyticsRevenueSplit {
  paidRevenue: number;
  pendingRevenue: number;
  paidOrders: number;
  pendingOrders: number;
}

export interface VendorAnalyticsPayload {
  generatedAt: string;
  lastEventAt: string | null;
  trackingHealth: AnalyticsTrackingHealth;
  store: {
    id: string;
    name: string;
    slug: string;
    plan: "FREE" | "GROW" | "PRO";
    hasProAnalytics: boolean;
  };
  range: {
    requested: AnalyticsRangePreset;
    effective: AnalyticsRangePreset;
    requestedRangeLocked: boolean;
    from: string;
    to: string;
    previousFrom: string;
    previousTo: string;
    label: string;
    granularity: "hour" | "day";
  };
  lockedFeatures: AnalyticsFeatureKey[];
  kpis: {
    totalSales: AnalyticsKpiValue;
    netSales: AnalyticsKpiValue;
    paidRevenue: AnalyticsKpiValue;
    pendingRevenue: AnalyticsKpiValue;
    orders: AnalyticsKpiValue;
    sessions: AnalyticsKpiValue;
    uniqueVisitors: AnalyticsKpiValue;
    whatsappClicks: AnalyticsKpiValue;
    orderConversionRate: AnalyticsKpiValue;
    whatsappConversionRate: AnalyticsKpiValue;
    averageOrderValue: AnalyticsKpiValue;
    repeatCustomerRate: AnalyticsKpiValue;
  };
  revenueSplit: AnalyticsRevenueSplit;
  series: AnalyticsSeriesPoint[];
  previousSeries: AnalyticsSeriesPoint[] | null;
  peakHours: AnalyticsPeakHourBucket[] | null;
  funnel: {
    stages: FunnelStageItem[];
    overallConversionRate: number;
    whatsappToOrderRate: number;
    usesRollupFallback: boolean;
  } | null;
  traffic: {
    channels: AnalyticsTrafficChannelRow[];
    campaigns: AnalyticsCampaignRow[];
    totalSessions: number;
  } | null;
  recovery: AnalyticsRecoveryPayload | null;
  nextBestActions: NextBestAction[];
  products: {
    items: AnalyticsProductRow[];
    totalCount: number;
    truncatedForFreeTier: boolean;
  };
  audience: {
    devices: AnalyticsDeviceSlice[];
    topLandingPages: AnalyticsLandingPageRow[];
    topRegions: AnalyticsRegionRow[];
    customers: {
      newBuyers: number;
      returningBuyers: number;
      totalBuyers: number;
      returningRate: number;
    };
  };
}

export function roundMetric(value: number, decimals = 1): number {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/**
 * Computes percentage change between current and previous period.
 * Returns null if previous is missing, or 0/100 on zero baselines.
 */
export function computePercentChange(
  current: number,
  previous: number | null | undefined,
): number | null {
  return computeDeltaPct(current, previous);
}

export interface FunnelRawCounts {
  sessions: number;
  productViews: number;
  cartAdds: number;
  whatsappAndCheckout: number;
  confirmedOrders: number;
}

/**
 * Builds the 5-stage Storefront-to-WhatsApp conversion funnel with
 * stage-to-stage conversion and drop-off percentages.
 */
export function computeFunnelStages(counts: FunnelRawCounts): {
  stages: FunnelStageItem[];
  overallConversionRate: number;
  whatsappToOrderRate: number;
} {
  const sessions = Math.max(0, Math.round(counts.sessions));
  const productViews = Math.max(0, Math.round(counts.productViews));
  const cartAdds = Math.max(0, Math.round(counts.cartAdds));
  const whatsappAndCheckout = Math.max(0, Math.round(counts.whatsappAndCheckout));
  const confirmedOrders = Math.max(0, Math.round(counts.confirmedOrders));

  const rawStages: Array<{
    key: FunnelStageItem["key"];
    label: string;
    count: number;
  }> = [
    { key: "sessions", label: "Storefront Sessions", count: sessions },
    { key: "product_views", label: "Product Views", count: productViews },
    { key: "add_to_cart", label: "Added to Cart", count: cartAdds },
    {
      key: "whatsapp_checkout",
      label: "WhatsApp / Checkout",
      count: whatsappAndCheckout,
    },
    { key: "orders", label: "Confirmed Orders", count: confirmedOrders },
  ];

  const stages: FunnelStageItem[] = rawStages.map((stage, idx) => {
    const percentOfSessions =
      sessions > 0
        ? roundMetric(Math.min(100, (stage.count / sessions) * 100), 1)
        : 0;

    if (idx === 0) {
      return {
        ...stage,
        percentOfSessions: sessions > 0 ? 100 : 0,
        conversionFromPrevious: null,
        dropOffFromPrevious: null,
      };
    }

    const prevCount = rawStages[idx - 1].count;
    if (prevCount <= 0) {
      return {
        ...stage,
        percentOfSessions,
        conversionFromPrevious: 0,
        dropOffFromPrevious: 0,
      };
    }

    const conversion = roundMetric(
      Math.min(100, Math.max(0, (stage.count / prevCount) * 100)),
      1,
    );
    const dropOff = roundMetric(Math.max(0, 100 - conversion), 1);

    return {
      ...stage,
      percentOfSessions,
      conversionFromPrevious: conversion,
      dropOffFromPrevious: dropOff,
    };
  });

  const overallConversionRate =
    sessions > 0 ? roundMetric((confirmedOrders / sessions) * 100, 1) : 0;
  const whatsappToOrderRate =
    whatsappAndCheckout > 0
      ? roundMetric(Math.min(100, (confirmedOrders / whatsappAndCheckout) * 100), 1)
      : 0;

  return { stages, overallConversionRate, whatsappToOrderRate };
}

/**
 * Flags products needing vendor attention based on traffic vs. WhatsApp/order yield.
 */
export function computeProductOpportunityFlag(input: {
  views: number;
  whatsappClicks: number;
  unitsSold: number;
  stockQuantity: number;
  availability: boolean;
}): ProductOpportunityFlag | null {
  const views = Math.max(0, input.views);
  const whatsappClicks = Math.max(0, input.whatsappClicks);
  const unitsSold = Math.max(0, input.unitsSold);

  if (
    input.availability &&
    views >= 20 &&
    input.stockQuantity >= 0 &&
    input.stockQuantity <= 3
  ) {
    return "LOW_STOCK_HIGH_DEMAND";
  }

  if (whatsappClicks >= 5 && unitsSold / whatsappClicks < 0.15) {
    return "HIGH_CLICKS_LOW_ORDERS";
  }

  const intentCount = whatsappClicks + unitsSold;
  if (
    (views >= 25 && intentCount === 0) ||
    (views >= 30 && intentCount / views < 0.02)
  ) {
    return "HIGH_VIEWS_LOW_CLICKS";
  }

  return null;
}

export function getOpportunityFlagMeta(flag: ProductOpportunityFlag): {
  label: string;
  hint: string;
} {
  if (flag === "LOW_STOCK_HIGH_DEMAND") {
    return {
      label: "Low stock",
      hint: "High interest with 3 or fewer units left — restock soon.",
    };
  }
  const meta = getProductOpportunityMeta(flag);
  return {
    label: meta.label,
    hint: meta.hint,
  };
}

/**
 * Compact Naira formatter designed for tight mobile KPI tiles and chart Y-axes
 * so large figures like ₦1,250,000+ never overflow or wrap awkwardly on 360px phones.
 */
export function formatCompactCurrencyNGN(amount: number): string {
  if (!Number.isFinite(amount) || amount === 0) return "₦0";
  const sign = amount < 0 ? "-" : "";
  const abs = Math.abs(amount);

  if (abs >= 1_000_000_000) {
    const val = abs / 1_000_000_000;
    return `${sign}₦${val >= 10 ? val.toFixed(1) : val.toFixed(2).replace(/\.00$/, "")}B`;
  }
  if (abs >= 1_000_000) {
    const val = abs / 1_000_000;
    return `${sign}₦${val >= 10 ? val.toFixed(1) : val.toFixed(2).replace(/\.00$/, "")}M`;
  }
  if (abs >= 10_000) {
    const val = abs / 1_000;
    return `${sign}₦${val >= 100 ? Math.round(val) : val.toFixed(1).replace(/\.0$/, "")}k`;
  }
  return `${sign}₦${Math.round(abs).toLocaleString("en-NG")}`;
}

export function formatExactCurrencyNGN(amount: number): string {
  if (!Number.isFinite(amount)) return "₦0";
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatCompactCount(count: number): string {
  if (!Number.isFinite(count) || count === 0) return "0";
  const abs = Math.abs(count);
  const sign = count < 0 ? "-" : "";
  if (abs >= 1_000_000) {
    return `${sign}${(abs / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  }
  if (abs >= 10_000) {
    return `${sign}${(abs / 1_000).toFixed(1).replace(/\.0$/, "")}k`;
  }
  return `${sign}${Math.round(abs).toLocaleString("en-NG")}`;
}
