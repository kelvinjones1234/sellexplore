"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  BanknoteIcon,
  CheckCircle2Icon,
  ChevronRightIcon,
  FileTextIcon,
  SearchIcon,
  ShoppingBagIcon,
  TrendingUpIcon,
  UsersIcon,
  XIcon,
} from "@/src/components/icons";
import FloatingLabelInput from "@/src/components/floating-label-input";
import PageLoader from "@/src/components/page-loader";
import DashboardPageHeader from "@/src/app/(seller)/components/dashboard-page-header";
import {
  getOrderStatsAction,
  getOrdersAction,
} from "@/src/actions/order.actions";
import {
  CatalogEmptyState,
  CatalogErrorState,
  CatalogPagination,
} from "@/src/app/(seller)/dashboard/product/components/catalog-primitives";
import { OrderListItem } from "../order.types";

const STATUS_META: Record<
  string,
  { label: string; dot: string; badge: string }
> = {
  pending: {
    label: "Pending",
    dot: "bg-[var(--dash-warning)]",
    badge:
      "bg-[var(--dash-warning-soft)] text-[var(--dash-warning)] border border-[var(--dash-warning)]/20",
  },
  processing: {
    label: "Processing",
    dot: "bg-[var(--dash-brand)]",
    badge:
      "bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] border border-[var(--dash-brand-border)]",
  },
  fulfilled: {
    label: "Fulfilled",
    dot: "bg-[var(--dash-success)]",
    badge:
      "bg-[var(--dash-success-soft)] text-[var(--dash-success)] border border-[var(--dash-success-border)]",
  },
  cancelled: {
    label: "Cancelled",
    dot: "bg-[var(--dash-danger)]",
    badge:
      "bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] border border-[var(--dash-danger)]/20",
  },
  abandoned: {
    label: "Abandoned",
    dot: "bg-[var(--dash-ink-muted)]",
    badge:
      "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-tertiary)] border border-[var(--dash-border)]",
  },
};

const PAYMENT_STATUS_META: Record<
  string,
  { label: string; dot: string; badge: string }
> = {
  paid: {
    label: "Paid",
    dot: "bg-[var(--dash-success)]",
    badge:
      "bg-[var(--dash-success-soft)] text-[var(--dash-success)] border border-[var(--dash-success-border)]",
  },
  pending: {
    label: "Pending",
    dot: "bg-[var(--dash-warning)]",
    badge:
      "bg-[var(--dash-warning-soft)] text-[var(--dash-warning)] border border-[var(--dash-warning)]/20",
  },
  failed: {
    label: "Failed",
    dot: "bg-[var(--dash-danger)]",
    badge:
      "bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] border border-[var(--dash-danger)]/20",
  },
  refunded: {
    label: "Refunded",
    dot: "bg-[var(--dash-ink-muted)]",
    badge:
      "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-tertiary)] border border-[var(--dash-border)]",
  },
  disputed: {
    label: "Disputed",
    dot: "bg-[var(--dash-danger)]",
    badge:
      "bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] border border-[var(--dash-danger)]/20",
  },
};

const VALID_STATUS_TABS = new Set([
  "all",
  "pending",
  "processing",
  "fulfilled",
  "cancelled",
  "abandoned",
]);

function formatCurrency(value: string | number) {
  const numeric = typeof value === "string" ? parseFloat(value) : value;
  if (isNaN(numeric)) return "NGN 0.00";
  return `NGN ${numeric.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatTwelveMonths() {
  const labels: string[] = [];
  const now = new Date();
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    labels.push(d.toLocaleString("en-US", { month: "short", year: "2-digit" }));
  }
  return labels;
}

function buildMonthlyData(orders: OrderListItem[], labels: string[]) {
  const counts = labels.map(() => 0);
  const map = new Map<string, number>();

  for (const order of orders) {
    const d = new Date(order.createdAt);
    const key = d.toLocaleString("en-US", { month: "short", year: "2-digit" });
    map.set(key, (map.get(key) || 0) + 1);
  }

  labels.forEach((label, i) => {
    counts[i] = map.get(label) || 0;
  });

  return counts;
}

function formatOrderDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

const OrdersPage: React.FC = () => {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const statusParam = searchParams.get("status");
  const activeTab =
    statusParam && VALID_STATUS_TABS.has(statusParam) ? statusParam : "all";

  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [refreshTick, setRefreshTick] = useState(0);
  const [ordersLoadedKey, setOrdersLoadedKey] = useState<string | null>(null);

  const [stats, setStats] = useState({
    totalOrders: 0,
    totalVolume: 0,
    customers: 0,
    fulfilled: 0,
    statusCounts: {} as Record<string, number>,
  });
  const [orders, setOrders] = useState<OrderListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const monthLabels = useMemo(() => formatTwelveMonths(), []);
  const [allForChart, setAllForChart] = useState<OrderListItem[]>([]);

  const ordersRequestKey = `${page}|${itemsPerPage}|${searchTerm}|${activeTab}|${refreshTick}`;
  const listLoading = ordersLoadedKey !== ordersRequestKey;

  const handleTabChange = useCallback(
    (status: string) => {
      const params = new URLSearchParams(searchParams.toString());
      if (status === "all") {
        params.delete("status");
      } else {
        params.set("status", status);
      }
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, {
        scroll: false,
      });
      setPage(1);
    },
    [pathname, router, searchParams],
  );

  const handleSearchChange = useCallback((value: string) => {
    setSearchTerm(value);
    setPage(1);
  }, []);

  const retryFetch = useCallback(() => {
    setRefreshTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const loadOverview = async () => {
      const [statsResult, chartResult] = await Promise.allSettled([
        getOrderStatsAction(),
        getOrdersAction({ page: 1, pageSize: 50 }),
      ]);
      if (cancelled) return;
      if (statsResult.status === "fulfilled") {
        setStats(statsResult.value);
      } else {
        console.error("Failed to load order stats:", statsResult.reason);
      }
      if (chartResult.status === "fulfilled") {
        setAllForChart(chartResult.value.results);
      } else {
        console.error("Failed to load order chart:", chartResult.reason);
      }
    };
    void loadOverview();
    return () => {
      cancelled = true;
    };
  }, [refreshTick]);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        const data = await getOrdersAction({
          page,
          pageSize: itemsPerPage,
          search: searchTerm,
          status: activeTab === "all" ? undefined : activeTab,
        });
        if (cancelled) return;
        setOrders(data.results);
        setTotal(data.count);
        setError(null);
      } catch (err: unknown) {
        if (cancelled) return;
        setError(
          (err instanceof Error ? err.message : null) ||
            "Failed to load orders.",
        );
      } finally {
        if (!cancelled) {
          setOrdersLoadedKey(ordersRequestKey);
        }
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [page, itemsPerPage, searchTerm, activeTab, ordersRequestKey]);

  const totalPages = Math.max(1, Math.ceil(total / itemsPerPage));
  const monthlyCounts = useMemo(
    () => buildMonthlyData(allForChart, monthLabels),
    [allForChart, monthLabels],
  );
  const maxMonthly = Math.max(1, ...monthlyCounts);
  const fulfillmentRate =
    stats.totalOrders > 0
      ? Math.round((stats.fulfilled / stats.totalOrders) * 100)
      : 0;

  const tabs = useMemo(
    () => [
      { id: "all", label: "All", count: stats.totalOrders },
      { id: "pending", label: "Pending", count: stats.statusCounts.pending || 0 },
      {
        id: "processing",
        label: "Processing",
        count: stats.statusCounts.processing || 0,
      },
      {
        id: "fulfilled",
        label: "Fulfilled",
        count: stats.statusCounts.fulfilled || 0,
      },
      {
        id: "cancelled",
        label: "Cancelled",
        count: stats.statusCounts.cancelled || 0,
      },
      {
        id: "abandoned",
        label: "Abandoned",
        count: stats.statusCounts.abandoned || 0,
      },
    ],
    [stats.totalOrders, stats.statusCounts],
  );

  const statItems = [
    {
      icon: ShoppingBagIcon,
      label: "Total orders",
      value: stats.totalOrders.toLocaleString(),
      meta: `${stats.statusCounts.pending || 0} pending`,
    },
    {
      icon: BanknoteIcon,
      label: "Total volume",
      value: formatCurrency(stats.totalVolume),
      meta: "Gross order value",
    },
    {
      icon: UsersIcon,
      label: "Customers",
      value: stats.customers.toLocaleString(),
      meta: "Store buyers",
    },
    {
      icon: CheckCircle2Icon,
      label: "Fulfilled",
      value: stats.fulfilled.toLocaleString(),
      meta: `${fulfillmentRate}% fulfillment rate`,
    },
  ];

  const openOrderDetail = (orderId: string) => {
    router.push(`/dashboard/order/${orderId}`);
  };

  const renderEmptyState = () => {
    if (searchTerm) {
      return (
        <CatalogEmptyState
          icon={<ShoppingBagIcon className="w-5 h-5" strokeWidth={1.6} />}
          title="No matching orders"
          description={`No orders matched "${searchTerm}". Try another order ID or customer name.`}
          action={
            <button
              type="button"
              onClick={() => handleSearchChange("")}
              className="dash-btn-secondary shadow-none h-9 px-4"
            >
              Clear search
            </button>
          }
        />
      );
    }

    if (activeTab !== "all" && stats.totalOrders > 0) {
      return (
        <CatalogEmptyState
          icon={<ShoppingBagIcon className="w-5 h-5" strokeWidth={1.6} />}
          title={`No ${STATUS_META[activeTab]?.label.toLowerCase() || activeTab} orders`}
          description="There are currently no orders with this status."
          action={
            <button
              type="button"
              onClick={() => handleTabChange("all")}
              className="dash-btn-secondary shadow-none h-9 px-4"
            >
              View all orders
            </button>
          }
        />
      );
    }

    return (
      <CatalogEmptyState
        icon={<ShoppingBagIcon className="w-5 h-5" strokeWidth={1.6} />}
        title="No orders yet"
        description="When customers complete checkout on your storefront, their orders will appear here."
        action={
          <Link
            href="/dashboard/product"
            className="dash-btn-secondary shadow-none h-9 px-4 inline-flex items-center"
          >
            Manage products
          </Link>
        }
      />
    );
  };

  return (
    <div className="mx-auto w-full max-w-[1160px] px-3 sm:px-6 lg:px-8 py-4 md:py-7 space-y-4 md:space-y-5">
      <DashboardPageHeader
        title="Orders"
        subtitle="Track orders, fulfillment, and invoices."
        stackActionsOnMobile
        actions={
          <>
            <Link
              href="/dashboard/order/invoices"
              className="dash-btn-secondary shadow-none h-9 px-3.5 inline-flex items-center gap-1.5"
            >
              <FileTextIcon className="w-3.5 h-3.5" strokeWidth={1.6} />
              <span>Invoices</span>
            </Link>
            <Link
              href="/dashboard/order/customers"
              className="dash-btn-secondary shadow-none h-9 px-3.5 inline-flex items-center gap-1.5"
            >
              <UsersIcon className="w-3.5 h-3.5" strokeWidth={1.6} />
              <span>Customers</span>
            </Link>
          </>
        }
      />

      {/* Overview Strip: Unified KPI Card + 12-Month Trend Card */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-8 dash-card shadow-none overflow-hidden grid grid-cols-2 sm:grid-cols-4">
          {statItems.map((stat, idx) => {
            const Icon = stat.icon;
            const borderClasses = `${
              idx % 2 === 0 ? "border-r" : "border-r-0"
            } ${idx < 2 ? "border-b" : "border-b-0"} sm:border-b-0 ${
              idx < statItems.length - 1 ? "sm:border-r" : "sm:border-r-0"
            } border-[var(--dash-border)]`;
            return (
              <div
                key={stat.label}
                className={`p-4 md:p-5 flex flex-col justify-between gap-3 ${borderClasses} min-w-0`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="dash-overline truncate">{stat.label}</span>
                  <Icon
                    className="w-4 h-4 text-[var(--dash-ink-tertiary)] shrink-0"
                    strokeWidth={1.6}
                  />
                </div>
                <div className="min-w-0">
                  <p
                    title={stat.value}
                    className="text-[19px] sm:text-[21px] font-semibold tracking-[-0.03em] leading-[1.15] tabular-nums text-[var(--dash-ink)] truncate"
                  >
                    {stat.value}
                  </p>
                  <p className="dash-caption mt-1 truncate">{stat.meta}</p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="lg:col-span-4 dash-card shadow-none p-4 md:p-5 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2 pb-3 border-b border-[var(--dash-border)]">
            <div>
              <h2 className="text-[13.5px] font-semibold tracking-[-0.015em] text-[var(--dash-ink)]">
                Order trend
              </h2>
              <p className="dash-caption mt-0.5">Last 12 months</p>
            </div>
            <div className="w-7 h-7 rounded-[8px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] flex items-center justify-center text-[var(--dash-ink-tertiary)] shrink-0">
              <TrendingUpIcon className="w-3.5 h-3.5" strokeWidth={1.6} />
            </div>
          </div>

          <div>
            <div className="flex items-end gap-1.5 h-16 pt-2 border-b border-[var(--dash-border)] pb-1">
              {monthLabels.map((label, i) => {
                const count = monthlyCounts[i];
                const height = Math.round((count / maxMonthly) * 100);
                return (
                  <div
                    key={label}
                    className="group/bar flex-1 flex flex-col items-center justify-end h-full relative"
                  >
                    <span className="pointer-events-none absolute -top-6 px-1.5 py-0.5 rounded bg-[var(--dash-ink)] text-[var(--dash-on-brand)] text-[10px] font-medium tabular-nums whitespace-nowrap opacity-0 group-hover/bar:opacity-100 transition-opacity duration-150 hidden sm:block z-10">
                      {label}: {count}
                    </span>
                    <div
                      className={`w-full max-w-[12px] rounded-t-[2px] transition-[height,opacity] duration-300 ease-out ${
                        count > 0
                          ? "bg-[var(--dash-brand)] opacity-80 group-hover/bar:opacity-100"
                          : "bg-[var(--dash-surface-inset)]"
                      }`}
                      style={{ height: `${Math.max(height, 4)}%` }}
                    />
                  </div>
                );
              })}
            </div>
            <div className="flex justify-between mt-1.5">
              <span className="text-[11px] font-medium text-[var(--dash-ink-muted)] tabular-nums">
                {monthLabels[0]}
              </span>
              <span className="text-[11px] font-medium text-[var(--dash-ink-muted)] tabular-nums">
                {monthLabels[monthLabels.length - 1]}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Orders Workbench Card */}
      <section className="dash-card shadow-none overflow-hidden">
        {/* Status Tabs + Search Toolbar */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between md:gap-3 px-3 sm:px-4 border-b border-[var(--dash-border)] bg-[var(--dash-surface)]">
          <div
            role="tablist"
            aria-label="Order statuses"
            className="flex items-center gap-1 overflow-x-auto no-scrollbar -mx-3 px-3 sm:-mx-4 sm:px-4 md:mx-0 md:px-0 border-b border-[var(--dash-border)] md:border-b-0"
          >
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => handleTabChange(tab.id)}
                  className={`relative -mb-px inline-flex items-center gap-2 px-3 py-3 text-[13px] font-medium tracking-[-0.01em] whitespace-nowrap border-b-2 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--dash-brand)] ${
                    isActive
                      ? "border-[var(--dash-brand)] text-[var(--dash-ink)]"
                      : "border-transparent text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.count > 0 && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[11px] font-medium tabular-nums leading-none ${
                        isActive
                          ? "bg-[var(--dash-brand-soft)] text-[var(--dash-brand)]"
                          : "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-tertiary)]"
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-64 lg:w-72 py-2.5 md:py-2 md:border-l md:border-[var(--dash-border)] md:pl-3 shrink-0">
            <FloatingLabelInput
              type="search"
              name="order-search"
              value={searchTerm}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Search orders..."
              aria-label="Search orders"
              icon={<SearchIcon strokeWidth={1.6} />}
              className="pr-8 [&::-webkit-search-cancel-button]:hidden"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => handleSearchChange("")}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 inline-flex items-center justify-center rounded-full text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] transition-colors"
              >
                <XIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            )}
          </div>
        </div>

        {/* Orders Content */}
        {listLoading ? (
          <PageLoader message="Loading orders..." className="min-h-[360px]" />
        ) : error ? (
          <CatalogErrorState
            title="Could not load orders"
            message={error}
            onRetry={retryFetch}
          />
        ) : orders.length === 0 ? (
          renderEmptyState()
        ) : (
          <>
            {/* Mobile List */}
            <div className="md:hidden divide-y divide-[var(--dash-border)]">
              {orders.map((order) => {
                const statusInfo = STATUS_META[order.status];
                const paymentInfo = PAYMENT_STATUS_META[order.paymentStatus];
                return (
                  <div
                    key={order.id}
                    className="flex items-center gap-2 px-3.5 py-3.5 hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150"
                  >
                    <button
                      type="button"
                      onClick={() => openOrderDetail(order.id)}
                      className="flex-1 min-w-0 text-left rounded-[10px] active:scale-[0.99] transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-[13.5px] font-medium tracking-[-0.01em] tabular-nums text-[var(--dash-ink)] truncate">
                            {order.reference || order.id.slice(0, 8)}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium shrink-0 ${
                              statusInfo?.badge ||
                              "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-tertiary)] border border-[var(--dash-border)]"
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                statusInfo?.dot || "bg-[var(--dash-ink-muted)]"
                              }`}
                            />
                            {statusInfo?.label || order.status}
                          </span>
                        </div>
                        <span className="text-[13.5px] font-semibold tabular-nums text-[var(--dash-ink)] shrink-0">
                          {formatCurrency(order.total)}
                        </span>
                      </div>

                      <div className="flex items-center flex-wrap gap-x-2 gap-y-1 mt-1.5 text-[12px] text-[var(--dash-ink-tertiary)]">
                        <span
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10.5px] font-medium shrink-0 ${
                            paymentInfo?.badge ||
                            "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-tertiary)] border border-[var(--dash-border)]"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              paymentInfo?.dot || "bg-[var(--dash-ink-muted)]"
                            }`}
                          />
                          {paymentInfo?.label || order.paymentStatus}
                        </span>
                        <span className="text-[var(--dash-ink-secondary)] truncate">
                          {order.customer?.name || "Guest checkout"}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums shrink-0">
                          {order.itemsCount}{" "}
                          {order.itemsCount === 1 ? "item" : "items"}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums shrink-0">
                          {formatOrderDate(order.createdAt)}
                        </span>
                      </div>

                      {order.invoice && (
                        <div className="mt-1.5">
                          <a
                            href={`/api/orders/${encodeURIComponent(order.id)}/invoice/pdf`}
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--dash-brand)] hover:text-[var(--dash-brand-hover)] transition-colors"
                          >
                            <FileTextIcon
                              className="w-3 h-3"
                              strokeWidth={1.6}
                            />
                            <span>{order.invoice.number}</span>
                          </a>
                        </div>
                      )}
                    </button>

                    <ChevronRightIcon
                      className="w-4 h-4 text-[var(--dash-ink-muted)] shrink-0"
                      strokeWidth={1.6}
                    />
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full min-w-[840px] border-collapse">
                <thead>
                  <tr className="bg-[var(--dash-surface-subtle)] border-b border-[var(--dash-border)]">
                    <th className="py-3 px-4 text-left dash-overline">Order</th>
                    <th className="py-3 px-4 text-left dash-overline">
                      Customer
                    </th>
                    <th className="py-3 px-4 text-left dash-overline">
                      Status
                    </th>
                    <th className="py-3 px-4 text-left dash-overline">
                      Payment
                    </th>
                    <th className="py-3 px-4 text-left dash-overline">Items</th>
                    <th className="py-3 px-4 text-right dash-overline">
                      Total
                    </th>
                    <th className="py-3 px-4 text-right dash-overline">Date</th>
                    <th className="w-10 py-3 pr-4" aria-hidden="true" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--dash-border)]">
                  {orders.map((order) => {
                    const statusInfo = STATUS_META[order.status];
                    const paymentInfo =
                      PAYMENT_STATUS_META[order.paymentStatus];
                    return (
                      <tr
                        key={order.id}
                        role="link"
                        tabIndex={0}
                        aria-label={`View order ${order.reference || order.id}`}
                        onClick={() => openOrderDetail(order.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            openOrderDetail(order.id);
                          }
                        }}
                        className="group hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--dash-brand)]"
                      >
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <Link
                            href={`/dashboard/order/${order.id}`}
                            onClick={(e) => e.stopPropagation()}
                            className="text-[13.5px] font-medium tracking-[-0.01em] tabular-nums text-[var(--dash-ink)] group-hover:text-[var(--dash-brand)] transition-colors block"
                          >
                            {order.reference || order.id.slice(0, 8)}
                          </Link>
                          {order.invoice && (
                            <a
                              href={`/api/orders/${encodeURIComponent(order.id)}/invoice/pdf`}
                              onClick={(e) => e.stopPropagation()}
                              className="mt-1 inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--dash-brand)] hover:text-[var(--dash-brand-hover)] transition-colors"
                              title="Download invoice PDF"
                            >
                              <FileTextIcon
                                className="w-3 h-3"
                                strokeWidth={1.6}
                              />
                              <span>{order.invoice.number}</span>
                            </a>
                          )}
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <div className="min-w-0">
                            <p className="text-[13.5px] font-medium tracking-[-0.01em] text-[var(--dash-ink)] truncate max-w-[220px]">
                              {order.customer?.name || "Guest checkout"}
                            </p>
                            <p className="text-[12px] tabular-nums text-[var(--dash-ink-tertiary)] mt-0.5 truncate max-w-[220px]">
                              {order.customer?.phone || "No phone provided"}
                            </p>
                          </div>
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-medium ${
                              statusInfo?.badge ||
                              "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-tertiary)] border border-[var(--dash-border)]"
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                statusInfo?.dot || "bg-[var(--dash-ink-muted)]"
                              }`}
                            />
                            {statusInfo?.label || order.status}
                          </span>
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-medium ${
                              paymentInfo?.badge ||
                              "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-tertiary)] border border-[var(--dash-border)]"
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                paymentInfo?.dot || "bg-[var(--dash-ink-muted)]"
                              }`}
                            />
                            {paymentInfo?.label || order.paymentStatus}
                          </span>
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span className="text-[13.5px] font-medium tabular-nums text-[var(--dash-ink-secondary)]">
                            {order.itemsCount}
                          </span>
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap text-right">
                          <span className="text-[13.5px] font-medium tabular-nums text-[var(--dash-ink)]">
                            {formatCurrency(order.total)}
                          </span>
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap text-right">
                          <span className="text-[12.5px] tabular-nums text-[var(--dash-ink-tertiary)]">
                            {formatOrderDate(order.createdAt)}
                          </span>
                        </td>

                        <td className="py-3.5 pr-4 text-right">
                          <ChevronRightIcon
                            className="w-4 h-4 text-[var(--dash-ink-muted)] group-hover:text-[var(--dash-ink)] transition-colors inline-block"
                            strokeWidth={1.6}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <CatalogPagination
              selectId="orders-items-per-page"
              page={page}
              totalPages={totalPages}
              totalItems={total}
              itemsPerPage={itemsPerPage}
              pageSizeOptions={[10, 20, 50]}
              onPageChange={setPage}
              onItemsPerPageChange={(newSize) => {
                setItemsPerPage(newSize);
                setPage(1);
              }}
            />
          </>
        )}
      </section>
    </div>
  );
};

export default OrdersPage;
