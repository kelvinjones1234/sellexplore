"use client";

import { useState, type ComponentType, type ReactNode } from "react";
import {
  BanknoteIcon,
  CreditCardIcon,
  MessageCircleIcon,
  RefreshCwIcon,
  ShoppingBagIcon,
  TrendingUpIcon,
  UsersIcon,
  type IconProps,
} from "@/src/components/icons";
import {
  formatCompactNaira,
  formatExactNaira,
} from "@/src/lib/analytics/format";
import {
  formatCompactCount,
  type AnalyticsKpiValue,
  type AnalyticsRevenueSplit,
  type VendorAnalyticsPayload,
} from "@/src/lib/analytics/shared";

function formatDeltaBadge(pct: number): string {
  const rounded =
    Math.abs(pct) >= 10 ? Math.round(pct) : Number(pct.toFixed(1));
  const safe = rounded === 0 ? 0 : rounded;
  return `${safe > 0 ? "+" : ""}${safe}%`;
}

function formatInt(value: number): string {
  return Math.round(value).toLocaleString("en-NG");
}

function formatPercent(value: number): string {
  return `${value.toFixed(1)}%`;
}

interface AnalyticsKpiCardProps {
  label: string;
  compactValue: string;
  exactValue?: string;
  kpi: AnalyticsKpiValue;
  showChange: boolean;
  icon: ComponentType<IconProps>;
  hero?: boolean;
  footer?: (showExact: boolean, canInspectExact: boolean) => ReactNode;
}

function DeltaPill({
  kpi,
  showChange,
}: {
  kpi: AnalyticsKpiValue;
  showChange: boolean;
}) {
  if (!showChange || kpi.changePercent === null) return null;
  const pct = kpi.changePercent;
  const isUp = pct >= 0;

  return (
    <span
      className={`shrink-0 inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium tabular-nums bg-[var(--dash-surface)] ${
        isUp
          ? "border-[#b8dccb] text-[var(--dash-success)]"
          : "border-[#eabcbc] text-[var(--dash-danger)]"
      }`}
    >
      {formatDeltaBadge(pct)}
    </span>
  );
}

function AnalyticsKpiCard({
  label,
  compactValue,
  exactValue,
  kpi,
  showChange,
  icon: Icon,
  hero = false,
  footer,
}: AnalyticsKpiCardProps) {
  const [showExact, setShowExact] = useState(false);

  const canInspectExact = Boolean(exactValue && exactValue !== compactValue);
  const displayedValue =
    showExact && canInspectExact && exactValue ? exactValue : compactValue;

  const cardSurface = `dash-card shadow-none border border-[#ebebeb] bg-[var(--dash-surface)] flex flex-col justify-between min-w-0 ${
    hero ? "col-span-2 p-4 sm:p-5 gap-3" : "p-3 sm:p-4 gap-2.5"
  }`;

  const content = hero ? (
    <>
      <div className="flex items-center justify-between gap-2 min-w-0">
        <span className="inline-flex items-center gap-1.5 min-w-0">
          <Icon className="w-3.5 h-3.5 text-[var(--dash-ink-tertiary)] shrink-0" />
          <span className="dash-overline truncate">{label}</span>
        </span>
        <DeltaPill kpi={kpi} showChange={showChange} />
      </div>

      <p className="text-[26px] sm:text-[30px] font-semibold tracking-[-0.035em] leading-[1.1] text-[var(--dash-ink)] tabular-nums truncate">
        {displayedValue}
      </p>

      {footer && footer(showExact, canInspectExact)}
    </>
  ) : (
    <>
      <div className="flex items-center justify-between gap-2 min-w-0">
        <span className="dash-caption truncate">{label}</span>
        <Icon className="w-3.5 h-3.5 text-[var(--dash-ink-muted)] shrink-0" />
      </div>

      <div className="flex items-baseline justify-between gap-1.5 min-w-0">
        <p className="text-[19px] sm:text-[22px] font-semibold tracking-[-0.03em] leading-[1.15] text-[var(--dash-ink)] tabular-nums truncate">
          {displayedValue}
        </p>
        <DeltaPill kpi={kpi} showChange={showChange} />
      </div>
    </>
  );

  if (canInspectExact) {
    return (
      <button
        type="button"
        onClick={() => setShowExact((prev) => !prev)}
        aria-pressed={showExact}
        aria-label={`${label}: ${displayedValue}. Tap to toggle exact figure (${exactValue}).`}
        className={`${cardSurface} w-full min-h-[44px] text-left cursor-pointer hover:border-[#d6d4d2] active:scale-[0.98] transition-[transform,border-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]`}
      >
        {content}
      </button>
    );
  }

  return <div className={cardSurface}>{content}</div>;
}

export interface AnalyticsKpiGridProps {
  kpis: VendorAnalyticsPayload["kpis"];
  revenueSplit: AnalyticsRevenueSplit;
  showChange: boolean;
}

export function AnalyticsKpiGrid({
  kpis,
  revenueSplit,
  showChange,
}: AnalyticsKpiGridProps) {
  return (
    <section
      id="summary-kpis"
      aria-label="Key performance metrics"
      className="scroll-mt-20 grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3"
    >
      <AnalyticsKpiCard
        label="Revenue (Paid)"
        compactValue={formatCompactNaira(kpis.paidRevenue.value)}
        exactValue={formatExactNaira(kpis.paidRevenue.value)}
        kpi={kpis.paidRevenue}
        showChange={showChange}
        icon={BanknoteIcon}
        hero
        footer={(showingExact, canInspectExact) => (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[#ebebeb] text-[11.5px] tabular-nums min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <span className="rounded-full border border-[#ebebeb] bg-[var(--dash-surface-subtle)] px-2.5 py-0.5 font-medium text-[var(--dash-ink-secondary)]">
                {formatInt(revenueSplit.paidOrders)}{" "}
                {revenueSplit.paidOrders === 1 ? "paid order" : "paid orders"}
              </span>
              {revenueSplit.pendingRevenue > 0 && (
                <span className="rounded-full border border-[#e6d3a7] bg-[var(--dash-surface-subtle)] px-2.5 py-0.5 font-medium text-[var(--dash-warning)]">
                  Pending{" "}
                  {showingExact
                    ? formatExactNaira(revenueSplit.pendingRevenue)
                    : formatCompactNaira(revenueSplit.pendingRevenue)}
                </span>
              )}
            </div>
            {canInspectExact && (
              <span className="text-[11px] text-[var(--dash-ink-muted)] shrink-0">
                {showingExact ? "Showing exact" : "Tap for exact"}
              </span>
            )}
          </div>
        )}
      />

      <AnalyticsKpiCard
        label="Orders"
        compactValue={formatCompactCount(kpis.orders.value)}
        exactValue={formatInt(kpis.orders.value)}
        kpi={kpis.orders}
        showChange={showChange}
        icon={ShoppingBagIcon}
      />

      <AnalyticsKpiCard
        label="Sessions"
        compactValue={formatCompactCount(kpis.sessions.value)}
        exactValue={formatInt(kpis.sessions.value)}
        kpi={kpis.sessions}
        showChange={showChange}
        icon={UsersIcon}
      />

      <AnalyticsKpiCard
        label="Conv. Rate"
        compactValue={formatPercent(kpis.orderConversionRate.value)}
        kpi={kpis.orderConversionRate}
        showChange={showChange}
        icon={TrendingUpIcon}
      />

      <AnalyticsKpiCard
        label="WhatsApp"
        compactValue={formatCompactCount(kpis.whatsappClicks.value)}
        exactValue={formatInt(kpis.whatsappClicks.value)}
        kpi={kpis.whatsappClicks}
        showChange={showChange}
        icon={MessageCircleIcon}
      />

      <AnalyticsKpiCard
        label="Avg. Order"
        compactValue={formatCompactNaira(kpis.averageOrderValue.value)}
        exactValue={formatExactNaira(kpis.averageOrderValue.value)}
        kpi={kpis.averageOrderValue}
        showChange={showChange}
        icon={CreditCardIcon}
      />

      <AnalyticsKpiCard
        label="Repeat Rate"
        compactValue={formatPercent(kpis.repeatCustomerRate.value)}
        kpi={kpis.repeatCustomerRate}
        showChange={showChange}
        icon={RefreshCwIcon}
      />
    </section>
  );
}
