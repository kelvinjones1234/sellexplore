// Pure, dependency-free domain types, RBAC guards, platform aggregators, and
// store signal classifiers for the SellExplore Admin Analytics Engine.
// Safe for both server runtime and Node unit tests (zero Next.js/Prisma imports).

import {
  ADMIN_ROLES,
  hasAllowedAdminRole,
  type AdminRole,
} from "@/src/lib/auth/roles";
import { CACHE_TAGS } from "@/src/lib/cache/tags";
import {
  computeSubscriptionStatus,
  type ComputedSubscriptionStatus,
  type StorePlanStatusValue,
  type StorePlanValue,
} from "@/src/lib/admin/subscriptions-shared";
import {
  buildPeakHours,
  buildTrafficChannels,
  computeAverageOrderValue,
  safeRate,
  type SourceTotals,
} from "@/src/lib/analytics/aggregate";
import {
  computeDeltaPct,
  formatCompactNaira,
  formatExactNaira,
  validatePixelIds,
  type PixelIdsValidationResult,
} from "@/src/lib/analytics/format";
import { applyPlanGating } from "@/src/lib/analytics/gating";
import {
  bucketKeyFor,
  formatBucketLabel,
  rollupDateKey,
} from "@/src/lib/analytics/range";
import {
  computeFunnelStages,
  roundMetric,
  TRAFFIC_SOURCES,
  TRAFFIC_SOURCE_LABELS,
  type AnalyticsCampaignRow,
  type AnalyticsKpiValue,
  type AnalyticsPeakHourBucket,
  type AnalyticsRangePreset,
  type AnalyticsTrafficChannelRow,
  type FunnelRawCounts,
  type FunnelStageItem,
  type TrafficSource,
  type VendorAnalyticsPayload,
} from "@/src/lib/analytics/shared";
import {
  LAGOS_TIMEZONE,
  type ResolvedAnalyticsDateRange,
} from "@/src/lib/analytics/timezone";
import { buildWhatsAppShareUrl } from "@/src/lib/whatsapp";

export const ADMIN_ANALYTICS_CACHE_TAG = CACHE_TAGS.adminAnalytics();
export const ADMIN_ANALYTICS_CACHE_TTL_SECONDS = 90;
export const ADMIN_LEADERBOARD_LIMIT = 25;
export const ADMIN_SIGNAL_WINDOW_DAYS = 7;

export const ADMIN_LEADERBOARD_SORTS = ["paidGmv", "sessions"] as const;
export type AdminLeaderboardSortBy = (typeof ADMIN_LEADERBOARD_SORTS)[number];

export const ADMIN_PIXEL_PROVIDERS = ["meta", "tiktok", "ga4"] as const;
export type AdminPixelProvider = (typeof ADMIN_PIXEL_PROVIDERS)[number];

export const ADMIN_CORE_CHANNELS = [
  "EXPLORE",
  "POOLED_ADS",
  "WHATSAPP",
  "INSTAGRAM",
  "TIKTOK",
  "DIRECT",
] as const satisfies readonly TrafficSource[];

export const AT_RISK_PAID_THRESHOLDS = {
  maxOrders7d: 0,
  minHealthySessions7d: 10,
} as const;

export const HOT_FREE_LEAD_THRESHOLDS = {
  minSessions7d: 50,
  minWhatsappClicks7d: 10,
} as const;

export type AdminAtRiskReason = "ZERO_ORDERS_7D" | "LOW_TRAFFIC_7D";
export type AdminHotLeadReason = "HIGH_TRAFFIC_7D" | "HIGH_WHATSAPP_INTENT_7D";

export class AdminRbacError extends Error {
  readonly code: "UNAUTHENTICATED" | "FORBIDDEN";
  readonly status: 401 | 403;

  constructor(code: "UNAUTHENTICATED" | "FORBIDDEN", message: string) {
    super(message);
    this.name = "AdminRbacError";
    this.code = code;
    this.status = code === "UNAUTHENTICATED" ? 401 : 403;
  }
}

export function isAdminRbacError(err: unknown): err is AdminRbacError {
  return err instanceof AdminRbacError;
}

export interface AdminCurrencyKpiValue extends AnalyticsKpiValue {
  formattedCompact: string;
  formattedExact: string;
}

export interface AdminAnalyticsQueryInput {
  range?: string | null;
  from?: string | null;
  to?: string | null;
  sortBy?: AdminLeaderboardSortBy | string | null;
  forceRefresh?: boolean;
}

export interface AdminStoreTierCounts {
  FREE: number;
  GROW: number;
  PRO: number;
}

export interface AdminPlatformStoreCounts {
  total: number;
  active: number;
  activeWithTrafficInPeriod: number;
  maintenance: number;
  suspended: number;
  tiers: AdminStoreTierCounts;
  payingStores: {
    total: number;
    grow: number;
    pro: number;
    activeTotal: number;
    activeGrow: number;
    activePro: number;
  };
}

export interface AdminPlatformKpis {
  sessions: AnalyticsKpiValue;
  uniqueVisitors: AnalyticsKpiValue;
  paidGmv: AdminCurrencyKpiValue;
  pendingGmv: AdminCurrencyKpiValue;
  confirmedGmv: AdminCurrencyKpiValue;
  confirmedOrders: AnalyticsKpiValue;
  platformConversionRate: AnalyticsKpiValue;
  platformAov: AdminCurrencyKpiValue;
  whatsappClicks: AnalyticsKpiValue;
  stores: AdminPlatformStoreCounts;
}

export interface AdminPlatformFunnel {
  stages: FunnelStageItem[];
  overallConversionRate: number;
  whatsappToOrderRate: number;
  usesRollupFallback: boolean;
}

export interface AdminPlatformPeakHours {
  timezone: typeof LAGOS_TIMEZONE;
  buckets: AnalyticsPeakHourBucket[];
  busiestHours: AnalyticsPeakHourBucket[];
}

export interface AdminDailyTrendPoint {
  dateKey: string;
  label: string;
  gmv: number;
  paidGmv: number;
  pendingGmv: number;
  orders: number;
  sessions: number;
  whatsappClicks: number;
}

export interface AdminTrafficAttribution {
  channels: AnalyticsTrafficChannelRow[];
  campaigns: AnalyticsCampaignRow[];
  totalSessions: number;
}

export interface AdminIngestionHealthSnapshot {
  eventsLast24h: number;
  eventsLast7d: number;
  storesWithActiveTracking: number;
  storesWithZeroLifetimeEvents: number;
  trackingAdoptionRate: number;
  pixels: {
    metaActiveCount: number;
    tiktokActiveCount: number;
    ga4ActiveCount: number;
    anyPixelActiveCount: number;
    misconfiguredPixelStoreCount: number;
  };
  recoverableOrders: {
    count: number;
    totalRecoverableNaira: number;
    formattedCompact: string;
    formattedExact: string;
    affectedStoresCount: number;
  };
}

export interface AdminStoreActivePixels {
  meta: boolean;
  tiktok: boolean;
  ga4: boolean;
  count: number;
}

export interface AdminStorePerformanceRow {
  storeId: string;
  storeName: string;
  slug: string;
  tier: StorePlanValue;
  planStatus: StorePlanStatusValue;
  hasActivePaidPlan: boolean;
  sessions: number;
  orders: number;
  conversionRate: number;
  paidGmv: number;
  paidGmvCompact: string;
  paidGmvExact: string;
  whatsappClicks: number;
  isTrackingActive: boolean;
  activePixels: AdminStoreActivePixels;
  ownerName: string;
  ownerPhone: string | null;
  ownerWhatsappUrl: string | null;
}

export interface AdminAtRiskPaidStoreRow {
  storeId: string;
  storeName: string;
  slug: string;
  tier: "GROW" | "PRO";
  planStatus: StorePlanStatusValue;
  planExpiresAt: string | null;
  sessions7d: number;
  orders7d: number;
  paidGmv7d: number;
  paidGmv7dCompact: string;
  whatsappClicks7d: number;
  isTrackingActive: boolean;
  activePixels: AdminStoreActivePixels;
  riskReasons: AdminAtRiskReason[];
  ownerName: string;
  ownerPhone: string | null;
  ownerWhatsappUrl: string | null;
}

export interface AdminHotFreeLeadRow {
  storeId: string;
  storeName: string;
  slug: string;
  tier: "FREE";
  sessions7d: number;
  whatsappClicks7d: number;
  orders7d: number;
  paidGmv7d: number;
  paidGmv7dCompact: string;
  isTrackingActive: boolean;
  leadScore: number;
  leadReasons: AdminHotLeadReason[];
  ownerName: string;
  ownerPhone: string | null;
  ownerWhatsappUrl: string | null;
}

export interface AdminPlatformAnalyticsPayload {
  generatedAt: string;
  timezone: typeof LAGOS_TIMEZONE;
  cache: {
    tag: string;
    ttlSeconds: number;
    bypassed: boolean;
  };
  range: {
    preset: AnalyticsRangePreset;
    from: string;
    to: string;
    previousFrom: string;
    previousTo: string;
    dateKeys: string[];
    dayCount: number;
    label: string;
  };
  sortBy: AdminLeaderboardSortBy;
  kpis: AdminPlatformKpis;
  funnel: AdminPlatformFunnel;
  peakHours: AdminPlatformPeakHours;
  dailyTrend: AdminDailyTrendPoint[];
  previousDailyTrend: AdminDailyTrendPoint[];
  attribution: AdminTrafficAttribution;
  health: AdminIngestionHealthSnapshot;
  leaderboard: AdminStorePerformanceRow[];
  signals: {
    windowDays: number;
    atRiskPaidStores: AdminAtRiskPaidStoreRow[];
    hotFreeUpgradeLeads: AdminHotFreeLeadRow[];
  };
}

export interface AdminStoreInspectorPixels {
  metaPixelId: string | null;
  tiktokPixelId: string | null;
  ga4MeasurementId: string | null;
  activeProviders: AdminPixelProvider[];
  validation: PixelIdsValidationResult;
}

export interface AdminStoreAnalyticsInspection {
  inspectedAt: string;
  inspectedBy: {
    id: string;
    name: string;
    role: AdminRole;
  };
  adminOverrideApplied: true;
  store: {
    id: string;
    name: string;
    slug: string;
    plan: StorePlanValue;
    planStatus: StorePlanStatusValue;
    computedSubscriptionStatus: ComputedSubscriptionStatus;
    planExpiresAt: string | null;
    hasActiveProPlan: boolean;
    maintenanceMode: boolean;
    suspendedAt: string | null;
    isVerified: boolean;
    nicheName: string | null;
    owner: {
      id: string;
      name: string;
      email: string;
      phone: string | null;
      whatsappUrl: string | null;
    };
  };
  pixels: AdminStoreInspectorPixels;
  analytics: VendorAnalyticsPayload;
}

export function normalizeLeaderboardSort(
  raw?: string | null,
): AdminLeaderboardSortBy {
  return raw === "sessions" ? "sessions" : "paidGmv";
}

export function isAdminPixelProvider(
  value: unknown,
): value is AdminPixelProvider {
  return (
    typeof value === "string" &&
    (ADMIN_PIXEL_PROVIDERS as readonly string[]).includes(value)
  );
}

/**
 * Pure fail-closed RBAC assertion used by tests and defense-in-depth guards.
 */
export function assertAdminRole(
  actor: { id?: string | null; role?: unknown } | null | undefined,
  allowedRoles: readonly AdminRole[] = ADMIN_ROLES,
): { id: string; role: AdminRole } {
  if (!actor || typeof actor.id !== "string" || actor.id.trim().length === 0) {
    throw new AdminRbacError("UNAUTHENTICATED", "Unauthorized: Please sign in.");
  }
  if (!hasAllowedAdminRole(actor.role, allowedRoles)) {
    throw new AdminRbacError(
      "FORBIDDEN",
      "Forbidden: Admin permissions are required.",
    );
  }
  return { id: actor.id, role: actor.role };
}

/**
 * Wraps any admin analytics operation so authorization always runs and rejects
 * non-admin sessions before `operation` (Prisma / cache read) is ever called.
 */
export async function guardAdminOperation<
  TActor extends { id: string; role: unknown },
  TResult,
>(
  authorize: () => Promise<TActor | null | undefined>,
  operation: (actor: TActor & { role: AdminRole }) => Promise<TResult>,
  allowedRoles: readonly AdminRole[] = ADMIN_ROLES,
): Promise<TResult> {
  const actor = await authorize();
  assertAdminRole(actor, allowedRoles);
  return operation(actor as TActor & { role: AdminRole });
}

/**
 * Applies full un-gated PRO analytics visibility strictly for verified admins
 * inspecting any store (including `FREE` stores), while preserving the store's
 * real subscription metadata (`store.plan`, `store.hasProAnalytics`).
 *
 * Throws `AdminRbacError` if a non-admin attempts to invoke the bypass.
 */
export function applyAdminInspectorOverride(
  payload: VendorAnalyticsPayload,
  actor: { id?: string | null; role?: unknown } | null | undefined,
): VendorAnalyticsPayload {
  assertAdminRole(actor, ADMIN_ROLES);
  const ungated = applyPlanGating(payload, true);
  return {
    ...ungated,
    store: { ...payload.store },
    range: {
      ...ungated.range,
      requestedRangeLocked: false,
    },
  };
}

export function buildAdminKpi(
  current: number,
  previous: number | null,
): AnalyticsKpiValue {
  return {
    value: roundMetric(current, 2),
    previous: previous === null ? null : roundMetric(previous, 2),
    changePercent: previous === null ? null : computeDeltaPct(current, previous),
  };
}

export function buildAdminCurrencyKpi(
  current: number,
  previous: number | null,
): AdminCurrencyKpiValue {
  const value = roundMetric(current, 2);
  return {
    value,
    previous: previous === null ? null : roundMetric(previous, 2),
    changePercent: previous === null ? null : computeDeltaPct(value, previous),
    formattedCompact: formatCompactNaira(value),
    formattedExact: formatExactNaira(value),
  };
}

export function computePlatformAov(
  confirmedGmv: number,
  confirmedOrders: number,
): number {
  return computeAverageOrderValue(confirmedGmv, confirmedOrders);
}

export function buildPlatformFunnel(
  counts: FunnelRawCounts,
  usesRollupFallback: boolean,
): AdminPlatformFunnel {
  return {
    ...computeFunnelStages(counts),
    usesRollupFallback,
  };
}

export function buildPlatformPeakHours(
  trafficByHour: Map<number, { sessions: number; whatsappClicks: number }>,
  ordersByHour: Map<number, number> = new Map(),
): AdminPlatformPeakHours {
  const buckets = buildPeakHours(trafficByHour, ordersByHour);
  const busiestHours = [...buckets]
    .filter((b) => b.sessions > 0 || b.orders > 0 || b.whatsappClicks > 0)
    .sort(
      (a, b) =>
        b.sessions - a.sessions ||
        b.orders - a.orders ||
        b.whatsappClicks - a.whatsappClicks ||
        a.hour - b.hour,
    )
    .slice(0, 3);

  return {
    timezone: LAGOS_TIMEZONE,
    buckets,
    busiestHours,
  };
}

export interface PlatformOrderDailyRow {
  bucket: Date;
  orders: number;
  confirmed_gmv: number;
  paid_gmv: number;
  pending_gmv: number;
}

export interface PlatformRollupDailyRow {
  date: Date;
  sessions: number;
  whatsappClicks: number;
}

/**
 * Builds a zero-filled `Africa/Lagos` daily series matching every `dateKey` in
 * `dateKeys` (from `resolveAnalyticsDateRange` / `listLagosDateKeys`).
 */
export function buildPlatformDailyTrend(
  dateKeys: readonly string[],
  orderRows: ReadonlyArray<PlatformOrderDailyRow>,
  rollupRows: ReadonlyArray<PlatformRollupDailyRow>,
): AdminDailyTrendPoint[] {
  const points = new Map<string, AdminDailyTrendPoint>(
    dateKeys.map((dateKey) => [
      dateKey,
      {
        dateKey,
        label: formatBucketLabel(dateKey, "day"),
        gmv: 0,
        paidGmv: 0,
        pendingGmv: 0,
        orders: 0,
        sessions: 0,
        whatsappClicks: 0,
      },
    ]),
  );

  for (const row of orderRows) {
    const key = bucketKeyFor(new Date(row.bucket), "day");
    const point = points.get(key);
    if (!point) continue;
    point.gmv = roundMetric(point.gmv + Number(row.confirmed_gmv), 2);
    point.paidGmv = roundMetric(point.paidGmv + Number(row.paid_gmv), 2);
    point.pendingGmv = roundMetric(point.pendingGmv + Number(row.pending_gmv), 2);
    point.orders += Number(row.orders);
  }

  for (const row of rollupRows) {
    const key = rollupDateKey(new Date(row.date));
    const point = points.get(key);
    if (!point) continue;
    point.sessions += Number(row.sessions);
    point.whatsappClicks += Number(row.whatsappClicks);
  }

  return [...points.values()];
}

/**
 * Builds platform-wide channel attribution using `buildTrafficChannels` and
 * guarantees the 6 core channels (`EXPLORE`, `POOLED_ADS`, `WHATSAPP`,
 * `INSTAGRAM`, `TIKTOK`, `DIRECT`) are always present for consistent admin views.
 */
export function buildPlatformChannels(
  sourceTotals: Map<TrafficSource, SourceTotals>,
  ordersBySource: Map<string, { orders: number; revenue: number }>,
): { channels: AnalyticsTrafficChannelRow[]; totalSessions: number } {
  const totalSessions = [...sourceTotals.values()].reduce(
    (sum, s) => sum + s.sessions,
    0,
  );
  const built = buildTrafficChannels(sourceTotals, ordersBySource);
  const bySource = new Map<TrafficSource, AnalyticsTrafficChannelRow>(
    built.map((row) => [row.source, row]),
  );

  for (const core of ADMIN_CORE_CHANNELS) {
    if (!bySource.has(core)) {
      bySource.set(core, {
        source: core,
        label: TRAFFIC_SOURCE_LABELS[core],
        sessions: 0,
        whatsappClicks: 0,
        checkoutStarts: 0,
        orders: 0,
        revenue: 0,
        conversionRate: 0,
        sharePercent: 0,
      });
    }
  }

  const channels = [...bySource.values()].sort(
    (a, b) =>
      b.sessions - a.sessions ||
      b.orders - a.orders ||
      b.revenue - a.revenue ||
      TRAFFIC_SOURCES.indexOf(a.source) - TRAFFIC_SOURCES.indexOf(b.source),
  );

  return { channels, totalSessions };
}

export function isStorePlanActivePaid(params: {
  plan: StorePlanValue;
  planStatus: StorePlanStatusValue;
  planExpiresAt: Date | string | null;
  nowMs?: number;
}): boolean {
  if (params.plan !== "GROW" && params.plan !== "PRO") {
    return false;
  }
  const status = computeSubscriptionStatus(params);
  return (
    status === "active" ||
    status === "expiring_soon" ||
    status === "manual_override"
  );
}

export function buildOwnerWhatsappUrl(
  phone: string | null | undefined,
  storeName: string,
): string | null {
  if (!phone || !phone.trim()) return null;
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 7) return null;
  return buildWhatsAppShareUrl(
    phone,
    `Hi ${storeName} team, reaching out from SellExplore Admin Support.`,
  );
}

export function summarizeStorePixels(pixels: {
  metaPixelId?: string | null;
  tiktokPixelId?: string | null;
  ga4MeasurementId?: string | null;
}): AdminStoreActivePixels {
  const meta = Boolean(pixels.metaPixelId?.trim());
  const tiktok = Boolean(pixels.tiktokPixelId?.trim());
  const ga4 = Boolean(pixels.ga4MeasurementId?.trim());
  return {
    meta,
    tiktok,
    ga4,
    count: (meta ? 1 : 0) + (tiktok ? 1 : 0) + (ga4 ? 1 : 0),
  };
}

export function inspectStorePixels(pixels: {
  metaPixelId?: string | null;
  tiktokPixelId?: string | null;
  ga4MeasurementId?: string | null;
}): AdminStoreInspectorPixels {
  const metaPixelId = pixels.metaPixelId?.trim() || null;
  const tiktokPixelId = pixels.tiktokPixelId?.trim() || null;
  const ga4MeasurementId = pixels.ga4MeasurementId?.trim() || null;
  const activeProviders: AdminPixelProvider[] = [];
  if (metaPixelId) activeProviders.push("meta");
  if (tiktokPixelId) activeProviders.push("tiktok");
  if (ga4MeasurementId) activeProviders.push("ga4");

  return {
    metaPixelId,
    tiktokPixelId,
    ga4MeasurementId,
    activeProviders,
    validation: validatePixelIds({
      metaPixelId,
      tiktokPixelId,
      ga4MeasurementId,
    }),
  };
}

export interface StoreSignalClassificationInput {
  storeId: string;
  storeName: string;
  slug: string;
  plan: StorePlanValue;
  planStatus: StorePlanStatusValue;
  planExpiresAt: Date | string | null;
  suspendedAt: Date | string | null;
  sessions7d: number;
  orders7d: number;
  paidGmv7d: number;
  whatsappClicks7d: number;
  isTrackingActive: boolean;
  activePixels: AdminStoreActivePixels;
  ownerName: string;
  ownerPhone: string | null;
}

/**
 * Classifies an active paying store (`GROW` or `PRO`, non-suspended) as At-Risk
 * when it has `0` confirmed orders OR `< 10` sessions in the last 7 days.
 */
export function classifyAtRiskPaidStore(
  input: StoreSignalClassificationInput,
  nowMs?: number,
): { isAtRisk: boolean; reasons: AdminAtRiskReason[] } {
  if (input.suspendedAt) {
    return { isAtRisk: false, reasons: [] };
  }
  const activePaid = isStorePlanActivePaid({
    plan: input.plan,
    planStatus: input.planStatus,
    planExpiresAt: input.planExpiresAt,
    nowMs,
  });
  if (!activePaid) {
    return { isAtRisk: false, reasons: [] };
  }

  const reasons: AdminAtRiskReason[] = [];
  if (input.orders7d <= AT_RISK_PAID_THRESHOLDS.maxOrders7d) {
    reasons.push("ZERO_ORDERS_7D");
  }
  if (input.sessions7d < AT_RISK_PAID_THRESHOLDS.minHealthySessions7d) {
    reasons.push("LOW_TRAFFIC_7D");
  }

  return { isAtRisk: reasons.length > 0, reasons };
}

/**
 * Classifies a non-suspended `FREE` store as a Hot Upgrade Lead when its 7-day
 * traffic (`>= 50` sessions) or WhatsApp intent (`>= 10` clicks) signals clear
 * commercial traction.
 */
export function classifyHotFreeUpgradeLead(
  input: StoreSignalClassificationInput,
): { isHotLead: boolean; reasons: AdminHotLeadReason[]; score: number } {
  if (input.suspendedAt || input.plan !== "FREE") {
    return { isHotLead: false, reasons: [], score: 0 };
  }

  const reasons: AdminHotLeadReason[] = [];
  if (input.sessions7d >= HOT_FREE_LEAD_THRESHOLDS.minSessions7d) {
    reasons.push("HIGH_TRAFFIC_7D");
  }
  if (input.whatsappClicks7d >= HOT_FREE_LEAD_THRESHOLDS.minWhatsappClicks7d) {
    reasons.push("HIGH_WHATSAPP_INTENT_7D");
  }

  if (reasons.length === 0) {
    return { isHotLead: false, reasons: [], score: 0 };
  }

  const score =
    input.whatsappClicks7d * 5 + input.sessions7d + input.orders7d * 15;
  return { isHotLead: true, reasons, score };
}

export function buildStoreLeaderboardAndSignals(params: {
  stores: ReadonlyArray<{
    id: string;
    store_name: string;
    slug: string;
    plan: StorePlanValue;
    planStatus: StorePlanStatusValue;
    planExpiresAt: Date | null;
    suspendedAt: Date | null;
    phone: string | null;
    metaPixelId: string | null;
    tiktokPixelId: string | null;
    ga4MeasurementId: string | null;
    ownerName: string;
    ownerPhone: string | null;
  }>;
  periodMetricsByStore: ReadonlyMap<
    string,
    { sessions: number; whatsappClicks: number }
  >;
  periodOrdersByStore: ReadonlyMap<
    string,
    { orders: number; paidGmv: number }
  >;
  metrics7dByStore: ReadonlyMap<
    string,
    { sessions: number; whatsappClicks: number }
  >;
  orders7dByStore: ReadonlyMap<string, { orders: number; paidGmv: number }>;
  trackedStoreIds: ReadonlySet<string>;
  sortBy: AdminLeaderboardSortBy;
  limit?: number;
  nowMs?: number;
}): {
  leaderboard: AdminStorePerformanceRow[];
  atRiskPaidStores: AdminAtRiskPaidStoreRow[];
  hotFreeUpgradeLeads: AdminHotFreeLeadRow[];
} {
  const limit = params.limit ?? ADMIN_LEADERBOARD_LIMIT;
  const leaderboardCandidates: AdminStorePerformanceRow[] = [];
  const atRiskPaidStores: AdminAtRiskPaidStoreRow[] = [];
  const hotFreeUpgradeLeads: AdminHotFreeLeadRow[] = [];

  for (const store of params.stores) {
    const periodTraffic = params.periodMetricsByStore.get(store.id);
    const periodOrders = params.periodOrdersByStore.get(store.id);
    const traffic7d = params.metrics7dByStore.get(store.id);
    const orders7d = params.orders7dByStore.get(store.id);

    const sessions = periodTraffic?.sessions ?? 0;
    const whatsappClicks = periodTraffic?.whatsappClicks ?? 0;
    const orders = periodOrders?.orders ?? 0;
    const paidGmv = roundMetric(periodOrders?.paidGmv ?? 0, 2);

    const sessions7d = traffic7d?.sessions ?? 0;
    const whatsappClicks7d = traffic7d?.whatsappClicks ?? 0;
    const confirmedOrders7d = orders7d?.orders ?? 0;
    const paidGmv7d = roundMetric(orders7d?.paidGmv ?? 0, 2);

    const isTrackingActive = params.trackedStoreIds.has(store.id);
    const activePixels = summarizeStorePixels(store);
    const contactPhone = store.phone?.trim() || store.ownerPhone?.trim() || null;
    const ownerWhatsappUrl = buildOwnerWhatsappUrl(
      contactPhone,
      store.store_name,
    );
    const hasActivePaidPlan = isStorePlanActivePaid({
      plan: store.plan,
      planStatus: store.planStatus,
      planExpiresAt: store.planExpiresAt,
      nowMs: params.nowMs,
    });

    if (sessions > 0 || orders > 0 || paidGmv > 0 || whatsappClicks > 0) {
      leaderboardCandidates.push({
        storeId: store.id,
        storeName: store.store_name,
        slug: store.slug,
        tier: store.plan,
        planStatus: store.planStatus,
        hasActivePaidPlan,
        sessions,
        orders,
        conversionRate: safeRate(orders, sessions),
        paidGmv,
        paidGmvCompact: formatCompactNaira(paidGmv),
        paidGmvExact: formatExactNaira(paidGmv),
        whatsappClicks,
        isTrackingActive,
        activePixels,
        ownerName: store.ownerName,
        ownerPhone: contactPhone,
        ownerWhatsappUrl,
      });
    }

    const signalInput: StoreSignalClassificationInput = {
      storeId: store.id,
      storeName: store.store_name,
      slug: store.slug,
      plan: store.plan,
      planStatus: store.planStatus,
      planExpiresAt: store.planExpiresAt,
      suspendedAt: store.suspendedAt,
      sessions7d,
      orders7d: confirmedOrders7d,
      paidGmv7d,
      whatsappClicks7d,
      isTrackingActive,
      activePixels,
      ownerName: store.ownerName,
      ownerPhone: contactPhone,
    };

    const atRisk = classifyAtRiskPaidStore(signalInput, params.nowMs);
    if (atRisk.isAtRisk && (store.plan === "GROW" || store.plan === "PRO")) {
      atRiskPaidStores.push({
        storeId: store.id,
        storeName: store.store_name,
        slug: store.slug,
        tier: store.plan,
        planStatus: store.planStatus,
        planExpiresAt: store.planExpiresAt
          ? store.planExpiresAt.toISOString()
          : null,
        sessions7d,
        orders7d: confirmedOrders7d,
        paidGmv7d,
        paidGmv7dCompact: formatCompactNaira(paidGmv7d),
        whatsappClicks7d,
        isTrackingActive,
        activePixels,
        riskReasons: atRisk.reasons,
        ownerName: store.ownerName,
        ownerPhone: contactPhone,
        ownerWhatsappUrl,
      });
    }

    const hotLead = classifyHotFreeUpgradeLead(signalInput);
    if (hotLead.isHotLead) {
      hotFreeUpgradeLeads.push({
        storeId: store.id,
        storeName: store.store_name,
        slug: store.slug,
        tier: "FREE",
        sessions7d,
        whatsappClicks7d,
        orders7d: confirmedOrders7d,
        paidGmv7d,
        paidGmv7dCompact: formatCompactNaira(paidGmv7d),
        isTrackingActive,
        leadScore: hotLead.score,
        leadReasons: hotLead.reasons,
        ownerName: store.ownerName,
        ownerPhone: contactPhone,
        ownerWhatsappUrl,
      });
    }
  }

  leaderboardCandidates.sort((a, b) => {
    if (params.sortBy === "sessions") {
      return (
        b.sessions - a.sessions ||
        b.paidGmv - a.paidGmv ||
        b.orders - a.orders ||
        a.storeName.localeCompare(b.storeName)
      );
    }
    return (
      b.paidGmv - a.paidGmv ||
      b.orders - a.orders ||
      b.sessions - a.sessions ||
      a.storeName.localeCompare(b.storeName)
    );
  });

  atRiskPaidStores.sort((a, b) => {
    const tierWeight = (t: "GROW" | "PRO") => (t === "PRO" ? 0 : 1);
    return (
      tierWeight(a.tier) - tierWeight(b.tier) ||
      a.orders7d - b.orders7d ||
      a.sessions7d - b.sessions7d ||
      a.storeName.localeCompare(b.storeName)
    );
  });

  hotFreeUpgradeLeads.sort(
    (a, b) =>
      b.leadScore - a.leadScore ||
      b.whatsappClicks7d - a.whatsappClicks7d ||
      b.sessions7d - a.sessions7d ||
      a.storeName.localeCompare(b.storeName),
  );

  return {
    leaderboard: leaderboardCandidates.slice(0, limit),
    atRiskPaidStores,
    hotFreeUpgradeLeads,
  };
}

export function buildResolvedRangeMeta(range: ResolvedAnalyticsDateRange) {
  return {
    preset: range.preset,
    from: range.startAt.toISOString(),
    to: range.endAt.toISOString(),
    previousFrom: range.prevStartAt.toISOString(),
    previousTo: range.prevEndAt.toISOString(),
    dateKeys: range.dateKeys,
    dayCount: range.dayCount,
    label: range.label,
  };
}
