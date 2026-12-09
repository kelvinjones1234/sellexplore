"use client";

import type { SanitizedPixelIds } from "@/src/lib/analytics/format";
import type {
  AnalyticsFeatureKey,
  VendorAnalyticsPayload,
} from "@/src/lib/analytics/shared";
import { getLagosDateKey } from "@/src/lib/analytics/timezone";
import { getStoreUrl } from "@/src/lib/site";
import {
  ConversionFunnelCard,
  PeakHoursCard,
} from "./analytics-funnel-peak";
import { AnalyticsHeader } from "./analytics-header";
import { NextActionStrip, RecoveryCard } from "./analytics-insights";
import { AnalyticsKpiGrid } from "./analytics-kpi-grid";
import {
  AudiencePanel,
  LockedPanel,
  LockedTrafficPanel,
  ProductsPanel,
  TrafficPanel,
} from "./analytics-panels";
import { MarketingPixelsCard } from "./analytics-pixels-card";
import AnalyticsTrendChart from "./analytics-trend-chart";

const JUMP_LINK_CLASS =
  "min-h-[40px] sm:min-h-[36px] px-3 rounded-full border border-[#ebebeb] bg-[var(--dash-surface)] text-[12px] font-medium text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] hover:border-[#d6d4d2] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]";

export default function AnalyticsDashboardClient({
  data,
  initialPixels,
  exportHref,
  csvLocked,
}: {
  data: VendorAnalyticsPayload;
  initialPixels: SanitizedPixelIds;
  exportHref: string;
  csvLocked: boolean;
}) {
  const locked = new Set<AnalyticsFeatureKey>(data.lockedFeatures);
  const extendedLocked = locked.has("extended_ranges");
  const periodLocked = locked.has("period_comparison");
  const fromDate = new Date(data.range.from);
  const toDate = new Date(data.range.to);
  const fromDay = getLagosDateKey(fromDate);
  const toDay = getLagosDateKey(
    new Date(Math.max(fromDate.getTime(), toDate.getTime() - 1)),
  );
  const storeUrl = getStoreUrl(data.store.slug);

  const recoveryCount =
    data.recovery && !locked.has("unpaid_recovery") ? data.recovery.count : 0;
  const opportunityCount = !locked.has("opportunity_flags")
    ? data.products.items.filter((p) => p.opportunityFlag !== null).length
    : 0;

  return (
    <div className="space-y-4 sm:space-y-5 min-w-0">
      <AnalyticsHeader
        storeName={data.store.name}
        storeUrl={storeUrl}
        trackingHealth={data.trackingHealth}
        range={data.range}
        extendedLocked={extendedLocked}
        fromDay={fromDay}
        toDay={toDay}
        exportHref={exportHref}
        csvLocked={csvLocked}
      />

      {/* Sticky section quick-jump rail */}
      <nav
        aria-label="Analytics sections"
        className="sticky top-14 md:top-0 z-20 -mx-3 sm:-mx-6 py-2 bg-[var(--dash-canvas)] border-b border-[#ebebeb] transform-gpu backface-hidden"
      >
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar px-3 sm:px-6">
          <a href="#summary-kpis" className={JUMP_LINK_CLASS}>
            <span>Summary</span>
          </a>
          <a href="#recovery-card" className={JUMP_LINK_CLASS}>
            <span>Recovery</span>
            {recoveryCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--dash-brand)] text-[var(--dash-on-brand)] px-1.5 py-0.5 text-[10px] font-semibold leading-none tabular-nums">
                {recoveryCount}
              </span>
            )}
          </a>
          <a href="#performance-trend" className={JUMP_LINK_CLASS}>
            <span>Trends</span>
          </a>
          <a href="#conversion-funnel" className={JUMP_LINK_CLASS}>
            <span>Funnel</span>
          </a>
          <a href="#channel-attribution" className={JUMP_LINK_CLASS}>
            <span>Channels</span>
          </a>
          <a href="#product-performance" className={JUMP_LINK_CLASS}>
            <span>Products</span>
            {opportunityCount > 0 && (
              <span className="inline-flex items-center rounded-full border border-[#e6d3a7] bg-[var(--dash-surface-subtle)] text-[var(--dash-warning)] px-1.5 py-0.5 text-[10px] font-semibold leading-none tabular-nums">
                {opportunityCount}
              </span>
            )}
          </a>
          <a href="#ad-pixels" className={JUMP_LINK_CLASS}>
            <span>Pixels</span>
          </a>
        </div>
      </nav>

      <NextActionStrip actions={data.nextBestActions} storeUrl={storeUrl} />

      <AnalyticsKpiGrid
        kpis={data.kpis}
        revenueSplit={data.revenueSplit}
        showChange={!periodLocked}
      />

      {data.recovery && !locked.has("unpaid_recovery") ? (
        <RecoveryCard data={data.recovery} />
      ) : (
        <LockedPanel
          id="recovery-card"
          title="Unpaid checkout recovery"
          body="Follow up on unpaid or failed online checkouts with one-tap WhatsApp payment links."
        />
      )}

      <AnalyticsTrendChart
        series={data.series}
        previousSeries={data.previousSeries}
        periodComparisonLocked={periodLocked}
        rangeLabel={data.range.label}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-5 min-w-0">
        <ConversionFunnelCard funnel={data.funnel} />
        <PeakHoursCard
          peakHours={data.peakHours}
          locked={locked.has("peak_hours")}
        />
      </div>

      {data.traffic && !locked.has("traffic_attribution") ? (
        <TrafficPanel data={data.traffic} />
      ) : (
        <LockedTrafficPanel />
      )}

      <ProductsPanel
        items={data.products.items}
        totalCount={data.products.totalCount}
        truncated={data.products.truncatedForFreeTier}
        locked={locked}
      />

      <AudiencePanel data={data.audience} />

      <MarketingPixelsCard
        initialPixels={initialPixels}
        locked={locked.has("ad_pixels") || !data.store.hasProAnalytics}
      />

      <p className="dash-caption pb-2">
        Figures refresh about every minute, so the latest sales can take up to
        60 seconds to appear.
      </p>
    </div>
  );
}
