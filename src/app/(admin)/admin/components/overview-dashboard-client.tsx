"use client";

import React, { useCallback, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircleIcon,
  ArrowRightIcon,
  ArrowUpRightIcon,
  FileTextIcon,
  PackageIcon,
  RefreshCwIcon,
  StoreIcon,
  UsersIcon,
} from "@/src/components/icons";
import type {
  AdminOverviewData,
  OverviewRange,
} from "@/src/lib/admin/overview";
import { getStoreUrl } from "@/src/lib/site";
import AdminPageHeader from "./admin-page-header";
import GrowthChart from "./growth-chart";
import NeedsAttentionPanel from "./needs-attention-panel";

interface OverviewDashboardClientProps {
  initialData: AdminOverviewData;
  canSyncBachs: boolean;
}

const RANGE_OPTIONS: Array<{ value: OverviewRange; label: string; long: string }> =
  [
    { value: "7d", label: "7d", long: "Last 7 days" },
    { value: "30d", label: "30d", long: "Last 30 days" },
    { value: "90d", label: "90d", long: "Last 90 days" },
    { value: "all", label: "All time", long: "All time" },
  ];

function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const diffSeconds = Math.round((Date.now() - date.getTime()) / 1000);
  if (diffSeconds < 60) return "just now";
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function getActionBadgeClasses(action: string): string {
  const upper = action.toUpperCase();
  if (
    upper.includes("UNSUSPENDED") ||
    upper.includes("RELISTED") ||
    upper.includes("RESTORED") ||
    upper.includes("SYNCED") ||
    upper.includes("EXTENDED") ||
    upper.includes("ADDED") ||
    (upper.includes("VERIFIED") && !upper.includes("UNVERIFIED")) ||
    (upper.includes("FEATURED") && !upper.includes("UNFEATURED")) ||
    upper.includes("CREATED")
  ) {
    return "bg-[var(--dash-success-soft)] text-[var(--dash-success)] border-[var(--dash-success-border)]";
  }
  if (
    upper.includes("SUSPENDED") ||
    upper.includes("UNLISTED") ||
    upper.includes("UNFEATURED") ||
    upper.includes("UNVERIFIED") ||
    upper.includes("REVOKED") ||
    upper.includes("REMOVED") ||
    upper.includes("DELETED")
  ) {
    return "bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] border-[var(--dash-danger-border)]";
  }
  if (
    upper.includes("ROLE") ||
    upper.includes("SETTINGS") ||
    upper.includes("REORDERED") ||
    upper.includes("OVERRIDDEN") ||
    upper.includes("STATUS_CHANGED") ||
    upper.includes("UPDATED")
  ) {
    return "bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] border-[var(--dash-brand-border)]";
  }
  return "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] border-[var(--dash-border-strong)]";
}

function WidgetErrorCard({
  title,
  message,
  onRetry,
}: {
  title: string;
  message: string;
  onRetry: () => void;
}) {
  return (
    <div className="dash-card p-5 flex items-center justify-between gap-3 border-[var(--dash-danger-border)] bg-[var(--dash-danger-soft)]">
      <div className="flex items-start gap-2.5 min-w-0">
        <AlertCircleIcon
          className="w-4 h-4 text-[var(--dash-danger)] shrink-0 mt-0.5"
          strokeWidth={1.75}
        />
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-[var(--dash-danger)]">
            {title}
          </p>
          <p className="text-[12px] text-[var(--dash-ink-secondary)] mt-0.5">
            {message}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={onRetry}
        className="dash-btn-secondary h-8 px-3 text-[12px] shrink-0"
      >
        Retry
      </button>
    </div>
  );
}

export default function OverviewDashboardClient({
  initialData,
  canSyncBachs,
}: OverviewDashboardClientProps) {
  const router = useRouter();
  const [data, setData] = useState<AdminOverviewData>(initialData);
  const [range, setRange] = useState<OverviewRange>(initialData.range);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const loadOverview = useCallback(
    async (targetRange: OverviewRange, syncUrl: boolean) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setRange(targetRange);
      setIsRefreshing(true);
      setFetchError(null);

      if (syncUrl) {
        const href =
          targetRange === "30d" ? "/admin" : `/admin?range=${targetRange}`;
        router.replace(href, { scroll: false });
      }

      try {
        const res = await fetch(
          `/api/admin/overview?range=${encodeURIComponent(targetRange)}`,
          {
            method: "GET",
            cache: "no-store",
            signal: controller.signal,
          },
        );
        if (!res.ok) {
          const payload = (await res.json().catch(() => null)) as {
            error?: string;
          } | null;
          throw new Error(payload?.error || "Unable to refresh overview metrics.");
        }
        const nextData = (await res.json()) as AdminOverviewData;
        setData(nextData);
      } catch (error) {
        if ((error as { name?: string })?.name === "AbortError") return;
        setFetchError(
          error instanceof Error
            ? error.message
            : "Unable to refresh overview metrics.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsRefreshing(false);
        }
      }
    },
    [router],
  );

  const activeRangeMeta =
    RANGE_OPTIONS.find((opt) => opt.value === range) ?? RANGE_OPTIONS[1];

  return (
    <div className="space-y-4 md:space-y-5">
      {/* Header + Global Timeframe Toggle */}
      <AdminPageHeader
        title="Platform Overview"
        subtitle="Store growth, catalog inventory, payment readiness, and governance activity."
        stackActionsOnMobile
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <div
              role="group"
              aria-label="Overview timeframe"
              className="inline-flex items-center p-1 rounded-full bg-[var(--dash-surface)] border border-[var(--dash-border)] shadow-[var(--dash-shadow-card)]"
            >
              {RANGE_OPTIONS.map((opt) => {
                const active = range === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => void loadOverview(opt.value, true)}
                    className={`h-8 px-3 rounded-full text-[12px] font-medium transition-[background-color,color,transform] duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] ${
                      active
                        ? "bg-[var(--dash-brand)] text-[var(--dash-on-brand)] shadow-[var(--dash-shadow-brand)]"
                        : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => void loadOverview(range, false)}
              disabled={isRefreshing}
              aria-label="Refresh overview metrics"
              className="dash-btn-secondary inline-flex items-center justify-center w-10 h-10 p-0 disabled:opacity-60"
            >
              <RefreshCwIcon
                className={`w-4 h-4 ${isRefreshing ? "animate-spin" : ""}`}
                strokeWidth={1.75}
              />
            </button>
          </div>
        }
      />

      {fetchError && (
        <WidgetErrorCard
          title="Refresh failed"
          message={fetchError}
          onRetry={() => void loadOverview(range, false)}
        />
      )}

      {/* 1. Top-Level KPI Cards */}
      {!data.kpis.ok ? (
        <WidgetErrorCard
          title="KPI metrics unavailable"
          message={data.kpis.error}
          onRetry={() => void loadOverview(range, false)}
        />
      ) : (
        <section
          aria-label="Platform KPI summary"
          className={`grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 transition-opacity duration-150 ${
            isRefreshing ? "opacity-75" : "opacity-100"
          }`}
        >
          {/* Stores KPI */}
          <div className="dash-card p-4 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="dash-overline">Stores</span>
              <StoreIcon
                className="w-4 h-4 text-[var(--dash-ink-tertiary)]"
                strokeWidth={1.6}
              />
            </div>

            <div className="flex items-baseline justify-between gap-2">
              <p className="dash-metric">{data.kpis.data.stores.total}</p>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-medium tabular-nums bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] border border-[var(--dash-brand-border)]">
                +{data.kpis.data.stores.newInPeriod}{" "}
                {range === "all" ? "total" : range}
              </span>
            </div>

            <div className="flex items-center gap-2 flex-wrap pt-2 border-t border-[var(--dash-border)] text-[11.5px] tabular-nums">
              <span className="text-[var(--dash-success)] font-medium">
                {data.kpis.data.stores.live} Live
              </span>
              <span className="text-[var(--dash-ink-muted)]">·</span>
              <span className="text-[var(--dash-ink-tertiary)]">
                {data.kpis.data.stores.maintenance} Maintenance
              </span>
              <span className="text-[var(--dash-ink-muted)]">·</span>
              <span
                className={
                  data.kpis.data.stores.suspended > 0
                    ? "text-[var(--dash-danger)] font-medium"
                    : "text-[var(--dash-ink-tertiary)]"
                }
              >
                {data.kpis.data.stores.suspended} Suspended
              </span>
            </div>
          </div>

          {/* Products KPI */}
          <div className="dash-card p-4 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="dash-overline">Products</span>
              <PackageIcon
                className="w-4 h-4 text-[var(--dash-ink-tertiary)]"
                strokeWidth={1.6}
              />
            </div>

            <div className="flex items-baseline justify-between gap-2">
              <p className="dash-metric">{data.kpis.data.products.total}</p>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-medium tabular-nums bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] border border-[var(--dash-border-strong)]">
                +{data.kpis.data.products.newInPeriod}{" "}
                {range === "all" ? "total" : range}
              </span>
            </div>

            <div className="flex items-center gap-2 flex-wrap pt-2 border-t border-[var(--dash-border)] text-[11.5px] tabular-nums">
              <span className="text-[var(--dash-success)] font-medium">
                {data.kpis.data.products.listed} Listed
              </span>
              <span className="text-[var(--dash-ink-muted)]">·</span>
              <span className="text-[var(--dash-ink-tertiary)]">
                {data.kpis.data.products.draft} Draft
              </span>
              <span className="text-[var(--dash-ink-muted)]">·</span>
              <span
                className={
                  data.kpis.data.products.adminUnlisted > 0
                    ? "text-[var(--dash-danger)] font-medium"
                    : "text-[var(--dash-ink-tertiary)]"
                }
              >
                {data.kpis.data.products.adminUnlisted} Admin Unlisted
              </span>
            </div>
          </div>

          {/* Plans / Subscriptions KPI */}
          <div className="dash-card p-4 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="dash-overline">Plans</span>
              <RefreshCwIcon
                className="w-4 h-4 text-[var(--dash-ink-tertiary)]"
                strokeWidth={1.6}
              />
            </div>

            <div className="flex items-baseline justify-between gap-2">
              <p className="dash-metric">
                {data.kpis.data.plans.grow + data.kpis.data.plans.pro}
              </p>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] border border-[var(--dash-brand-border)]">
                Paid tiers
              </span>
            </div>

            <div className="flex items-center gap-2 flex-wrap pt-2 border-t border-[var(--dash-border)] text-[11.5px] tabular-nums">
              <span className="text-[var(--dash-ink-secondary)] font-medium">
                Free {data.kpis.data.plans.free}
              </span>
              <span className="text-[var(--dash-ink-muted)]">·</span>
              <span className="text-[var(--dash-ink-secondary)] font-medium">
                Grow {data.kpis.data.plans.grow}
              </span>
              <span className="text-[var(--dash-ink-muted)]">·</span>
              <span className="text-[var(--dash-ink-secondary)] font-medium">
                Pro {data.kpis.data.plans.pro}
              </span>
            </div>
          </div>

          {/* Users & Vendors KPI */}
          <div className="dash-card p-4 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="dash-overline">Users & Vendors</span>
              <UsersIcon
                className="w-4 h-4 text-[var(--dash-ink-tertiary)]"
                strokeWidth={1.6}
              />
            </div>

            <div className="flex items-baseline justify-between gap-2">
              <p className="dash-metric">{data.kpis.data.users.total}</p>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-medium tabular-nums bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] border border-[var(--dash-border-strong)]">
                +{data.kpis.data.users.newInPeriod}{" "}
                {range === "all" ? "total" : range}
              </span>
            </div>

            <div className="flex items-center gap-2 flex-wrap pt-2 border-t border-[var(--dash-border)] text-[11.5px] tabular-nums">
              <span className="text-[var(--dash-ink-secondary)] font-medium">
                {data.kpis.data.users.sellers} Sellers
              </span>
              <span className="text-[var(--dash-ink-muted)]">·</span>
              <span className="text-[var(--dash-ink-tertiary)]">
                {data.kpis.data.users.admins} Admins
              </span>
              {data.kpis.data.users.standardUsers > 0 && (
                <>
                  <span className="text-[var(--dash-ink-muted)]">·</span>
                  <span className="text-[var(--dash-ink-tertiary)]">
                    {data.kpis.data.users.standardUsers} Users
                  </span>
                </>
              )}
            </div>
          </div>
        </section>
      )}

      {/* 2. Trends & Platform Health */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7">
          {data.growth.ok ? (
            <GrowthChart
              data={data.growth.data}
              rangeLabel={activeRangeMeta.long}
            />
          ) : (
            <WidgetErrorCard
              title="Growth chart unavailable"
              message={data.growth.error}
              onRetry={() => void loadOverview(range, false)}
            />
          )}
        </div>

        <div className="lg:col-span-5">
          {data.attention.ok ? (
            <NeedsAttentionPanel
              data={data.attention.data}
              canSyncBachs={canSyncBachs}
              onSynced={() => void loadOverview(range, false)}
            />
          ) : (
            <WidgetErrorCard
              title="Platform health unavailable"
              message={data.attention.error}
              onRetry={() => void loadOverview(range, false)}
            />
          )}
        </div>
      </section>

      {/* 3. Recent Activity Feeds */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Recent Store Signups */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="dash-section-title">Recent Store Signups</h2>
            <Link
              href="/admin/stores"
              className="text-[12.5px] font-medium text-[var(--dash-brand)] hover:text-[var(--dash-brand-hover)] transition-colors inline-flex items-center gap-1"
            >
              <span>All stores</span>
              <ArrowRightIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
            </Link>
          </div>

          {!data.recentStores.ok ? (
            <WidgetErrorCard
              title="Recent store signups unavailable"
              message={data.recentStores.error}
              onRetry={() => void loadOverview(range, false)}
            />
          ) : data.recentStores.data.length === 0 ? (
            <div className="dash-card p-6 text-center">
              <StoreIcon
                className="w-5 h-5 text-[var(--dash-ink-tertiary)] mx-auto mb-2"
                strokeWidth={1.6}
              />
              <p className="dash-item-title">No stores registered yet</p>
              <p className="dash-body-sm mt-1">
                New merchant storefronts will appear here upon onboarding.
              </p>
            </div>
          ) : (
            <div className="dash-card overflow-hidden">
              <div className="divide-y divide-[var(--dash-border)]">
                {data.recentStores.data.map((store) => (
                  <div
                    key={store.id}
                    className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Link
                          href={`/admin/stores/${store.id}`}
                          className="text-[13px] font-medium text-[var(--dash-ink)] hover:text-[var(--dash-brand)] transition-colors truncate"
                        >
                          {store.storeName}
                        </Link>
                        <a
                          href={getStoreUrl(store.slug)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 font-mono text-[11px] text-[var(--dash-brand)] hover:underline shrink-0"
                        >
                          <span>/{store.slug}</span>
                          <ArrowUpRightIcon
                            className="w-3 h-3"
                            strokeWidth={1.75}
                          />
                        </a>
                      </div>
                      <p className="text-[12px] text-[var(--dash-ink-tertiary)] truncate mt-0.5">
                        {store.ownerEmail}
                      </p>
                    </div>

                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10.5px] font-medium border ${
                          store.suspendedAt
                            ? "bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] border-[var(--dash-danger-border)]"
                            : store.maintenanceMode
                              ? "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] border-[var(--dash-border-strong)]"
                              : "bg-[var(--dash-success-soft)] text-[var(--dash-success)] border-[var(--dash-success-border)]"
                        }`}
                      >
                        {store.suspendedAt
                          ? "Suspended"
                          : store.maintenanceMode
                            ? "Maintenance"
                            : "Live"}
                      </span>
                      <span
                        title={store.createdAt}
                        className="font-mono text-[11px] text-[var(--dash-ink-muted)] tabular-nums"
                      >
                        {formatRelativeTime(store.createdAt)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Recent Admin Activity */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="dash-section-title">Recent Admin Activity</h2>
            <Link
              href="/admin/audit-logs"
              className="text-[12.5px] font-medium text-[var(--dash-brand)] hover:text-[var(--dash-brand-hover)] transition-colors inline-flex items-center gap-1"
            >
              <span>View all</span>
              <ArrowRightIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
            </Link>
          </div>

          {!data.recentAuditLogs.ok ? (
            <WidgetErrorCard
              title="Recent admin activity unavailable"
              message={data.recentAuditLogs.error}
              onRetry={() => void loadOverview(range, false)}
            />
          ) : data.recentAuditLogs.data.length === 0 ? (
            <div className="dash-card p-6 text-center">
              <FileTextIcon
                className="w-5 h-5 text-[var(--dash-ink-tertiary)] mx-auto mb-2"
                strokeWidth={1.6}
              />
              <p className="dash-item-title">No admin activity recorded</p>
              <p className="dash-body-sm mt-1">
                Admin sign-ins and governance actions will appear here.
              </p>
            </div>
          ) : (
            <div className="dash-card overflow-hidden">
              <div className="divide-y divide-[var(--dash-border)]">
                {data.recentAuditLogs.data.map((entry) => (
                  <div
                    key={entry.id}
                    className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`px-2 py-0.5 rounded-full border font-mono text-[10.5px] font-medium ${getActionBadgeClasses(
                            entry.action,
                          )}`}
                        >
                          {entry.action}
                        </span>
                        <span className="text-[13px] font-medium text-[var(--dash-ink)] truncate">
                          {entry.actor.name}
                        </span>
                      </div>
                      <p className="font-mono text-[11.5px] text-[var(--dash-ink-tertiary)] truncate mt-1">
                        {entry.targetType}
                        {entry.targetId ? ` / ${entry.targetId}` : ""}
                      </p>
                    </div>

                    <span
                      title={entry.createdAt}
                      className="font-mono text-[11px] text-[var(--dash-ink-muted)] tabular-nums shrink-0"
                    >
                      {formatRelativeTime(entry.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
