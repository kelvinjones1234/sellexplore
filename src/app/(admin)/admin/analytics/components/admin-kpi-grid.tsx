"use client";

import { useState, type ComponentType, type ReactNode } from "react";
import {
  BanknoteIcon,
  CreditCardIcon,
  CrownIcon,
  MessageCircleIcon,
  ShoppingBagIcon,
  TrendingUpIcon,
  UsersIcon,
  type IconProps,
} from "@/src/components/icons";
import type { AdminPlatformKpis } from "@/src/lib/admin/analytics-shared";
import {
  formatCompactNaira,
  formatExactNaira,
} from "@/src/lib/analytics/format";
import {
  formatCompactCount,
  type AnalyticsKpiValue,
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

function DeltaPill({ kpi }: { kpi: AnalyticsKpiValue | null }) {
  if (!kpi || kpi.changePercent === null) return null;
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

interface AdminKpiCardProps {
  label: string;
  compactValue: string;
  exactValue?: string;
  kpi: AnalyticsKpiValue | null;
  icon: ComponentType<IconProps>;
  hero?: boolean;
  subline?: ReactNode;
  footer?: (showingExact: boolean, canInspectExact: boolean) => ReactNode;
}

function AdminKpiCard({
  label,
  compactValue,
  exactValue,
  kpi,
  icon: Icon,
  hero = false,
  subline,
  footer,
}: AdminKpiCardProps) {
  const [showExact, setShowExact] = useState(false);

  const canInspectExact = Boolean(exactValue && exactValue !== compactValue);
  const displayedValue =
    showExact && canInspectExact && exactValue ? exactValue : compactValue;

  const cardSurface = `dash-card shadow-none border border-[#ebebeb] bg-[var(--dash-surface)] flex flex-col justify-between min-w-0 ${
    hero ? "col-span-2 p-4 sm:p-5 gap-3" : "p-3 sm:p-4 gap-2"
  }`;

  const content = hero ? (
    <>
      <div className="flex items-center justify-between gap-2 min-w-0">
        <span className="inline-flex items-center gap-1.5 min-w-0">
          <Icon className="w-3.5 h-3.5 text-[var(--dash-ink-tertiary)] shrink-0" />
          <span className="dash-overline truncate">{label}</span>
        </span>
        <DeltaPill kpi={kpi} />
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
        <DeltaPill kpi={kpi} />
      </div>

      {subline}
    </>
  );

  if (canInspectExact) {
    return (
      <button
        type="button"
        onClick={() => setShowExact((prev) => !prev)}
        aria-pressed={showExact}
        aria-label={`${label}: ${displayedValue}. Tap to toggle exact value (${exactValue}).`}
        className={`${cardSurface} w-full min-h-[44px] text-left cursor-pointer hover:border-[#d6d4d2] active:scale-[0.98] transition-[transform,border-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]`}
      >
        {content}
      </button>
    );
  }

  return <div className={cardSurface}>{content}</div>;
}

export function AdminPlatformKpiGrid({ kpis }: { kpis: AdminPlatformKpis }) {
  return (
    <section
      aria-label="Platform key performance metrics"
      className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 min-w-0"
    >
      {/* Hero Paid GMV Card */}
      <AdminKpiCard
        label="Paid GMV"
        compactValue={formatCompactNaira(kpis.paidGmv.value)}
        exactValue={formatExactNaira(kpis.paidGmv.value)}
        kpi={kpis.paidGmv}
        icon={BanknoteIcon}
        hero
        footer={(showingExact, canInspectExact) => (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[#ebebeb] text-[11.5px] tabular-nums min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <span className="rounded-full border border-[#ebebeb] bg-[var(--dash-surface-subtle)] px-2.5 py-0.5 font-medium text-[var(--dash-ink-secondary)]">
                Pending{" "}
                {showingExact
                  ? formatExactNaira(kpis.pendingGmv.value)
                  : formatCompactNaira(kpis.pendingGmv.value)}
              </span>
              <span className="rounded-full border border-[#ebebeb] bg-[var(--dash-surface-subtle)] px-2.5 py-0.5 font-medium text-[var(--dash-ink-secondary)]">
                AOV{" "}
                {showingExact
                  ? formatExactNaira(kpis.platformAov.value)
                  : formatCompactNaira(kpis.platformAov.value)}
              </span>
            </div>
            {canInspectExact && (
              <span className="text-[11px] text-[var(--dash-ink-muted)] shrink-0">
                {showingExact ? "Showing exact" : "Tap for exact"}
              </span>
            )}
          </div>
        )}
      />

      <AdminKpiCard
        label="Confirmed Orders"
        compactValue={formatCompactCount(kpis.confirmedOrders.value)}
        exactValue={formatInt(kpis.confirmedOrders.value)}
        kpi={kpis.confirmedOrders}
        icon={ShoppingBagIcon}
      />

      <AdminKpiCard
        label="Platform Sessions"
        compactValue={formatCompactCount(kpis.sessions.value)}
        exactValue={formatInt(kpis.sessions.value)}
        kpi={kpis.sessions}
        icon={UsersIcon}
        subline={
          <p className="text-[11px] text-[var(--dash-ink-tertiary)] tabular-nums truncate">
            {formatCompactCount(kpis.uniqueVisitors.value)} unique visitors
          </p>
        }
      />

      <AdminKpiCard
        label="Conversion Rate"
        compactValue={formatPercent(kpis.platformConversionRate.value)}
        kpi={kpis.platformConversionRate}
        icon={TrendingUpIcon}
      />

      <AdminKpiCard
        label="WhatsApp Clicks"
        compactValue={formatCompactCount(kpis.whatsappClicks.value)}
        exactValue={formatInt(kpis.whatsappClicks.value)}
        kpi={kpis.whatsappClicks}
        icon={MessageCircleIcon}
      />

      <AdminKpiCard
        label="Paying Stores"
        compactValue={formatInt(kpis.stores.payingStores.activeTotal)}
        kpi={null}
        icon={CrownIcon}
        subline={
          <div className="flex flex-wrap items-center gap-1 text-[10.5px] font-medium tabular-nums min-w-0">
            <span className="rounded-full border border-[#ebebeb] bg-[var(--dash-surface-subtle)] px-1.5 py-0.5 text-[var(--dash-ink-secondary)]">
              F {formatInt(kpis.stores.tiers.FREE)}
            </span>
            <span className="rounded-full border border-[#b8dccb] bg-[var(--dash-surface)] px-1.5 py-0.5 text-[var(--dash-success)]">
              G {formatInt(kpis.stores.tiers.GROW)}
            </span>
            <span className="rounded-full border border-[#ebcbc0] bg-[var(--dash-surface)] px-1.5 py-0.5 text-[var(--dash-brand)]">
              P {formatInt(kpis.stores.tiers.PRO)}
            </span>
          </div>
        }
      />

      <AdminKpiCard
        label="Platform AOV"
        compactValue={formatCompactNaira(kpis.platformAov.value)}
        exactValue={formatExactNaira(kpis.platformAov.value)}
        kpi={kpis.platformAov}
        icon={CreditCardIcon}
        subline={
          <p className="text-[11px] text-[var(--dash-ink-tertiary)] tabular-nums truncate">
            {formatInt(kpis.stores.active)} / {formatInt(kpis.stores.total)} live stores
          </p>
        }
      />
    </section>
  );
}
