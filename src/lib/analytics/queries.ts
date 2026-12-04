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
import { requireAuthStore } from "@/src/lib/auth/session";
import { hasActiveProTemplatePlan } from "@/src/lib/template-access";
import type { StorePlanValue } from "@/src/lib/admin/subscriptions-shared";
import { CACHE_TAGS } from "@/src/lib/cache/tags";
import {
  buildDeviceSlices,
  buildProductRows,
  buildTopLandingPages,
  buildTopRegions,
  buildTrafficChannels,
  mergeCountMaps,
  mergeSourceBreakdowns,
  safeRate,
} from "./aggregate";
import { applyPlanGating, clampRangeForPlan } from "./gating";
import { fetchRecoveryOrders } from "./recovery";
import {
  ANALYTICS_TIMEZONE,
  DAY_MS,
  bucketKeyFor,
  enumerateBuckets,
  formatBucketLabel,
  getRollupDateRange,
  isWithinRawRetention,
  normalizeRangePreset,
  resolveAnalyticsRange,
  rollupDateKey,
  type AnalyticsRangeInput,
  type ResolvedAnalyticsRange,
} from "./range";
import {
  computeFunnelStages,
  computePercentChange,
  roundMetric,
  TRAFFIC_SOURCES,
  type AnalyticsCampaignRow,
  type AnalyticsKpiValue,
  type AnalyticsSeriesPoint,
  type TrafficSource,
  type VendorAnalyticsPayload,
} from "./shared";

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
}

interface WindowTotals {
  orders: number;
  gross: number;
  net: number;
  sessions: number;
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

function rollupDayWindow(from: Date, to: Date) {
  return getRollupDateRange(from, to);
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
      (date_trunc(${unit}, o."createdAt" AT TIME ZONE 'UTC' AT TIME ZONE ${ANALYTICS_TIMEZONE}) AT TIME ZONE ${ANALYTICS_TIMEZONE}) AS bucket,
      COUNT(*)::int AS orders,
      COALESCE(SUM(o."total"), 0)::float8 AS gross,
      COALESCE(SUM(
        CASE WHEN o."paymentStatus" = 'refunded' THEN 0
             ELSE o."total" - o."deliveryFee" END
      ), 0)::float8 AS net
    FROM "orders" o
    WHERE o."storeId" = ${storeId}
      AND o."createdAt" >= ${from}
      AND o."createdAt" < ${to}
      AND ${CONFIRMED_ORDER_SQL}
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
      (date_trunc('hour', e."created_at" AT TIME ZONE 'UTC' AT TIME ZONE ${ANALYTICS_TIMEZONE}) AT TIME ZONE ${ANALYTICS_TIMEZONE}) AS bucket,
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
    }),
    { orders: 0, gross: 0, net: 0 },
  );
}

/**
 * Daily rollup rows for a window. Fetched exactly once per window and shared
 * by the series, the KPI totals and the source/device/landing/geo breakdowns
 * (previously the same rows were queried twice). `withBreakdowns` is false for
 * the comparison window, which only needs sessions and WhatsApp clicks.
 */
async function fetchRollupRows(
  storeId: string,
  from: Date,
  to: Date,
  withBreakdowns: boolean,
) {
  return prisma.storeDailyMetric.findMany({
    where: { storeId, date: rollupDayWindow(from, to) },
    select: {
      date: true,
      sessions: true,
      whatsappClicks: true,
      sourceBreakdown: withBreakdowns,
      deviceBreakdown: withBreakdowns,
      landingPages: withBreakdowns,
      geoBreakdown: withBreakdowns,
    },
  });
}

type RollupRows = Awaited<ReturnType<typeof fetchRollupRows>>;

async function buildSeries(
  storeId: string,
  from: Date,
  to: Date,
  granularity: "hour" | "day",
  rollupsPromise: Promise<RollupRows>,
): Promise<{ series: AnalyticsSeriesPoint[]; totals: WindowTotals }> {
  // Orders, rollups and (for "today") hourly traffic all run concurrently.
  const [orderRows, rollups, hourly] = await Promise.all([
    fetchOrderBuckets(storeId, from, to, granularity),
    rollupsPromise,
    granularity === "hour"
      ? fetchHourlyTraffic(storeId, from, to)
      : Promise.resolve([]),
  ]);

  const keys = enumerateBuckets(from, to, granularity);
  const points = new Map<string, AnalyticsSeriesPoint>(
    keys.map((key) => [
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
      whatsappClicks: rollups.reduce((sum, r) => sum + r.whatsappClicks, 0),
    },
  };
}

function kpi(current: number, previous: number | null): AnalyticsKpiValue {
  return {
    value: roundMetric(current, 2),
    previous: previous === null ? null : roundMetric(previous, 2),
    changePercent: previous === null ? null : computePercentChange(current, previous),
  };
}

/** Funnel traffic counts only; confirmed orders are merged in by the caller. */
async function fetchFunnelCounts(
  storeId: string,
  range: ResolvedAnalyticsRange,
) {
  if (isWithinRawRetention(range.from)) {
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
        AND e."created_at" >= ${range.from}
        AND e."created_at" < ${range.to}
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
    where: { storeId, date: rollupDayWindow(range.from, range.to) },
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
): Promise<Map<string, number>> {
  const rows = await prisma.$queryRaw<Array<{ source: string; orders: number }>>`
    SELECT link.source, COUNT(*)::int AS orders
    FROM (
      SELECT DISTINCT ON (e."metadata" ->> 'orderId')
        e."metadata" ->> 'orderId' AS order_id,
        e."traffic_source" AS source
      FROM "store_analytics_events" e
      WHERE e."store_id" = ${storeId}
        AND e."event_type" = 'CHECKOUT_START'
        AND e."metadata" ->> 'stage' = 'order_created'
        AND e."created_at" >= ${new Date(from.getTime() - DAY_MS)}
        AND e."created_at" < ${new Date(to.getTime() + DAY_MS)}
      ORDER BY e."metadata" ->> 'orderId', e."created_at" ASC
    ) link
    JOIN "orders" o ON o."id" = link.order_id AND o."storeId" = ${storeId}
    WHERE o."createdAt" >= ${from}
      AND o."createdAt" < ${to}
      AND ${CONFIRMED_ORDER_SQL}
    GROUP BY link.source
  `;
  return new Map(rows.map((r) => [r.source, Number(r.orders)]));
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
) {
  const [rollups, sales] = await Promise.all([
    prisma.storeProductDailyMetric.groupBy({
      by: ["productId"],
      where: { storeId, date: rollupDayWindow(from, to) },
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
    Array<{ new_buyers: number; returning_buyers: number }>
  >`
    SELECT
      COUNT(*) FILTER (WHERE first_at >= ${from})::int AS new_buyers,
      COUNT(*) FILTER (WHERE first_at < ${from})::int AS returning_buyers
    FROM (
      SELECT o."customerId", MIN(o."createdAt") AS first_at
      FROM "orders" o
      WHERE o."storeId" = ${storeId}
        AND o."createdAt" < ${to}
        AND ${CONFIRMED_ORDER_SQL}
      GROUP BY o."customerId"
      HAVING COUNT(*) FILTER (
        WHERE o."createdAt" >= ${from} AND o."createdAt" < ${to}
      ) > 0
    ) buyers
  `;
  const newBuyers = Number(row?.new_buyers ?? 0);
  const returningBuyers = Number(row?.returning_buyers ?? 0);
  const totalBuyers = newBuyers + returningBuyers;
  return {
    newBuyers,
    returningBuyers,
    totalBuyers,
    returningRate: safeRate(returningBuyers, totalBuyers),
  };
}

async function fetchLastEventAt(storeId: string): Promise<string | null> {
  const row = await prisma.storeAnalyticsEvent.findFirst({
    where: { storeId },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });
  return row ? row.createdAt.toISOString() : null;
}

/**
 * Computes the full (ungated) payload. Pro-only sections are skipped when the
 * store lacks Pro analytics so Free stores don't pay for unused queries;
 * `applyPlanGating` then guarantees nothing locked leaves the server.
 */
async function computeVendorAnalytics(
  store: StorePlanRow,
  input: AnalyticsRangeInput,
  hasPro: boolean,
): Promise<VendorAnalyticsPayload> {
  const requested = normalizeRangePreset(input.range);
  const { effective, locked } = clampRangeForPlan(requested, hasPro);
  const range = resolveAnalyticsRange({ ...input, range: effective });

  // One concurrent batch: every query below depends only on the resolved
  // range, so nothing waits on a sibling. Pro-only queries are skipped on Free.
  const currentRollups = fetchRollupRows(store.id, range.from, range.to, true);
  const previousRollups = hasPro
    ? fetchRollupRows(store.id, range.previousFrom, range.previousTo, false)
    : null;

  const [
    current,
    previous,
    rollups,
    products,
    customers,
    lastEventAt,
    funnelData,
    ordersBySource,
    campaigns,
    recovery,
  ] = await Promise.all([
    buildSeries(store.id, range.from, range.to, range.granularity, currentRollups),
    previousRollups
      ? buildSeries(
          store.id,
          range.previousFrom,
          range.previousTo,
          range.granularity,
          previousRollups,
        )
      : Promise.resolve(null),
    currentRollups,
    fetchProductPerformance(store.id, range.from, range.to),
    fetchBuyerSplit(store.id, range.from, range.to),
    fetchLastEventAt(store.id),
    hasPro ? fetchFunnelCounts(store.id, range) : Promise.resolve(null),
    hasPro ? fetchOrdersBySource(store.id, range.from, range.to) : Promise.resolve(null),
    hasPro ? fetchCampaigns(store.id, range.from, range.to) : Promise.resolve(null),
    hasPro
      ? fetchRecoveryOrders({
          storeId: store.id,
          storeName: store.store_name,
          storeSlug: store.slug,
        })
      : Promise.resolve(null),
  ]);

  const cur = current.totals;
  const prev = previous?.totals ?? null;

  const funnel = funnelData
    ? {
        ...computeFunnelStages({ ...funnelData.counts, confirmedOrders: cur.orders }),
        usesRollupFallback: funnelData.usesRollupFallback,
      }
    : null;

  const sources = mergeSourceBreakdowns(rollups);
  const traffic =
    ordersBySource && campaigns
      ? {
          channels: buildTrafficChannels(sources, ordersBySource),
          campaigns,
          totalSessions: [...sources.values()].reduce((s, v) => s + v.sessions, 0),
        }
      : null;

  const aov = cur.orders > 0 ? cur.gross / cur.orders : 0;
  const prevAov = prev ? (prev.orders > 0 ? prev.gross / prev.orders : 0) : null;

  return {
    generatedAt: new Date().toISOString(),
    lastEventAt,
    store: {
      id: store.id,
      name: store.store_name,
      slug: store.slug,
      plan: (store.plan as "FREE" | "GROW" | "PRO") ?? "FREE",
      hasProAnalytics: hasPro,
    },
    range: {
      requested,
      effective,
      requestedRangeLocked: locked,
      from: range.from.toISOString(),
      to: range.to.toISOString(),
      previousFrom: range.previousFrom.toISOString(),
      previousTo: range.previousTo.toISOString(),
      label: range.label,
      granularity: range.granularity,
    },
    lockedFeatures: [],
    kpis: {
      totalSales: kpi(cur.gross, prev?.gross ?? null),
      netSales: kpi(cur.net, prev?.net ?? null),
      orders: kpi(cur.orders, prev?.orders ?? null),
      sessions: kpi(cur.sessions, prev?.sessions ?? null),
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
    },
    series: current.series,
    previousSeries: previous?.series ?? null,
    funnel,
    traffic,
    recovery,
    products: {
      items: products,
      totalCount: products.length,
      truncatedForFreeTier: false,
    },
    audience: {
      devices: buildDeviceSlices(mergeCountMaps(rollups, "deviceBreakdown")),
      topLandingPages: buildTopLandingPages(mergeCountMaps(rollups, "landingPages")),
      topRegions: buildTopRegions(mergeCountMaps(rollups, "geoBreakdown")),
      customers,
    },
  };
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

  const cached = unstable_cache(
    async () =>
      applyPlanGating(
        await computeVendorAnalytics(store, { range: preset, from, to }, hasPro),
        hasPro,
      ),
    ["vendor-analytics", "v2", store.id, preset, from, to, hasPro ? "pro" : "free"],
    { tags: [vendorAnalyticsTag(store.id)], revalidate: 60 },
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
  const data = await getVendorAnalyticsForStore(auth.store.id, input);
  if (!data) {
    return { success: false, error: "No store found for this user.", code: "NO_STORE" };
  }
  return { success: true, data };
}
