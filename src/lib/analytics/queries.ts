// Tenant-scoped vendor analytics query service.
//
// Security model: every entry point resolves the store from the authenticated
// session (`requireAuthStore`) — a `storeId` is never accepted from the client.
// Financial figures come straight from the live `orders` table so they match
// real orders 1:1; traffic figures come from the pre-aggregated daily rollups
// (and the raw event ledger for distinct-session funnel/hourly views).

import { unstable_cache } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/src/lib/prisma";
import { requireAuthStore, AuthError } from "@/src/lib/auth/session";
import { hasAllowedAdminRole, type AdminRole } from "@/src/lib/auth/roles";
import { checkRateLimit } from "@/src/lib/auth/rate-limit";
import { hasActiveProTemplatePlan } from "@/src/lib/template-access";
import type { StorePlanValue } from "@/src/lib/admin/subscriptions-shared";
import { invalidateVendorAnalytics } from "@/src/lib/cache/invalidate";
import { CACHE_TAGS } from "@/src/lib/cache/tags";
import {
  buildDeviceSlices,
  buildPeakHours,
  buildProductRows,
  buildTopLandingPages,
  buildTopRegions,
  buildTrafficChannels,
  computeAverageOrderValue,
  computeRepeatCustomerRate,
  mergeCountMaps,
  mergeHourlyBreakdowns,
  mergeSourceBreakdowns,
  safeRate,
} from "./aggregate";
import { computeDeltaPct } from "./format";
import { applyPlanGating, clampRangeForPlan } from "./gating";
import { deriveNextBestActions } from "./insights";
import { fetchRecoveryOrders } from "./recovery";
import {
  bucketKeyFor,
  enumerateBuckets,
  formatBucketLabel,
  isWithinRawRetention,
  normalizeRangePreset,
  rollupDateKey,
  type AnalyticsRangeInput as BaseAnalyticsRangeInput,
} from "./range";
import {
  LAGOS_DAY_MS,
  LAGOS_TIMEZONE,
  listLagosDateKeys,
  resolveAnalyticsDateRange,
  type ResolvedAnalyticsDateRange,
} from "./timezone";
import {
  computeFunnelStages,
  roundMetric,
  TRAFFIC_SOURCES,
  type AnalyticsCampaignRow,
  type AnalyticsKpiValue,
  type AnalyticsPeakHourBucket,
  type AnalyticsSeriesPoint,
  type AnalyticsTrackingHealth,
  type TrafficSource,
  type VendorAnalyticsPayload,
} from "./shared";

export interface AnalyticsRangeInput extends BaseAnalyticsRangeInput {
  forceRefresh?: boolean;
}

/**
 * A "confirmed" order: not cancelled/abandoned, not a failed payment, and
 * either money has moved (paid/disputed/refunded) or it is a live
 * pay-on-delivery order. Pending online checkouts are excluded until paid.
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

interface StorePlanRow {
  id: string;
  store_name: string;
  slug: string;
  plan: string;
  planStatus: string;
  planExpiresAt: Date | null;
}

interface OrderBucketRow {
  bucket: Date;
  orders: number;
  gross: number;
  net: number;
  paid_revenue: number;
  paid_orders: number;
  pending_revenue: number;
  pending_orders: number;
}

interface WindowTotals {
  orders: number;
  gross: number;
  net: number;
  paidRevenue: number;
  paidOrders: number;
  pendingRevenue: number;
  pendingOrders: number;
  sessions: number;
  uniqueVisitors: number;
  whatsappClicks: number;
}

export type AnalyticsAuthError = {
  success: false;
  error: string;
  code: "UNAUTHENTICATED" | "FORBIDDEN" | "NO_STORE";
};

export function vendorAnalyticsTag(storeId: string): string {
  return CACHE_TAGS.vendorAnalytics(storeId);
}

function storeHasProAnalytics(store: StorePlanRow): boolean {
  return hasActiveProTemplatePlan({
    plan: store.plan as StorePlanValue,
    planStatus: store.planStatus,
    planExpiresAt: store.planExpiresAt,
  });
}

function rollupDateBoundsFromKeys(dateKeys: string[]): { gte: Date; lte: Date } {
  const first = dateKeys[0] ?? "1970-01-01";
  const last = dateKeys[dateKeys.length - 1] ?? first;
  return {
    gte: new Date(`${first}T00:00:00.000Z`),
    lte: new Date(`${last}T00:00:00.000Z`),
  };
}

async function fetchOrderBuckets(
  storeId: string,
  from: Date,
  to: Date,
  granularity: "hour" | "day",
): Promise<OrderBucketRow[]> {
  const unit = granularity === "hour" ? "hour" : "day";
  // `orders.createdAt` is `TIMESTAMP(3)` (UTC without tz); shift to Lagos wall
  // clock before truncating so 23:30 WAT stays in the same day, then convert
  // back to timestamptz so `pg` always parses the bucket instant accurately.
  return prisma.$queryRaw<OrderBucketRow[]>`
    SELECT
      (date_trunc(${unit}, o."createdAt" AT TIME ZONE 'UTC' AT TIME ZONE ${LAGOS_TIMEZONE}) AT TIME ZONE ${LAGOS_TIMEZONE}) AS bucket,
      COUNT(*) FILTER (WHERE ${CONFIRMED_ORDER_SQL})::int AS orders,
      COALESCE(SUM(o."total") FILTER (WHERE ${CONFIRMED_ORDER_SQL}), 0)::float8 AS gross,
      COALESCE(SUM(
        CASE
          WHEN NOT (${CONFIRMED_ORDER_SQL}) THEN 0
          WHEN o."paymentStatus" = 'refunded' THEN 0
          ELSE o."total" - o."deliveryFee"
        END
      ), 0)::float8 AS net,
      COALESCE(SUM(o."total") FILTER (WHERE o."paymentStatus" = 'paid'), 0)::float8 AS paid_revenue,
      COUNT(*) FILTER (WHERE o."paymentStatus" = 'paid')::int AS paid_orders,
      COALESCE(SUM(o."total") FILTER (WHERE o."paymentStatus" = 'pending'), 0)::float8 AS pending_revenue,
      COUNT(*) FILTER (WHERE o."paymentStatus" = 'pending')::int AS pending_orders
    FROM "orders" o
    WHERE o."storeId" = ${storeId}
      AND o."createdAt" >= ${from}
      AND o."createdAt" < ${to}
      AND o."status" NOT IN ('cancelled', 'abandoned')
      AND o."paymentStatus" <> 'failed'
    GROUP BY 1
  `;
}

async function fetchHourlyTraffic(
  storeId: string,
  from: Date,
  to: Date,
): Promise<Array<{ bucket: Date; sessions: number; whatsapp: number }>> {
  return prisma.$queryRaw`
    SELECT
      (date_trunc('hour', e."created_at" AT TIME ZONE 'UTC' AT TIME ZONE ${LAGOS_TIMEZONE}) AT TIME ZONE ${LAGOS_TIMEZONE}) AS bucket,
      COUNT(DISTINCT e."session_id")::int AS sessions,
      COUNT(*) FILTER (WHERE e."event_type" = 'WHATSAPP_CLICK')::int AS whatsapp
    FROM "store_analytics_events" e
    WHERE e."store_id" = ${storeId}
      AND e."created_at" >= ${from}
      AND e."created_at" < ${to}
      AND ${NOT_ORDER_MARKER_SQL}
    GROUP BY 1
  `;
}

function sumOrderBuckets(rows: OrderBucketRow[]) {
  return rows.reduce(
    (acc, row) => ({
      orders: acc.orders + Number(row.orders),
      gross: acc.gross + Number(row.gross),
      net: acc.net + Number(row.net),
      paidRevenue: acc.paidRevenue + Number(row.paid_revenue),
      paidOrders: acc.paidOrders + Number(row.paid_orders),
      pendingRevenue: acc.pendingRevenue + Number(row.pending_revenue),
      pendingOrders: acc.pendingOrders + Number(row.pending_orders),
    }),
    {
      orders: 0,
      gross: 0,
      net: 0,
      paidRevenue: 0,
      paidOrders: 0,
      pendingRevenue: 0,
      pendingOrders: 0,
    },
  );
}

/**
 * Daily rollup rows for a window. Fetched exactly once per window and shared
 * by the series, the KPI totals, and the source/device/landing/geo/hourly
 * breakdowns (zero duplicate rollup fetches).
 */
async function fetchRollupRows(
  storeId: string,
  dateKeys: string[],
  withBreakdowns: boolean,
) {
  return prisma.storeDailyMetric.findMany({
    where: { storeId, date: rollupDateBoundsFromKeys(dateKeys) },
    select: {
      date: true,
      sessions: true,
      uniqueVisitors: true,
      whatsappClicks: true,
      sourceBreakdown: withBreakdowns,
      deviceBreakdown: withBreakdowns,
      landingPages: withBreakdowns,
      geoBreakdown: withBreakdowns,
      hourlyBreakdown: withBreakdowns,
    },
  });
}

type RollupRows = Awaited<ReturnType<typeof fetchRollupRows>>;

async function buildSeries(
  storeId: string,
  from: Date,
  to: Date,
  dateKeys: string[],
  granularity: "hour" | "day",
  rollupsPromise: Promise<RollupRows>,
): Promise<{ series: AnalyticsSeriesPoint[]; totals: WindowTotals }> {
  // Orders, rollups and (for single-day windows) hourly traffic run concurrently.
  const [orderRows, rollups, hourly] = await Promise.all([
    fetchOrderBuckets(storeId, from, to, granularity),
    rollupsPromise,
    granularity === "hour"
      ? fetchHourlyTraffic(storeId, from, to)
      : Promise.resolve([]),
  ]);

  const bucketKeys =
    granularity === "hour" ? enumerateBuckets(from, to, "hour") : dateKeys;
  const points = new Map<string, AnalyticsSeriesPoint>(
    bucketKeys.map((key) => [
      key,
      {
        bucket: key,
        label: formatBucketLabel(key, granularity),
        sales: 0,
        orders: 0,
        sessions: 0,
        whatsappClicks: 0,
      },
    ]),
  );

  for (const row of orderRows) {
    const point = points.get(bucketKeyFor(new Date(row.bucket), granularity));
    if (!point) continue;
    point.sales = roundMetric(point.sales + Number(row.gross), 2);
    point.orders += Number(row.orders);
  }

  if (granularity === "hour") {
    for (const row of hourly) {
      const point = points.get(bucketKeyFor(new Date(row.bucket), "hour"));
      if (!point) continue;
      point.sessions += Number(row.sessions);
      point.whatsappClicks += Number(row.whatsapp);
    }
  } else {
    for (const row of rollups) {
      const point = points.get(rollupDateKey(row.date));
      if (!point) continue;
      point.sessions += row.sessions;
      point.whatsappClicks += row.whatsappClicks;
    }
  }

  const orderTotals = sumOrderBuckets(orderRows);
  return {
    series: [...points.values()],
    totals: {
      ...orderTotals,
      sessions: rollups.reduce((sum, r) => sum + r.sessions, 0),
      uniqueVisitors: rollups.reduce((sum, r) => sum + r.uniqueVisitors, 0),
      whatsappClicks: rollups.reduce((sum, r) => sum + r.whatsappClicks, 0),
    },
  };
}

function kpi(current: number, previous: number | null): AnalyticsKpiValue {
  return {
    value: roundMetric(current, 2),
    previous: previous === null ? null : roundMetric(previous, 2),
    changePercent: previous === null ? null : computeDeltaPct(current, previous),
  };
}

/** Funnel traffic counts only; confirmed orders are merged in by the caller. */
async function fetchFunnelCounts(
  storeId: string,
  range: ResolvedAnalyticsDateRange,
) {
  if (isWithinRawRetention(range.startAt)) {
    const [row] = await prisma.$queryRaw<
      Array<{ sessions: number; product_views: number; cart_adds: number; intent: number }>
    >`
      SELECT
        COUNT(DISTINCT e."session_id")::int AS sessions,
        COUNT(DISTINCT e."session_id") FILTER (WHERE e."event_type" = 'PRODUCT_VIEW')::int AS product_views,
        COUNT(DISTINCT e."session_id") FILTER (WHERE e."event_type" = 'ADD_TO_CART')::int AS cart_adds,
        COUNT(DISTINCT e."session_id") FILTER (
          WHERE e."event_type" IN ('WHATSAPP_CLICK', 'CHECKOUT_START')
        )::int AS intent
      FROM "store_analytics_events" e
      WHERE e."store_id" = ${storeId}
        AND e."created_at" >= ${range.startAt}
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

  // Older than raw retention: fall back to (event-count) rollups.
  const agg = await prisma.storeDailyMetric.aggregate({
    where: { storeId, date: rollupDateBoundsFromKeys(range.dateKeys) },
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

async function fetchOrdersBySource(
  storeId: string,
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
        e."traffic_source" AS source
      FROM "store_analytics_events" e
      WHERE e."store_id" = ${storeId}
        AND e."event_type" = 'CHECKOUT_START'
        AND e."metadata" ->> 'stage' = 'order_created'
        AND e."created_at" >= ${new Date(from.getTime() - LAGOS_DAY_MS)}
        AND e."created_at" < ${new Date(to.getTime() + LAGOS_DAY_MS)}
      ORDER BY e."metadata" ->> 'orderId', e."created_at" ASC
    ) link
    JOIN "orders" o ON o."id" = link.order_id AND o."storeId" = ${storeId}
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

async function fetchCampaigns(
  storeId: string,
  from: Date,
  to: Date,
): Promise<AnalyticsCampaignRow[]> {
  const rows = await prisma.$queryRaw<
    Array<{ campaign: string; source: string; sessions: number; whatsapp: number; checkouts: number }>
  >`
    SELECT
      e."utm_campaign" AS campaign,
      MODE() WITHIN GROUP (ORDER BY e."traffic_source") AS source,
      COUNT(DISTINCT e."session_id")::int AS sessions,
      COUNT(*) FILTER (WHERE e."event_type" = 'WHATSAPP_CLICK')::int AS whatsapp,
      COUNT(*) FILTER (
        WHERE e."event_type" = 'CHECKOUT_START' AND ${NOT_ORDER_MARKER_SQL}
      )::int AS checkouts
    FROM "store_analytics_events" e
    WHERE e."store_id" = ${storeId}
      AND e."created_at" >= ${from}
      AND e."created_at" < ${to}
      AND e."utm_campaign" IS NOT NULL
    GROUP BY e."utm_campaign"
    ORDER BY sessions DESC
    LIMIT 10
  `;
  return rows.map((row) => {
    const source = (TRAFFIC_SOURCES as readonly string[]).includes(row.source)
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

async function fetchProductPerformance(
  storeId: string,
  from: Date,
  to: Date,
  dateKeys: string[],
) {
  const [rollups, sales] = await Promise.all([
    prisma.storeProductDailyMetric.groupBy({
      by: ["productId"],
      where: { storeId, date: rollupDateBoundsFromKeys(dateKeys) },
      _sum: { views: true, cartAdds: true, whatsappClicks: true },
    }),
    prisma.$queryRaw<Array<{ product_id: string; units: number; revenue: number }>>`
      SELECT
        oi."productId" AS product_id,
        COALESCE(SUM(oi."quantity"), 0)::int AS units,
        COALESCE(SUM(oi."quantity" * COALESCE(oi."discountPrice", oi."price")), 0)::float8 AS revenue
      FROM "order_items" oi
      JOIN "orders" o ON o."id" = oi."orderId"
      WHERE o."storeId" = ${storeId}
        AND o."createdAt" >= ${from}
        AND o."createdAt" < ${to}
        AND o."paymentStatus" <> 'refunded'
        AND ${CONFIRMED_ORDER_SQL}
      GROUP BY oi."productId"
    `,
  ]);

  const productIds = [
    ...new Set([
      ...rollups.map((r) => r.productId),
      ...sales.map((s) => s.product_id),
    ]),
  ];
  const meta = productIds.length
    ? await prisma.product.findMany({
        where: { storeId, id: { in: productIds } },
        select: {
          id: true,
          name: true,
          slug: true,
          quantity: true,
          availability: true,
          images: {
            select: { url: true },
            orderBy: [{ isThumbnail: "desc" }, { order: "asc" }],
            take: 1,
          },
        },
      })
    : [];

  return buildProductRows(
    rollups.map((r) => ({
      productId: r.productId,
      views: r._sum.views ?? 0,
      cartAdds: r._sum.cartAdds ?? 0,
      whatsappClicks: r._sum.whatsappClicks ?? 0,
    })),
    sales.map((s) => ({
      productId: s.product_id,
      unitsSold: Number(s.units),
      revenue: Number(s.revenue),
    })),
    meta.map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      imageUrl: p.images[0]?.url ?? null,
      stockQuantity: p.quantity,
      availability: p.availability,
    })),
  );
}

async function fetchBuyerSplit(storeId: string, from: Date, to: Date) {
  const [row] = await prisma.$queryRaw<
    Array<{
      new_buyers: number;
      returning_buyers: number;
      paid_buyers: number;
      repeat_paid_buyers: number;
    }>
  >`
    SELECT
      COUNT(*) FILTER (WHERE first_confirmed_at >= ${from} AND period_confirmed > 0)::int AS new_buyers,
      COUNT(*) FILTER (WHERE first_confirmed_at < ${from} AND period_confirmed > 0)::int AS returning_buyers,
      COUNT(*) FILTER (WHERE period_paid > 0)::int AS paid_buyers,
      COUNT(*) FILTER (WHERE period_paid > 0 AND total_paid > 1)::int AS repeat_paid_buyers
    FROM (
      SELECT
        o."customerId",
        MIN(o."createdAt") FILTER (WHERE ${CONFIRMED_ORDER_SQL}) AS first_confirmed_at,
        COUNT(*) FILTER (
          WHERE ${CONFIRMED_ORDER_SQL} AND o."createdAt" >= ${from} AND o."createdAt" < ${to}
        )::int AS period_confirmed,
        COUNT(*) FILTER (
          WHERE o."paymentStatus" = 'paid'
            AND o."status" NOT IN ('cancelled', 'abandoned')
            AND o."createdAt" >= ${from}
            AND o."createdAt" < ${to}
        )::int AS period_paid,
        COUNT(*) FILTER (
          WHERE o."paymentStatus" = 'paid'
            AND o."status" NOT IN ('cancelled', 'abandoned')
        )::int AS total_paid
      FROM "orders" o
      WHERE o."storeId" = ${storeId}
        AND o."createdAt" < ${to}
        AND o."status" NOT IN ('cancelled', 'abandoned')
        AND o."paymentStatus" <> 'failed'
      GROUP BY o."customerId"
    ) buyers
  `;

  const newBuyers = Number(row?.new_buyers ?? 0);
  const returningBuyers = Number(row?.returning_buyers ?? 0);
  const totalBuyers = newBuyers + returningBuyers;
  const paidBuyers = Number(row?.paid_buyers ?? 0);
  const repeatPaidBuyers = Number(row?.repeat_paid_buyers ?? 0);

  return {
    newBuyers,
    returningBuyers,
    totalBuyers,
    returningRate: safeRate(returningBuyers, totalBuyers),
    paidBuyers,
    repeatPaidBuyers,
    repeatCustomerRate: computeRepeatCustomerRate(repeatPaidBuyers, paidBuyers),
  };
}

async function fetchPeakHours(
  storeId: string,
  from: Date,
  to: Date,
  rollupsPromise: Promise<RollupRows>,
): Promise<AnalyticsPeakHourBucket[]> {
  const ordersByHourPromise = prisma.$queryRaw<Array<{ hour: number; orders: number }>>`
    SELECT
      EXTRACT(HOUR FROM (o."createdAt" AT TIME ZONE 'UTC' AT TIME ZONE ${LAGOS_TIMEZONE}))::int AS hour,
      COUNT(*)::int AS orders
    FROM "orders" o
    WHERE o."storeId" = ${storeId}
      AND o."createdAt" >= ${from}
      AND o."createdAt" < ${to}
      AND ${CONFIRMED_ORDER_SQL}
    GROUP BY 1
  `;

  if (isWithinRawRetention(from)) {
    const [trafficRows, orderRows] = await Promise.all([
      prisma.$queryRaw<Array<{ hour: number; sessions: number; whatsapp: number }>>`
        SELECT
          EXTRACT(HOUR FROM (e."created_at" AT TIME ZONE 'UTC' AT TIME ZONE ${LAGOS_TIMEZONE}))::int AS hour,
          COUNT(DISTINCT e."session_id")::int AS sessions,
          COUNT(*) FILTER (WHERE e."event_type" = 'WHATSAPP_CLICK')::int AS whatsapp
        FROM "store_analytics_events" e
        WHERE e."store_id" = ${storeId}
          AND e."created_at" >= ${from}
          AND e."created_at" < ${to}
          AND ${NOT_ORDER_MARKER_SQL}
        GROUP BY 1
      `,
      ordersByHourPromise,
    ]);

    const trafficMap = new Map<number, { sessions: number; whatsappClicks: number }>(
      trafficRows.map((r) => [
        Number(r.hour),
        { sessions: Number(r.sessions), whatsappClicks: Number(r.whatsapp) },
      ]),
    );
    const ordersMap = new Map<number, number>(
      orderRows.map((r) => [Number(r.hour), Number(r.orders)]),
    );
    return buildPeakHours(trafficMap, ordersMap);
  }

  const [rollups, orderRows] = await Promise.all([
    rollupsPromise,
    ordersByHourPromise,
  ]);
  const trafficMap = mergeHourlyBreakdowns(rollups);
  const ordersMap = new Map<number, number>(
    orderRows.map((r) => [Number(r.hour), Number(r.orders)]),
  );
  return buildPeakHours(trafficMap, ordersMap);
}

async function fetchTrackingHealth(
  storeId: string,
  generatedAt: string,
): Promise<AnalyticsTrackingHealth> {
  const agg = await prisma.storeAnalyticsEvent.aggregate({
    where: { storeId },
    _max: { createdAt: true },
    _count: { _all: true },
  });
  const totalLifetimeEvents = agg._count._all;
  const lastEventAt = agg._max.createdAt ? agg._max.createdAt.toISOString() : null;
  return {
    isTrackingActive: totalLifetimeEvents > 0,
    lastEventAt,
    lastUpdatedAt: generatedAt,
    totalLifetimeEvents,
  };
}

/**
 * Computes the full (ungated) payload in one parallel `Promise.all` batch.
 * Pro-only queries are skipped when the store lacks Grow/Pro analytics, and
 * `applyPlanGating` strips locked sections on the server before returning.
 */
async function computeVendorAnalytics(
  store: StorePlanRow,
  input: AnalyticsRangeInput,
  computePro: boolean,
  actualHasPro: boolean = computePro,
): Promise<VendorAnalyticsPayload> {
  const requested = normalizeRangePreset(input.range);
  const { effective, locked } = clampRangeForPlan(requested, computePro);
  const range = resolveAnalyticsDateRange(effective, input.from, input.to);
  const prevDateKeys = listLagosDateKeys(range.prevStartAt, range.prevEndAt);
  const generatedAt = new Date().toISOString();

  // Single concurrent batch: shared rollup promises eliminate duplicate queries.
  const currentRollups = fetchRollupRows(store.id, range.dateKeys, true);
  const previousRollups = computePro
    ? fetchRollupRows(store.id, prevDateKeys, false)
    : null;

  const [
    current,
    previous,
    rollups,
    products,
    customers,
    previousCustomers,
    trackingHealth,
    funnelData,
    recovery,
    ordersBySource,
    campaigns,
    peakHours,
  ] = await Promise.all([
    buildSeries(
      store.id,
      range.startAt,
      range.endAt,
      range.dateKeys,
      range.granularity,
      currentRollups,
    ),
    previousRollups
      ? buildSeries(
          store.id,
          range.prevStartAt,
          range.prevEndAt,
          prevDateKeys,
          range.granularity,
          previousRollups,
        )
      : Promise.resolve(null),
    currentRollups,
    fetchProductPerformance(store.id, range.startAt, range.endAt, range.dateKeys),
    fetchBuyerSplit(store.id, range.startAt, range.endAt),
    computePro
      ? fetchBuyerSplit(store.id, range.prevStartAt, range.prevEndAt)
      : Promise.resolve(null),
    fetchTrackingHealth(store.id, generatedAt),
    fetchFunnelCounts(store.id, range),
    fetchRecoveryOrders({
      storeId: store.id,
      storeName: store.store_name,
      storeSlug: store.slug,
    }),
    computePro
      ? fetchOrdersBySource(store.id, range.startAt, range.endAt)
      : Promise.resolve(null),
    computePro
      ? fetchCampaigns(store.id, range.startAt, range.endAt)
      : Promise.resolve(null),
    computePro
      ? fetchPeakHours(store.id, range.startAt, range.endAt, currentRollups)
      : Promise.resolve(null),
  ]);

  const cur = current.totals;
  const prev = previous?.totals ?? null;

  const funnel = {
    ...computeFunnelStages({ ...funnelData.counts, confirmedOrders: cur.orders }),
    usesRollupFallback: funnelData.usesRollupFallback,
  };

  const sources = mergeSourceBreakdowns(rollups);
  const traffic =
    ordersBySource && campaigns
      ? {
          channels: buildTrafficChannels(sources, ordersBySource),
          campaigns,
          totalSessions: [...sources.values()].reduce((s, v) => s + v.sessions, 0),
        }
      : null;

  const aov = computeAverageOrderValue(cur.gross, cur.orders);
  const prevAov = prev ? computeAverageOrderValue(prev.gross, prev.orders) : null;

  const kpis = {
    totalSales: kpi(cur.gross, prev?.gross ?? null),
    netSales: kpi(cur.net, prev?.net ?? null),
    paidRevenue: kpi(cur.paidRevenue, prev?.paidRevenue ?? null),
    pendingRevenue: kpi(cur.pendingRevenue, prev?.pendingRevenue ?? null),
    orders: kpi(cur.orders, prev?.orders ?? null),
    sessions: kpi(cur.sessions, prev?.sessions ?? null),
    uniqueVisitors: kpi(cur.uniqueVisitors, prev?.uniqueVisitors ?? null),
    whatsappClicks: kpi(cur.whatsappClicks, prev?.whatsappClicks ?? null),
    orderConversionRate: kpi(
      safeRate(cur.orders, cur.sessions),
      prev ? safeRate(prev.orders, prev.sessions) : null,
    ),
    whatsappConversionRate: kpi(
      safeRate(cur.whatsappClicks, cur.sessions),
      prev ? safeRate(prev.whatsappClicks, prev.sessions) : null,
    ),
    averageOrderValue: kpi(aov, prevAov),
    repeatCustomerRate: kpi(
      customers.repeatCustomerRate,
      previousCustomers ? previousCustomers.repeatCustomerRate : null,
    ),
  };

  const payload: VendorAnalyticsPayload = {
    generatedAt,
    lastEventAt: trackingHealth.lastEventAt,
    trackingHealth,
    store: {
      id: store.id,
      name: store.store_name,
      slug: store.slug,
      plan: (store.plan as "FREE" | "GROW" | "PRO") ?? "FREE",
      hasProAnalytics: actualHasPro,
    },
    range: {
      requested,
      effective,
      requestedRangeLocked: locked,
      from: range.startAt.toISOString(),
      to: range.endAt.toISOString(),
      previousFrom: range.prevStartAt.toISOString(),
      previousTo: range.prevEndAt.toISOString(),
      label: range.label,
      granularity: range.granularity,
    },
    lockedFeatures: [],
    kpis,
    revenueSplit: {
      paidRevenue: roundMetric(cur.paidRevenue, 2),
      pendingRevenue: roundMetric(cur.pendingRevenue, 2),
      paidOrders: cur.paidOrders,
      pendingOrders: cur.pendingOrders,
    },
    series: current.series,
    previousSeries: previous?.series ?? null,
    peakHours,
    funnel,
    traffic,
    recovery,
    nextBestActions: [],
    products: {
      items: products,
      totalCount: products.length,
      truncatedForFreeTier: false,
    },
    audience: {
      devices: buildDeviceSlices(mergeCountMaps(rollups, "deviceBreakdown")),
      topLandingPages: buildTopLandingPages(mergeCountMaps(rollups, "landingPages")),
      topRegions: buildTopRegions(mergeCountMaps(rollups, "geoBreakdown")),
      customers: {
        newBuyers: customers.newBuyers,
        returningBuyers: customers.returningBuyers,
        totalBuyers: customers.totalBuyers,
        returningRate: customers.returningRate,
      },
    },
  };

  payload.nextBestActions = deriveNextBestActions(payload);
  return payload;
}

async function loadStorePlan(storeId: string): Promise<StorePlanRow | null> {
  return prisma.store.findUnique({
    where: { id: storeId },
    select: {
      id: true,
      store_name: true,
      slug: true,
      plan: true,
      planStatus: true,
      planExpiresAt: true,
    },
  });
}

/** Cached + gated payload for an already-authorised store id (server only). */
export async function getVendorAnalyticsForStore(
  storeId: string,
  input: AnalyticsRangeInput,
): Promise<VendorAnalyticsPayload | null> {
  const store = await loadStorePlan(storeId);
  if (!store) return null;
  const hasPro = storeHasProAnalytics(store);
  const preset = normalizeRangePreset(input.range);
  const from = preset === "custom" ? input.from ?? "" : "";
  const to = preset === "custom" ? input.to ?? "" : "";

  if (input.forceRefresh) {
    return applyPlanGating(
      await computeVendorAnalytics(store, { range: preset, from, to }, hasPro),
      hasPro,
    );
  }

  const cached = unstable_cache(
    async () =>
      applyPlanGating(
        await computeVendorAnalytics(store, { range: preset, from, to }, hasPro),
        hasPro,
      ),
    ["vendor-analytics", "v3", store.id, preset, from, to, hasPro ? "pro" : "free"],
    { tags: [vendorAnalyticsTag(store.id)], revalidate: 60 },
  );
  return cached();
}

/**
 * Admin-only override entry point that computes the full un-gated PRO analytics
 * payload (including full funnel, product matrix, peak hours, attribution, and
 * ghost-buyer recovery list) for any store regardless of its subscription tier.
 *
 * Defense-in-depth: verifies `actor.role` is an allowed admin role before
 * touching Prisma and isolates its cache key from vendor-facing cache entries.
 */
export async function getVendorAnalyticsForAdmin(
  storeId: string,
  input: AnalyticsRangeInput,
  actor: { id: string; role: AdminRole },
): Promise<VendorAnalyticsPayload | null> {
  if (!actor || !hasAllowedAdminRole(actor.role)) {
    throw new AuthError("FORBIDDEN", "Forbidden: Admin privileges required.");
  }

  const store = await loadStorePlan(storeId);
  if (!store) return null;

  const actualHasPro = storeHasProAnalytics(store);
  const preset = normalizeRangePreset(input.range);
  const from = preset === "custom" ? input.from ?? "" : "";
  const to = preset === "custom" ? input.to ?? "" : "";

  const computeUngated = async () =>
    applyPlanGating(
      await computeVendorAnalytics(
        store,
        { range: preset, from, to },
        true,
        actualHasPro,
      ),
      true,
    );

  if (input.forceRefresh) {
    return computeUngated();
  }

  const cached = unstable_cache(
    computeUngated,
    [
      "vendor-analytics",
      "v3",
      store.id,
      preset,
      from,
      to,
      "admin-ungated",
      actualHasPro ? "paid" : "free",
    ],
    {
      tags: [vendorAnalyticsTag(store.id), CACHE_TAGS.adminAnalytics()],
      revalidate: 60,
    },
  );
  return cached();
}

/**
 * Session-guarded entry point. The store is always derived from the signed-in
 * seller; any client-supplied store identifier is ignored by design.
 */
export async function getVendorAnalyticsForCurrentStore(
  input: AnalyticsRangeInput,
): Promise<
  | { success: true; data: VendorAnalyticsPayload }
  | AnalyticsAuthError
> {
  const auth = await requireAuthStore();
  if (!auth.success) return auth;

  let bypassCache = false;
  if (input.forceRefresh) {
    const rate = checkRateLimit("analytics:refresh", auth.store.id, 6, 60_000);
    if (rate.allowed) {
      bypassCache = true;
      invalidateVendorAnalytics(auth.store.id, { source: "route" });
    }
  }

  const data = await getVendorAnalyticsForStore(auth.store.id, {
    ...input,
    forceRefresh: bypassCache,
  });
  if (!data) {
    return { success: false, error: "No store found for this user.", code: "NO_STORE" };
  }
  return { success: true, data };
}
