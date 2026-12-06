// Server-side Admin Analytics Engine: platform-wide aggregations and per-store
// admin inspector. Every exported query strictly enforces admin RBAC via
// `requireAdmin()` before touching Prisma or reading cached analytics.

import { unstable_cache } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/src/lib/prisma";
import { requireAdmin } from "@/src/lib/admin/auth";
import {
  computeSubscriptionStatus,
  type StorePlanStatusValue,
  type StorePlanValue,
} from "@/src/lib/admin/subscriptions-shared";
import { safeRate, type SourceTotals } from "@/src/lib/analytics/aggregate";
import {
  formatCompactNaira,
  formatExactNaira,
} from "@/src/lib/analytics/format";
import {
  getVendorAnalyticsForAdmin,
  type AnalyticsRangeInput,
} from "@/src/lib/analytics/queries";
import {
  isWithinRawRetention,
  normalizeRangePreset,
} from "@/src/lib/analytics/range";
import {
  RECOVERY_LOOKBACK_DAYS,
  RECOVERY_MIN_AGE_MINUTES,
} from "@/src/lib/analytics/recovery";
import {
  roundMetric,
  TRAFFIC_SOURCES,
  type AnalyticsCampaignRow,
  type TrafficSource,
} from "@/src/lib/analytics/shared";
import {
  LAGOS_DAY_MS,
  LAGOS_TIMEZONE,
  listLagosDateKeys,
  resolveAnalyticsDateRange,
  type ResolvedAnalyticsDateRange,
} from "@/src/lib/analytics/timezone";
import {
  ADMIN_ANALYTICS_CACHE_TAG,
  ADMIN_ANALYTICS_CACHE_TTL_SECONDS,
  ADMIN_LEADERBOARD_LIMIT,
  ADMIN_SIGNAL_WINDOW_DAYS,
  applyAdminInspectorOverride,
  buildAdminCurrencyKpi,
  buildAdminKpi,
  buildOwnerWhatsappUrl,
  buildPlatformChannels,
  buildPlatformDailyTrend,
  buildPlatformFunnel,
  buildPlatformPeakHours,
  buildResolvedRangeMeta,
  buildStoreLeaderboardAndSignals,
  computePlatformAov,
  inspectStorePixels,
  isStorePlanActivePaid,
  normalizeLeaderboardSort,
  type AdminAnalyticsQueryInput,
  type AdminLeaderboardSortBy,
  type AdminPlatformAnalyticsPayload,
  type AdminStoreAnalyticsInspection,
  type PlatformOrderDailyRow,
} from "./analytics-shared";

export * from "./analytics-shared";

/**
 * Matches vendor `CONFIRMED_ORDER_SQL` in `src/lib/analytics/queries.ts` 1:1.
 */
const CONFIRMED_ORDER_SQL = Prisma.sql`
  o."status" NOT IN ('cancelled', 'abandoned')
  AND o."paymentStatus" <> 'failed'
  AND (
    o."paymentStatus" IN ('paid', 'disputed', 'refunded')
    OR o."paymentMethod" = 'cash_on_delivery'
  )
`;

const NOT_ORDER_MARKER_SQL = Prisma.sql`
  COALESCE(e."metadata" ->> 'stage', '') <> 'order_created'
`;

export function adminAnalyticsTag(): string {
  return ADMIN_ANALYTICS_CACHE_TAG;
}

function rollupDateBoundsFromKeys(dateKeys: string[]): { gte: Date; lte: Date } {
  const first = dateKeys[0] ?? "1970-01-01";
  const last = dateKeys[dateKeys.length - 1] ?? first;
  return {
    gte: new Date(`${first}T00:00:00.000Z`),
    lte: new Date(`${last}T00:00:00.000Z`),
  };
}

async function fetchPlatformOrderDailyBuckets(
  from: Date,
  to: Date,
): Promise<PlatformOrderDailyRow[]> {
  return prisma.$queryRaw<PlatformOrderDailyRow[]>`
    SELECT
      (date_trunc('day', o."createdAt" AT TIME ZONE 'UTC' AT TIME ZONE ${LAGOS_TIMEZONE}) AT TIME ZONE ${LAGOS_TIMEZONE}) AS bucket,
      COUNT(*) FILTER (WHERE ${CONFIRMED_ORDER_SQL})::int AS orders,
      COALESCE(SUM(o."total") FILTER (WHERE ${CONFIRMED_ORDER_SQL}), 0)::float8 AS confirmed_gmv,
      COALESCE(SUM(o."total") FILTER (WHERE o."paymentStatus" = 'paid'), 0)::float8 AS paid_gmv,
      COALESCE(SUM(o."total") FILTER (WHERE o."paymentStatus" = 'pending'), 0)::float8 AS pending_gmv
    FROM "orders" o
    WHERE o."createdAt" >= ${from}
      AND o."createdAt" < ${to}
      AND o."status" NOT IN ('cancelled', 'abandoned')
      AND o."paymentStatus" <> 'failed'
    GROUP BY 1
  `;
}

async function fetchPlatformFunnelCounts(
  range: ResolvedAnalyticsDateRange,
  rollupBounds: { gte: Date; lte: Date },
): Promise<{
  usesRollupFallback: boolean;
  counts: {
    sessions: number;
    productViews: number;
    cartAdds: number;
    whatsappAndCheckout: number;
  };
}> {
  if (isWithinRawRetention(range.startAt)) {
    const [row] = await prisma.$queryRaw<
      Array<{
        sessions: number;
        product_views: number;
        cart_adds: number;
        intent: number;
      }>
    >`
      SELECT
        COUNT(DISTINCT CONCAT(e."store_id", ':', e."session_id"))::int AS sessions,
        COUNT(DISTINCT CONCAT(e."store_id", ':', e."session_id")) FILTER (
          WHERE e."event_type" = 'PRODUCT_VIEW'
        )::int AS product_views,
        COUNT(DISTINCT CONCAT(e."store_id", ':', e."session_id")) FILTER (
          WHERE e."event_type" = 'ADD_TO_CART'
        )::int AS cart_adds,
        COUNT(DISTINCT CONCAT(e."store_id", ':', e."session_id")) FILTER (
          WHERE e."event_type" IN ('WHATSAPP_CLICK', 'CHECKOUT_START')
        )::int AS intent
      FROM "store_analytics_events" e
      WHERE e."created_at" >= ${range.startAt}
        AND e."created_at" < ${range.endAt}
        AND ${NOT_ORDER_MARKER_SQL}
    `;

    return {
      usesRollupFallback: false,
      counts: {
        sessions: Number(row?.sessions ?? 0),
        productViews: Number(row?.product_views ?? 0),
        cartAdds: Number(row?.cart_adds ?? 0),
        whatsappAndCheckout: Number(row?.intent ?? 0),
      },
    };
  }

  const agg = await prisma.storeDailyMetric.aggregate({
    where: { date: rollupBounds },
    _sum: {
      sessions: true,
      productViews: true,
      cartAdds: true,
      whatsappClicks: true,
      checkoutStarts: true,
    },
  });

  return {
    usesRollupFallback: true,
    counts: {
      sessions: agg._sum.sessions ?? 0,
      productViews: agg._sum.productViews ?? 0,
      cartAdds: agg._sum.cartAdds ?? 0,
      whatsappAndCheckout:
        (agg._sum.whatsappClicks ?? 0) + (agg._sum.checkoutStarts ?? 0),
    },
  };
}

async function fetchPlatformPeakHoursTraffic(
  range: ResolvedAnalyticsDateRange,
  rollupBounds: { gte: Date; lte: Date },
): Promise<Map<number, { sessions: number; whatsappClicks: number }>> {
  if (isWithinRawRetention(range.startAt)) {
    const rows = await prisma.$queryRaw<
      Array<{ hour: number; sessions: number; whatsapp: number }>
    >`
      SELECT
        EXTRACT(HOUR FROM (e."created_at" AT TIME ZONE 'UTC' AT TIME ZONE ${LAGOS_TIMEZONE}))::int AS hour,
        COUNT(DISTINCT CONCAT(e."store_id", ':', e."session_id"))::int AS sessions,
        COUNT(*) FILTER (WHERE e."event_type" = 'WHATSAPP_CLICK')::int AS whatsapp
      FROM "store_analytics_events" e
      WHERE e."created_at" >= ${range.startAt}
        AND e."created_at" < ${range.endAt}
        AND ${NOT_ORDER_MARKER_SQL}
      GROUP BY 1
    `;

    return new Map(
      rows.map((r) => [
        Number(r.hour),
        { sessions: Number(r.sessions), whatsappClicks: Number(r.whatsapp) },
      ]),
    );
  }

  const rows = await prisma.$queryRaw<
    Array<{ hour: number; sessions: number; whatsapp: number }>
  >`
    SELECT
      (kv.key)::int AS hour,
      COALESCE(SUM(CASE WHEN (kv.value ->> 'sessions') ~ '^\d+$' THEN (kv.value ->> 'sessions')::int ELSE 0 END), 0)::int AS sessions,
      COALESCE(SUM(CASE WHEN (kv.value ->> 'whatsappClicks') ~ '^\d+$' THEN (kv.value ->> 'whatsappClicks')::int ELSE 0 END), 0)::int AS whatsapp
    FROM "store_daily_metrics" m
    CROSS JOIN LATERAL jsonb_each(
      CASE
        WHEN jsonb_typeof(m."hourly_breakdown") = 'object' THEN m."hourly_breakdown"
        ELSE '{}'::jsonb
      END
    ) AS kv(key, value)
    WHERE m."date" >= ${rollupBounds.gte}::date
      AND m."date" <= ${rollupBounds.lte}::date
      AND kv.key ~ '^(?:[0-9]|1[0-9]|2[0-3])$'
      AND jsonb_typeof(kv.value) = 'object'
    GROUP BY 1
  `;

  return new Map(
    rows.map((r) => [
      Number(r.hour),
      { sessions: Number(r.sessions), whatsappClicks: Number(r.whatsapp) },
    ]),
  );
}

async function fetchPlatformPeakHoursOrders(
  from: Date,
  to: Date,
): Promise<Map<number, number>> {
  const rows = await prisma.$queryRaw<Array<{ hour: number; orders: number }>>`
    SELECT
      EXTRACT(HOUR FROM (o."createdAt" AT TIME ZONE 'UTC' AT TIME ZONE ${LAGOS_TIMEZONE}))::int AS hour,
      COUNT(*)::int AS orders
    FROM "orders" o
    WHERE o."createdAt" >= ${from}
      AND o."createdAt" < ${to}
      AND ${CONFIRMED_ORDER_SQL}
    GROUP BY 1
  `;

  return new Map(rows.map((r) => [Number(r.hour), Number(r.orders)]));
}

async function fetchPlatformSourceBreakdown(rollupBounds: {
  gte: Date;
  lte: Date;
}): Promise<Map<TrafficSource, SourceTotals>> {
  const rows = await prisma.$queryRaw<
    Array<{
      source: string;
      sessions: number;
      whatsapp_clicks: number;
      checkout_starts: number;
    }>
  >`
    SELECT
      kv.key AS source,
      COALESCE(SUM(CASE WHEN (kv.value ->> 'sessions') ~ '^\d+$' THEN (kv.value ->> 'sessions')::int ELSE 0 END), 0)::int AS sessions,
      COALESCE(SUM(CASE WHEN (kv.value ->> 'whatsappClicks') ~ '^\d+$' THEN (kv.value ->> 'whatsappClicks')::int ELSE 0 END), 0)::int AS whatsapp_clicks,
      COALESCE(SUM(CASE WHEN (kv.value ->> 'checkoutStarts') ~ '^\d+$' THEN (kv.value ->> 'checkoutStarts')::int ELSE 0 END), 0)::int AS checkout_starts
    FROM "store_daily_metrics" m
    CROSS JOIN LATERAL jsonb_each(
      CASE
        WHEN jsonb_typeof(m."source_breakdown") = 'object' THEN m."source_breakdown"
        ELSE '{}'::jsonb
      END
    ) AS kv(key, value)
    WHERE m."date" >= ${rollupBounds.gte}::date
      AND m."date" <= ${rollupBounds.lte}::date
      AND jsonb_typeof(kv.value) = 'object'
    GROUP BY kv.key
  `;

  const totals = new Map<TrafficSource, SourceTotals>();
  for (const row of rows) {
    const source: TrafficSource = (
      TRAFFIC_SOURCES as readonly string[]
    ).includes(row.source)
      ? (row.source as TrafficSource)
      : "REFERRAL";
    const cur = totals.get(source) ?? {
      sessions: 0,
      whatsappClicks: 0,
      checkoutStarts: 0,
    };
    cur.sessions += Number(row.sessions);
    cur.whatsappClicks += Number(row.whatsapp_clicks);
    cur.checkoutStarts += Number(row.checkout_starts);
    totals.set(source, cur);
  }
  return totals;
}

async function fetchPlatformOrdersBySource(
  from: Date,
  to: Date,
): Promise<Map<string, { orders: number; revenue: number }>> {
  const rows = await prisma.$queryRaw<
    Array<{ source: string; orders: number; revenue: number }>
  >`
    SELECT
      link.source,
      COUNT(*)::int AS orders,
      COALESCE(SUM(o."total"), 0)::float8 AS revenue
    FROM (
      SELECT DISTINCT ON (e."metadata" ->> 'orderId')
        e."metadata" ->> 'orderId' AS order_id,
        e."store_id" AS store_id,
        e."traffic_source" AS source
      FROM "store_analytics_events" e
      WHERE e."event_type" = 'CHECKOUT_START'
        AND e."metadata" ->> 'stage' = 'order_created'
        AND e."created_at" >= ${new Date(from.getTime() - LAGOS_DAY_MS)}
        AND e."created_at" < ${new Date(to.getTime() + LAGOS_DAY_MS)}
      ORDER BY e."metadata" ->> 'orderId', e."created_at" ASC
    ) link
    JOIN "orders" o ON o."id" = link.order_id AND o."storeId" = link.store_id
    WHERE o."createdAt" >= ${from}
      AND o."createdAt" < ${to}
      AND ${CONFIRMED_ORDER_SQL}
    GROUP BY link.source
  `;

  return new Map(
    rows.map((r) => [
      r.source,
      { orders: Number(r.orders), revenue: Number(r.revenue) },
    ]),
  );
}

async function fetchPlatformCampaigns(
  from: Date,
  to: Date,
): Promise<AnalyticsCampaignRow[]> {
  const rows = await prisma.$queryRaw<
    Array<{
      campaign: string;
      source: string;
      sessions: number;
      whatsapp: number;
      checkouts: number;
    }>
  >`
    SELECT
      e."utm_campaign" AS campaign,
      MODE() WITHIN GROUP (ORDER BY e."traffic_source") AS source,
      COUNT(DISTINCT CONCAT(e."store_id", ':', e."session_id"))::int AS sessions,
      COUNT(*) FILTER (WHERE e."event_type" = 'WHATSAPP_CLICK')::int AS whatsapp,
      COUNT(*) FILTER (
        WHERE e."event_type" = 'CHECKOUT_START' AND ${NOT_ORDER_MARKER_SQL}
      )::int AS checkouts
    FROM "store_analytics_events" e
    WHERE e."created_at" >= ${from}
      AND e."created_at" < ${to}
      AND e."utm_campaign" IS NOT NULL
    GROUP BY e."utm_campaign"
    ORDER BY sessions DESC
    LIMIT 15
  `;

  return rows.map((row) => {
    const source: TrafficSource = (
      TRAFFIC_SOURCES as readonly string[]
    ).includes(row.source)
      ? (row.source as TrafficSource)
      : "REFERRAL";
    const sessions = Number(row.sessions);
    const whatsapp = Number(row.whatsapp);
    return {
      campaign: row.campaign,
      source,
      sessions,
      whatsappClicks: whatsapp,
      checkoutStarts: Number(row.checkouts),
      conversionRate: safeRate(whatsapp, sessions),
    };
  });
}

async function fetchStoreOrderTotals(
  from: Date,
  to: Date,
): Promise<Map<string, { orders: number; paidGmv: number }>> {
  const rows = await prisma.$queryRaw<
    Array<{ store_id: string; orders: number; paid_gmv: number }>
  >`
    SELECT
      o."storeId" AS store_id,
      COUNT(*) FILTER (WHERE ${CONFIRMED_ORDER_SQL})::int AS orders,
      COALESCE(SUM(o."total") FILTER (WHERE o."paymentStatus" = 'paid'), 0)::float8 AS paid_gmv
    FROM "orders" o
    WHERE o."createdAt" >= ${from}
      AND o."createdAt" < ${to}
      AND o."status" NOT IN ('cancelled', 'abandoned')
      AND o."paymentStatus" <> 'failed'
    GROUP BY o."storeId"
  `;

  return new Map(
    rows.map((r) => [
      r.store_id,
      { orders: Number(r.orders), paidGmv: Number(r.paid_gmv) },
    ]),
  );
}

async function fetchTrackedStoreIds(): Promise<Set<string>> {
  const rows = await prisma.$queryRaw<Array<{ store_id: string }>>`
    SELECT s."id" AS store_id
    FROM "Store" s
    WHERE EXISTS (
      SELECT 1
      FROM "store_analytics_events" e
      WHERE e."store_id" = s."id"
    )
  `;
  return new Set(rows.map((r) => r.store_id));
}

async function fetchPlatformRecoverableOrdersSummary(now: Date): Promise<{
  count: number;
  totalRecoverableNaira: number;
  affectedStoresCount: number;
}> {
  const windowStart = new Date(
    now.getTime() - RECOVERY_LOOKBACK_DAYS * LAGOS_DAY_MS,
  );
  const windowEnd = new Date(
    now.getTime() - RECOVERY_MIN_AGE_MINUTES * 60_000,
  );

  const [row] = await prisma.$queryRaw<
    Array<{
      count: number;
      total_amount: number;
      affected_stores: number;
    }>
  >`
    SELECT
      COUNT(*)::int AS count,
      COALESCE(SUM(o."total"), 0)::float8 AS total_amount,
      COUNT(DISTINCT o."storeId")::int AS affected_stores
    FROM "orders" o
    WHERE o."createdAt" >= ${windowStart}
      AND o."createdAt" <= ${windowEnd}
      AND o."paymentMethod" = 'online'
      AND o."paymentStatus" IN ('pending', 'failed')
      AND o."status" NOT IN ('cancelled', 'abandoned', 'refunded')
  `;

  return {
    count: Number(row?.count ?? 0),
    totalRecoverableNaira: roundMetric(Number(row?.total_amount ?? 0), 2),
    affectedStoresCount: Number(row?.affected_stores ?? 0),
  };
}

function sumOrderDailyRows(rows: ReadonlyArray<PlatformOrderDailyRow>) {
  return rows.reduce(
    (acc, row) => ({
      orders: acc.orders + Number(row.orders),
      confirmedGmv: acc.confirmedGmv + Number(row.confirmed_gmv),
      paidGmv: acc.paidGmv + Number(row.paid_gmv),
      pendingGmv: acc.pendingGmv + Number(row.pending_gmv),
    }),
    { orders: 0, confirmedGmv: 0, paidGmv: 0, pendingGmv: 0 },
  );
}

async function computeAdminPlatformAnalytics(params: {
  preset: string;
  from: string;
  to: string;
  sortBy: AdminLeaderboardSortBy;
  cacheBypassed: boolean;
}): Promise<AdminPlatformAnalyticsPayload> {
  const now = new Date();
  const range = resolveAnalyticsDateRange(
    params.preset,
    params.from || undefined,
    params.to || undefined,
    now,
  );
  const prevDateKeys = listLagosDateKeys(range.prevStartAt, range.prevEndAt);
  const signal7dRange = resolveAnalyticsDateRange(
    "7d",
    undefined,
    undefined,
    now,
  );

  const rollupBounds = rollupDateBoundsFromKeys(range.dateKeys);
  const prevRollupBounds = rollupDateBoundsFromKeys(prevDateKeys);
  const signal7dRollupBounds = rollupDateBoundsFromKeys(signal7dRange.dateKeys);

  const last24h = new Date(now.getTime() - LAGOS_DAY_MS);
  const last7d = new Date(now.getTime() - ADMIN_SIGNAL_WINDOW_DAYS * LAGOS_DAY_MS);

  const reusePeriodForSignals = range.preset === "7d";

  const periodStoreMetricsPromise = prisma.storeDailyMetric.groupBy({
    by: ["storeId"],
    where: { date: rollupBounds },
    _sum: { sessions: true, whatsappClicks: true },
  });

  const periodStoreOrdersPromise = fetchStoreOrderTotals(
    range.startAt,
    range.endAt,
  );

  const [
    currentOrderDaily,
    previousOrderDaily,
    currentRollupDaily,
    previousRollupDaily,
    funnelData,
    peakHoursTraffic,
    peakHoursOrders,
    sourceBreakdown,
    ordersBySource,
    campaigns,
    eventsLast24h,
    eventsLast7d,
    trackedStoreIds,
    recoverableSummary,
    stores,
    periodStoreMetrics,
    periodStoreOrders,
    signal7dStoreMetrics,
    signal7dStoreOrders,
  ] = await Promise.all([
    fetchPlatformOrderDailyBuckets(range.startAt, range.endAt),
    fetchPlatformOrderDailyBuckets(range.prevStartAt, range.prevEndAt),
    prisma.storeDailyMetric.groupBy({
      by: ["date"],
      where: { date: rollupBounds },
      _sum: {
        sessions: true,
        uniqueVisitors: true,
        whatsappClicks: true,
      },
    }),
    prisma.storeDailyMetric.groupBy({
      by: ["date"],
      where: { date: prevRollupBounds },
      _sum: {
        sessions: true,
        uniqueVisitors: true,
        whatsappClicks: true,
      },
    }),
    fetchPlatformFunnelCounts(range, rollupBounds),
    fetchPlatformPeakHoursTraffic(range, rollupBounds),
    fetchPlatformPeakHoursOrders(range.startAt, range.endAt),
    fetchPlatformSourceBreakdown(rollupBounds),
    fetchPlatformOrdersBySource(range.startAt, range.endAt),
    fetchPlatformCampaigns(range.startAt, range.endAt),
    prisma.storeAnalyticsEvent.count({ where: { createdAt: { gte: last24h } } }),
    prisma.storeAnalyticsEvent.count({ where: { createdAt: { gte: last7d } } }),
    fetchTrackedStoreIds(),
    fetchPlatformRecoverableOrdersSummary(now),
    prisma.store.findMany({
      select: {
        id: true,
        store_name: true,
        slug: true,
        plan: true,
        planStatus: true,
        planExpiresAt: true,
        maintenanceMode: true,
        suspendedAt: true,
        phone: true,
        metaPixelId: true,
        tiktokPixelId: true,
        ga4MeasurementId: true,
        owner: {
          select: {
            name: true,
            phone: true,
          },
        },
      },
    }),
    periodStoreMetricsPromise,
    periodStoreOrdersPromise,
    reusePeriodForSignals
      ? periodStoreMetricsPromise
      : prisma.storeDailyMetric.groupBy({
          by: ["storeId"],
          where: { date: signal7dRollupBounds },
          _sum: { sessions: true, whatsappClicks: true },
        }),
    reusePeriodForSignals
      ? periodStoreOrdersPromise
      : fetchStoreOrderTotals(signal7dRange.startAt, signal7dRange.endAt),
  ]);

  const curOrders = sumOrderDailyRows(currentOrderDaily);
  const prevOrders = sumOrderDailyRows(previousOrderDaily);

  const curSessions = currentRollupDaily.reduce(
    (sum, r) => sum + (r._sum.sessions ?? 0),
    0,
  );
  const curUniqueVisitors = currentRollupDaily.reduce(
    (sum, r) => sum + (r._sum.uniqueVisitors ?? 0),
    0,
  );
  const curWhatsappClicks = currentRollupDaily.reduce(
    (sum, r) => sum + (r._sum.whatsappClicks ?? 0),
    0,
  );

  const prevSessions = previousRollupDaily.reduce(
    (sum, r) => sum + (r._sum.sessions ?? 0),
    0,
  );
  const prevUniqueVisitors = previousRollupDaily.reduce(
    (sum, r) => sum + (r._sum.uniqueVisitors ?? 0),
    0,
  );
  const prevWhatsappClicks = previousRollupDaily.reduce(
    (sum, r) => sum + (r._sum.whatsappClicks ?? 0),
    0,
  );

  // Store counts, tier breakdown, and pixel health from the single minimal stores fetch.
  const nowMs = now.getTime();
  let activeStores = 0;
  let maintenanceStores = 0;
  let suspendedStores = 0;
  let tierFree = 0;
  let tierGrow = 0;
  let tierPro = 0;
  let activeGrow = 0;
  let activePro = 0;
  let metaActiveCount = 0;
  let tiktokActiveCount = 0;
  let ga4ActiveCount = 0;
  let anyPixelActiveCount = 0;
  let misconfiguredPixelStoreCount = 0;

  for (const store of stores) {
    if (store.suspendedAt) {
      suspendedStores += 1;
    } else if (store.maintenanceMode) {
      maintenanceStores += 1;
    } else {
      activeStores += 1;
    }

    const plan = store.plan as StorePlanValue;
    const planStatus = store.planStatus as StorePlanStatusValue;
    const activePaid = isStorePlanActivePaid({
      plan,
      planStatus,
      planExpiresAt: store.planExpiresAt,
      nowMs,
    });

    if (plan === "GROW") {
      tierGrow += 1;
      if (activePaid) activeGrow += 1;
    } else if (plan === "PRO") {
      tierPro += 1;
      if (activePaid) activePro += 1;
    } else {
      tierFree += 1;
    }

    const pixelDiag = inspectStorePixels(store);
    if (pixelDiag.metaPixelId) metaActiveCount += 1;
    if (pixelDiag.tiktokPixelId) tiktokActiveCount += 1;
    if (pixelDiag.ga4MeasurementId) ga4ActiveCount += 1;
    if (pixelDiag.activeProviders.length > 0) {
      anyPixelActiveCount += 1;
      if (!pixelDiag.validation.valid) {
        misconfiguredPixelStoreCount += 1;
      }
    }
  }

  const periodMetricsByStore = new Map(
    periodStoreMetrics.map((row) => [
      row.storeId,
      {
        sessions: row._sum.sessions ?? 0,
        whatsappClicks: row._sum.whatsappClicks ?? 0,
      },
    ]),
  );

  const signal7dMetricsByStore = new Map(
    signal7dStoreMetrics.map((row) => [
      row.storeId,
      {
        sessions: row._sum.sessions ?? 0,
        whatsappClicks: row._sum.whatsappClicks ?? 0,
      },
    ]),
  );

  const activeWithTrafficIds = new Set<string>();
  for (const [storeId, m] of periodMetricsByStore.entries()) {
    if (m.sessions > 0 || m.whatsappClicks > 0) activeWithTrafficIds.add(storeId);
  }
  for (const [storeId, o] of periodStoreOrders.entries()) {
    if (o.orders > 0 || o.paidGmv > 0) activeWithTrafficIds.add(storeId);
  }

  const totalStores = stores.length;
  const storesWithActiveTracking = trackedStoreIds.size;
  const storesWithZeroLifetimeEvents = Math.max(
    0,
    totalStores - storesWithActiveTracking,
  );

  const { leaderboard, atRiskPaidStores, hotFreeUpgradeLeads } =
    buildStoreLeaderboardAndSignals({
      stores: stores.map((s) => ({
        id: s.id,
        store_name: s.store_name,
        slug: s.slug,
        plan: s.plan as StorePlanValue,
        planStatus: s.planStatus as StorePlanStatusValue,
        planExpiresAt: s.planExpiresAt,
        suspendedAt: s.suspendedAt,
        phone: s.phone,
        metaPixelId: s.metaPixelId,
        tiktokPixelId: s.tiktokPixelId,
        ga4MeasurementId: s.ga4MeasurementId,
        ownerName: s.owner.name,
        ownerPhone: s.owner.phone,
      })),
      periodMetricsByStore,
      periodOrdersByStore: periodStoreOrders,
      metrics7dByStore: signal7dMetricsByStore,
      orders7dByStore: signal7dStoreOrders,
      trackedStoreIds,
      sortBy: params.sortBy,
      limit: ADMIN_LEADERBOARD_LIMIT,
      nowMs,
    });

  const dailyTrend = buildPlatformDailyTrend(
    range.dateKeys,
    currentOrderDaily,
    currentRollupDaily.map((r) => ({
      date: r.date,
      sessions: r._sum.sessions ?? 0,
      whatsappClicks: r._sum.whatsappClicks ?? 0,
    })),
  );

  const previousDailyTrend = buildPlatformDailyTrend(
    prevDateKeys,
    previousOrderDaily,
    previousRollupDaily.map((r) => ({
      date: r.date,
      sessions: r._sum.sessions ?? 0,
      whatsappClicks: r._sum.whatsappClicks ?? 0,
    })),
  );

  const { channels, totalSessions: channelTotalSessions } =
    buildPlatformChannels(sourceBreakdown, ordersBySource);

  const curConvRate = safeRate(curOrders.orders, curSessions);
  const prevConvRate = safeRate(prevOrders.orders, prevSessions);
  const curAov = computePlatformAov(curOrders.confirmedGmv, curOrders.orders);
  const prevAov = computePlatformAov(
    prevOrders.confirmedGmv,
    prevOrders.orders,
  );

  return {
    generatedAt: now.toISOString(),
    timezone: LAGOS_TIMEZONE,
    cache: {
      tag: ADMIN_ANALYTICS_CACHE_TAG,
      ttlSeconds: ADMIN_ANALYTICS_CACHE_TTL_SECONDS,
      bypassed: params.cacheBypassed,
    },
    range: buildResolvedRangeMeta(range),
    sortBy: params.sortBy,
    kpis: {
      sessions: buildAdminKpi(curSessions, prevSessions),
      uniqueVisitors: buildAdminKpi(curUniqueVisitors, prevUniqueVisitors),
      paidGmv: buildAdminCurrencyKpi(curOrders.paidGmv, prevOrders.paidGmv),
      pendingGmv: buildAdminCurrencyKpi(
        curOrders.pendingGmv,
        prevOrders.pendingGmv,
      ),
      confirmedGmv: buildAdminCurrencyKpi(
        curOrders.confirmedGmv,
        prevOrders.confirmedGmv,
      ),
      confirmedOrders: buildAdminKpi(curOrders.orders, prevOrders.orders),
      platformConversionRate: buildAdminKpi(curConvRate, prevConvRate),
      platformAov: buildAdminCurrencyKpi(curAov, prevAov),
      whatsappClicks: buildAdminKpi(curWhatsappClicks, prevWhatsappClicks),
      stores: {
        total: totalStores,
        active: activeStores,
        activeWithTrafficInPeriod: activeWithTrafficIds.size,
        maintenance: maintenanceStores,
        suspended: suspendedStores,
        tiers: {
          FREE: tierFree,
          GROW: tierGrow,
          PRO: tierPro,
        },
        payingStores: {
          total: tierGrow + tierPro,
          grow: tierGrow,
          pro: tierPro,
          activeTotal: activeGrow + activePro,
          activeGrow,
          activePro,
        },
      },
    },
    funnel: buildPlatformFunnel(
      { ...funnelData.counts, confirmedOrders: curOrders.orders },
      funnelData.usesRollupFallback,
    ),
    peakHours: buildPlatformPeakHours(peakHoursTraffic, peakHoursOrders),
    dailyTrend,
    previousDailyTrend,
    attribution: {
      channels,
      campaigns,
      totalSessions: channelTotalSessions,
    },
    health: {
      eventsLast24h,
      eventsLast7d,
      storesWithActiveTracking,
      storesWithZeroLifetimeEvents,
      trackingAdoptionRate: safeRate(storesWithActiveTracking, totalStores),
      pixels: {
        metaActiveCount,
        tiktokActiveCount,
        ga4ActiveCount,
        anyPixelActiveCount,
        misconfiguredPixelStoreCount,
      },
      recoverableOrders: {
        count: recoverableSummary.count,
        totalRecoverableNaira: recoverableSummary.totalRecoverableNaira,
        formattedCompact: formatCompactNaira(
          recoverableSummary.totalRecoverableNaira,
        ),
        formattedExact: formatExactNaira(
          recoverableSummary.totalRecoverableNaira,
        ),
        affectedStoresCount: recoverableSummary.affectedStoresCount,
      },
    },
    leaderboard,
    signals: {
      windowDays: ADMIN_SIGNAL_WINDOW_DAYS,
      atRiskPaidStores,
      hotFreeUpgradeLeads,
    },
  };
}

/**
 * Platform-wide Admin Analytics query.
 * Strictly verifies admin RBAC (`requireAdmin()`) before reading cache or Prisma.
 */
export async function getAdminPlatformAnalytics(
  input: AdminAnalyticsQueryInput = {},
): Promise<AdminPlatformAnalyticsPayload> {
  await requireAdmin();

  const preset = normalizeRangePreset(input.range);
  const from = preset === "custom" ? input.from ?? "" : "";
  const to = preset === "custom" ? input.to ?? "" : "";
  const sortBy = normalizeLeaderboardSort(input.sortBy);

  if (input.forceRefresh) {
    return computeAdminPlatformAnalytics({
      preset,
      from,
      to,
      sortBy,
      cacheBypassed: true,
    });
  }

  const cached = unstable_cache(
    async () =>
      computeAdminPlatformAnalytics({
        preset,
        from,
        to,
        sortBy,
        cacheBypassed: false,
      }),
    ["admin-platform-analytics", "v1", preset, from, to, sortBy],
    {
      tags: [ADMIN_ANALYTICS_CACHE_TAG],
      revalidate: ADMIN_ANALYTICS_CACHE_TTL_SECONDS,
    },
  );

  return cached();
}

/**
 * Per-store Admin Inspector query.
 * Strictly verifies admin RBAC (`requireAdmin()`) before touching Prisma, then
 * reuses the vendor `queries.ts` + `recovery.ts` pipeline with admin override
 * (full un-gated PRO dataset) alongside store metadata and ad pixel diagnostics.
 */
export async function getAdminStoreAnalyticsInspection(
  storeId: string,
  input: AnalyticsRangeInput = {},
): Promise<AdminStoreAnalyticsInspection | null> {
  const actor = await requireAdmin();

  const trimmedStoreId = typeof storeId === "string" ? storeId.trim() : "";
  if (!trimmedStoreId) {
    return null;
  }

  const [store, rawAnalytics] = await Promise.all([
    prisma.store.findUnique({
      where: { id: trimmedStoreId },
      select: {
        id: true,
        store_name: true,
        slug: true,
        plan: true,
        planStatus: true,
        planExpiresAt: true,
        maintenanceMode: true,
        suspendedAt: true,
        isVerified: true,
        phone: true,
        metaPixelId: true,
        tiktokPixelId: true,
        ga4MeasurementId: true,
        niche: { select: { name: true } },
        owner: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
          },
        },
      },
    }),
    getVendorAnalyticsForAdmin(trimmedStoreId, input, actor),
  ]);

  if (!store || !rawAnalytics) {
    return null;
  }

  const analytics = applyAdminInspectorOverride(rawAnalytics, actor);
  const plan = store.plan as StorePlanValue;
  const planStatus = store.planStatus as StorePlanStatusValue;
  const computedSubscriptionStatus = computeSubscriptionStatus({
    plan,
    planStatus,
    planExpiresAt: store.planExpiresAt,
  });
  const hasActiveProPlan = isStorePlanActivePaid({
    plan,
    planStatus,
    planExpiresAt: store.planExpiresAt,
  });
  const contactPhone = store.phone?.trim() || store.owner.phone?.trim() || null;

  return {
    inspectedAt: new Date().toISOString(),
    inspectedBy: {
      id: actor.id,
      name: actor.name,
      role: actor.role,
    },
    adminOverrideApplied: true,
    store: {
      id: store.id,
      name: store.store_name,
      slug: store.slug,
      plan,
      planStatus,
      computedSubscriptionStatus,
      planExpiresAt: store.planExpiresAt
        ? store.planExpiresAt.toISOString()
        : null,
      hasActiveProPlan,
      maintenanceMode: store.maintenanceMode,
      suspendedAt: store.suspendedAt ? store.suspendedAt.toISOString() : null,
      isVerified: store.isVerified,
      nicheName: store.niche?.name ?? null,
      owner: {
        id: store.owner.id,
        name: store.owner.name,
        email: store.owner.email,
        phone: contactPhone,
        whatsappUrl: buildOwnerWhatsappUrl(contactPhone, store.store_name),
      },
    },
    pixels: inspectStorePixels(store),
    analytics,
  };
}
