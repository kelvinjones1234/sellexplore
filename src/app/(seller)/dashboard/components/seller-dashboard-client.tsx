"use client";

import React, { useCallback, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircleIcon,
  ArrowRightIcon,
  BanknoteIcon,
  ChevronRightIcon,
  PackageIcon,
  ShoppingBagIcon,
  TrendingUpIcon,
  UsersIcon,
} from "@/src/components/icons";
import DashboardPageHeader from "@/src/app/(seller)/components/dashboard-page-header";
import { getSellerDashboardAction } from "@/src/actions/dashboard.actions";
import type {
  SellerDashboardData,
  SellerDashboardRange,
} from "@/src/lib/seller/dashboard-overview";
import SalesTrendChart from "./sales-trend-chart";
import StoreActionCenter from "./store-action-center";

interface SellerDashboardClientProps {
  initialData: SellerDashboardData;
}

const RANGE_OPTIONS: Array<{
  value: SellerDashboardRange;
  label: string;
  long: string;
}> = [
  { value: "7d", label: "7d", long: "Last 7 days" },
  { value: "30d", label: "30d", long: "Last 30 days" },
  { value: "90d", label: "90d", long: "Last 90 days" },
  { value: "all", label: "All time", long: "All time" },
];

const ORDER_STATUS_BADGE: Record<string, { label: string; classes: string }> = {
  pending: {
    label: "Pending",
    classes:
      "bg-[var(--dash-warning-soft)] text-[var(--dash-warning)] border-transparent",
  },
  processing: {
    label: "Processing",
    classes:
      "bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] border-[var(--dash-brand-border)]",
  },
  fulfilled: {
    label: "Fulfilled",
    classes:
      "bg-[var(--dash-success-soft)] text-[var(--dash-success)] border-[var(--dash-success-border)]",
  },
  cancelled: {
    label: "Cancelled",
    classes:
      "bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] border-[var(--dash-danger-border)]",
  },
  abandoned: {
    label: "Abandoned",
    classes:
      "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-tertiary)] border-[var(--dash-border)]",
  },
};

const PAYMENT_BADGE: Record<string, { label: string; classes: string }> = {
  paid: {
    label: "Paid",
    classes:
      "bg-[var(--dash-success-soft)] text-[var(--dash-success)] border-[var(--dash-success-border)]",
  },
  pending: {
    label: "Unpaid",
    classes:
      "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-tertiary)] border-[var(--dash-border)]",
  },
  failed: {
    label: "Failed",
    classes:
      "bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] border-[var(--dash-danger-border)]",
  },
  refunded: {
    label: "Refunded",
    classes:
      "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-tertiary)] border-[var(--dash-border)]",
  },
  disputed: {
    label: "Disputed",
    classes:
      "bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] border-[var(--dash-danger-border)]",
  },
};

function formatKpiNaira(amount: number): string {
  if (!Number.isFinite(amount) || amount === 0) return "₦0";
  if (amount >= 10_000_000) {
    return `₦${(amount / 1_000_000).toFixed(1)}M`;
  }
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatNairaFull(amount: number, currency = "NGN"): string {
  if (!Number.isFinite(amount)) return "₦0.00";
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: currency || "NGN",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
}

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

export default function SellerDashboardClient({
  initialData,
}: SellerDashboardClientProps) {
  const router = useRouter();

  const [data, setData] = useState<SellerDashboardData>(initialData);
  const [range, setRange] = useState<SellerDashboardRange>(initialData.range);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const requestIdRef = useRef(0);

  const loadDashboard = useCallback(
    async (targetRange: SellerDashboardRange, syncUrl: boolean) => {
      const requestId = ++requestIdRef.current;
      setRange(targetRange);
      setIsRefreshing(true);
      setFetchError(null);

      if (syncUrl) {
        const href =
          targetRange === "30d"
            ? "/dashboard/overview"
            : `/dashboard/overview?range=${targetRange}`;
        router.replace(href, { scroll: false });
      }

      try {
        const res = await getSellerDashboardAction(targetRange);
        if (requestId !== requestIdRef.current) return;
        if (!res.success) {
          throw new Error(res.error || "Unable to refresh dashboard metrics.");
        }
        setData(res.data);
      } catch (error) {
        if (requestId !== requestIdRef.current) return;
        setFetchError(
          error instanceof Error
            ? error.message
            : "Unable to refresh dashboard metrics.",
        );
      } finally {
        if (requestId === requestIdRef.current) {
          setIsRefreshing(false);
        }
      }
    },
    [router],
  );

  const activeRangeMeta =
    RANGE_OPTIONS.find((opt) => opt.value === range) ?? RANGE_OPTIONS[1];

  const openOrdersCount =
    data.kpis.orders.pending + data.kpis.orders.processing;

  const revenueChange = data.kpis.revenue.changePercent;
  const stockBadge =
    data.kpis.catalog.outOfStock > 0
      ? {
          label: `${data.kpis.catalog.outOfStock} out of stock`,
          classes:
            "bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] border-[var(--dash-danger-border)]",
        }
      : data.kpis.catalog.lowStock > 0
        ? {
            label: `${data.kpis.catalog.lowStock} low stock`,
            classes:
              "bg-[var(--dash-warning-soft)] text-[var(--dash-warning)] border-transparent",
          }
        : {
            label: "In stock",
            classes:
              "bg-[var(--dash-success-soft)] text-[var(--dash-success)] border-[var(--dash-success-border)]",
          };

  const showSetupBanner = data.setup.completedCount < data.setup.totalSteps;

  return (
    <div className="max-w-[1200px] mx-auto px-3 sm:px-6 py-4 md:py-7 space-y-4 md:space-y-5">
      {/* Header + Compact Timeframe Selector */}
      <DashboardPageHeader
        title={
          data.seller.firstName
            ? `Welcome back, ${data.seller.firstName}`
            : data.store.name
        }
        subtitle="Track your store sales, orders, customers, and inventory health."
        stackActionsOnMobile
        actions={
          <div
            role="group"
            aria-label="Dashboard timeframe"
            className="inline-flex items-center p-1 rounded-full bg-[var(--dash-surface)] border border-[var(--dash-border)] shadow-[var(--dash-shadow-card)]"
          >
            {RANGE_OPTIONS.map((opt) => {
              const active = range === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => void loadDashboard(opt.value, true)}
                  className={`h-8 px-2.5 sm:px-3 rounded-full text-[12px] font-medium transition-[background-color,color,transform] duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] ${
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
        }
      />

      {fetchError && (
        <div className="dash-card shadow-none p-4 flex items-center justify-between gap-3 border-[var(--dash-border-strong)] border-l-4 border-l-[var(--dash-danger)]">
          <div className="flex items-start gap-2.5 min-w-0">
            <AlertCircleIcon
              className="w-4 h-4 text-[var(--dash-danger)] shrink-0 mt-0.5"
              strokeWidth={1.75}
            />
            <div className="min-w-0">
              <p className="text-[13px] font-medium text-[var(--dash-danger)]">
                Refresh failed
              </p>
              <p className="text-[12px] text-[var(--dash-ink-secondary)] mt-0.5">
                {fetchError}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadDashboard(range, false)}
            className="dash-btn-secondary h-8 px-3 text-[12px] shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Conditional Store Setup Progress Strip */}
      {showSetupBanner && (
        <Link
          href={data.setup.nextStep?.href ?? "/dashboard/get-started"}
          aria-label="Continue store setup"
          className="dash-card shadow-none p-3.5 sm:px-4 block hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[13px] font-medium text-[var(--dash-ink)] truncate">
                    Store setup:{" "}
                    <span className="tabular-nums">
                      {data.setup.completedCount} of {data.setup.totalSteps}
                    </span>{" "}
                    steps complete
                  </span>
                  {data.setup.nextStep && (
                    <span className="hidden md:inline text-[12px] text-[var(--dash-ink-tertiary)] truncate">
                      · Next: {data.setup.nextStep.label}
                    </span>
                  )}
                </div>
                <span className="text-[12px] font-medium tabular-nums text-[var(--dash-brand)] shrink-0">
                  {data.setup.progressPercentage}%
                </span>
              </div>

              <div className="h-1.5 w-full rounded-full bg-[var(--dash-surface-inset)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[var(--dash-brand)] transition-[width] duration-300"
                  style={{ width: `${data.setup.progressPercentage}%` }}
                />
              </div>
            </div>

            <ChevronRightIcon
              className="w-4 h-4 text-[var(--dash-ink-tertiary)] shrink-0"
              strokeWidth={1.75}
            />
          </div>
        </Link>
      )}

      {/* 1. Top-Level KPI Cards */}
      <section
        aria-label="Store KPI summary"
        className={`grid grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-3 transition-opacity duration-150 ${
          isRefreshing ? "opacity-75" : "opacity-100"
        }`}
      >
        {/* Paid Revenue KPI */}
        <div className="dash-card shadow-none p-3.5 sm:p-4 flex flex-col justify-between gap-3 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="dash-overline truncate">Paid Revenue</span>
            <BanknoteIcon
              className="w-4 h-4 text-[var(--dash-ink-tertiary)] shrink-0"
              strokeWidth={1.6}
            />
          </div>

          <div className="flex items-baseline justify-between gap-2 min-w-0">
            <p className="text-[19px] sm:text-[22px] md:text-[24px] font-semibold leading-[1.15] tracking-[-0.03em] tabular-nums text-[var(--dash-ink)] min-w-0 truncate">
              {formatKpiNaira(data.kpis.revenue.paidInPeriod)}
            </p>
            {revenueChange !== null && (
              <span
                className={`px-2 py-0.5 rounded-full text-[10.5px] font-medium tabular-nums shrink-0 border ${
                  revenueChange >= 0
                    ? "bg-[var(--dash-success-soft)] text-[var(--dash-success)] border-[var(--dash-success-border)]"
                    : "bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] border-[var(--dash-danger-border)]"
                }`}
              >
                {revenueChange >= 0 ? `+${revenueChange}%` : `${revenueChange}%`}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap pt-2 border-t border-[var(--dash-border)] text-[11.5px] tabular-nums text-[var(--dash-ink-tertiary)]">
            <span className="font-medium text-[var(--dash-ink-secondary)]">
              {data.kpis.revenue.paidOrdersInPeriod} paid
            </span>
            <span className="text-[var(--dash-ink-muted)]">·</span>
            <span className="truncate">
              Avg {formatKpiNaira(data.kpis.revenue.avgOrderValue)}
            </span>
          </div>
        </div>

        {/* Orders KPI */}
        <div className="dash-card shadow-none p-3.5 sm:p-4 flex flex-col justify-between gap-3 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="dash-overline truncate">Orders</span>
            <ShoppingBagIcon
              className="w-4 h-4 text-[var(--dash-ink-tertiary)] shrink-0"
              strokeWidth={1.6}
            />
          </div>

          <div className="flex items-baseline justify-between gap-2 min-w-0">
            <p className="text-[19px] sm:text-[22px] md:text-[24px] font-semibold leading-[1.15] tracking-[-0.03em] tabular-nums text-[var(--dash-ink)] min-w-0 truncate">
              {data.kpis.orders.totalInPeriod}
            </p>
            <span
              className={`px-2 py-0.5 rounded-full text-[10.5px] font-medium tabular-nums shrink-0 border ${
                openOrdersCount > 0
                  ? "bg-[var(--dash-brand)] text-white border-transparent"
                  : "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] border-[var(--dash-border-strong)]"
              }`}
            >
              {openOrdersCount} open
            </span>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap pt-2 border-t border-[var(--dash-border)] text-[11.5px] tabular-nums text-[var(--dash-ink-tertiary)]">
            <span className="text-[var(--dash-success)] font-medium">
              {data.kpis.orders.fulfilledInPeriod} fulfilled
            </span>
            <span className="text-[var(--dash-ink-muted)]">·</span>
            <span>{data.kpis.orders.fulfillmentRate}% rate</span>
          </div>
        </div>

        {/* Customers KPI */}
        <div className="dash-card shadow-none p-3.5 sm:p-4 flex flex-col justify-between gap-3 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="dash-overline truncate">Customers</span>
            <UsersIcon
              className="w-4 h-4 text-[var(--dash-ink-tertiary)] shrink-0"
              strokeWidth={1.6}
            />
          </div>

          <div className="flex items-baseline justify-between gap-2 min-w-0">
            <p className="text-[19px] sm:text-[22px] md:text-[24px] font-semibold leading-[1.15] tracking-[-0.03em] tabular-nums text-[var(--dash-ink)] min-w-0 truncate">
              {data.kpis.customers.total}
            </p>
            <span className="px-2 py-0.5 rounded-full text-[10.5px] font-medium tabular-nums shrink-0 bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] border border-[var(--dash-border-strong)]">
              +{data.kpis.customers.newInPeriod}{" "}
              {range === "all" ? "total" : range}
            </span>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap pt-2 border-t border-[var(--dash-border)] text-[11.5px] tabular-nums text-[var(--dash-ink-tertiary)]">
            <span className="font-medium text-[var(--dash-ink-secondary)]">
              {data.kpis.customers.repeatCustomers} repeat
            </span>
            <span className="text-[var(--dash-ink-muted)]">·</span>
            <span>Store buyers</span>
          </div>
        </div>

        {/* Catalog KPI */}
        <div className="dash-card shadow-none p-3.5 sm:p-4 flex flex-col justify-between gap-3 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="dash-overline truncate">Catalog</span>
            <PackageIcon
              className="w-4 h-4 text-[var(--dash-ink-tertiary)] shrink-0"
              strokeWidth={1.6}
            />
          </div>

          <div className="flex items-baseline justify-between gap-2 min-w-0">
            <p className="text-[19px] sm:text-[22px] md:text-[24px] font-semibold leading-[1.15] tracking-[-0.03em] tabular-nums text-[var(--dash-ink)] min-w-0 truncate">
              {data.kpis.catalog.listed}
              <span className="text-[13px] font-normal text-[var(--dash-ink-tertiary)]">
                /{data.kpis.catalog.total}
              </span>
            </p>
            <span
              className={`px-2 py-0.5 rounded-full text-[10.5px] font-medium tabular-nums shrink-0 border ${stockBadge.classes}`}
            >
              {stockBadge.label}
            </span>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap pt-2 border-t border-[var(--dash-border)] text-[11.5px] tabular-nums text-[var(--dash-ink-tertiary)]">
            <span className="text-[var(--dash-success)] font-medium">
              {data.kpis.catalog.listed} live
            </span>
            <span className="text-[var(--dash-ink-muted)]">·</span>
            <span>{data.kpis.catalog.draft} hidden</span>
          </div>
        </div>
      </section>

      {/* 2. Sales Trend & Store Action Center */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7">
          <SalesTrendChart
            data={data.series}
            rangeLabel={activeRangeMeta.long}
          />
        </div>

        <div className="lg:col-span-5">
          <StoreActionCenter data={data.attention} />
        </div>
      </section>

      {/* 3. Recent Orders & Top Products */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Recent Orders */}
        <div className="lg:col-span-7 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="dash-section-title">Recent Orders</h2>
            <Link
              href="/dashboard/order"
              className="text-[12.5px] font-medium text-[var(--dash-brand)] hover:text-[var(--dash-brand-hover)] transition-colors inline-flex items-center gap-1"
            >
              <span>All orders</span>
              <ArrowRightIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
            </Link>
          </div>

          {data.recentOrders.length === 0 ? (
            <div className="dash-card shadow-none p-6 text-center space-y-2">
              <div className="w-10 h-10 rounded-full bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] flex items-center justify-center text-[var(--dash-ink-tertiary)] mx-auto">
                <ShoppingBagIcon className="w-5 h-5" strokeWidth={1.6} />
              </div>
              <p className="dash-item-title">No orders yet</p>
              <p className="dash-body-sm max-w-sm mx-auto">
                Completed storefront checkouts will appear here automatically.
              </p>
            </div>
          ) : (
            <div className="dash-card shadow-none overflow-hidden">
              <div className="divide-y divide-[var(--dash-border)]">
                {data.recentOrders.map((order) => {
                  const statusMeta =
                    ORDER_STATUS_BADGE[order.status] ??
                    ORDER_STATUS_BADGE.pending;
                  const paymentMeta =
                    PAYMENT_BADGE[order.paymentStatus] ?? PAYMENT_BADGE.pending;
                  const orderCode =
                    order.reference || `#${order.id.slice(-6).toUpperCase()}`;

                  return (
                    <Link
                      key={order.id}
                      href={`/dashboard/order/${order.id}`}
                      className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--dash-brand)]"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[13px] font-medium text-[var(--dash-ink)] truncate">
                            {order.customerName}
                          </span>
                          <span className="font-mono text-[11px] text-[var(--dash-ink-muted)]">
                            {orderCode}
                          </span>
                        </div>
                        <p className="text-[11.5px] text-[var(--dash-ink-tertiary)] mt-0.5 tabular-nums">
                          {order.itemsCount}{" "}
                          {order.itemsCount === 1 ? "item" : "items"} ·{" "}
                          {formatRelativeTime(order.createdAt)}
                        </p>
                      </div>

                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <span className="text-[13px] font-semibold tabular-nums text-[var(--dash-ink)]">
                          {formatNairaFull(order.total, order.currency)}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10.5px] font-medium border ${paymentMeta.classes}`}
                          >
                            {paymentMeta.label}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10.5px] font-medium border ${statusMeta.classes}`}
                          >
                            {statusMeta.label}
                          </span>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Top Products */}
        <div className="lg:col-span-5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="dash-section-title">Top Products</h2>
            <Link
              href="/dashboard/product"
              className="text-[12.5px] font-medium text-[var(--dash-brand)] hover:text-[var(--dash-brand-hover)] transition-colors inline-flex items-center gap-1"
            >
              <span>Catalog</span>
              <ArrowRightIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
            </Link>
          </div>

          {data.topProducts.length === 0 ? (
            <div className="dash-card shadow-none p-6 text-center space-y-2">
              <div className="w-10 h-10 rounded-full bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] flex items-center justify-center text-[var(--dash-ink-tertiary)] mx-auto">
                <TrendingUpIcon className="w-5 h-5" strokeWidth={1.6} />
              </div>
              <p className="dash-item-title">No product sales yet</p>
              <p className="dash-body-sm">
                Best-selling products for {activeRangeMeta.long.toLowerCase()}{" "}
                will rank here by revenue.
              </p>
            </div>
          ) : (
            <div className="dash-card shadow-none overflow-hidden">
              <div className="divide-y divide-[var(--dash-border)]">
                {data.topProducts.map((product) => {
                  const stockLabel =
                    product.stockQuantity <= 0
                      ? "Out of stock"
                      : product.stockQuantity <= 5
                        ? `${product.stockQuantity} left`
                        : `${product.stockQuantity} in stock`;

                  return (
                    <Link
                      key={product.id}
                      href={`/dashboard/product/${product.id}`}
                      className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--dash-brand)]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {product.imageUrl ? (
                          <img
                            src={product.imageUrl}
                            alt={product.name}
                            className="w-10 h-10 rounded-[10px] object-cover shrink-0 ring-1 ring-inset ring-black/10"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-[10px] bg-[var(--dash-surface-subtle)] ring-1 ring-inset ring-black/10 flex items-center justify-center text-[var(--dash-ink-tertiary)] shrink-0">
                            <PackageIcon className="w-4 h-4" strokeWidth={1.6} />
                          </div>
                        )}

                        <div className="min-w-0">
                          <p className="text-[13px] font-medium text-[var(--dash-ink)] truncate">
                            {product.name}
                          </p>
                          <p
                            className={`text-[11.5px] mt-0.5 tabular-nums ${
                              product.stockQuantity <= 0
                                ? "text-[var(--dash-danger)] font-medium"
                                : product.stockQuantity <= 5
                                  ? "text-[var(--dash-warning)] font-medium"
                                  : "text-[var(--dash-ink-tertiary)]"
                            }`}
                          >
                            {stockLabel}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-0.5 shrink-0 tabular-nums">
                        <span className="text-[13px] font-semibold text-[var(--dash-ink)]">
                          {formatNairaFull(product.revenue)}
                        </span>
                        <span className="text-[11px] text-[var(--dash-ink-tertiary)]">
                          {product.unitsSold} sold
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
