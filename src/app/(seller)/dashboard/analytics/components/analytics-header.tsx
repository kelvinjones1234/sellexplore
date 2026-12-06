"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type KeyboardEvent,
} from "react";
import { refreshVendorAnalyticsAction } from "@/src/actions/analytics.actions";
import {
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  LockIcon,
  MessageCircleIcon,
  RefreshCwIcon,
} from "@/src/components/icons";
import { isRangeAllowedForPlan } from "@/src/lib/analytics/gating";
import type {
  AnalyticsRangePreset,
  VendorAnalyticsPayload,
} from "@/src/lib/analytics/shared";
import { getLagosDateKey } from "@/src/lib/analytics/timezone";

const SUBSCRIPTION_HREF = "/dashboard/subscription";

const RANGE_PILLS: { key: AnalyticsRangePreset; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "7d", label: "7D" },
  { key: "30d", label: "30D" },
  { key: "90d", label: "90D" },
  { key: "custom", label: "Custom" },
];

const SEGMENT_BASE =
  "flex-1 sm:flex-initial min-h-[40px] px-2.5 sm:px-3.5 rounded-full text-[12px] font-medium inline-flex items-center justify-center gap-1 whitespace-nowrap active:scale-[0.96] transition-[background-color,color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]";
const SEGMENT_ACTIVE = "bg-[var(--dash-ink)] text-[var(--dash-surface)]";
const SEGMENT_IDLE =
  "text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)]";
const SEGMENT_LOCKED =
  "text-[var(--dash-ink-muted)] hover:text-[var(--dash-ink-secondary)]";

const DATE_INPUT_CLASS =
  "w-full min-h-[44px] rounded-[10px] border border-[#d6d4d2] bg-[var(--dash-surface)] px-3 text-[16px] sm:text-[14px] text-[var(--dash-ink)] tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]";

function formatRelativeFreshness(iso: string, nowMs: number): string {
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts) || nowMs <= 0) return "Updated just now";
  const diffSeconds = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSeconds < 60) return "Updated just now";
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `Updated ${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `Updated ${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `Updated ${diffDays}d ago`;
}

export interface AnalyticsHeaderProps {
  storeName: string;
  storeUrl: string;
  trackingHealth: VendorAnalyticsPayload["trackingHealth"];
  range: VendorAnalyticsPayload["range"];
  extendedLocked: boolean;
  fromDay: string;
  toDay: string;
  exportHref: string;
  csvLocked: boolean;
}

export function AnalyticsHeader({
  storeName,
  storeUrl,
  trackingHealth,
  range,
  extendedLocked,
  fromDay,
  toDay,
  exportHref,
  csvLocked,
}: AnalyticsHeaderProps) {
  const router = useRouter();
  const [isRouterRefreshing, startTransition] = useTransition();
  const [isActionRefreshing, setIsActionRefreshing] = useState(false);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<string | null>(null);
  const [refreshNotice, setRefreshNotice] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => {
    const parsed = Date.parse(trackingHealth.lastUpdatedAt);
    return Number.isFinite(parsed) ? parsed : 0;
  });
  const [copiedStore, setCopiedStore] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const customTriggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const tick = () => setNowMs(Date.now());
    const timeoutId = window.setTimeout(tick, 0);
    const intervalId = window.setInterval(tick, 30_000);
    return () => {
      window.clearTimeout(timeoutId);
      window.clearInterval(intervalId);
    };
  }, []);

  const isRefreshing = isActionRefreshing || isRouterRefreshing;
  const freshnessIso = lastRefreshedAt ?? trackingHealth.lastUpdatedAt;
  const freshnessLabel = formatRelativeFreshness(freshnessIso, nowMs);
  const whatsappShareHref = `https://wa.me/?text=${encodeURIComponent(
    `Shop ${storeName} online: ${storeUrl}`,
  )}`;
  const maxDateKey = getLagosDateKey();

  const handleCopyStoreLink = async () => {
    try {
      await navigator.clipboard.writeText(storeUrl);
      setCopiedStore(true);
      window.setTimeout(() => setCopiedStore(false), 2000);
    } catch {
      /* clipboard unavailable */
    }
  };

  const handleRefresh = async () => {
    if (isRefreshing) return;
    setIsActionRefreshing(true);
    setRefreshNotice(null);
    try {
      const result = await refreshVendorAnalyticsAction();
      if (result.success) {
        setLastRefreshedAt(result.refreshedAt);
        setNowMs(Date.now());
        startTransition(() => router.refresh());
      } else if (result.code === "RATE_LIMITED") {
        setRefreshNotice(
          `Wait ${result.retryAfterSeconds ?? 10}s before refreshing`,
        );
      } else {
        setRefreshNotice(result.error);
      }
    } catch {
      setRefreshNotice("Could not refresh right now.");
    } finally {
      setIsActionRefreshing(false);
    }
  };

  const closeCustomPanel = () => {
    setCustomOpen(false);
    customTriggerRef.current?.focus();
  };

  const handleCustomKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      closeCustomPanel();
    }
  };

  const hasTraffic = trackingHealth.totalLifetimeEvents > 0;

  return (
    <header className="space-y-3 min-w-0">
      {/* Row 1: Unified executive title, live freshness & actions */}
      <div className="flex items-start justify-between gap-2.5 min-w-0">
        <div className="min-w-0 flex-1 space-y-1">
          <h1 className="dash-title truncate">Analytics</h1>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-[var(--dash-ink-tertiary)] min-w-0 tabular-nums">
            <span className="truncate">{range.label} · WAT</span>
            {hasTraffic && (
              <span className="inline-flex items-center gap-1.5 font-medium text-[var(--dash-success)] shrink-0">
                <span
                  aria-hidden="true"
                  className="w-1.5 h-1.5 rounded-full bg-[var(--dash-success)] shrink-0"
                />
                <span>Live</span>
                <span className="font-normal text-[var(--dash-ink-tertiary)]">
                  · {freshnessLabel}
                </span>
              </span>
            )}
          </div>
          {refreshNotice && (
            <p className="text-[11px] text-[var(--dash-warning)] tabular-nums truncate">
              {refreshNotice}
            </p>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {hasTraffic && (
            <button
              type="button"
              onClick={handleRefresh}
              disabled={isRefreshing}
              aria-busy={isRefreshing}
              aria-label="Refresh analytics"
              title="Refresh analytics"
              className="w-11 h-11 sm:w-10 sm:h-10 rounded-full dash-btn-secondary border border-[#d6d4d2] inline-flex items-center justify-center shrink-0 disabled:opacity-60"
            >
              <RefreshCwIcon
                className={`w-4 h-4 shrink-0 ${isRefreshing ? "animate-spin" : ""}`}
              />
            </button>
          )}

          {csvLocked ? (
            <Link
              href={SUBSCRIPTION_HREF}
              className="dash-btn-secondary border border-[#d6d4d2] min-h-[44px] sm:min-h-[40px] px-3 sm:px-3.5 inline-flex items-center gap-1.5 shrink-0"
            >
              <LockIcon className="w-3.5 h-3.5 shrink-0" />
              <span>
                <span className="hidden min-[400px]:inline">Export </span>CSV
              </span>
            </Link>
          ) : (
            <a
              href={exportHref}
              download
              className="dash-btn-secondary border border-[#d6d4d2] min-h-[44px] sm:min-h-[40px] px-3 sm:px-3.5 inline-flex items-center gap-1.5 shrink-0"
            >
              <DownloadIcon className="w-3.5 h-3.5 shrink-0" />
              <span>
                <span className="hidden min-[400px]:inline">Export </span>CSV
              </span>
            </a>
          )}
        </div>
      </div>

      {/* Zero-traffic onboarding card when store has zero tracked events */}
      {!hasTraffic && (
        <section
          aria-label="Storefront tracking onboarding"
          className="dash-card shadow-none border border-[#ebebeb] bg-[var(--dash-surface)] p-4 space-y-3 min-w-0"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
            <span className="rounded-full border border-[#e6d3a7] bg-[var(--dash-surface-subtle)] px-2.5 py-1 inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--dash-warning)] shrink-0">
              <span
                aria-hidden="true"
                className="w-1.5 h-1.5 rounded-full bg-[var(--dash-warning)] shrink-0"
              />
              Waiting for first visit
            </span>
            <span className="dash-caption tabular-nums">0 tracked events</span>
          </div>

          <div className="space-y-1 min-w-0">
            <h2 className="dash-section-title">
              Share your store link to start tracking
            </h2>
            <p className="dash-body-sm">
              Visits, product views, WhatsApp clicks, and confirmed orders
              appear here automatically once your first shopper opens your
              store.
            </p>
          </div>

          <div className="rounded-[10px] border border-[#ebebeb] bg-[var(--dash-surface-subtle)] px-3 py-2 text-[12px] text-[var(--dash-ink-secondary)] truncate min-w-0">
            {storeUrl}
          </div>

          <div className="grid grid-cols-1 min-[360px]:grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyStoreLink}
              className="dash-btn-primary shadow-none min-h-[44px] sm:min-h-[40px] px-4 inline-flex items-center justify-center gap-1.5 min-w-0"
            >
              {copiedStore ? (
                <CheckIcon className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <CopyIcon className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="truncate">
                {copiedStore ? "Copied link" : "Copy Store Link"}
              </span>
            </button>

            <a
              href={whatsappShareHref}
              target="_blank"
              rel="noopener noreferrer"
              className="dash-btn-secondary border border-[#d6d4d2] min-h-[44px] sm:min-h-[40px] px-4 inline-flex items-center justify-center gap-1.5 min-w-0"
            >
              <MessageCircleIcon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Share on WhatsApp</span>
            </a>
          </div>
        </section>
      )}

      {/* Row 2: Unified segmented date-range control */}
      <div className="space-y-2 min-w-0">
        <nav
          aria-label="Date range"
          className="w-full sm:w-auto sm:inline-flex flex items-center p-1 rounded-full bg-[var(--dash-surface)] border border-[#ebebeb] overflow-x-auto no-scrollbar max-w-full"
        >
          {RANGE_PILLS.map((pill) => {
            const isLocked = !isRangeAllowedForPlan(
              pill.key,
              !extendedLocked,
            );
            const isActive = range.effective === pill.key;

            if (isLocked) {
              return (
                <Link
                  key={pill.key}
                  href={SUBSCRIPTION_HREF}
                  className={`${SEGMENT_BASE} ${SEGMENT_LOCKED}`}
                >
                  <LockIcon className="w-3 h-3 shrink-0" />
                  <span>{pill.label}</span>
                </Link>
              );
            }

            if (pill.key === "custom") {
              return (
                <button
                  ref={customTriggerRef}
                  key={pill.key}
                  type="button"
                  aria-expanded={customOpen}
                  onClick={() => setCustomOpen((prev) => !prev)}
                  className={`${SEGMENT_BASE} ${isActive ? SEGMENT_ACTIVE : SEGMENT_IDLE}`}
                >
                  <span>{pill.label}</span>
                </button>
              );
            }

            return (
              <Link
                key={pill.key}
                href={`/dashboard/analytics?range=${pill.key}`}
                aria-current={isActive ? "page" : undefined}
                className={`${SEGMENT_BASE} ${isActive ? SEGMENT_ACTIVE : SEGMENT_IDLE}`}
              >
                <span>{pill.label}</span>
              </Link>
            );
          })}
        </nav>

        {range.requestedRangeLocked && (
          <p className="dash-caption">
            Showing {range.label}. Upgrade to Grow or Pro for 30D, 90D, and
            custom ranges.
          </p>
        )}

        {customOpen && !extendedLocked && (
          <div
            role="region"
            aria-label="Custom date range"
            onKeyDown={handleCustomKeyDown}
            className="dash-card shadow-none border border-[#d6d4d2] bg-[var(--dash-surface)] p-3.5 sm:p-4 space-y-3 min-w-0"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="dash-section-title">Custom date range</h2>
              <span className="dash-caption tabular-nums">WAT (Lagos)</span>
            </div>
            <form
              method="get"
              action="/dashboard/analytics"
              className="space-y-3"
            >
              <input type="hidden" name="range" value="custom" />
              <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2.5">
                <label className="space-y-1.5 min-w-0 block">
                  <span className="dash-caption block">From</span>
                  <input
                    type="date"
                    name="from"
                    required
                    max={maxDateKey}
                    defaultValue={fromDay}
                    className={DATE_INPUT_CLASS}
                  />
                </label>
                <label className="space-y-1.5 min-w-0 block">
                  <span className="dash-caption block">To</span>
                  <input
                    type="date"
                    name="to"
                    required
                    max={maxDateKey}
                    defaultValue={toDay}
                    className={DATE_INPUT_CLASS}
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 sm:flex sm:justify-end gap-2">
                <button
                  type="button"
                  onClick={closeCustomPanel}
                  className="dash-btn-secondary border border-[#d6d4d2] min-h-[44px] sm:min-h-[40px] px-4"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="dash-btn-primary shadow-none min-h-[44px] sm:min-h-[40px] px-4"
                >
                  Apply range
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </header>
  );
}
