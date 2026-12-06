"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  clearStoreBrokenPixelAction,
  refreshStoreAnalyticsCacheAction,
} from "@/src/actions/admin-analytics.actions";
import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  CheckCircle2Icon,
  MessageCircleIcon,
  RefreshCwIcon,
  ShieldCheckIcon,
  Trash2Icon,
} from "@/src/components/icons";
import type {
  AdminPixelProvider,
  AdminStoreAnalyticsInspection,
} from "@/src/lib/admin/analytics-shared";
import type { AnalyticsRangePreset } from "@/src/lib/analytics/shared";
import {
  ConversionFunnelCard,
  PeakHoursCard,
} from "@/src/app/(seller)/dashboard/analytics/components/analytics-funnel-peak";
import { RecoveryCard } from "@/src/app/(seller)/dashboard/analytics/components/analytics-insights";
import { AnalyticsKpiGrid } from "@/src/app/(seller)/dashboard/analytics/components/analytics-kpi-grid";
import {
  AudiencePanel,
  TrafficPanel,
} from "@/src/app/(seller)/dashboard/analytics/components/analytics-panels";
import AnalyticsTrendChart from "@/src/app/(seller)/dashboard/analytics/components/analytics-trend-chart";
import { AdminInspectorProductsPanel } from "./admin-inspector-products-panel";

const RANGE_PILLS: ReadonlyArray<{
  key: Exclude<AnalyticsRangePreset, "custom">;
  label: string;
}> = [
  { key: "today", label: "Today" },
  { key: "7d", label: "7D" },
  { key: "30d", label: "30D" },
  { key: "90d", label: "90D" },
];

const SEGMENT_BASE =
  "flex-1 sm:flex-initial min-h-[40px] px-3 sm:px-3.5 rounded-full text-[12px] font-medium inline-flex items-center justify-center whitespace-nowrap active:scale-[0.96] transition-[background-color,color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]";
const SEGMENT_ACTIVE = "bg-[var(--dash-ink)] text-[var(--dash-surface)]";
const SEGMENT_IDLE =
  "text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)]";

const PIXEL_ROWS: ReadonlyArray<{
  provider: AdminPixelProvider;
  label: string;
  field: "metaPixelId" | "tiktokPixelId" | "ga4MeasurementId";
}> = [
  { provider: "meta", label: "Meta Pixel", field: "metaPixelId" },
  { provider: "tiktok", label: "TikTok Pixel", field: "tiktokPixelId" },
  { provider: "ga4", label: "GA4 Measurement", field: "ga4MeasurementId" },
];

function formatInt(value: number): string {
  return Math.round(value).toLocaleString("en-NG");
}

function formatLagosDateTime(iso: string | null): string {
  if (!iso) return "No events yet";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Unknown";
  return d.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Africa/Lagos",
  });
}

export function AdminStoreInspectorClient({
  inspection,
}: {
  inspection: AdminStoreAnalyticsInspection;
}) {
  const router = useRouter();
  const [isRouterPending, startTransition] = useTransition();
  const [isPurgingCache, setIsPurgingCache] = useState(false);
  const [cacheNotice, setCacheNotice] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  const [confirmClearProvider, setConfirmClearProvider] =
    useState<AdminPixelProvider | null>(null);
  const [clearingProvider, setClearingProvider] =
    useState<AdminPixelProvider | null>(null);
  const [clearedProviders, setClearedProviders] = useState<
    Set<AdminPixelProvider>
  >(() => new Set());
  const [pixelNotice, setPixelNotice] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  const { store, pixels, analytics } = inspection;
  const isPurging = isPurgingCache || isRouterPending;

  const tierBadgeClass =
    store.plan === "PRO"
      ? "border-[#ebcbc0] bg-[var(--dash-surface)] text-[var(--dash-brand)]"
      : store.plan === "GROW"
        ? "border-[#b8dccb] bg-[var(--dash-surface)] text-[var(--dash-success)]"
        : "border-[#ebebeb] bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)]";

  const handlePurgeCache = async () => {
    if (isPurging) return;
    setIsPurgingCache(true);
    setCacheNotice(null);
    try {
      const result = await refreshStoreAnalyticsCacheAction(store.id);
      if (result.success) {
        setCacheNotice({
          tone: "success",
          text: `Purged ${result.tag} cache — refreshing live metrics.`,
        });
        startTransition(() => router.refresh());
      } else {
        setCacheNotice({ tone: "error", text: result.error });
      }
    } catch {
      setCacheNotice({
        tone: "error",
        text: "Failed to purge store analytics cache.",
      });
    } finally {
      setIsPurgingCache(false);
    }
  };

  const handleClearPixel = async (provider: AdminPixelProvider) => {
    if (clearingProvider) return;
    setClearingProvider(provider);
    setPixelNotice(null);
    try {
      const result = await clearStoreBrokenPixelAction(store.id, provider);
      if (result.success) {
        setClearedProviders((prev) => new Set(prev).add(provider));
        setConfirmClearProvider(null);
        setPixelNotice({
          tone: "success",
          text: `Cleared ${provider.toUpperCase()} pixel and invalidated storefront cache (audit logged).`,
        });
        startTransition(() => router.refresh());
      } else {
        setPixelNotice({ tone: "error", text: result.error });
      }
    } catch {
      setPixelNotice({
        tone: "error",
        text: "Could not clear pixel configuration right now.",
      });
    } finally {
      setClearingProvider(null);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5 pb-[calc(env(safe-area-inset-bottom)+24px)] overflow-x-clip min-w-0">
      {/* Admin Inspector Header Banner */}
      <section
        aria-label="Inspected store summary and admin controls"
        className="dash-card shadow-none border border-[#ebebeb] bg-[var(--dash-surface)] p-4 md:p-5 space-y-4 min-w-0"
      >
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3.5 min-w-0">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <Link
              href="/admin/analytics"
              aria-label="Back to Platform Analytics"
              title="Back to Platform Analytics"
              className="w-11 h-11 sm:w-10 sm:h-10 rounded-full bg-[var(--dash-surface)] border border-[#d6d4d2] inline-flex items-center justify-center text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] active:scale-[0.96] transition-[background-color,color,transform] duration-150 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
            >
              <ArrowLeftIcon className="w-4 h-4 shrink-0" />
            </Link>

            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <h1 className="dash-title truncate">{store.name}</h1>
                <span
                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium shrink-0 ${tierBadgeClass}`}
                >
                  {store.plan}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-[#ebcbc0] bg-[var(--dash-surface-subtle)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--dash-brand)] shrink-0">
                  <ShieldCheckIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>Full Admin Override</span>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-[var(--dash-ink-tertiary)] tabular-nums min-w-0">
                <span className="truncate">/{store.slug}</span>
                <span aria-hidden="true">·</span>
                <span className="truncate">Owner: {store.owner.name}</span>
                {store.nicheName && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{store.nicheName}</span>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                {analytics.trackingHealth.isTrackingActive ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#b8dccb] bg-[var(--dash-surface)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--dash-success)] tabular-nums">
                    <CheckCircle2Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      Tracking Active ·{" "}
                      {formatInt(analytics.trackingHealth.totalLifetimeEvents)}{" "}
                      lifetime events
                    </span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e6d3a7] bg-[var(--dash-surface-subtle)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--dash-warning)]">
                    <AlertTriangleIcon className="w-3.5 h-3.5 shrink-0" />
                    <span>0 lifetime events tracked</span>
                  </span>
                )}

                <span className="dash-caption tabular-nums">
                  Last event:{" "}
                  {formatLagosDateTime(analytics.trackingHealth.lastEventAt)} WAT
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
            {store.owner.whatsappUrl && (
              <a
                href={store.owner.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="dash-btn-secondary border border-[#d6d4d2] min-h-[44px] sm:min-h-[40px] px-3.5 inline-flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-[0.96] transition-[background-color,color,transform] duration-150"
              >
                <MessageCircleIcon className="w-4 h-4 shrink-0" />
                <span>WhatsApp Founder</span>
              </a>
            )}

            <button
              type="button"
              onClick={handlePurgeCache}
              disabled={isPurging}
              aria-busy={isPurging}
              className="dash-btn-primary shadow-none min-h-[44px] sm:min-h-[40px] px-4 inline-flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-[0.96] transition-[background-color,transform] duration-150 disabled:opacity-60"
            >
              <RefreshCwIcon
                className={`w-4 h-4 shrink-0 ${isPurging ? "animate-spin" : ""}`}
              />
              <span>
                {isPurging
                  ? "Purging Cache..."
                  : "Purge Store Analytics Cache"}
              </span>
            </button>
          </div>
        </div>

        {cacheNotice && (
          <p
            role="status"
            className={`text-[12px] font-medium rounded-[10px] border px-3 py-2 ${
              cacheNotice.tone === "success"
                ? "border-[#b8dccb] bg-[var(--dash-surface-subtle)] text-[var(--dash-success)]"
                : "border-[#eabcbc] bg-[var(--dash-surface-subtle)] text-[var(--dash-danger)]"
            }`}
          >
            {cacheNotice.text}
          </p>
        )}

        {/* Configured Pixel IDs + Safe Clear Controls */}
        <div className="pt-3 border-t border-[#ebebeb] space-y-2.5 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
            <h2 className="dash-overline text-[var(--dash-ink-secondary)]">
              Configured Ad Pixels ({pixels.activeProviders.length} / 3)
            </h2>
            {!pixels.validation.valid && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#eabcbc] bg-[var(--dash-surface)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--dash-danger)]">
                <AlertTriangleIcon className="w-3 h-3 shrink-0" />
                <span>Misconfigured pixel detected</span>
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 min-w-0">
            {PIXEL_ROWS.map((row) => {
              const rawValue = clearedProviders.has(row.provider)
                ? null
                : pixels[row.field];
              const fieldError = clearedProviders.has(row.provider)
                ? undefined
                : pixels.validation.errors[row.field];
              const isConfirming = confirmClearProvider === row.provider;
              const isClearing = clearingProvider === row.provider;

              return (
                <div
                  key={row.provider}
                  className={`rounded-[12px] border p-3 flex flex-col justify-between gap-2 min-w-0 ${
                    fieldError
                      ? "border-[#eabcbc] bg-[var(--dash-surface)]"
                      : "border-[#ebebeb] bg-[var(--dash-surface-subtle)]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 min-w-0">
                    <div className="min-w-0 space-y-0.5">
                      <p className="dash-caption">{row.label}</p>
                      <p className="text-[12.5px] font-medium text-[var(--dash-ink)] tabular-nums truncate">
                        {rawValue ?? "Not configured"}
                      </p>
                    </div>
                    {rawValue && (
                      <span
                        className={`shrink-0 rounded-full border px-2 py-0.5 text-[10.5px] font-medium ${
                          fieldError
                            ? "border-[#eabcbc] bg-[var(--dash-surface)] text-[var(--dash-danger)]"
                            : "border-[#b8dccb] bg-[var(--dash-surface)] text-[var(--dash-success)]"
                        }`}
                      >
                        {fieldError ? "Broken" : "Valid"}
                      </span>
                    )}
                  </div>

                  {fieldError && (
                    <p className="text-[11px] text-[var(--dash-danger)]">
                      {fieldError}
                    </p>
                  )}

                  {rawValue && (
                    <div className="pt-1 flex items-center gap-1.5">
                      {isConfirming ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleClearPixel(row.provider)}
                            disabled={isClearing}
                            className="min-h-[40px] px-3 rounded-full bg-[var(--dash-danger)] text-[var(--dash-on-brand)] text-[11.5px] font-medium inline-flex items-center gap-1 active:scale-[0.96] transition-[opacity,transform] duration-150 disabled:opacity-60"
                          >
                            <Trash2Icon className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {isClearing ? "Clearing..." : "Confirm Clear"}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmClearProvider(null)}
                            disabled={isClearing}
                            className="min-h-[40px] px-3 rounded-full border border-[#d6d4d2] bg-[var(--dash-surface)] text-[11.5px] font-medium text-[var(--dash-ink-secondary)] active:scale-[0.96] transition-transform duration-150"
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmClearProvider(row.provider)}
                          className="min-h-[40px] px-3 rounded-full border border-[#d6d4d2] bg-[var(--dash-surface)] text-[11.5px] font-medium text-[var(--dash-danger)] hover:border-[#eabcbc] inline-flex items-center gap-1 active:scale-[0.96] transition-[border-color,transform] duration-150"
                        >
                          <Trash2Icon className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {fieldError ? "Clear broken pixel" : "Clear pixel"}
                          </span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {pixelNotice && (
            <p
              role="status"
              className={`text-[12px] font-medium rounded-[10px] border px-3 py-2 ${
                pixelNotice.tone === "success"
                  ? "border-[#b8dccb] bg-[var(--dash-surface-subtle)] text-[var(--dash-success)]"
                  : "border-[#eabcbc] bg-[var(--dash-surface-subtle)] text-[var(--dash-danger)]"
              }`}
            >
              {pixelNotice.text}
            </p>
          )}
        </div>
      </section>

      {/* Date Range Switcher (Un-gated for Admin Inspector) */}
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
        <nav
          aria-label="Inspector date range"
          className="w-full sm:w-auto sm:inline-flex flex items-center p-1 rounded-full bg-[var(--dash-surface)] border border-[#ebebeb] overflow-x-auto no-scrollbar max-w-full"
        >
          {RANGE_PILLS.map((pill) => {
            const isActive = analytics.range.effective === pill.key;
            return (
              <Link
                key={pill.key}
                href={`/admin/analytics/${store.id}?range=${pill.key}`}
                aria-current={isActive ? "page" : undefined}
                className={`${SEGMENT_BASE} ${isActive ? SEGMENT_ACTIVE : SEGMENT_IDLE}`}
              >
                <span>{pill.label}</span>
              </Link>
            );
          })}
        </nav>

        <span className="dash-caption tabular-nums">
          {analytics.range.label} · WAT (Lagos)
        </span>
      </div>

      {/* Full Un-Gated Vendor Analytics Dataset */}
      <AnalyticsKpiGrid
        kpis={analytics.kpis}
        revenueSplit={analytics.revenueSplit}
        showChange={true}
      />

      <AnalyticsTrendChart
        series={analytics.series}
        previousSeries={analytics.previousSeries}
        periodComparisonLocked={false}
        rangeLabel={analytics.range.label}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-5 min-w-0">
        <ConversionFunnelCard funnel={analytics.funnel} />
        <PeakHoursCard peakHours={analytics.peakHours} locked={false} />
      </div>

      {analytics.traffic && <TrafficPanel data={analytics.traffic} />}

      <AdminInspectorProductsPanel
        items={analytics.products.items}
        totalCount={analytics.products.totalCount}
      />

      {analytics.recovery && <RecoveryCard data={analytics.recovery} />}

      <AudiencePanel data={analytics.audience} />
    </div>
  );
}
