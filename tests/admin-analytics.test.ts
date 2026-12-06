import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  ADMIN_ANALYTICS_CACHE_TAG,
  ADMIN_CORE_CHANNELS,
  ADMIN_LEADERBOARD_LIMIT,
  AdminRbacError,
  applyAdminInspectorOverride,
  assertAdminRole,
  buildOwnerWhatsappUrl,
  buildPlatformChannels,
  buildPlatformDailyTrend,
  buildPlatformFunnel,
  buildPlatformPeakHours,
  buildStoreLeaderboardAndSignals,
  classifyAtRiskPaidStore,
  classifyHotFreeUpgradeLead,
  guardAdminOperation,
  inspectStorePixels,
  isAdminPixelProvider,
  type StoreSignalClassificationInput,
} from "@/src/lib/admin/analytics-shared";
import { applyPlanGating } from "@/src/lib/analytics/gating";
import { resolveAnalyticsDateRange } from "@/src/lib/analytics/timezone";
import type { VendorAnalyticsPayload } from "@/src/lib/analytics/shared";

function makeFullFreeStorePayload(): VendorAnalyticsPayload {
  const products = Array.from({ length: 8 }, (_, idx) => ({
    productId: `prod_${idx + 1}`,
    name: `Product ${idx + 1}`,
    slug: `product-${idx + 1}`,
    imageUrl: null,
    views: 60 - idx * 5,
    cartAdds: 12,
    whatsappClicks: 10,
    unitsSold: idx === 0 ? 1 : 4,
    revenue: (8 - idx) * 15_000,
    conversionRate: 8.5,
    whatsappRate: 16.7,
    stockQuantity: idx === 0 ? 2 : 15,
    availability: true,
    opportunityFlag: idx === 0 ? ("LOW_STOCK_WINNER" as const) : ("TOP_CONVERTER" as const),
  }));

  const recoveryOrders = Array.from({ length: 6 }, (_, idx) => ({
    orderId: `ord_rec_${idx + 1}`,
    reference: `SE-REC-${idx + 1}`,
    customerName: `Buyer ${idx + 1}`,
    customerPhone: `0801234567${idx}`,
    total: 25_000,
    paymentStatus: "pending" as const,
    itemCount: 1,
    primaryItemName: "Product 1",
    createdAt: "2026-12-06T10:00:00.000Z",
    minutesUnpaid: 45,
    paymentUrl: `https://sellexplore.shop/free-shop/pay/ord_rec_${idx + 1}?token=signed`,
    whatsappUrl: `https://wa.me/234801234567${idx}?text=hello`,
  }));

  return {
    generatedAt: "2026-12-06T12:00:00.000Z",
    lastEventAt: "2026-12-06T11:55:00.000Z",
    trackingHealth: {
      isTrackingActive: true,
      lastEventAt: "2026-12-06T11:55:00.000Z",
      lastUpdatedAt: "2026-12-06T12:00:00.000Z",
      totalLifetimeEvents: 420,
    },
    store: {
      id: "store_free_1",
      name: "Free Fashion Hub",
      slug: "free-fashion-hub",
      plan: "FREE",
      hasProAnalytics: false,
    },
    range: {
      requested: "30d",
      effective: "30d",
      requestedRangeLocked: false,
      from: "2026-11-06T23:00:00.000Z",
      to: "2026-12-06T23:00:00.000Z",
      previousFrom: "2026-10-07T23:00:00.000Z",
      previousTo: "2026-11-06T23:00:00.000Z",
      label: "Last 30 days",
      granularity: "day",
    },
    lockedFeatures: [],
    kpis: {
      totalSales: { value: 450_000, previous: 300_000, changePercent: 50 },
      netSales: { value: 420_000, previous: 280_000, changePercent: 50 },
      paidRevenue: { value: 400_000, previous: 250_000, changePercent: 60 },
      pendingRevenue: { value: 50_000, previous: 50_000, changePercent: 0 },
      orders: { value: 18, previous: 12, changePercent: 50 },
      sessions: { value: 400, previous: 320, changePercent: 25 },
      uniqueVisitors: { value: 310, previous: 260, changePercent: 19.2 },
      whatsappClicks: { value: 75, previous: 50, changePercent: 50 },
      orderConversionRate: { value: 4.5, previous: 3.8, changePercent: 18.4 },
      whatsappConversionRate: { value: 18.8, previous: 15.6, changePercent: 20.5 },
      averageOrderValue: { value: 25_000, previous: 25_000, changePercent: 0 },
      repeatCustomerRate: { value: 22.2, previous: 15, changePercent: 48 },
    },
    revenueSplit: {
      paidRevenue: 400_000,
      pendingRevenue: 50_000,
      paidOrders: 16,
      pendingOrders: 2,
    },
    series: [
      {
        bucket: "2026-12-06",
        label: "6 Dec",
        sales: 75_000,
        orders: 3,
        sessions: 60,
        whatsappClicks: 14,
      },
    ],
    previousSeries: [
      {
        bucket: "2026-11-06",
        label: "6 Nov",
        sales: 50_000,
        orders: 2,
        sessions: 40,
        whatsappClicks: 8,
      },
    ],
    peakHours: Array.from({ length: 24 }, (_, hour) => ({
      hour,
      label: hour === 0 ? "12am" : hour < 12 ? `${hour}am` : hour === 12 ? "12pm" : `${hour - 12}pm`,
      sessions: hour === 20 ? 45 : 5,
      whatsappClicks: hour === 20 ? 12 : 1,
      orders: hour === 20 ? 4 : 0,
    })),
    funnel: {
      stages: [
        {
          key: "sessions",
          label: "Storefront Sessions",
          count: 400,
          percentOfSessions: 100,
          conversionFromPrevious: null,
          dropOffFromPrevious: null,
        },
        {
          key: "product_views",
          label: "Product Views",
          count: 280,
          percentOfSessions: 70,
          conversionFromPrevious: 70,
          dropOffFromPrevious: 30,
        },
        {
          key: "add_to_cart",
          label: "Added to Cart",
          count: 90,
          percentOfSessions: 22.5,
          conversionFromPrevious: 32.1,
          dropOffFromPrevious: 67.9,
        },
        {
          key: "whatsapp_checkout",
          label: "WhatsApp / Checkout",
          count: 75,
          percentOfSessions: 18.8,
          conversionFromPrevious: 83.3,
          dropOffFromPrevious: 16.7,
        },
        {
          key: "orders",
          label: "Confirmed Orders",
          count: 18,
          percentOfSessions: 4.5,
          conversionFromPrevious: 24,
          dropOffFromPrevious: 76,
        },
      ],
      overallConversionRate: 4.5,
      whatsappToOrderRate: 24,
      usesRollupFallback: false,
    },
    traffic: {
      channels: [
        {
          source: "INSTAGRAM",
          label: "Instagram",
          sessions: 240,
          whatsappClicks: 45,
          checkoutStarts: 25,
          orders: 12,
          revenue: 300_000,
          conversionRate: 5,
          sharePercent: 60,
        },
      ],
      campaigns: [
        {
          campaign: "december-drop",
          source: "INSTAGRAM",
          sessions: 120,
          whatsappClicks: 28,
          checkoutStarts: 14,
          conversionRate: 23.3,
        },
      ],
      totalSessions: 400,
    },
    recovery: {
      orders: recoveryOrders,
      totalUnpaidAmount: 150_000,
      count: 6,
    },
    nextBestActions: [],
    products: {
      items: products,
      totalCount: products.length,
      truncatedForFreeTier: false,
    },
    audience: {
      devices: [
        { device: "MOBILE", label: "Mobile", sessions: 360, sharePercent: 90 },
        { device: "DESKTOP", label: "Desktop", sessions: 30, sharePercent: 7.5 },
        { device: "TABLET", label: "Tablet", sessions: 10, sharePercent: 2.5 },
      ],
      topLandingPages: [{ path: "/", sessions: 250, sharePercent: 62.5 }],
      topRegions: [
        { label: "LA, Nigeria", country: "NG", region: "LA", sessions: 200, sharePercent: 50 },
      ],
      customers: {
        newBuyers: 14,
        returningBuyers: 4,
        totalBuyers: 18,
        returningRate: 22.2,
      },
    },
  };
}

describe("Admin RBAC access rejection", () => {
  it("rejects unauthenticated and non-admin callers before touching Prisma/work", async () => {
    let prismaTouched = false;
    const fakeDbWork = async () => {
      prismaTouched = true;
      return "secret-platform-data";
    };

    await assert.rejects(
      () => guardAdminOperation(async () => null, fakeDbWork),
      (err: unknown) =>
        err instanceof AdminRbacError &&
        err.code === "UNAUTHENTICATED" &&
        err.status === 401,
    );
    assert.equal(prismaTouched, false);

    for (const nonAdminRole of ["USER", "SELLER", "ADMIN", "", null, undefined]) {
      await assert.rejects(
        () =>
          guardAdminOperation(
            async () => ({ id: "user_1", role: nonAdminRole }),
            fakeDbWork,
          ),
        (err: unknown) =>
          err instanceof AdminRbacError &&
          err.code === "FORBIDDEN" &&
          err.status === 403,
      );
    }
    assert.equal(prismaTouched, false);
  });

  it("allows verified SUPER_ADMIN and MODERATOR actors and enforces allowedRoles", async () => {
    const superResult = await guardAdminOperation(
      async () => ({ id: "adm_1", role: "SUPER_ADMIN" }),
      async (actor) => `${actor.id}:${actor.role}`,
    );
    assert.equal(superResult, "adm_1:SUPER_ADMIN");

    const modResult = await guardAdminOperation(
      async () => ({ id: "mod_1", role: "MODERATOR" }),
      async (actor) => `${actor.id}:${actor.role}`,
    );
    assert.equal(modResult, "mod_1:MODERATOR");

    assert.throws(
      () => assertAdminRole({ id: "mod_1", role: "MODERATOR" }, ["SUPER_ADMIN"]),
      (err: unknown) => err instanceof AdminRbacError && err.code === "FORBIDDEN",
    );
  });

  it("guards every exported query and server action with requireAdmin before Prisma/cache", () => {
    const queriesSource = fs.readFileSync(
      path.join(process.cwd(), "src/lib/admin/analytics.queries.ts"),
      "utf8",
    );
    for (const fnName of [
      "getAdminPlatformAnalytics",
      "getAdminStoreAnalyticsInspection",
    ]) {
      const start = queriesSource.indexOf(`export async function ${fnName}`);
      assert.ok(start >= 0, `${fnName} must be exported`);
      const nextExport = queriesSource.indexOf("export async function ", start + 1);
      const body = queriesSource.slice(start, nextExport > start ? nextExport : undefined);
      const authIdx = body.indexOf("await requireAdmin(");
      const prismaIdx = body.indexOf("prisma.");
      const cacheIdx = body.indexOf("unstable_cache(");

      assert.ok(authIdx >= 0, `${fnName} must call await requireAdmin()`);
      if (prismaIdx >= 0) {
        assert.ok(authIdx < prismaIdx, `${fnName} must call requireAdmin() before Prisma`);
      }
      if (cacheIdx >= 0) {
        assert.ok(authIdx < cacheIdx, `${fnName} must call requireAdmin() before unstable_cache`);
      }
    }

    assert.ok(
      queriesSource.includes("ADMIN_ANALYTICS_CACHE_TAG") &&
        ADMIN_ANALYTICS_CACHE_TAG === "admin:analytics",
      "Platform query must tag unstable_cache with admin:analytics",
    );

    const actionsSource = fs.readFileSync(
      path.join(process.cwd(), "src/actions/admin-analytics.actions.ts"),
      "utf8",
    );
    for (const fnName of [
      "refreshAdminAnalyticsAction",
      "refreshStoreAnalyticsCacheAction",
      "clearStoreBrokenPixelAction",
    ]) {
      const start = actionsSource.indexOf(`export async function ${fnName}`);
      assert.ok(start >= 0, `${fnName} must be exported`);
      const nextExport = actionsSource.indexOf("export async function ", start + 1);
      const body = actionsSource.slice(start, nextExport > start ? nextExport : undefined);
      const authIdx = body.indexOf("await requireAdmin(");
      const prismaIdx = body.indexOf("prisma.");
      const invalidateIdx = body.indexOf("invalidate");

      assert.ok(authIdx >= 0, `${fnName} must call await requireAdmin()`);
      if (prismaIdx >= 0) {
        assert.ok(authIdx < prismaIdx, `${fnName} must call requireAdmin() before Prisma`);
      }
      if (invalidateIdx >= 0) {
        assert.ok(
          authIdx < invalidateIdx,
          `${fnName} must call requireAdmin() before cache invalidation`,
        );
      }
    }

    assert.ok(
      actionsSource.includes("logAdminAction(") &&
        actionsSource.includes("ADMIN_AUDIT_ACTIONS.STORE_PIXEL_CLEARED"),
      "clearStoreBrokenPixelAction must write an admin audit log entry",
    );
    assert.ok(
      actionsSource.includes("invalidateStoreShell("),
      "clearStoreBrokenPixelAction must invalidate storefront cache",
    );
  });
});

describe("Platform funnel, peak hours, channels, and Africa/Lagos alignment", () => {
  it("computes accurate 5-stage funnel conversion and drop-off percentages", () => {
    const funnel = buildPlatformFunnel(
      {
        sessions: 1000,
        productViews: 600,
        cartAdds: 240,
        whatsappAndCheckout: 120,
        confirmedOrders: 30,
      },
      false,
    );

    assert.equal(funnel.usesRollupFallback, false);
    assert.equal(funnel.stages.length, 5);
    assert.deepEqual(
      funnel.stages.map((s) => s.key),
      ["sessions", "product_views", "add_to_cart", "whatsapp_checkout", "orders"],
    );

    assert.equal(funnel.stages[0].percentOfSessions, 100);
    assert.equal(funnel.stages[0].conversionFromPrevious, null);

    assert.equal(funnel.stages[1].percentOfSessions, 60);
    assert.equal(funnel.stages[1].conversionFromPrevious, 60);
    assert.equal(funnel.stages[1].dropOffFromPrevious, 40);

    assert.equal(funnel.stages[2].percentOfSessions, 24);
    assert.equal(funnel.stages[2].conversionFromPrevious, 40);
    assert.equal(funnel.stages[2].dropOffFromPrevious, 60);

    assert.equal(funnel.stages[3].percentOfSessions, 12);
    assert.equal(funnel.stages[3].conversionFromPrevious, 50);
    assert.equal(funnel.stages[3].dropOffFromPrevious, 50);

    assert.equal(funnel.stages[4].percentOfSessions, 3);
    assert.equal(funnel.stages[4].conversionFromPrevious, 25);
    assert.equal(funnel.stages[4].dropOffFromPrevious, 75);

    assert.equal(funnel.overallConversionRate, 3);
    assert.equal(funnel.whatsappToOrderRate, 25);

    const zeroFunnel = buildPlatformFunnel(
      {
        sessions: 0,
        productViews: 0,
        cartAdds: 0,
        whatsappAndCheckout: 0,
        confirmedOrders: 0,
      },
      true,
    );
    assert.equal(zeroFunnel.overallConversionRate, 0);
    assert.equal(zeroFunnel.whatsappToOrderRate, 0);
    assert.equal(zeroFunnel.stages[0].percentOfSessions, 0);
  });

  it("zero-fills Lagos daily trend and buckets late-night UTC into the next WAT day", () => {
    // 2026-12-06T23:30:00Z is 2026-12-07 00:30 Africa/Lagos (UTC+1).
    const now = new Date("2026-12-06T23:30:00.000Z");
    const range = resolveAnalyticsDateRange("7d", undefined, undefined, now);

    assert.equal(range.dayCount, 7);
    assert.equal(range.dateKeys[0], "2026-12-01");
    assert.equal(range.dateKeys[6], "2026-12-07");
    assert.equal(range.startAt.toISOString(), "2026-11-30T23:00:00.000Z");
    assert.equal(range.endAt.toISOString(), "2026-12-07T23:00:00.000Z");

    const trend = buildPlatformDailyTrend(
      range.dateKeys,
      [
        {
          // Midnight WAT on 2026-12-07 = 2026-12-06T23:00:00Z
          bucket: new Date("2026-12-06T23:00:00.000Z"),
          orders: 4,
          confirmed_gmv: 120_000,
          paid_gmv: 100_000,
          pending_gmv: 20_000,
        },
      ],
      [
        {
          date: new Date("2026-12-07T00:00:00.000Z"),
          sessions: 85,
          whatsappClicks: 19,
        },
        {
          date: new Date("2026-12-03T00:00:00.000Z"),
          sessions: 40,
          whatsappClicks: 6,
        },
      ],
    );

    assert.equal(trend.length, 7);
    assert.equal(trend[0].dateKey, "2026-12-01");
    assert.equal(trend[0].sessions, 0);
    assert.equal(trend[0].gmv, 0);

    const dec3 = trend.find((p) => p.dateKey === "2026-12-03")!;
    assert.equal(dec3.sessions, 40);
    assert.equal(dec3.whatsappClicks, 6);
    assert.equal(dec3.orders, 0);

    const dec7 = trend.find((p) => p.dateKey === "2026-12-07")!;
    assert.equal(dec7.orders, 4);
    assert.equal(dec7.gmv, 120_000);
    assert.equal(dec7.paidGmv, 100_000);
    assert.equal(dec7.pendingGmv, 20_000);
    assert.equal(dec7.sessions, 85);
    assert.equal(dec7.whatsappClicks, 19);
  });

  it("builds 24-hour WAT peak distribution and always includes the 6 core channels", () => {
    const peak = buildPlatformPeakHours(
      new Map([
        [9, { sessions: 30, whatsappClicks: 5 }],
        [20, { sessions: 120, whatsappClicks: 28 }],
        [21, { sessions: 95, whatsappClicks: 18 }],
      ]),
      new Map([
        [20, 9],
        [21, 6],
      ]),
    );

    assert.equal(peak.timezone, "Africa/Lagos");
    assert.equal(peak.buckets.length, 24);
    assert.equal(peak.busiestHours.length, 3);
    assert.equal(peak.busiestHours[0].hour, 20);
    assert.equal(peak.busiestHours[0].label, "8pm");
    assert.equal(peak.busiestHours[0].orders, 9);

    const { channels, totalSessions } = buildPlatformChannels(
      new Map([
        ["INSTAGRAM", { sessions: 150, whatsappClicks: 30, checkoutStarts: 12 }],
        ["EXPLORE", { sessions: 90, whatsappClicks: 14, checkoutStarts: 8 }],
      ]),
      new Map([
        ["INSTAGRAM", { orders: 10, revenue: 250_000 }],
        ["EXPLORE", { orders: 5, revenue: 110_000 }],
      ]),
    );

    assert.equal(totalSessions, 240);
    for (const core of ADMIN_CORE_CHANNELS) {
      assert.ok(
        channels.some((c) => c.source === core),
        `Core channel ${core} must always be present`,
      );
    }
    assert.equal(channels[0].source, "INSTAGRAM");
    assert.equal(channels[0].revenue, 250_000);
  });
});

describe("At-Risk Paid Store vs. Hot Free Upgrade Lead classification", () => {
  const futureExpiry = new Date("2027-01-15T00:00:00.000Z");
  const pastExpiry = new Date("2026-01-01T00:00:00.000Z");
  const refNowMs = new Date("2026-12-06T12:00:00.000Z").getTime();

  function baseInput(
    overrides: Partial<StoreSignalClassificationInput> = {},
  ): StoreSignalClassificationInput {
    return {
      storeId: "s_1",
      storeName: "Test Store",
      slug: "test-store",
      plan: "GROW",
      planStatus: "ACTIVE",
      planExpiresAt: futureExpiry,
      suspendedAt: null,
      sessions7d: 40,
      orders7d: 3,
      paidGmv7d: 90_000,
      whatsappClicks7d: 8,
      isTrackingActive: true,
      activePixels: { meta: false, tiktok: false, ga4: false, count: 0 },
      ownerName: "Ada",
      ownerPhone: "08012345678",
      ...overrides,
    };
  }

  it("flags active paid stores with 0 orders or <10 sessions in 7d as At-Risk", () => {
    const zeroOrders = classifyAtRiskPaidStore(
      baseInput({ plan: "PRO", orders7d: 0, sessions7d: 45 }),
      refNowMs,
    );
    assert.equal(zeroOrders.isAtRisk, true);
    assert.deepEqual(zeroOrders.reasons, ["ZERO_ORDERS_7D"]);

    const lowTraffic = classifyAtRiskPaidStore(
      baseInput({ plan: "GROW", orders7d: 2, sessions7d: 9 }),
      refNowMs,
    );
    assert.equal(lowTraffic.isAtRisk, true);
    assert.deepEqual(lowTraffic.reasons, ["LOW_TRAFFIC_7D"]);

    const both = classifyAtRiskPaidStore(
      baseInput({ plan: "PRO", orders7d: 0, sessions7d: 3 }),
      refNowMs,
    );
    assert.equal(both.isAtRisk, true);
    assert.deepEqual(both.reasons, ["ZERO_ORDERS_7D", "LOW_TRAFFIC_7D"]);

    // Healthy paid store is NOT at risk
    const healthy = classifyAtRiskPaidStore(
      baseInput({ plan: "GROW", orders7d: 1, sessions7d: 10 }),
      refNowMs,
    );
    assert.equal(healthy.isAtRisk, false);

    // Expired, canceled, suspended, or FREE stores are NOT At-Risk Paid
    assert.equal(
      classifyAtRiskPaidStore(
        baseInput({ plan: "PRO", planExpiresAt: pastExpiry, orders7d: 0, sessions7d: 0 }),
        refNowMs,
      ).isAtRisk,
      false,
    );
    assert.equal(
      classifyAtRiskPaidStore(
        baseInput({ plan: "GROW", planStatus: "CANCELED", orders7d: 0, sessions7d: 0 }),
        refNowMs,
      ).isAtRisk,
      false,
    );
    assert.equal(
      classifyAtRiskPaidStore(
        baseInput({ plan: "GROW", suspendedAt: new Date(), orders7d: 0, sessions7d: 0 }),
        refNowMs,
      ).isAtRisk,
      false,
    );
    assert.equal(
      classifyAtRiskPaidStore(
        baseInput({ plan: "FREE", orders7d: 0, sessions7d: 0 }),
        refNowMs,
      ).isAtRisk,
      false,
    );
  });

  it("flags high-traction FREE stores as Hot Free Upgrade Leads and never flags paid/suspended stores", () => {
    const highTraffic = classifyHotFreeUpgradeLead(
      baseInput({ plan: "FREE", sessions7d: 65, whatsappClicks7d: 4, orders7d: 0 }),
    );
    assert.equal(highTraffic.isHotLead, true);
    assert.deepEqual(highTraffic.reasons, ["HIGH_TRAFFIC_7D"]);
    assert.ok(highTraffic.score > 0);

    const highIntent = classifyHotFreeUpgradeLead(
      baseInput({ plan: "FREE", sessions7d: 25, whatsappClicks7d: 14, orders7d: 2 }),
    );
    assert.equal(highIntent.isHotLead, true);
    assert.deepEqual(highIntent.reasons, ["HIGH_WHATSAPP_INTENT_7D"]);

    const bothSignals = classifyHotFreeUpgradeLead(
      baseInput({ plan: "FREE", sessions7d: 120, whatsappClicks7d: 25, orders7d: 4 }),
    );
    assert.equal(bothSignals.isHotLead, true);
    assert.deepEqual(bothSignals.reasons, [
      "HIGH_TRAFFIC_7D",
      "HIGH_WHATSAPP_INTENT_7D",
    ]);

    // Low traction FREE store is NOT a hot lead
    assert.equal(
      classifyHotFreeUpgradeLead(
        baseInput({ plan: "FREE", sessions7d: 49, whatsappClicks7d: 9 }),
      ).isHotLead,
      false,
    );

    // Suspended FREE store or paid store is NOT a Free Upgrade Lead
    assert.equal(
      classifyHotFreeUpgradeLead(
        baseInput({ plan: "FREE", suspendedAt: new Date(), sessions7d: 200, whatsappClicks7d: 40 }),
      ).isHotLead,
      false,
    );
    assert.equal(
      classifyHotFreeUpgradeLead(
        baseInput({ plan: "GROW", sessions7d: 200, whatsappClicks7d: 40 }),
      ).isHotLead,
      false,
    );
  });

  it("ranks top 25 leaderboard by Paid GMV or Sessions and generates owner wa.me links", () => {
    const stores = Array.from({ length: 30 }, (_, idx) => ({
      id: `store_${idx + 1}`,
      store_name: `Store ${idx + 1}`,
      slug: `store-${idx + 1}`,
      plan: (idx % 3 === 0 ? "PRO" : idx % 3 === 1 ? "GROW" : "FREE") as
        | "FREE"
        | "GROW"
        | "PRO",
      planStatus: "ACTIVE" as const,
      planExpiresAt: futureExpiry,
      suspendedAt: null,
      phone: idx === 0 ? "08099998888" : null,
      metaPixelId: idx === 0 ? "123456789012" : null,
      tiktokPixelId: null,
      ga4MeasurementId: idx === 0 ? "G-AB12CD34EF" : null,
      ownerName: `Owner ${idx + 1}`,
      ownerPhone: `080111122${String(idx).padStart(2, "0")}`,
    }));

    const periodMetrics = new Map(
      stores.map((s, idx) => [
        s.id,
        { sessions: idx === 2 ? 999 : (idx + 1) * 10, whatsappClicks: idx + 1 },
      ]),
    );
    const periodOrders = new Map(
      stores.map((s, idx) => [
        s.id,
        { orders: idx === 0 ? 15 : 1, paidGmv: idx === 0 ? 500_000 : (idx + 1) * 5_000 },
      ]),
    );

    const byGmv = buildStoreLeaderboardAndSignals({
      stores,
      periodMetricsByStore: periodMetrics,
      periodOrdersByStore: periodOrders,
      metrics7dByStore: periodMetrics,
      orders7dByStore: periodOrders,
      trackedStoreIds: new Set(["store_1"]),
      sortBy: "paidGmv",
      nowMs: refNowMs,
    });

    assert.equal(byGmv.leaderboard.length, ADMIN_LEADERBOARD_LIMIT);
    assert.equal(byGmv.leaderboard[0].storeId, "store_1");
    assert.equal(byGmv.leaderboard[0].paidGmv, 500_000);
    assert.equal(byGmv.leaderboard[0].isTrackingActive, true);
    assert.equal(byGmv.leaderboard[0].activePixels.count, 2);
    assert.ok(
      byGmv.leaderboard[0].ownerWhatsappUrl?.startsWith("https://wa.me/2348099998888?text="),
    );

    const bySessions = buildStoreLeaderboardAndSignals({
      stores,
      periodMetricsByStore: periodMetrics,
      periodOrdersByStore: periodOrders,
      metrics7dByStore: periodMetrics,
      orders7dByStore: periodOrders,
      trackedStoreIds: new Set(["store_1"]),
      sortBy: "sessions",
      nowMs: refNowMs,
    });
    assert.equal(bySessions.leaderboard[0].storeId, "store_3");
    assert.equal(bySessions.leaderboard[0].sessions, 999);

    assert.equal(buildOwnerWhatsappUrl("", "Empty"), null);
    assert.equal(isAdminPixelProvider("meta"), true);
    assert.equal(isAdminPixelProvider("snapchat"), false);
  });
});

describe("Admin store inspector FREE tier bypass safety", () => {
  it("strips FREE store payload for vendors, bypasses stripping for verified admins, and rejects non-admins", () => {
    const fullFreePayload = makeFullFreeStorePayload();

    // 1. Vendor-facing gating strips FREE payload strictly.
    const vendorGated = applyPlanGating(fullFreePayload, false);
    assert.ok(vendorGated.lockedFeatures.length > 0);
    assert.equal(vendorGated.kpis.paidRevenue.previous, null);
    assert.equal(vendorGated.kpis.paidRevenue.changePercent, null);
    assert.equal(vendorGated.previousSeries, null);
    assert.equal(vendorGated.peakHours, null);
    assert.equal(vendorGated.traffic, null);
    assert.equal(vendorGated.products.items.length, 5);
    assert.equal(vendorGated.products.truncatedForFreeTier, true);
    assert.equal(vendorGated.products.items[0].opportunityFlag, null);
    assert.equal(vendorGated.recovery?.orders.length, 3);
    assert.equal(vendorGated.recovery?.truncatedForFreeTier, true);

    // 2. Admin override preserves full un-gated PRO dataset while keeping truthful store.plan === FREE.
    const adminInspected = applyAdminInspectorOverride(fullFreePayload, {
      id: "admin_1",
      role: "SUPER_ADMIN",
    });
    assert.deepEqual(adminInspected.lockedFeatures, []);
    assert.equal(adminInspected.store.plan, "FREE");
    assert.equal(adminInspected.store.hasProAnalytics, false);
    assert.equal(adminInspected.kpis.paidRevenue.previous, 250_000);
    assert.equal(adminInspected.kpis.paidRevenue.changePercent, 60);
    assert.ok(adminInspected.previousSeries && adminInspected.previousSeries.length === 1);
    assert.ok(adminInspected.peakHours && adminInspected.peakHours.length === 24);
    assert.ok(adminInspected.traffic && adminInspected.traffic.channels.length === 1);
    assert.equal(adminInspected.products.items.length, 8);
    assert.equal(adminInspected.products.truncatedForFreeTier, false);
    assert.equal(adminInspected.products.items[0].opportunityFlag, "LOW_STOCK_WINNER");
    assert.equal(adminInspected.recovery?.orders.length, 6);
    assert.equal(adminInspected.recovery?.truncatedForFreeTier, undefined);

    // 3. Moderator can also inspect un-gated data.
    const modInspected = applyAdminInspectorOverride(fullFreePayload, {
      id: "mod_1",
      role: "MODERATOR",
    });
    assert.equal(modInspected.products.items.length, 8);

    // 4. Non-admin callers are strictly rejected and NEVER bypass FREE tier stripping.
    for (const badActor of [
      null,
      undefined,
      { id: "seller_1", role: "SELLER" },
      { id: "buyer_1", role: "USER" },
      { id: "", role: "SUPER_ADMIN" },
    ]) {
      assert.throws(
        () => applyAdminInspectorOverride(fullFreePayload, badActor),
        (err: unknown) => err instanceof AdminRbacError,
      );
    }

    // 5. Pixel inspector diagnoses valid vs broken IDs accurately.
    const pixelDiag = inspectStorePixels({
      metaPixelId: "123456789012",
      tiktokPixelId: "BAD;SCRIPT",
      ga4MeasurementId: "G-AB12CD34EF",
    });
    assert.deepEqual(pixelDiag.activeProviders, ["meta", "tiktok", "ga4"]);
    assert.equal(pixelDiag.validation.valid, false);
    assert.ok(pixelDiag.validation.errors.tiktokPixelId);

    // 6. Vendor queries.ts isolates admin override cache key from vendor cache entries.
    const vendorQueriesSource = fs.readFileSync(
      path.join(process.cwd(), "src/lib/analytics/queries.ts"),
      "utf8",
    );
    assert.ok(
      vendorQueriesSource.includes("export async function getVendorAnalyticsForAdmin") &&
        vendorQueriesSource.includes("hasAllowedAdminRole(actor.role)") &&
        vendorQueriesSource.includes('"admin-ungated"'),
      "getVendorAnalyticsForAdmin must verify admin role and isolate its cache key",
    );
  });
});
