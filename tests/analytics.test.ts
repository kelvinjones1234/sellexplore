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
  FREE_TOP_PRODUCTS_LIMIT,
} from "@/src/lib/analytics/gating";
import {
  computeFunnelStages,
  computePercentChange,
  computeProductOpportunityFlag,
  getOpportunityFlagMeta,
} from "@/src/lib/analytics/shared";
import type { VendorAnalyticsPayload } from "@/src/lib/analytics/shared";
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
  it("allows only today, 7d and 30d on Free", () => {
    assert.deepEqual(clampRangeForPlan("7d", false), {
      effective: "7d",
      locked: false,
    });
    assert.deepEqual(clampRangeForPlan("90d", false), {
      effective: "30d",
      locked: true,
    });
  });

  it("unlocks every range for Pro", () => {
    assert.deepEqual(clampRangeForPlan("90d", true), {
      effective: "90d",
      locked: false,
    });
  });

  it("locks Pro features on Free and unlocks them on Pro", () => {
    assert.equal(canUseAnalyticsFeature("conversion_funnel", false), false);
    assert.equal(canUseAnalyticsFeature("conversion_funnel", true), true);
    assert.equal(canUseAnalyticsFeature("csv_export", false), false);
    assert.equal(canUseAnalyticsFeature("traffic_attribution", true), true);
  });

  it("strips Pro modules and deltas from a Free payload", () => {
    const payload = buildPayload(12);
    const free = applyPlanGating(payload, false);

    assert.equal(free.funnel, null);
    assert.equal(free.traffic, null);
    assert.equal(free.previousSeries, null);
    assert.equal(free.kpis.totalSales.previous, null);
    assert.equal(free.kpis.totalSales.changePercent, null);
    assert.equal(free.products.items.length, FREE_TOP_PRODUCTS_LIMIT);
    assert.equal(free.products.truncatedForFreeTier, true);
    assert.ok(free.lockedFeatures.length > 0);
  });

  it("keeps the top products by revenue on Free", () => {
    const free = applyPlanGating(buildPayload(12), false);
    const revenues = free.products.items.map((item) => item.revenue);
    const sorted = [...revenues].sort((a, b) => b - a);
    assert.deepEqual(revenues, sorted);
    assert.equal(revenues[0], 1200);
  });

  it("returns the full payload for Pro", () => {
    const pro = applyPlanGating(buildPayload(12), true);
    assert.ok(pro.funnel);
    assert.ok(pro.traffic);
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
function buildPayload(productCount: number): VendorAnalyticsPayload {
  const kpi = (value: number) => ({
    value,
    previous: value / 2,
    changePercent: 100,
  });
  const items = Array.from({ length: productCount }, (_, i) => ({
    productId: `p${i}`,
    name: `Product ${i}`,
    revenue: (productCount - i) * 100,
    views: 10 + i,
    unitsSold: i,
    opportunityFlag: "HIGH_VIEWS_LOW_CLICKS",
  }));
  return {
    kpis: {
      totalSales: kpi(5000),
      netSales: kpi(4500),
      orders: kpi(10),
      sessions: kpi(300),
      whatsappClicks: kpi(40),
      orderConversionRate: kpi(3),
      whatsappConversionRate: kpi(13),
      averageOrderValue: kpi(500),
    },
    previousSeries: [{ date: "2026-01-01", value: 1 }],
    funnel: { stages: [] },
    traffic: { channels: [] },
    products: { items, totalCount: productCount, truncatedForFreeTier: false },
    lockedFeatures: [],
  } as unknown as VendorAnalyticsPayload;
}
