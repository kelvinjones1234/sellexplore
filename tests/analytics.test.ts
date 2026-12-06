import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  classifyTrafficSource,
  extractStoreSlugFromHost,
  isBotUserAgent,
  isOrderAttributionMarker,
  sanitizeCollectPayload,
  shouldDropAnalyticsRequest,
} from "@/src/lib/analytics/classify";
import {
  applyPlanGating,
  canUseAnalyticsFeature,
  clampRangeForPlan,
  FREE_RECOVERY_PREVIEW_LIMIT,
  FREE_TOP_PRODUCTS_LIMIT,
} from "@/src/lib/analytics/gating";
import {
  buildPeakHours,
  buildTrafficChannels,
  computeAverageOrderValue,
  computeRepeatCustomerRate,
  mergeHourlyBreakdowns,
} from "@/src/lib/analytics/aggregate";
import {
  computeFunnelStages,
  computePercentChange,
  computeProductOpportunityFlag,
  getOpportunityFlagMeta,
} from "@/src/lib/analytics/shared";
import type { VendorAnalyticsPayload } from "@/src/lib/analytics/shared";
import { buildIngestLockKeys } from "@/src/lib/analytics/ingest";
import { buildProductsCsv, escapeCsvCell } from "@/src/lib/analytics/csv";
import {
  bucketKeyFor,
  enumerateBuckets,
  formatBucketLabel,
  getAnalyticsDayBucket,
  getRollupDateRange,
  MAX_CUSTOM_RANGE_DAYS,
  normalizeRangePreset,
  parseIsoDay,
  resolveAnalyticsRange,
  rollupDateKey,
} from "@/src/lib/analytics/range";
import {
  deriveNextBestActions,
  MAX_NEXT_BEST_ACTIONS,
  type AnalyticsInsightsInput,
} from "@/src/lib/analytics/insights";
import { buildRecoveryPayload } from "@/src/lib/analytics/recovery";
import {
  getLagosDateKey,
  getLagosDayBucket,
  getLagosHour,
  listLagosDateKeys,
  parseLagosDateKey,
  resolveAnalyticsDateRange,
} from "@/src/lib/analytics/timezone";
import {
  computeDeltaPct,
  formatCompactNaira,
  formatExactNaira,
  sanitizeCsvCell,
  validatePixelIds,
} from "@/src/lib/analytics/format";
import {
  classifyProductOpportunity,
  getProductOpportunityMeta,
  PRODUCT_OPPORTUNITY_FLAGS,
} from "@/src/lib/analytics/opportunities";
import {
  buildPixelPayloads,
  sanitizeStorefrontPixels,
} from "@/src/storefront-core/analytics/pixels";
import { CACHE_TAGS } from "@/src/lib/cache/tags";

const SITE = "sellexplore.shop";

describe("traffic source classification", () => {
  it("maps explicit pooled-ads UTMs to POOLED_ADS", () => {
    assert.equal(
      classifyTrafficSource({ utmSource: "adpool", utmCampaign: "spring" }),
      "POOLED_ADS",
    );
    assert.equal(
      classifyTrafficSource({ utmSource: "facebook", utmMedium: "ad_pool" }),
      "POOLED_ADS",
    );
  });

  it("maps marketplace UTMs to EXPLORE", () => {
    assert.equal(classifyTrafficSource({ utmSource: "explore" }), "EXPLORE");
  });

  it("maps social UTMs case-insensitively", () => {
    assert.equal(classifyTrafficSource({ utmSource: "WhatsApp" }), "WHATSAPP");
    assert.equal(classifyTrafficSource({ utmSource: "ig" }), "INSTAGRAM");
    assert.equal(classifyTrafficSource({ utmSource: "TikTok" }), "TIKTOK");
    assert.equal(classifyTrafficSource({ utmSource: "fb" }), "FACEBOOK");
    assert.equal(classifyTrafficSource({ utmSource: "t.co" }), "X");
  });

  it("maps organic search UTMs to SEARCH", () => {
    assert.equal(classifyTrafficSource({ utmSource: "google" }), "SEARCH");
    assert.equal(classifyTrafficSource({ utmMedium: "organic" }), "SEARCH");
  });

  it("falls back to the referrer when no UTM is present", () => {
    assert.equal(
      classifyTrafficSource({ referrer: "https://www.google.com/search?q=shoes" }),
      "SEARCH",
    );
    assert.equal(
      classifyTrafficSource({ referrer: "https://l.instagram.com/?u=x" }),
      "INSTAGRAM",
    );
    assert.equal(
      classifyTrafficSource({ referrer: "https://wa.me/2348000000000" }),
      "WHATSAPP",
    );
    assert.equal(
      classifyTrafficSource({ referrer: "https://example-blog.com/post" }),
      "REFERRAL",
    );
  });

  it("returns DIRECT with no UTM and no referrer", () => {
    assert.equal(classifyTrafficSource({}), "DIRECT");
  });

  it("treats navigation from the store's own subdomain as DIRECT", () => {
    assert.equal(
      classifyTrafficSource({
        referrer: `https://mystore.${SITE}/`,
        storeSlug: "mystore",
        siteDomain: SITE,
      }),
      "DIRECT",
    );
  });

  it("treats marketplace-domain referrers as EXPLORE", () => {
    assert.equal(
      classifyTrafficSource({
        referrer: `https://${SITE}/explore`,
        storeSlug: "mystore",
        siteDomain: SITE,
      }),
      "EXPLORE",
    );
  });
});

describe("host and bot filtering", () => {
  it("extracts the store slug only from tenant subdomains", () => {
    assert.equal(extractStoreSlugFromHost(`acme.${SITE}`, SITE), "acme");
    assert.equal(extractStoreSlugFromHost(SITE, SITE), null);
    assert.equal(extractStoreSlugFromHost(null, SITE), null);
  });

  it("recognises common crawler user agents", () => {
    assert.equal(
      isBotUserAgent("Mozilla/5.0 (compatible; Googlebot/2.1)"),
      true,
    );
    assert.equal(
      isBotUserAgent(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36",
      ),
      false,
    );
  });

  it("treats missing or trivially short user agents as bots", () => {
    assert.equal(isBotUserAgent(null), true);
    assert.equal(isBotUserAgent(undefined), true);
    assert.equal(isBotUserAgent("curl"), true);
  });
});

describe("collect payload sanitisation", () => {
  const validBody = {
    eventType: "page_view",
    sessionId: "sess_abcdef123456",
    path: "/products/shoe",
    utmSource: "instagram",
  };

  it("resolves the store from the host, ignoring any client storeId", () => {
    const parsed = sanitizeCollectPayload(
      { ...validBody, storeId: "someone-else", storeSlug: "other" },
      { host: `acme.${SITE}`, siteDomain: SITE },
    );
    assert.ok(parsed);
    assert.equal(parsed.storeSlugCandidate, "acme");
    assert.equal(parsed.eventType, "PAGE_VIEW");
  });

  it("falls back to a body slug only when the host is the apex", () => {
    const parsed = sanitizeCollectPayload(
      { ...validBody, storeSlug: "acme" },
      { host: SITE, siteDomain: SITE },
    );
    assert.ok(parsed);
    assert.equal(parsed.storeSlugCandidate, "acme");
  });

  it("rejects unknown event types and malformed session ids", () => {
    assert.equal(
      sanitizeCollectPayload(
        { ...validBody, eventType: "DROP_TABLE" },
        { host: `acme.${SITE}`, siteDomain: SITE },
      ),
      null,
    );
    assert.equal(
      sanitizeCollectPayload(
        { ...validBody, sessionId: "x" },
        { host: `acme.${SITE}`, siteDomain: SITE },
      ),
      null,
    );
  });

  it("rejects payloads with no resolvable store", () => {
    assert.equal(
      sanitizeCollectPayload(validBody, { host: SITE, siteDomain: SITE }),
      null,
    );
  });
});

const HUMAN_UA =
  "Mozilla/5.0 (Linux; Android 14; SM-A145F) AppleWebKit/537.36 Chrome/124.0 Mobile Safari/537.36";

describe("request drop rules", () => {
  it("drops bots", () => {
    assert.deepEqual(
      shouldDropAnalyticsRequest({ userAgent: "Googlebot/2.1" }),
      { drop: true, reason: "bot" },
    );
  });

  it("drops preview and design-mode traffic by flag or header", () => {
    const human = { userAgent: HUMAN_UA };
    assert.equal(shouldDropAnalyticsRequest({ ...human, isPreview: true }).reason, "preview");
    assert.equal(shouldDropAnalyticsRequest({ ...human, isDesignMode: true }).reason, "preview");
    assert.equal(
      shouldDropAnalyticsRequest({ ...human, draftPreviewHeader: "1" }).reason,
      "preview",
    );
    assert.equal(
      shouldDropAnalyticsRequest({ ...human, previewThemeHeader: "theme_123" }).reason,
      "preview",
    );
  });

  it("drops preview traffic identified by the referer query", () => {
    assert.equal(
      shouldDropAnalyticsRequest({
        userAgent: HUMAN_UA,
        refererUrl: `https://acme.${SITE}/?preview=1`,
      }).reason,
      "preview",
    );
  });

  it("drops the store owner's own visits", () => {
    assert.equal(
      shouldDropAnalyticsRequest({
        userAgent: HUMAN_UA,
        authenticatedUserId: "user_1",
        storeOwnerId: "user_1",
      }).reason,
      "owner",
    );
    assert.equal(
      shouldDropAnalyticsRequest({
        userAgent: HUMAN_UA,
        authenticatedStoreId: "store_1",
        storeId: "store_1",
      }).reason,
      "owner",
    );
  });

  it("keeps ordinary shopper traffic", () => {
    assert.deepEqual(
      shouldDropAnalyticsRequest({
        userAgent: "Mozilla/5.0 Chrome/120",
        authenticatedUserId: "shopper",
        storeOwnerId: "owner",
      }),
      { drop: false },
    );
  });
});

describe("order attribution markers", () => {
  it("flags only CHECKOUT_START rows that carry an orderId", () => {
    assert.equal(
      isOrderAttributionMarker("CHECKOUT_START", {
        stage: "order_created",
        orderId: "ord_1",
      }),
      true,
    );
    assert.equal(
      isOrderAttributionMarker("CHECKOUT_START", { stage: "started" }),
      false,
    );
    assert.equal(
      isOrderAttributionMarker("PAGE_VIEW", {
        stage: "order_created",
        orderId: "ord_1",
      }),
      false,
    );
  });
});

describe("percent change", () => {
  it("computes a standard delta", () => {
    assert.equal(computePercentChange(150, 100), 50);
  });

  it("does not divide by zero", () => {
    assert.equal(computePercentChange(0, 0), 0);
    assert.equal(computePercentChange(5, 0), 100);
  });
});

describe("funnel math", () => {
  const counts = {
    sessions: 200,
    productViews: 100,
    cartAdds: 40,
    whatsappAndCheckout: 20,
    confirmedOrders: 5,
  };

  it("builds five stages with session-relative percentages", () => {
    const { stages } = computeFunnelStages(counts);
    assert.equal(stages.length, 5);
    assert.equal(stages[0].percentOfSessions, 100);
    assert.equal(stages[1].percentOfSessions, 50);
    assert.equal(stages[4].percentOfSessions, 2.5);
  });

  it("computes stage-to-stage conversion and the complementary drop-off", () => {
    const { stages } = computeFunnelStages(counts);
    assert.equal(stages[0].conversionFromPrevious, null);
    assert.equal(stages[1].conversionFromPrevious, 50);
    assert.equal(stages[1].dropOffFromPrevious, 50);
    assert.equal(stages[4].conversionFromPrevious, 25);
  });

  it("reports overall and WhatsApp-to-order conversion", () => {
    const { overallConversionRate, whatsappToOrderRate } =
      computeFunnelStages(counts);
    assert.equal(overallConversionRate, 2.5);
    assert.equal(whatsappToOrderRate, 25);
  });

  it("returns zero rates and no NaN for an empty store", () => {
    const { stages, overallConversionRate, whatsappToOrderRate } =
      computeFunnelStages({
        sessions: 0,
        productViews: 0,
        cartAdds: 0,
        whatsappAndCheckout: 0,
        confirmedOrders: 0,
      });
    assert.equal(overallConversionRate, 0);
    assert.equal(whatsappToOrderRate, 0);
    for (const stage of stages) {
      assert.ok(Number.isFinite(stage.percentOfSessions));
      assert.ok(Number.isFinite(stage.conversionFromPrevious ?? 0));
    }
  });
});

describe("product opportunity flag", () => {
  const base = {
    views: 0,
    whatsappClicks: 0,
    unitsSold: 0,
    stockQuantity: 50,
    availability: true,
  };

  it("flags low stock with high demand", () => {
    assert.equal(
      computeProductOpportunityFlag({
        ...base,
        views: 25,
        stockQuantity: 2,
      }),
      "LOW_STOCK_HIGH_DEMAND",
    );
  });

  it("does not flag low stock when the product is unavailable", () => {
    assert.notEqual(
      computeProductOpportunityFlag({
        ...base,
        views: 25,
        stockQuantity: 2,
        availability: false,
      }),
      "LOW_STOCK_HIGH_DEMAND",
    );
  });

  it("flags many WhatsApp clicks with few units sold", () => {
    assert.equal(
      computeProductOpportunityFlag({
        ...base,
        views: 10,
        whatsappClicks: 10,
        unitsSold: 1,
      }),
      "HIGH_CLICKS_LOW_ORDERS",
    );
  });

  it("flags heavy views with no intent", () => {
    assert.equal(
      computeProductOpportunityFlag({ ...base, views: 30 }),
      "HIGH_VIEWS_LOW_CLICKS",
    );
  });

  it("returns null for healthy products", () => {
    assert.equal(
      computeProductOpportunityFlag({
        ...base,
        views: 40,
        whatsappClicks: 10,
        unitsSold: 6,
      }),
      null,
    );
  });

  it("has display metadata for every flag it can return", () => {
    for (const flag of [
      "LOW_STOCK_HIGH_DEMAND",
      "HIGH_CLICKS_LOW_ORDERS",
      "HIGH_VIEWS_LOW_CLICKS",
    ] as const) {
      const meta = getOpportunityFlagMeta(flag);
      assert.ok(meta.label.length > 0);
    }
  });
});

describe("plan gating", () => {
  it("allows only today and 7d on Free and clamps 30d/90d/custom to 7d", () => {
    assert.deepEqual(clampRangeForPlan("today", false), {
      effective: "today",
      locked: false,
    });
    assert.deepEqual(clampRangeForPlan("7d", false), {
      effective: "7d",
      locked: false,
    });
    assert.deepEqual(clampRangeForPlan("30d", false), {
      effective: "7d",
      locked: true,
    });
    assert.deepEqual(clampRangeForPlan("90d", false), {
      effective: "7d",
      locked: true,
    });
    assert.deepEqual(clampRangeForPlan("custom", false), {
      effective: "7d",
      locked: true,
    });
  });

  it("unlocks every range for Grow/Pro", () => {
    assert.deepEqual(clampRangeForPlan("30d", true), {
      effective: "30d",
      locked: false,
    });
    assert.deepEqual(clampRangeForPlan("90d", true), {
      effective: "90d",
      locked: false,
    });
  });

  it("locks Pro features on Free while keeping funnel usable and unlocks all on Grow/Pro", () => {
    assert.equal(canUseAnalyticsFeature("conversion_funnel", false), true);
    assert.equal(canUseAnalyticsFeature("unpaid_recovery", false), true);
    assert.equal(canUseAnalyticsFeature("peak_hours", false), false);
    assert.equal(canUseAnalyticsFeature("peak_hours", true), true);
    assert.equal(canUseAnalyticsFeature("ad_pixels", false), false);
    assert.equal(canUseAnalyticsFeature("ad_pixels", true), true);
    assert.equal(canUseAnalyticsFeature("csv_export", false), false);
    assert.equal(canUseAnalyticsFeature("traffic_attribution", true), true);
  });

  it("strips Pro modules, peakHours, deltas, and opportunity flags from a Free payload while keeping funnel and top-3 recovery preview", () => {
    const payload = buildPayload(12, 6);
    const free = applyPlanGating(payload, false);

    assert.ok(free.funnel);
    assert.ok(free.trackingHealth);
    assert.equal(free.traffic, null);
    assert.equal(free.peakHours, null);
    assert.equal(free.previousSeries, null);
    assert.ok(free.recovery);
    assert.equal(free.recovery.orders.length, FREE_RECOVERY_PREVIEW_LIMIT);
    assert.equal(free.recovery.count, 6);
    assert.equal(free.recovery.truncatedForFreeTier, true);
    assert.equal(free.kpis.totalSales.previous, null);
    assert.equal(free.kpis.totalSales.changePercent, null);
    assert.equal(free.kpis.paidRevenue.previous, null);
    assert.equal(free.kpis.pendingRevenue.previous, null);
    assert.equal(free.kpis.uniqueVisitors.previous, null);
    assert.equal(free.kpis.repeatCustomerRate.previous, null);
    assert.equal(free.products.items.length, FREE_TOP_PRODUCTS_LIMIT);
    assert.equal(free.products.truncatedForFreeTier, true);
    for (const item of free.products.items) {
      assert.equal(item.opportunityFlag, null);
    }
    assert.ok(free.lockedFeatures.includes("extended_ranges"));
    assert.ok(free.lockedFeatures.includes("ad_pixels"));
  });

  it("keeps the top products by revenue on Free", () => {
    const free = applyPlanGating(buildPayload(12), false);
    const revenues = free.products.items.map((item) => item.revenue);
    const sorted = [...revenues].sort((a, b) => b - a);
    assert.deepEqual(revenues, sorted);
    assert.equal(revenues[0], 1200);
  });

  it("returns the full payload for Grow/Pro", () => {
    const pro = applyPlanGating(buildPayload(12, 6), true);
    assert.ok(pro.funnel);
    assert.ok(pro.traffic);
    assert.ok(pro.recovery);
    assert.equal(pro.recovery.orders.length, 6);
    assert.equal(pro.peakHours?.length, 24);
    assert.equal(pro.products.items.length, 12);
    assert.deepEqual(pro.lockedFeatures, []);
  });
});

describe("analytics cache tag", () => {
  it("is scoped per store", () => {
    assert.equal(CACHE_TAGS.vendorAnalytics("store_a"), "analytics:store_a");
    assert.notEqual(
      CACHE_TAGS.vendorAnalytics("store_a"),
      CACHE_TAGS.vendorAnalytics("store_b"),
    );
  });
});

// Minimal payload with the fields that applyPlanGating reads. Cast because
// the test only exercises gating, not the full shape.
function buildPayload(productCount: number, recoveryCount = 0): VendorAnalyticsPayload {
  const kpi = (value: number) => ({
    value,
    previous: value / 2,
    changePercent: 100,
  });
  const items = Array.from({ length: productCount }, (_, i) => ({
    productId: `p${i}`,
    name: `Product ${i}`,
    slug: `product-${i}`,
    revenue: (productCount - i) * 100,
    views: 10 + i,
    whatsappClicks: 0,
    unitsSold: i,
    stockQuantity: 10,
    availability: true,
    opportunityFlag: "HIGH_VIEWS_LOW_CLICKS",
  }));
  const recoveryOrders = Array.from({ length: recoveryCount }, (_, i) => ({
    orderId: `ord_${i}`,
    reference: `SEX${1000 + i}`,
    customerName: `Buyer ${i}`,
    customerPhone: "08012345678",
    total: 10000,
    paymentStatus: "pending" as const,
    itemCount: 1,
    primaryItemName: "Item",
    createdAt: "2026-12-04T12:00:00.000Z",
    minutesUnpaid: 30,
    paymentUrl: `https://sellexplore.shop/pay/ord_${i}`,
    whatsappUrl: "https://wa.me/2348012345678?text=hi",
  }));
  return {
    trackingHealth: {
      isTrackingActive: true,
      lastEventAt: "2026-12-04T12:00:00.000Z",
      lastUpdatedAt: "2026-12-04T12:05:00.000Z",
      totalLifetimeEvents: 42,
    },
    kpis: {
      totalSales: kpi(5000),
      netSales: kpi(4500),
      paidRevenue: kpi(4000),
      pendingRevenue: kpi(1000),
      orders: kpi(10),
      sessions: kpi(300),
      uniqueVisitors: kpi(220),
      whatsappClicks: kpi(40),
      orderConversionRate: kpi(3),
      whatsappConversionRate: kpi(13),
      averageOrderValue: kpi(500),
      repeatCustomerRate: kpi(25),
    },
    previousSeries: [{ date: "2026-01-01", value: 1 }],
    peakHours: Array.from({ length: 24 }, (_, hour) => ({
      hour,
      label: `${hour}`,
      sessions: 1,
      whatsappClicks: 0,
      orders: 0,
    })),
    funnel: { stages: [], overallConversionRate: 0, whatsappToOrderRate: 0, usesRollupFallback: false },
    traffic: { channels: [] },
    recovery: {
      orders: recoveryOrders,
      totalUnpaidAmount: recoveryCount * 10000,
      count: recoveryCount,
    },
    nextBestActions: [],
    products: { items, totalCount: productCount, truncatedForFreeTier: false },
    lockedFeatures: [],
  } as unknown as VendorAnalyticsPayload;
}

describe("csv sanitisation", () => {
  it("prefixes every spreadsheet formula trigger", () => {
    for (const lead of ["=", "+", "-", "@"]) {
      assert.equal(escapeCsvCell(`${lead}SUM(A1)`), `'${lead}SUM(A1)`);
    }
    assert.equal(escapeCsvCell("\tcmd"), "'\tcmd");
  });

  it("quotes cells containing commas, quotes or newlines", () => {
    assert.equal(escapeCsvCell('Ankara, "red"'), '"Ankara, ""red"""');
    assert.equal(escapeCsvCell("a\nb"), '"a\nb"');
  });

  it("neutralises a formula that also needs quoting", () => {
    assert.equal(escapeCsvCell('=HYPERLINK("x","y")'), '"\'=HYPERLINK(""x"",""y"")"');
  });

  it("leaves safe values and nulls alone", () => {
    assert.equal(escapeCsvCell("Ankara"), "Ankara");
    assert.equal(escapeCsvCell(null), "");
    assert.equal(escapeCsvCell(0), "0");
  });

  it("sanitises hostile product names in a full export", () => {
    const csv = buildProductsCsv([
      {
        productId: "p1",
        name: "=cmd|' /C calc'!A0",
        slug: "+evil",
        imageUrl: null,
        views: 1,
        cartAdds: 0,
        whatsappClicks: 0,
        unitsSold: 0,
        revenue: 0,
        conversionRate: 0,
        whatsappRate: 0,
        stockQuantity: null,
        availability: true,
        opportunityFlag: null,
      } as never,
    ]);
    const dataLine = csv.split("\r\n")[1];
    assert.ok(dataLine.startsWith("'=cmd"));
    assert.ok(dataLine.includes(",'+evil,"));
  });
});

describe("range resolution", () => {
  const NOW = new Date("2026-12-04T15:30:00.000Z");

  it("falls back to 7d for unknown presets", () => {
    assert.equal(normalizeRangePreset("bogus"), "7d");
    assert.equal(normalizeRangePreset(undefined), "7d");
  });

  it("rejects impossible calendar days", () => {
    assert.equal(parseIsoDay("2026-02-31"), null);
    assert.equal(parseIsoDay("2026-2-3"), null);
    assert.ok(parseIsoDay("2026-02-28"));
  });

  it("builds an equal-length previous window for rolling presets", () => {
    const r = resolveAnalyticsRange({ range: "30d" }, NOW);
    assert.equal(r.dayCount, 30);
    assert.equal(r.granularity, "day");
    assert.equal(r.from.getTime() - r.previousFrom.getTime(), 30 * 86_400_000);
  });

  it("uses hourly buckets for today and one bucket per hour", () => {
    const r = resolveAnalyticsRange({ range: "today" }, NOW);
    assert.equal(r.granularity, "hour");
    assert.equal(enumerateBuckets(r.from, r.to, "hour").length, 24);
  });

  it("falls back to 30d for invalid or inverted custom ranges", () => {
    const bad = resolveAnalyticsRange({ range: "custom", from: "x", to: "y" }, NOW);
    assert.equal(bad.dayCount, 30);
    const inverted = resolveAnalyticsRange(
      { range: "custom", from: "2026-12-03", to: "2026-12-01" },
      NOW,
    );
    assert.equal(inverted.dayCount, 30);
  });

  it("caps custom ranges at the maximum length and never extends into the future", () => {
    const long = resolveAnalyticsRange(
      { range: "custom", from: "2020-01-01", to: "2026-12-04" },
      NOW,
    );
    assert.equal(long.dayCount, MAX_CUSTOM_RANGE_DAYS);
    const future = resolveAnalyticsRange(
      { range: "custom", from: "2026-12-01", to: "2027-06-01" },
      NOW,
    );
    assert.equal(enumerateBuckets(future.from, future.to, "day").at(-1), "2026-12-04");
  });

  it("treats a single-day custom range as hourly", () => {
    const r = resolveAnalyticsRange(
      { range: "custom", from: "2026-12-02", to: "2026-12-02" },
      NOW,
    );
    assert.equal(r.granularity, "hour");
    assert.equal(r.dayCount, 1);
  });

  it("aligns a 23:30 WAT order to the same Lagos day and 11pm hour bucket", () => {
    const orderAt2330Wat = new Date("2026-12-01T22:30:00.000Z");
    const bucket = getAnalyticsDayBucket(orderAt2330Wat);
    assert.equal(bucket.dayKey, "2026-12-01");
    assert.equal(bucket.dayStart.toISOString(), "2026-11-30T23:00:00.000Z");
    assert.equal(bucket.nextDayStart.toISOString(), "2026-12-01T23:00:00.000Z");
    assert.equal(bucketKeyFor(orderAt2330Wat, "day"), "2026-12-01");
    assert.equal(bucketKeyFor(orderAt2330Wat, "hour"), "2026-12-01T23");
    assert.equal(formatBucketLabel("2026-12-01T23", "hour"), "11pm");
  });

  it("rolls Today and rollup windows over at 00:00 WAT across month and year boundaries", () => {
    const monthStart0030Wat = new Date("2026-11-30T23:30:00.000Z");
    const bucket = getAnalyticsDayBucket(monthStart0030Wat);
    assert.equal(bucket.dayKey, "2026-12-01");
    assert.equal(bucket.rollupDate.toISOString(), "2026-12-01T00:00:00.000Z");

    const today = resolveAnalyticsRange({ range: "today" }, monthStart0030Wat);
    assert.equal(today.from.toISOString(), "2026-11-30T23:00:00.000Z");
    const hours = enumerateBuckets(today.from, today.to, "hour");
    assert.equal(hours[0], "2026-12-01T00");
    assert.equal(hours[23], "2026-12-01T23");

    const rollups = getRollupDateRange(today.from, today.to);
    assert.equal(rollups.gte.toISOString(), "2026-12-01T00:00:00.000Z");
    assert.equal(rollups.lte.toISOString(), "2026-12-01T00:00:00.000Z");

    assert.equal(
      getAnalyticsDayBucket(new Date("2026-12-31T22:30:00.000Z")).dayKey,
      "2026-12-31",
    );
    assert.equal(
      getAnalyticsDayBucket(new Date("2026-12-31T23:30:00.000Z")).dayKey,
      "2027-01-01",
    );
  });

  it("formats Lagos custom days and @db.Date rollups without off-by-one shift", () => {
    const monthStart0030Wat = new Date("2026-11-30T23:30:00.000Z");
    const r = resolveAnalyticsRange(
      { range: "custom", from: "2026-12-01", to: "2026-12-01" },
      monthStart0030Wat,
    );
    assert.equal(r.label, "1 Dec");
    assert.equal(formatBucketLabel("2026-12-01", "day"), "1 Dec");
    assert.equal(r.from.toISOString(), "2026-11-30T23:00:00.000Z");
    assert.equal(r.to.toISOString(), "2026-12-01T23:00:00.000Z");
    const rollups = getRollupDateRange(r.from, r.to);
    assert.equal(rollups.gte.toISOString(), "2026-12-01T00:00:00.000Z");
    assert.equal(rollups.lte.toISOString(), "2026-12-01T00:00:00.000Z");
    assert.equal(rollupDateKey(new Date("2026-12-01T00:00:00.000Z")), "2026-12-01");
  });
});

describe("ingest lock keys", () => {
  const base = { storeId: "s1", sessionId: "sess", visitorHash: "vis", day: "2026-12-04" };

  it("is deterministic and sorted so lock order never differs between requests", () => {
    const keys = buildIngestLockKeys(base);
    assert.deepEqual(keys, buildIngestLockKeys({ ...base }));
    assert.deepEqual(keys, [...keys].sort());
    assert.equal(keys.length, 2);
  });

  it("scopes locks per store and per day", () => {
    const a = buildIngestLockKeys(base);
    assert.notDeepEqual(a, buildIngestLockKeys({ ...base, storeId: "s2" }));
    assert.notDeepEqual(a, buildIngestLockKeys({ ...base, day: "2026-12-05" }));
  });

  it("shares the visitor lock between different sessions of one visitor", () => {
    const a = buildIngestLockKeys(base);
    const b = buildIngestLockKeys({ ...base, sessionId: "other" });
    assert.equal(a.filter((k) => b.includes(k)).length, 1);
  });
});

describe("next best action insights", () => {
  const emptyInput: AnalyticsInsightsInput = {
    kpis: {
      sessions: { value: 0 },
      whatsappClicks: { value: 0 },
      orders: { value: 0 },
    },
    products: { items: [] },
    traffic: null,
  };

  it("returns no actions for an empty or low-signal store", () => {
    assert.deepEqual(deriveNextBestActions(emptyInput), []);
  });

  it("prioritises low stock for available high-view items and ignores unavailable ones", () => {
    const actions = deriveNextBestActions({
      ...emptyInput,
      products: {
        items: [
          {
            productId: "p_unavail",
            name: "Hidden Bag",
            slug: "hidden-bag",
            views: 90,
            whatsappClicks: 5,
            unitsSold: 2,
            stockQuantity: 1,
            availability: false,
          },
          {
            productId: "p_low",
            name: "Ankara Gown",
            slug: "ankara-gown",
            views: 35,
            whatsappClicks: 6,
            unitsSold: 3,
            stockQuantity: 2,
            availability: true,
          },
        ],
      },
    });
    assert.equal(actions.length, 1);
    assert.equal(actions[0].kind, "LOW_STOCK");
    assert.equal(actions[0].productId, "p_low");
    assert.equal(actions[0].severity, "urgent");
  });

  it("flags high views with low WhatsApp clicks and high clicks with low orders", () => {
    const actions = deriveNextBestActions({
      ...emptyInput,
      products: {
        items: [
          {
            productId: "p_views",
            name: "Silk Scarf",
            slug: "silk-scarf",
            views: 45,
            whatsappClicks: 0,
            unitsSold: 0,
            stockQuantity: 12,
            availability: true,
          },
          {
            productId: "p_clicks",
            name: "Leather Loafers",
            slug: "leather-loafers",
            views: 40,
            whatsappClicks: 12,
            unitsSold: 1,
            stockQuantity: 10,
            availability: true,
          },
        ],
      },
    });
    assert.deepEqual(
      actions.map((a) => a.kind),
      ["HIGH_CLICKS_LOW_ORDERS", "HIGH_VIEWS_LOW_CLICKS"],
    );
    assert.equal(actions[0].productId, "p_clicks");
    assert.equal(actions[1].productId, "p_views");
  });

  it("falls back to store-level signals when no single product hits thresholds", () => {
    const actions = deriveNextBestActions({
      kpis: {
        sessions: { value: 60 },
        whatsappClicks: { value: 10 },
        orders: { value: 0 },
      },
      products: { items: [] },
      traffic: null,
    });
    assert.deepEqual(
      actions.map((a) => a.kind),
      ["HIGH_CLICKS_LOW_ORDERS"],
    );

    const lowCtr = deriveNextBestActions({
      kpis: {
        sessions: { value: 60 },
        whatsappClicks: { value: 1 },
        orders: { value: 0 },
      },
      products: { items: [] },
      traffic: null,
    });
    assert.deepEqual(
      lowCtr.map((a) => a.kind),
      ["HIGH_VIEWS_LOW_CLICKS"],
    );
  });

  it("picks the top converting channel with enough traffic and orders", () => {
    const actions = deriveNextBestActions({
      ...emptyInput,
      traffic: {
        channels: [
          {
            source: "DIRECT",
            label: "Direct",
            sessions: 2,
            whatsappClicks: 1,
            orders: 1,
            conversionRate: 50,
          },
          {
            source: "WHATSAPP",
            label: "WhatsApp",
            sessions: 20,
            whatsappClicks: 8,
            orders: 4,
            conversionRate: 20,
          },
          {
            source: "INSTAGRAM",
            label: "Instagram",
            sessions: 40,
            whatsappClicks: 10,
            orders: 2,
            conversionRate: 5,
          },
        ],
      },
    });
    assert.equal(actions.length, 1);
    assert.equal(actions[0].kind, "TOP_CONVERTING_CHANNEL");
    assert.equal(actions[0].source, "WHATSAPP");
  });

  it("caps results at 3 and stays deterministic regardless of input order", () => {
    const products = [
      {
        productId: "p1",
        name: "Item 1",
        slug: "item-1",
        views: 40,
        whatsappClicks: 10,
        unitsSold: 1,
        stockQuantity: 10,
        availability: true,
      },
      {
        productId: "p2",
        name: "Item 2",
        slug: "item-2",
        views: 60,
        whatsappClicks: 0,
        unitsSold: 0,
        stockQuantity: 10,
        availability: true,
      },
      {
        productId: "p3",
        name: "Item 3",
        slug: "item-3",
        views: 30,
        whatsappClicks: 6,
        unitsSold: 3,
        stockQuantity: 2,
        availability: true,
      },
    ];
    const channels = [
      {
        source: "INSTAGRAM" as const,
        label: "Instagram",
        sessions: 30,
        whatsappClicks: 12,
        orders: 4,
        conversionRate: 13.3,
      },
      {
        source: "WHATSAPP" as const,
        label: "WhatsApp",
        sessions: 25,
        whatsappClicks: 10,
        orders: 5,
        conversionRate: 20,
      },
    ];

    const first = deriveNextBestActions({
      ...emptyInput,
      products: { items: products },
      traffic: { channels },
    });
    const reversed = deriveNextBestActions({
      ...emptyInput,
      products: { items: [...products].reverse() },
      traffic: { channels: [...channels].reverse() },
    });

    assert.equal(first.length, MAX_NEXT_BEST_ACTIONS);
    assert.deepEqual(
      first.map((a) => a.kind),
      ["LOW_STOCK", "HIGH_CLICKS_LOW_ORDERS", "HIGH_VIEWS_LOW_CLICKS"],
    );
    assert.deepEqual(first, reversed);
  });
});

describe("unpaid recovery builder", () => {
  const NOW = new Date("2026-12-04T15:30:00.000Z");
  const store = { name: "Ada Crafts", slug: "ada-crafts" };

  it("includes only online pending/failed orders >20m and <=7d old and excludes COD/cancelled/refunded", () => {
    const payload = buildRecoveryPayload(
      [
        {
          id: "ord_valid_pending",
          reference: "SEX1001",
          total: "15500.00",
          status: "pending",
          paymentMethod: "online",
          paymentStatus: "pending",
          createdAt: new Date(NOW.getTime() - 45 * 60_000),
          customer: { name: "Chidi", phone: "08012345678" },
          items: [{ quantity: 2, product: { name: "Linen Shirt" } }],
        },
        {
          id: "ord_too_fresh",
          reference: "SEX1002",
          total: "8000.00",
          status: "pending",
          paymentMethod: "online",
          paymentStatus: "pending",
          createdAt: new Date(NOW.getTime() - 10 * 60_000),
          customer: { name: "Bisi", phone: "08011111111" },
          items: [],
        },
        {
          id: "ord_too_old",
          reference: "SEX1003",
          total: "9000.00",
          status: "pending",
          paymentMethod: "online",
          paymentStatus: "failed",
          createdAt: new Date(NOW.getTime() - 8 * 86_400_000),
          customer: { name: "Tunde", phone: "08022222222" },
          items: [],
        },
        {
          id: "ord_cod",
          reference: "SEX1004",
          total: "12000.00",
          status: "pending",
          paymentMethod: "cash_on_delivery",
          paymentStatus: "pending",
          createdAt: new Date(NOW.getTime() - 60 * 60_000),
          customer: { name: "Ngozi", phone: "08033333333" },
          items: [],
        },
        {
          id: "ord_cancelled",
          reference: "SEX1005",
          total: "12000.00",
          status: "cancelled",
          paymentMethod: "online",
          paymentStatus: "failed",
          createdAt: new Date(NOW.getTime() - 60 * 60_000),
          customer: { name: "Kemi", phone: "08044444444" },
          items: [],
        },
      ],
      store,
      NOW,
    );

    assert.equal(payload.count, 1);
    assert.equal(payload.totalUnpaidAmount, 15500);
    const order = payload.orders[0];
    assert.equal(order.orderId, "ord_valid_pending");
    assert.equal(order.minutesUnpaid, 45);
    assert.equal(order.itemCount, 2);
    assert.equal(order.primaryItemName, "Linen Shirt");
    assert.ok(order.paymentUrl.includes("/pay/ord_valid_pending?token="));
    assert.ok(order.whatsappUrl.startsWith("https://wa.me/2348012345678?text="));
    assert.ok(decodeURIComponent(order.whatsappUrl).includes(order.paymentUrl));
  });
});

describe("Africa/Lagos timezone helper", () => {
  it("rolls 23:30 UTC onto the next Lagos day at 00:30 WAT and keeps 22:30 UTC on hour 23", () => {
    const lateUtc = new Date("2026-11-30T23:30:00.000Z"); // 2026-12-01 00:30 WAT
    assert.equal(getLagosDateKey(lateUtc), "2026-12-01");
    assert.equal(getLagosHour(lateUtc), 0);

    const bucket = getLagosDayBucket(lateUtc);
    assert.equal(bucket.dateKey, "2026-12-01");
    assert.equal(bucket.startAt.toISOString(), "2026-11-30T23:00:00.000Z");
    assert.equal(bucket.endAt.toISOString(), "2026-12-01T23:00:00.000Z");
    assert.equal(bucket.rollupDate.toISOString(), "2026-12-01T00:00:00.000Z");

    const beforeMidnightWat = new Date("2026-12-01T22:30:00.000Z"); // 2026-12-01 23:30 WAT
    assert.equal(getLagosDateKey(beforeMidnightWat), "2026-12-01");
    assert.equal(getLagosHour(beforeMidnightWat), 23);

    const newYearWat = new Date("2026-12-31T23:30:00.000Z"); // 2027-01-01 00:30 WAT
    assert.equal(getLagosDateKey(newYearWat), "2027-01-01");
    assert.equal(getLagosHour(newYearWat), 0);
  });

  it("aligns presets and custom ranges to Lagos midnight with equal-length previous periods and ordered dateKeys", () => {
    const nowAt0030Wat = new Date("2026-11-30T23:30:00.000Z"); // 2026-12-01 00:30 WAT

    const today = resolveAnalyticsDateRange("today", undefined, undefined, nowAt0030Wat);
    assert.equal(today.startAt.toISOString(), "2026-11-30T23:00:00.000Z");
    assert.equal(today.endAt.toISOString(), "2026-12-01T23:00:00.000Z");
    assert.equal(today.prevStartAt.toISOString(), "2026-11-29T23:00:00.000Z");
    assert.equal(today.prevEndAt.toISOString(), "2026-11-30T23:00:00.000Z");
    assert.deepEqual(today.dateKeys, ["2026-12-01"]);
    assert.equal(today.granularity, "hour");

    const last7 = resolveAnalyticsDateRange("7d", undefined, undefined, nowAt0030Wat);
    assert.equal(last7.dayCount, 7);
    assert.equal(last7.dateKeys.length, 7);
    assert.equal(last7.dateKeys[0], "2026-11-25");
    assert.equal(last7.dateKeys[6], "2026-12-01");
    assert.equal(
      last7.endAt.getTime() - last7.startAt.getTime(),
      last7.prevEndAt.getTime() - last7.prevStartAt.getTime(),
    );
    assert.equal(last7.prevEndAt.getTime(), last7.startAt.getTime());

    const last30 = resolveAnalyticsDateRange("30d", undefined, undefined, nowAt0030Wat);
    assert.equal(last30.dayCount, 30);
    assert.equal(last30.dateKeys.length, 30);
    assert.equal(
      last30.endAt.getTime() - last30.startAt.getTime(),
      30 * 86_400_000,
    );

    const last90 = resolveAnalyticsDateRange("90d", undefined, undefined, nowAt0030Wat);
    assert.equal(last90.dayCount, 90);
    assert.equal(last90.dateKeys.length, 90);

    const custom = resolveAnalyticsDateRange(
      "custom",
      "2026-11-28",
      "2026-11-30",
      nowAt0030Wat,
    );
    assert.equal(custom.dayCount, 3);
    assert.deepEqual(custom.dateKeys, ["2026-11-28", "2026-11-29", "2026-11-30"]);
    assert.equal(custom.startAt.toISOString(), "2026-11-27T23:00:00.000Z");
    assert.equal(custom.endAt.toISOString(), "2026-11-30T23:00:00.000Z");
    assert.equal(custom.prevStartAt.toISOString(), "2026-11-24T23:00:00.000Z");
    assert.equal(custom.prevEndAt.toISOString(), "2026-11-27T23:00:00.000Z");
    assert.deepEqual(
      listLagosDateKeys(custom.prevStartAt, custom.prevEndAt),
      ["2026-11-25", "2026-11-26", "2026-11-27"],
    );
  });

  it("rejects invalid date keys and falls back cleanly on bad custom ranges", () => {
    const now = new Date("2026-12-04T12:00:00.000Z");
    assert.equal(parseLagosDateKey("2026-02-31"), null);
    assert.equal(parseLagosDateKey("not-a-date"), null);
    assert.equal(resolveAnalyticsDateRange("custom", "2026-12-03", "2026-12-01", now).dayCount, 30);
    assert.equal(resolveAnalyticsDateRange("unknown", undefined, undefined, now).preset, "7d");
  });
});

describe("analytics formatting, delta, CSV and pixel validation", () => {
  it("formats compact and exact Naira cleanly", () => {
    assert.equal(formatCompactNaira(1_200_000), "₦1.2M");
    assert.equal(formatCompactNaira(45_500), "₦45.5k");
    assert.equal(formatCompactNaira(8_500), "₦8,500");
    assert.equal(formatCompactNaira(0), "₦0");
    assert.equal(formatCompactNaira(Number.NaN), "₦0");
    assert.equal(formatCompactNaira(-45_500), "-₦45.5k");
    assert.equal(formatCompactNaira(2_500_000_000), "₦2.5B");
    assert.equal(formatCompactNaira(999_950), "₦1M");
    assert.equal(formatExactNaira(1_250_000), "₦1,250,000");
    assert.equal(formatExactNaira(Number.POSITIVE_INFINITY), "₦0");
  });

  it("computes percentage deltas safely across zero and null baselines", () => {
    assert.equal(computeDeltaPct(150, 100), 50);
    assert.equal(computeDeltaPct(50, 100), -50);
    assert.equal(computeDeltaPct(0, 0), 0);
    assert.equal(computeDeltaPct(12, 0), 100);
    assert.equal(computeDeltaPct(-12, 0), -100);
    assert.equal(computeDeltaPct(100, null), null);
    assert.equal(computeDeltaPct(100, undefined), null);
    assert.equal(computeDeltaPct(Number.NaN, 100), null);
  });

  it("escapes all six CSV formula prefixes including tab and carriage return", () => {
    for (const prefix of ["=", "+", "-", "@", "\t"]) {
      assert.equal(sanitizeCsvCell(`${prefix}1+1`), `'${prefix}1+1`);
    }
    assert.equal(sanitizeCsvCell("\r=cmd"), '"\'\r=cmd"');
    assert.equal(sanitizeCsvCell(null), "");
    assert.equal(sanitizeCsvCell(undefined), "");
    assert.equal(sanitizeCsvCell('Lagos, "NG"'), '"Lagos, ""NG"""');
  });

  it("validates strict Meta, TikTok, and GA4 pixel IDs and rejects XSS payloads", () => {
    const ok = validatePixelIds({
      metaPixelId: " 123456789012345 ",
      tiktokPixelId: "C1234567890ABCDEF",
      ga4MeasurementId: "G-AB12CD34EF",
    });
    assert.equal(ok.valid, true);
    assert.deepEqual(ok.errors, {});
    assert.deepEqual(ok.values, {
      metaPixelId: "123456789012345",
      tiktokPixelId: "C1234567890ABCDEF",
      ga4MeasurementId: "G-AB12CD34EF",
    });

    const cleared = validatePixelIds({
      metaPixelId: "",
      tiktokPixelId: "   ",
      ga4MeasurementId: null,
    });
    assert.equal(cleared.valid, true);
    assert.deepEqual(cleared.values, {
      metaPixelId: null,
      tiktokPixelId: null,
      ga4MeasurementId: null,
    });

    const xss = validatePixelIds({
      metaPixelId: '1234567890"><script>alert(1)</script>',
      tiktokPixelId: "C1234567890;alert(1)",
      ga4MeasurementId: "G-1234567890' onerror='alert(1)",
    });
    assert.equal(xss.valid, false);
    assert.ok(xss.errors.metaPixelId);
    assert.ok(xss.errors.tiktokPixelId);
    assert.ok(xss.errors.ga4MeasurementId);
    assert.deepEqual(xss.values, {
      metaPixelId: null,
      tiktokPixelId: null,
      ga4MeasurementId: null,
    });

    const badLength = validatePixelIds({
      metaPixelId: "123456789", // 9 digits (too short)
      tiktokPixelId: "SHORT9", // 6 chars (too short)
      ga4MeasurementId: "UA-123456-1", // legacy UA format
    });
    assert.equal(badLength.valid, false);
    assert.ok(badLength.errors.metaPixelId);
    assert.ok(badLength.errors.tiktokPixelId);
    assert.ok(badLength.errors.ga4MeasurementId);
  });
});

describe("product opportunity classifier & sample thresholds", () => {
  const healthyBase = {
    views: 0,
    whatsappClicks: 0,
    unitsSold: 0,
    stockQuantity: 25,
    availability: true,
  };

  it("never triggers false alerts for 1–2 stray views, clicks, or orders", () => {
    assert.equal(
      classifyProductOpportunity({ ...healthyBase, views: 2, whatsappClicks: 0 }),
      null,
    );
    assert.equal(
      classifyProductOpportunity({ ...healthyBase, views: 3, whatsappClicks: 2, unitsSold: 0 }),
      null,
    );
    assert.equal(
      classifyProductOpportunity({ ...healthyBase, views: 2, whatsappClicks: 1, unitsSold: 2 }),
      null,
    );
    assert.equal(
      classifyProductOpportunity({
        ...healthyBase,
        views: 5,
        whatsappClicks: 1,
        unitsSold: 1,
        stockQuantity: 1,
      }),
      null,
    );
  });

  it("classifies all four opportunity signals in strict priority order", () => {
    assert.equal(
      classifyProductOpportunity({ ...healthyBase, views: 22, stockQuantity: 2 }),
      "LOW_STOCK_WINNER",
    );
    assert.equal(
      classifyProductOpportunity({
        ...healthyBase,
        views: 30,
        whatsappClicks: 10,
        unitsSold: 1,
      }),
      "HIGH_CLICKS_LOW_ORDERS",
    );
    assert.equal(
      classifyProductOpportunity({ ...healthyBase, views: 35, whatsappClicks: 0, unitsSold: 0 }),
      "HIGH_VIEWS_LOW_CLICKS",
    );
    assert.equal(
      classifyProductOpportunity({
        ...healthyBase,
        views: 30,
        whatsappClicks: 8,
        unitsSold: 4,
      }),
      "TOP_CONVERTER",
    );
  });

  it("returns metadata for every product opportunity signal", () => {
    for (const flag of PRODUCT_OPPORTUNITY_FLAGS) {
      const meta = getProductOpportunityMeta(flag);
      assert.equal(meta.flag, flag);
      assert.ok(meta.label.length > 0);
      assert.ok(meta.hint.length > 0);
    }
  });
});

describe("next best actions recovery & funnel rules", () => {
  it("prioritises unpaid online recovery checkouts and uses funnel fallback when product signals are absent", () => {
    const actions = deriveNextBestActions({
      kpis: {
        sessions: { value: 10 },
        whatsappClicks: { value: 1 },
        orders: { value: 0 },
      },
      products: { items: [] },
      traffic: null,
      recovery: { count: 3, totalUnpaidAmount: 45_500 },
      funnel: {
        stages: [
          { key: "sessions", count: 80 },
          { key: "product_views", count: 50 },
          { key: "whatsapp_checkout", count: 1 },
        ],
      },
    });

    assert.deepEqual(
      actions.map((a) => a.kind),
      ["RECOVER_PENDING_CHECKOUTS", "HIGH_VIEWS_LOW_CLICKS"],
    );
    assert.equal(actions[0].severity, "urgent");
    assert.equal(actions[0].title, "Recover pending checkouts");
    assert.ok(actions[0].description.includes("₦45.5k"));
  });
});

describe("recovery cap and WhatsApp follow-up link", () => {
  const NOW = new Date("2026-12-04T15:30:00.000Z");
  const store = { name: "Ada Crafts", slug: "ada-crafts" };

  it("caps returned recovery orders at 10 while summing full recoverable revenue and excludes refunded orders", () => {
    const rows = [
      {
        id: "ord_refunded",
        reference: "SEX_REF",
        total: "25000.00",
        status: "refunded",
        paymentMethod: "online",
        paymentStatus: "pending",
        createdAt: new Date(NOW.getTime() - 45 * 60_000),
        customer: { name: "Refunded", phone: "08099999999" },
        items: [],
      },
      ...Array.from({ length: 12 }, (_, idx) => ({
        id: `ord_${idx}`,
        reference: `SEX${2000 + idx}`,
        total: "5000.00",
        status: "pending",
        paymentMethod: "online",
        paymentStatus: idx % 2 === 0 ? "pending" : "failed",
        createdAt: new Date(NOW.getTime() - (30 + idx) * 60_000),
        customer: { name: `Customer ${idx}`, phone: "08012345678" },
        items: [{ quantity: 1, product: { name: "Beaded Bag" } }],
      })),
    ];

    const payload = buildRecoveryPayload(rows, store, NOW);
    assert.equal(payload.orders.length, 10);
    assert.equal(payload.count, 12);
    assert.equal(payload.totalUnpaidAmount, 60_000);

    const message = decodeURIComponent(payload.orders[0].whatsappUrl);
    assert.ok(message.includes("Ada Crafts"));
    assert.ok(message.includes("#SEX2000"));
    assert.ok(message.includes("₦5,000"));
    assert.ok(message.includes(payload.orders[0].paymentUrl));
  });
});

describe("AOV, repeat customer rate, peak hours, and traffic revenue math", () => {
  it("computes AOV and repeat customer rate safely across zero baselines", () => {
    assert.equal(computeAverageOrderValue(0, 0), 0);
    assert.equal(computeAverageOrderValue(45_000, 3), 15_000);
    assert.equal(computeAverageOrderValue(10_000, 3), 3333.33);

    assert.equal(computeRepeatCustomerRate(0, 0), 0);
    assert.equal(computeRepeatCustomerRate(3, 10), 30);
    assert.equal(computeRepeatCustomerRate(12, 10), 100);
  });

  it("builds 24 zero-filled Lagos peak hour buckets and merges hourly rollup fallback", () => {
    const hourlyMap = mergeHourlyBreakdowns([
      {
        sourceBreakdown: {},
        deviceBreakdown: {},
        landingPages: {},
        geoBreakdown: {},
        hourlyBreakdown: {
          "0": { sessions: 3, whatsappClicks: 1 },
          "21": { sessions: 12, whatsappClicks: 4 },
          "99": { sessions: 999 }, // invalid hour ignored
        },
      },
      {
        sourceBreakdown: {},
        deviceBreakdown: {},
        landingPages: {},
        geoBreakdown: {},
        hourlyBreakdown: {
          "21": { sessions: 8, whatsappClicks: 2 },
        },
      },
    ]);

    const buckets = buildPeakHours(hourlyMap, new Map([[21, 5]]));
    assert.equal(buckets.length, 24);
    assert.equal(buckets[0].label, "12am");
    assert.equal(buckets[0].sessions, 3);
    assert.equal(buckets[21].label, "9pm");
    assert.equal(buckets[21].sessions, 20);
    assert.equal(buckets[21].whatsappClicks, 6);
    assert.equal(buckets[21].orders, 5);
    assert.equal(buckets[14].sessions, 0);
    assert.equal(buckets[14].label, "2pm");
  });

  it("includes channel revenue and conversion rate in buildTrafficChannels", () => {
    const sources = new Map([
      ["WHATSAPP" as const, { sessions: 50, whatsappClicks: 20, checkoutStarts: 10 }],
      ["INSTAGRAM" as const, { sessions: 50, whatsappClicks: 5, checkoutStarts: 2 }],
    ]);
    const ordersBySource = new Map([
      ["WHATSAPP", { orders: 5, revenue: 75_000 }],
      ["INSTAGRAM", { orders: 1, revenue: 12_500 }],
    ]);

    const channels = buildTrafficChannels(sources, ordersBySource);
    assert.equal(channels.length, 2);
    assert.equal(channels[0].revenue, 75_000);
    assert.equal(channels[0].conversionRate, 10);
    assert.equal(channels[1].revenue, 12_500);
    assert.equal(channels[1].conversionRate, 2);
  });
});

describe("storefront pixel sanitization and payload mapping", () => {
  it("strips empty values and rejects XSS vectors in pixel IDs", () => {
    assert.equal(sanitizeStorefrontPixels(null), null);
    assert.equal(
      sanitizeStorefrontPixels({
        metaPixelId: "",
        tiktokPixelId: "   ",
        ga4MeasurementId: null,
      }),
      null,
    );
    assert.equal(
      sanitizeStorefrontPixels({
        metaPixelId: '1234567890"><script>alert(1)</script>',
        tiktokPixelId: "BAD;ID",
        ga4MeasurementId: "G-BAD",
      }),
      null,
    );
    assert.deepEqual(
      sanitizeStorefrontPixels({
        metaPixelId: " 123456789012 ",
        tiktokPixelId: "C1234567890ABCD",
        ga4MeasurementId: "G-AB12CD34EF",
      }),
      {
        metaPixelId: "123456789012",
        tiktokPixelId: "C1234567890ABCD",
        ga4MeasurementId: "G-AB12CD34EF",
      },
    );
  });

  it("maps standard e-commerce events to Meta, TikTok, and GA4 payloads", () => {
    const pv = buildPixelPayloads("PageView");
    assert.equal(pv.meta.event, "PageView");
    assert.equal(pv.tiktok.event, "PageView");
    assert.equal(pv.ga4.event, "page_view");

    const purchase = buildPixelPayloads("Purchase", {
      orderId: "ord_123",
      value: 25000,
      currency: "NGN",
      numItems: 2,
    });
    assert.equal(purchase.meta.event, "Purchase");
    assert.equal(purchase.meta.params?.value, 25000);
    assert.equal(purchase.meta.params?.num_items, 2);
    assert.equal(purchase.tiktok.event, "Purchase");
    assert.equal(purchase.ga4.event, "purchase");
    assert.equal(purchase.ga4.params?.transaction_id, "ord_123");
  });
});

describe("cache invalidation coverage on retryOrderCheckoutAction", () => {
  it("invokes invalidateVendorAnalytics inside retryOrderCheckoutAction after updating order payment state", () => {
    const source = fs.readFileSync(
      path.join(process.cwd(), "src/actions/checkout.actions.ts"),
      "utf8",
    );
    const fnStart = source.indexOf("export async function retryOrderCheckoutAction");
    assert.ok(fnStart >= 0, "retryOrderCheckoutAction should exist");
    const fnEnd = source.indexOf("export interface CheckoutOrderStatusSnapshot", fnStart);
    const fnBody = source.slice(fnStart, fnEnd > fnStart ? fnEnd : undefined);

    assert.ok(
      fnBody.includes("invalidateVendorAnalytics(order.store.id"),
      "retryOrderCheckoutAction must call invalidateVendorAnalytics(order.store.id, ...)",
    );
  });
});
