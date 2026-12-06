"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowUpRightIcon,
  FlameIcon,
  LockIcon,
} from "@/src/components/icons";
import { formatLagosHourLabel } from "@/src/lib/analytics/aggregate";
import type {
  AnalyticsPeakHourBucket,
  FunnelStageItem,
  VendorAnalyticsPayload,
} from "@/src/lib/analytics/shared";

const SUBSCRIPTION_HREF = "/dashboard/subscription";

const STAGE_BAR_COLOR: Record<FunnelStageItem["key"], string> = {
  sessions: "bg-[#0f0e0d]",
  product_views: "bg-[#332f2d]",
  add_to_cart: "bg-[#575350]",
  whatsapp_checkout: "bg-[#787574]",
  orders: "bg-[var(--dash-brand)]",
};

function formatInt(value: number): string {
  return Math.round(value).toLocaleString("en-NG");
}

function formatPercent(value: number): string {
  return `${value.toFixed(1)}%`;
}

export function ConversionFunnelCard({
  funnel,
}: {
  funnel: VendorAnalyticsPayload["funnel"];
}) {
  if (!funnel) {
    return (
      <section
        id="conversion-funnel"
        aria-label="Conversion funnel"
        className="scroll-mt-20 dash-card shadow-none border border-[#ebebeb] bg-[var(--dash-surface)] p-4 md:p-5 flex flex-col justify-between gap-4 min-w-0"
      >
        <div className="flex items-start gap-3 min-w-0">
          <span className="w-10 h-10 rounded-[12px] border border-[#d6d4d2] bg-[var(--dash-surface-subtle)] inline-flex items-center justify-center text-[var(--dash-ink-secondary)] shrink-0">
            <LockIcon className="w-4 h-4" />
          </span>
          <div className="min-w-0 space-y-1">
            <h2 className="dash-section-title">Conversion funnel</h2>
            <p className="dash-body-sm">
              See where buyers drop off between sessions, product views, cart,
              WhatsApp checkout, and confirmed orders.
            </p>
          </div>
        </div>
        <Link
          href={SUBSCRIPTION_HREF}
          className="dash-btn-secondary border border-[#d6d4d2] min-h-[44px] sm:min-h-[40px] px-4 inline-flex items-center justify-center gap-1.5 self-start"
        >
          <span>See plans</span>
          <ArrowUpRightIcon className="w-3.5 h-3.5 shrink-0" />
        </Link>
      </section>
    );
  }

  const hasSessions = (funnel.stages[0]?.count ?? 0) > 0;
  let biggestDropKey: FunnelStageItem["key"] | null = null;
  let maxDrop = 0;
  if (hasSessions) {
    for (const stage of funnel.stages) {
      const drop = stage.dropOffFromPrevious ?? 0;
      if (drop > maxDrop) {
        maxDrop = drop;
        biggestDropKey = stage.key;
      }
    }
  }

  return (
    <section
      id="conversion-funnel"
      aria-label="Conversion funnel"
      className="scroll-mt-20 dash-card shadow-none border border-[#ebebeb] bg-[var(--dash-surface)] p-4 md:p-5 space-y-4 min-w-0"
    >
      <div className="space-y-1 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
          <h2 className="dash-section-title">Conversion funnel</h2>
          <span className="rounded-full border border-[#ebebeb] bg-[var(--dash-surface-subtle)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--dash-ink-secondary)] tabular-nums shrink-0">
            {formatPercent(funnel.overallConversionRate)} overall
          </span>
        </div>
        <p className="dash-body-sm tabular-nums">
          {formatPercent(funnel.whatsappToOrderRate)} of WhatsApp / checkout
          sessions became confirmed orders
        </p>
      </div>

      {!hasSessions ? (
        <div className="rounded-[10px] border border-[#ebebeb] bg-[var(--dash-surface-subtle)] px-3.5 py-3">
          <p className="dash-body-sm">
            Funnel stages appear once visitors browse products and click
            WhatsApp or checkout.
          </p>
        </div>
      ) : (
        <ol className="space-y-3 min-w-0">
          {funnel.stages.map((stage) => {
            const rawWidth = Math.max(
              0,
              Math.min(100, stage.percentOfSessions),
            );
            const barWidth = stage.count > 0 ? Math.max(2, rawWidth) : 0;
            const isBiggestDrop =
              biggestDropKey === stage.key && maxDrop > 0;

            return (
              <li key={stage.key} className="space-y-1.5 min-w-0">
                <div className="flex items-baseline justify-between gap-2 min-w-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[13px] font-medium text-[var(--dash-ink)] truncate">
                      {stage.label}
                    </span>
                    {isBiggestDrop && (
                      <span className="shrink-0 text-[10.5px] font-medium text-[var(--dash-warning)]">
                        Biggest drop
                      </span>
                    )}
                  </div>
                  <span className="text-[12px] font-medium text-[var(--dash-ink-secondary)] tabular-nums shrink-0">
                    {formatInt(stage.count)} ({formatPercent(stage.percentOfSessions)})
                  </span>
                </div>

                <div
                  className="h-2 w-full rounded-full bg-[var(--dash-surface-inset)] overflow-hidden"
                  role="presentation"
                >
                  <div
                    className={`h-full rounded-full ${STAGE_BAR_COLOR[stage.key]}`}
                    style={{ width: `${barWidth}%` }}
                  />
                </div>

                {stage.conversionFromPrevious !== null && (
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--dash-ink-tertiary)] tabular-nums">
                    <span>
                      {formatPercent(stage.conversionFromPrevious)} from previous step
                    </span>
                    <span>
                      −{formatPercent(stage.dropOffFromPrevious ?? 0)} drop-off
                    </span>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

function hourActivity(bucket: AnalyticsPeakHourBucket): number {
  return bucket.sessions + bucket.whatsappClicks + bucket.orders;
}

export function PeakHoursCard({
  peakHours,
  locked,
}: {
  peakHours: AnalyticsPeakHourBucket[] | null;
  locked: boolean;
}) {
  const { topPeakHours, topPeakSet, maxActivity, hasActivity, defaultHour } =
    useMemo(() => {
      if (!peakHours || peakHours.length === 0) {
        return {
          topPeakHours: [] as AnalyticsPeakHourBucket[],
          topPeakSet: new Set<number>(),
          maxActivity: 1,
          hasActivity: false,
          defaultHour: 12,
        };
      }

      const ranked = [...peakHours]
        .filter((b) => hourActivity(b) > 0)
        .sort(
          (a, b) =>
            hourActivity(b) - hourActivity(a) ||
            b.orders - a.orders ||
            b.whatsappClicks - a.whatsappClicks ||
            a.hour - b.hour,
        )
        .slice(0, 3);

      const peakMax = Math.max(1, ...peakHours.map((b) => hourActivity(b)));
      return {
        topPeakHours: ranked,
        topPeakSet: new Set(ranked.map((b) => b.hour)),
        maxActivity: peakMax,
        hasActivity: ranked.length > 0,
        defaultHour: ranked[0]?.hour ?? 12,
      };
    }, [peakHours]);

  const [selectedHour, setSelectedHour] = useState<number | null>(null);

  if (locked || peakHours === null) {
    return (
      <section
        aria-label="Peak shopping hours"
        className="dash-card shadow-none border border-[#ebebeb] bg-[var(--dash-surface)] p-4 md:p-5 flex flex-col justify-between gap-4 min-w-0"
      >
        <div className="space-y-3 min-w-0">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <h2 className="dash-section-title truncate">Peak shopping hours</h2>
            <span className="rounded-full border border-[#ebebeb] bg-[var(--dash-surface-subtle)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--dash-ink-tertiary)] shrink-0">
              WAT (Lagos)
            </span>
          </div>
          <div className="flex items-start gap-3 min-w-0">
            <span className="w-10 h-10 rounded-[12px] border border-[#d6d4d2] bg-[var(--dash-surface-subtle)] inline-flex items-center justify-center text-[var(--dash-ink-secondary)] shrink-0">
              <LockIcon className="w-4 h-4" />
            </span>
            <p className="dash-body-sm">
              See the 2–3 busiest hours in Lagos time so you know when to stay
              active on WhatsApp.
            </p>
          </div>
        </div>

        <Link
          href={SUBSCRIPTION_HREF}
          className="dash-btn-secondary border border-[#d6d4d2] min-h-[44px] sm:min-h-[40px] px-4 inline-flex items-center justify-center gap-1.5 self-start"
        >
          <span>Upgrade to Grow</span>
          <ArrowUpRightIcon className="w-3.5 h-3.5 shrink-0" />
        </Link>
      </section>
    );
  }

  const activeHour = selectedHour ?? defaultHour;
  const activeBucket =
    peakHours.find((b) => b.hour === activeHour) ?? peakHours[0];
  const nextHourLabel = activeBucket
    ? formatLagosHourLabel((activeBucket.hour + 1) % 24)
    : "";

  return (
    <section
      aria-label="Peak shopping hours"
      className="dash-card shadow-none border border-[#ebebeb] bg-[var(--dash-surface)] p-4 md:p-5 space-y-3.5 min-w-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
        <div className="min-w-0">
          <h2 className="dash-section-title">Peak shopping hours</h2>
          <p className="dash-caption">
            Busiest storefront hours to stay online on WhatsApp
          </p>
        </div>
        <span className="rounded-full border border-[#ebebeb] bg-[var(--dash-surface-subtle)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--dash-ink-tertiary)] shrink-0">
          WAT (Lagos)
        </span>
      </div>

      {!hasActivity ? (
        <div className="rounded-[10px] border border-[#ebebeb] bg-[var(--dash-surface-subtle)] px-3.5 py-3">
          <p className="dash-body-sm">
            No hourly activity recorded in this period yet.
          </p>
        </div>
      ) : (
        <>
          {topPeakHours.length > 0 && (
            <div className="rounded-[12px] border border-[#ebebeb] bg-[var(--dash-surface-subtle)] px-3 py-2 flex flex-wrap items-center gap-1.5 min-w-0">
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--dash-ink-secondary)] shrink-0 mr-0.5">
                <FlameIcon className="w-3.5 h-3.5 text-[var(--dash-brand)] shrink-0" />
                <span>Busiest:</span>
              </span>
              {topPeakHours.map((peak) => {
                const isSelected = peak.hour === activeHour;
                return (
                  <button
                    key={peak.hour}
                    type="button"
                    onClick={() => setSelectedHour(peak.hour)}
                    aria-pressed={isSelected}
                    className={`min-h-[40px] sm:min-h-[36px] px-3 rounded-full border text-[11.5px] font-medium tabular-nums active:scale-[0.96] transition-[background-color,color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] ${
                      isSelected
                        ? "bg-[var(--dash-brand)] text-[var(--dash-on-brand)] border-[var(--dash-brand)]"
                        : "bg-[var(--dash-surface)] text-[var(--dash-ink)] border-[#d6d4d2]"
                    }`}
                  >
                    {peak.label}
                  </button>
                );
              })}
            </div>
          )}

          <div className="space-y-1.5 min-w-0">
            <div
              role="group"
              aria-label="Hourly activity bars in Lagos time"
              className="w-full flex items-end gap-[2px] sm:gap-1 h-[112px] pt-2"
            >
              {peakHours.map((bucket) => {
                const score = hourActivity(bucket);
                const isPeak = topPeakSet.has(bucket.hour);
                const isSelected = bucket.hour === activeHour;
                const heightPx =
                  score === 0
                    ? 4
                    : Math.max(10, Math.round((score / maxActivity) * 88));

                const barColor = isPeak
                  ? "bg-[var(--dash-brand)]"
                  : score > 0
                    ? "bg-[var(--dash-ink-secondary)]"
                    : "bg-[var(--dash-surface-inset)]";

                return (
                  <button
                    key={bucket.hour}
                    type="button"
                    onClick={() => setSelectedHour(bucket.hour)}
                    aria-pressed={isSelected}
                    aria-label={`${bucket.label} WAT: ${formatInt(bucket.sessions)} sessions, ${formatInt(bucket.whatsappClicks)} WhatsApp, ${formatInt(bucket.orders)} orders`}
                    className="flex-1 min-w-0 h-full min-h-[44px] flex flex-col justify-end items-center gap-1 rounded-[4px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
                  >
                    <span
                      aria-hidden="true"
                      className={`w-1 h-1 rounded-full shrink-0 ${
                        isSelected ? "bg-[var(--dash-ink)]" : "bg-transparent"
                      }`}
                    />
                    <span
                      aria-hidden="true"
                      className={`w-full rounded-t-[4px] transition-opacity duration-150 ${barColor} ${
                        isSelected ? "opacity-100" : "opacity-85 hover:opacity-100"
                      }`}
                      style={{ height: `${heightPx}px` }}
                    />
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between text-[11px] text-[var(--dash-ink-tertiary)] tabular-nums">
              <span>12a</span>
              <span>6a</span>
              <span>12p</span>
              <span>6p</span>
              <span>11p</span>
            </div>
          </div>

          {activeBucket && (
            <div className="rounded-[12px] border border-[#ebebeb] bg-[var(--dash-surface-subtle)] p-3 space-y-2 min-w-0">
              <div className="flex items-center justify-between gap-2 min-w-0">
                <span className="text-[12px] font-medium text-[var(--dash-ink)] tabular-nums">
                  {activeBucket.label}–{nextHourLabel} WAT
                </span>
                <span className="dash-caption">Tap any bar</span>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-1.5 border-t border-[#ebebeb] tabular-nums">
                <div className="min-w-0">
                  <p className="dash-caption truncate">Sessions</p>
                  <p className="text-[13px] font-semibold text-[var(--dash-ink)] truncate">
                    {formatInt(activeBucket.sessions)}
                  </p>
                </div>
                <div className="min-w-0">
                  <p className="dash-caption truncate">WhatsApp</p>
                  <p className="text-[13px] font-semibold text-[var(--dash-ink)] truncate">
                    {formatInt(activeBucket.whatsappClicks)}
                  </p>
                </div>
                <div className="min-w-0">
                  <p className="dash-caption truncate">Orders</p>
                  <p className="text-[13px] font-semibold text-[var(--dash-ink)] truncate">
                    {formatInt(activeBucket.orders)}
                  </p>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
