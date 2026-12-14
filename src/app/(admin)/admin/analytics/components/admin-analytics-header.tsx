"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { useToast } from "@/src/context/toast-context";
import { refreshAdminAnalyticsAction } from "@/src/actions/admin-analytics.actions";
import { ClockIcon, RefreshCwIcon } from "@/src/components/icons";
import type {
  AdminLeaderboardSortBy,
  AdminPlatformAnalyticsPayload,
} from "@/src/lib/admin/analytics-shared";
import type { AnalyticsRangePreset } from "@/src/lib/analytics/shared";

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

function formatLagosTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Just now";
  return date.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Africa/Lagos",
  });
}

function formatRelativeAge(iso: string, nowMs: number): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts) || nowMs <= 0) return "Updated just now";
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 60) return "Updated just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Updated ${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  return `Updated ${diffHr}h ago`;
}

export interface AdminAnalyticsHeaderProps {
  generatedAt: string;
  range: AdminPlatformAnalyticsPayload["range"];
  sortBy: AdminLeaderboardSortBy;
}

export function AdminAnalyticsHeader({
  generatedAt,
  range,
  sortBy,
}: AdminAnalyticsHeaderProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const [isRouterRefreshing, startTransition] = useTransition();
  const [isActionRefreshing, setIsActionRefreshing] = useState(false);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => {
    const parsed = Date.parse(generatedAt);
    return Number.isFinite(parsed) ? parsed : 0;
  });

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
  const activeTimestamp = lastRefreshedAt ?? generatedAt;
  const relativeAge = formatRelativeAge(activeTimestamp, nowMs);
  const lagosClock = formatLagosTimestamp(activeTimestamp);

  const handleRefresh = async () => {
    if (isRefreshing) return;
    setIsActionRefreshing(true);
    try {
      const result = await refreshAdminAnalyticsAction();
      if (result.success) {
        setLastRefreshedAt(result.refreshedAt);
        setNowMs(Date.now());
        showToast(
          "Analytics refreshed",
          "Live platform metrics are up to date.",
          "success",
        );
        startTransition(() => router.refresh());
      } else {
        showToast("Refresh failed", result.error, "error");
      }
    } catch {
      showToast(
        "Refresh failed",
        "Unable to refresh analytics cache right now.",
        "error",
      );
    } finally {
      setIsActionRefreshing(false);
    }
  };

  const buildRangeHref = (preset: string) => {
    const params = new URLSearchParams();
    params.set("range", preset);
    if (sortBy === "sessions") {
      params.set("sortBy", "sessions");
    }
    return `/admin/analytics?${params.toString()}`;
  };

  return (
    <header className="space-y-3 min-w-0">
      <div className="flex items-start justify-between gap-2.5 min-w-0">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <h1 className="dash-title truncate">Platform Analytics</h1>
            <span className="rounded-full border border-[#ebebeb] bg-[var(--dash-surface)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--dash-ink-secondary)] shrink-0">
              WAT (Lagos)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-[var(--dash-ink-tertiary)] tabular-nums min-w-0">
            <span className="truncate">{range.label}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 shrink-0">
              <ClockIcon className="w-3.5 h-3.5 shrink-0" />
              <span>
                {relativeAge} ({lagosClock} WAT)
              </span>
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={isRefreshing}
          aria-busy={isRefreshing}
          className="dash-btn-secondary border border-[#d6d4d2] min-h-[44px] sm:min-h-[40px] px-3.5 inline-flex items-center justify-center gap-1.5 shrink-0 active:scale-[0.96] transition-[background-color,color,transform] duration-150 disabled:opacity-60"
        >
          <RefreshCwIcon
            className={`w-4 h-4 shrink-0 ${isRefreshing ? "animate-spin" : ""}`}
          />
          <span>{isRefreshing ? "Refreshing" : "Refresh"}</span>
        </button>
      </div>

      <nav
        aria-label="Platform analytics date range"
        className="w-full sm:w-auto sm:inline-flex flex items-center p-1 rounded-full bg-[var(--dash-surface)] border border-[#ebebeb] overflow-x-auto no-scrollbar max-w-full"
      >
        {RANGE_PILLS.map((pill) => {
          const isActive = range.preset === pill.key;
          return (
            <Link
              key={pill.key}
              href={buildRangeHref(pill.key)}
              aria-current={isActive ? "page" : undefined}
              className={`${SEGMENT_BASE} ${isActive ? SEGMENT_ACTIVE : SEGMENT_IDLE}`}
            >
              <span>{pill.label}</span>
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
