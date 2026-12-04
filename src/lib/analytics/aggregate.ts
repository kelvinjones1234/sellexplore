// Pure aggregation helpers that turn daily rollups + live order aggregates into
// dashboard rows. No database access — safe to unit test directly.

import {
  DEVICE_TYPES,
  TRAFFIC_SOURCES,
  TRAFFIC_SOURCE_LABELS,
  computeProductOpportunityFlag,
  roundMetric,
  type AnalyticsDeviceSlice,
  type AnalyticsDeviceType,
  type AnalyticsLandingPageRow,
  type AnalyticsProductRow,
  type AnalyticsRegionRow,
  type AnalyticsTrafficChannelRow,
  type TrafficSource,
} from "./shared";

export interface DailyRollupLike {
  sourceBreakdown: unknown;
  deviceBreakdown: unknown;
  landingPages: unknown;
  geoBreakdown: unknown;
}

export interface SourceTotals {
  sessions: number;
  whatsappClicks: number;
  checkoutStarts: number;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function asCount(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function safeRate(numerator: number, denominator: number): number {
  if (!denominator || denominator <= 0) return 0;
  return roundMetric((numerator / denominator) * 100, 1);
}

function isTrafficSource(value: string): value is TrafficSource {
  return (TRAFFIC_SOURCES as readonly string[]).includes(value);
}

/** Sums the per-day `sourceBreakdown` JSON objects across rollup rows. */
export function mergeSourceBreakdowns(
  rows: DailyRollupLike[],
): Map<TrafficSource, SourceTotals> {
  const totals = new Map<TrafficSource, SourceTotals>();
  for (const row of rows) {
    for (const [key, raw] of Object.entries(asRecord(row.sourceBreakdown))) {
      const source: TrafficSource = isTrafficSource(key) ? key : "REFERRAL";
      const entry = asRecord(raw);
      const current = totals.get(source) ?? {
        sessions: 0,
        whatsappClicks: 0,
        checkoutStarts: 0,
      };
      current.sessions += asCount(entry.sessions);
      current.whatsappClicks += asCount(entry.whatsappClicks);
      current.checkoutStarts += asCount(entry.checkoutStarts);
      totals.set(source, current);
    }
  }
  return totals;
}

/** Sums flat `{ key: count }` JSON maps across rollup rows. */
export function mergeCountMaps(
  rows: DailyRollupLike[],
  field: "deviceBreakdown" | "landingPages" | "geoBreakdown",
): Map<string, number> {
  const totals = new Map<string, number>();
  for (const row of rows) {
    for (const [key, raw] of Object.entries(asRecord(row[field]))) {
      const count = asCount(raw);
      if (count > 0) totals.set(key, (totals.get(key) ?? 0) + count);
    }
  }
  return totals;
}

export function buildTrafficChannels(
  sources: Map<TrafficSource, SourceTotals>,
  ordersBySource: Map<string, number>,
): AnalyticsTrafficChannelRow[] {
  const totalSessions = [...sources.values()].reduce(
    (sum, s) => sum + s.sessions,
    0,
  );
  const keys = new Set<TrafficSource>([...sources.keys()]);
  for (const key of ordersBySource.keys()) {
    if (isTrafficSource(key)) keys.add(key);
  }

  return [...keys]
    .map((source) => {
      const totals = sources.get(source) ?? {
        sessions: 0,
        whatsappClicks: 0,
        checkoutStarts: 0,
      };
      const orders = ordersBySource.get(source) ?? 0;
      return {
        source,
        label: TRAFFIC_SOURCE_LABELS[source],
        sessions: totals.sessions,
        whatsappClicks: totals.whatsappClicks,
        checkoutStarts: totals.checkoutStarts,
        orders,
        conversionRate: safeRate(orders, totals.sessions),
        sharePercent: safeRate(totals.sessions, totalSessions),
      };
    })
    .filter((row) => row.sessions > 0 || row.orders > 0 || row.whatsappClicks > 0)
    .sort((a, b) => b.sessions - a.sessions || b.orders - a.orders);
}

const DEVICE_LABELS: Record<AnalyticsDeviceType, string> = {
  MOBILE: "Mobile",
  DESKTOP: "Desktop",
  TABLET: "Tablet",
};

export function buildDeviceSlices(
  devices: Map<string, number>,
): AnalyticsDeviceSlice[] {
  const total = DEVICE_TYPES.reduce((sum, d) => sum + (devices.get(d) ?? 0), 0);
  return DEVICE_TYPES.map((device) => ({
    device,
    label: DEVICE_LABELS[device],
    sessions: devices.get(device) ?? 0,
    sharePercent: safeRate(devices.get(device) ?? 0, total),
  }));
}

export function buildTopLandingPages(
  pages: Map<string, number>,
  limit = 6,
): AnalyticsLandingPageRow[] {
  const total = [...pages.values()].reduce((sum, n) => sum + n, 0);
  return [...pages.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([path, sessions]) => ({
      path,
      sessions,
      sharePercent: safeRate(sessions, total),
    }));
}

let regionNames: Intl.DisplayNames | null = null;
function countryName(code: string): string {
  try {
    regionNames ??= new Intl.DisplayNames(["en"], { type: "region" });
    return regionNames.of(code) ?? code;
  } catch {
    return code;
  }
}

/** Geo keys are `CC` or `CC:REGION` (Vercel ISO 3166-2 region code). */
export function buildTopRegions(
  geo: Map<string, number>,
  limit = 6,
): AnalyticsRegionRow[] {
  const total = [...geo.values()].reduce((sum, n) => sum + n, 0);
  return [...geo.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([key, sessions]) => {
      const [country, region] = key.split(":");
      const name = countryName(country);
      return {
        label: region ? `${region}, ${name}` : name,
        country,
        region: region ?? null,
        sessions,
        sharePercent: safeRate(sessions, total),
      };
    });
}

export interface ProductRollupInput {
  productId: string;
  views: number;
  cartAdds: number;
  whatsappClicks: number;
}

export interface ProductSalesInput {
  productId: string;
  unitsSold: number;
  revenue: number;
}

export interface ProductMetaInput {
  id: string;
  name: string;
  slug: string;
  imageUrl: string | null;
  stockQuantity: number;
  availability: boolean;
}

export function buildProductRows(
  rollups: ProductRollupInput[],
  sales: ProductSalesInput[],
  meta: ProductMetaInput[],
): AnalyticsProductRow[] {
  const rollupMap = new Map(rollups.map((r) => [r.productId, r]));
  const salesMap = new Map(sales.map((s) => [s.productId, s]));

  return meta
    .map((product) => {
      const r = rollupMap.get(product.id);
      const s = salesMap.get(product.id);
      const views = r?.views ?? 0;
      const whatsappClicks = r?.whatsappClicks ?? 0;
      const unitsSold = s?.unitsSold ?? 0;
      return {
        productId: product.id,
        name: product.name,
        slug: product.slug,
        imageUrl: product.imageUrl,
        views,
        cartAdds: r?.cartAdds ?? 0,
        whatsappClicks,
        unitsSold,
        revenue: roundMetric(s?.revenue ?? 0, 2),
        conversionRate: safeRate(unitsSold, views),
        whatsappRate: safeRate(whatsappClicks, views),
        stockQuantity: product.stockQuantity,
        availability: product.availability,
        opportunityFlag: computeProductOpportunityFlag({
          views,
          whatsappClicks,
          unitsSold,
          stockQuantity: product.stockQuantity,
          availability: product.availability,
        }),
      };
    })
    .filter((row) => row.views > 0 || row.unitsSold > 0 || row.whatsappClicks > 0 || row.cartAdds > 0)
    .sort((a, b) => b.revenue - a.revenue || b.views - a.views);
}
