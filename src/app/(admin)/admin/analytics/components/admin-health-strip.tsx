"use client";

import { useState } from "react";
import {
  AlertTriangleIcon,
  BanknoteIcon,
  CheckCircle2Icon,
  ZapIcon,
} from "@/src/components/icons";
import type { AdminIngestionHealthSnapshot } from "@/src/lib/admin/analytics-shared";
import { formatCompactCount } from "@/src/lib/analytics/shared";

function formatInt(value: number): string {
  return Math.round(value).toLocaleString("en-NG");
}

export function AdminHealthStrip({
  health,
  totalStores,
}: {
  health: AdminIngestionHealthSnapshot;
  totalStores: number;
}) {
  const [showExactRecoverable, setShowExactRecoverable] = useState(false);

  const hasRecoverableDiff =
    health.recoverableOrders.formattedExact !==
    health.recoverableOrders.formattedCompact;

  return (
    <section
      aria-label="Ingestion and pixel health snapshot"
      className="dash-card shadow-none border border-[#ebebeb] bg-[var(--dash-surface)] overflow-hidden min-w-0"
    >
      <div className="grid grid-cols-2 lg:grid-cols-4 min-w-0">
        {/* 24h Ingestion */}
        <div className="min-w-0 space-y-1 p-3.5 sm:p-4 border-r border-b border-[#ebebeb] lg:border-b-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <ZapIcon className="w-3.5 h-3.5 text-[var(--dash-brand)] shrink-0" />
            <span className="dash-caption truncate">24h Events</span>
          </div>
          <p className="text-[16px] sm:text-[17px] font-semibold text-[var(--dash-ink)] tabular-nums truncate">
            {formatCompactCount(health.eventsLast24h)}
          </p>
          <p className="text-[11px] text-[var(--dash-ink-tertiary)] tabular-nums truncate">
            {formatCompactCount(health.eventsLast7d)} in 7d
          </p>
        </div>

        {/* Store Tracking Adoption */}
        <div className="min-w-0 space-y-1 p-3.5 sm:p-4 border-b border-[#ebebeb] lg:border-b-0 lg:border-r">
          <div className="flex items-center gap-1.5 min-w-0">
            <CheckCircle2Icon className="w-3.5 h-3.5 text-[var(--dash-success)] shrink-0" />
            <span className="dash-caption truncate">Tracking Active</span>
          </div>
          <p className="text-[16px] sm:text-[17px] font-semibold text-[var(--dash-ink)] tabular-nums truncate">
            {formatInt(health.storesWithActiveTracking)} / {formatInt(totalStores)}
          </p>
          <p className="text-[11px] text-[var(--dash-ink-tertiary)] tabular-nums truncate">
            {health.trackingAdoptionRate.toFixed(1)}% ·{" "}
            {formatInt(health.storesWithZeroLifetimeEvents)} idle
          </p>
        </div>

        {/* Pixel Adoption */}
        <div className="min-w-0 space-y-1.5 p-3.5 sm:p-4 border-r border-[#ebebeb] lg:border-r">
          <div className="flex items-center justify-between gap-1 min-w-0">
            <span className="dash-caption truncate">Ad Pixels</span>
            {health.pixels.misconfiguredPixelStoreCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#eabcbc] bg-[var(--dash-surface)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--dash-danger)] tabular-nums shrink-0">
                <AlertTriangleIcon className="w-3 h-3 shrink-0" />
                {health.pixels.misconfiguredPixelStoreCount}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1 tabular-nums min-w-0">
            <span className="rounded-full border border-[#ebebeb] bg-[var(--dash-surface-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--dash-ink-secondary)]">
              Meta {formatInt(health.pixels.metaActiveCount)}
            </span>
            <span className="rounded-full border border-[#ebebeb] bg-[var(--dash-surface-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--dash-ink-secondary)]">
              TikTok {formatInt(health.pixels.tiktokActiveCount)}
            </span>
            <span className="rounded-full border border-[#ebebeb] bg-[var(--dash-surface-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--dash-ink-secondary)]">
              GA4 {formatInt(health.pixels.ga4ActiveCount)}
            </span>
          </div>
        </div>

        {/* Platform Recoverable Unpaid Total */}
        <div className="min-w-0 space-y-1 p-3.5 sm:p-4">
          <div className="flex items-center gap-1.5 min-w-0">
            <BanknoteIcon className="w-3.5 h-3.5 text-[var(--dash-warning)] shrink-0" />
            <span className="dash-caption truncate">Unpaid Recoverable</span>
          </div>
          {hasRecoverableDiff ? (
            <button
              type="button"
              onClick={() => setShowExactRecoverable((prev) => !prev)}
              aria-pressed={showExactRecoverable}
              className="text-left min-h-[24px] rounded-[6px] text-[16px] sm:text-[17px] font-semibold text-[var(--dash-ink)] tabular-nums truncate max-w-full cursor-pointer hover:text-[var(--dash-brand)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
            >
              {showExactRecoverable
                ? health.recoverableOrders.formattedExact
                : health.recoverableOrders.formattedCompact}
            </button>
          ) : (
            <p className="text-[16px] sm:text-[17px] font-semibold text-[var(--dash-ink)] tabular-nums truncate">
              {health.recoverableOrders.formattedCompact}
            </p>
          )}
          <p className="text-[11px] text-[var(--dash-ink-tertiary)] tabular-nums truncate">
            {formatInt(health.recoverableOrders.count)}{" "}
            {health.recoverableOrders.count === 1 ? "order" : "orders"} ·{" "}
            {formatInt(health.recoverableOrders.affectedStoresCount)}{" "}
            {health.recoverableOrders.affectedStoresCount === 1
              ? "store"
              : "stores"}
          </p>
        </div>
      </div>
    </section>
  );
}
