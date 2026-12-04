"use client";

import Link from "next/link";
import { useState, type KeyboardEvent } from "react";
import { LockIcon } from "@/src/components/icons";
import type {
  AnalyticsFeatureKey,
  AnalyticsRangePreset,
  VendorAnalyticsPayload,
} from "@/src/lib/analytics/shared";
import AnalyticsTrendChart from "./analytics-trend-chart";
import {
  AudiencePanel,
  FunnelPanel,
  KpiCard,
  LockedPanel,
  ProductsPanel,
  SUBSCRIPTION_HREF,
  TrafficPanel,
  formatInt,
  formatNaira,
} from "./analytics-panels";

const RANGE_PILLS: { key: AnalyticsRangePreset; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "7d", label: "7 days" },
  { key: "30d", label: "30 days" },
  { key: "90d", label: "90 days" },
  { key: "custom", label: "Custom" },
];

const PILL_BASE =
  "min-h-[44px] sm:min-h-[36px] px-3.5 rounded-full text-[12px] font-medium shrink-0 inline-flex items-center gap-1.5 border active:scale-[0.96] transition-[background-color,color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]";
const PILL_ON =
  "bg-[var(--dash-ink)] text-[var(--dash-surface)] border-[var(--dash-ink)]";
const PILL_OFF =
  "bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] border-[var(--dash-border-strong)]";
const PILL_LOCKED =
  "bg-[var(--dash-surface)] text-[var(--dash-ink-tertiary)] border-[var(--dash-border-strong)]";

const INPUT_CLASS =
  "w-full min-h-[44px] rounded-[14px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] px-3 text-[14px] text-[var(--dash-ink)] tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]";

function CustomRangeSheet({
  from,
  to,
  onClose,
}: {
  from: string;
  to: string;
  onClose: () => void;
}) {
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") onClose();
  };

  return (
    <div
      role="dialog"
      aria-labelledby="custom-range-title"
      onKeyDown={onKeyDown}
      className="fixed inset-x-0 bottom-0 z-50 px-3 pb-[calc(env(safe-area-inset-bottom)+12px)] sm:inset-x-auto sm:left-1/2 sm:w-[420px] sm:-translate-x-1/2"
    >
      <form
        method="get"
        action="/dashboard/analytics"
        className="dash-card rounded-[20px] p-4 space-y-3 shadow-[var(--dash-shadow-card)]"
      >
        <input type="hidden" name="range" value="custom" />
        <div className="flex items-center justify-between gap-3">
          <h2 id="custom-range-title" className="dash-section-title">
            Custom range
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="dash-btn-secondary min-h-[44px] px-4 active:scale-[0.96] transition-[transform] duration-150"
          >
            Cancel
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <label className="space-y-1.5 min-w-0">
            <span className="dash-caption">From</span>
            <input type="date" name="from" required defaultValue={from} className={INPUT_CLASS} />
          </label>
          <label className="space-y-1.5 min-w-0">
            <span className="dash-caption">To</span>
            <input type="date" name="to" required defaultValue={to} className={INPUT_CLASS} />
          </label>
        </div>
        <button
          type="submit"
          className="dash-btn-primary w-full min-h-[44px] active:scale-[0.96] transition-[transform,background-color] duration-150"
        >
          Apply range
        </button>
      </form>
    </div>
  );
}

export default function AnalyticsDashboardClient({
  data,
}: {
  data: VendorAnalyticsPayload;
}) {
  const [customOpen, setCustomOpen] = useState(false);

  const locked = new Set<AnalyticsFeatureKey>(data.lockedFeatures);
  const extendedLocked = locked.has("extended_ranges");
  const periodLocked = locked.has("period_comparison");
  const effective = data.range.effective;
  const fromDay = data.range.from.slice(0, 10);
  const toDay = data.range.to.slice(0, 10);

  const exportHref =
    `/api/seller/analytics/export?range=${encodeURIComponent(effective)}` +
    (effective === "custom" ? `&from=${fromDay}&to=${toDay}` : "");

  const kpis = data.kpis;

  return (
    <div className="space-y-4 md:space-y-5">
      {/* Range rail: scrolls inside itself so the page never scrolls sideways. */}
      <div className="space-y-2">
        <nav aria-label="Date range" className="flex gap-2 overflow-x-auto max-w-full pb-0.5">
          {RANGE_PILLS.map((pill) => {
            const isLocked = (pill.key === "90d" || pill.key === "custom") && extendedLocked;
            const isActive = effective === pill.key;

            if (isLocked) {
              return (
                <Link key={pill.key} href={SUBSCRIPTION_HREF} className={`${PILL_BASE} ${PILL_LOCKED}`}>
                  <LockIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                  {pill.label}
                </Link>
              );
            }

            if (pill.key === "custom") {
              return (
                <button
                  key={pill.key}
                  type="button"
                  aria-expanded={customOpen}
                  onClick={() => setCustomOpen(true)}
                  className={`${PILL_BASE} ${isActive ? PILL_ON : PILL_OFF}`}
                >
                  {pill.label}
                </button>
              );
            }

            return (
              <Link
                key={pill.key}
                href={`/dashboard/analytics?range=${pill.key}`}
                aria-current={isActive ? "page" : undefined}
                className={`${PILL_BASE} ${isActive ? PILL_ON : PILL_OFF}`}
              >
                {pill.label}
              </Link>
            );
          })}
        </nav>
        {data.range.requestedRangeLocked && (
          <p className="dash-caption">Showing {data.range.label}. Longer ranges are on a Pro plan.</p>
        )}
        {customOpen && (
          <CustomRangeSheet from={fromDay} to={toDay} onClose={() => setCustomOpen(false)} />
        )}
      </div>

      {/* KPI strip: 2×2 on mobile, one row on wide screens. */}
      <section aria-label="Key figures" className="grid grid-cols-2 xl:grid-cols-4 gap-2 sm:gap-3">
        <KpiCard label="Total sales" value={formatNaira(kpis.totalSales.value)} kpi={kpis.totalSales} showChange={!periodLocked} />
        <KpiCard label="Orders" value={formatInt(kpis.orders.value)} kpi={kpis.orders} showChange={!periodLocked} />
        <KpiCard label="Visits" value={formatInt(kpis.sessions.value)} kpi={kpis.sessions} showChange={!periodLocked} />
        <KpiCard label="Avg. order" value={formatNaira(kpis.averageOrderValue.value)} kpi={kpis.averageOrderValue} showChange={!periodLocked} />
      </section>

      <section className="dash-card p-4 md:p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="dash-section-title">Trend</h2>
          <span className="dash-caption">{data.range.label}</span>
        </div>
        <AnalyticsTrendChart
          series={data.series}
          previousSeries={data.previousSeries}
          showPrevious={!periodLocked}
        />
      </section>

      {data.funnel && !locked.has("conversion_funnel") ? (
        <FunnelPanel data={data.funnel} />
      ) : (
        <LockedPanel title="Conversion funnel" body="See where visits drop off between browsing, cart, WhatsApp checkout and orders." />
      )}

      {data.traffic && !locked.has("traffic_attribution") ? (
        <TrafficPanel data={data.traffic} />
      ) : (
        <LockedPanel title="Traffic sources" body="Find out which channels bring visits and orders." />
      )}

      <AudiencePanel data={data.audience} />

      <ProductsPanel
        items={data.products.items}
        totalCount={data.products.totalCount}
        truncated={data.products.truncatedForFreeTier}
        locked={locked}
        exportHref={exportHref}
        csvLocked={locked.has("csv_export") || !data.store.hasProAnalytics}
      />

      <p className="dash-caption pb-2">
        Figures refresh about every minute, so the latest sales can take up to 60 seconds to appear.
      </p>
    </div>
  );
}
