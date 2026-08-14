"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { BanknoteIcon, CheckCircle2Icon, ChevronDownIcon, FileTextIcon, Loader2Icon, ShoppingBagIcon, TrendingUpIcon, UsersIcon } from "@/src/components/icons";
import { useRouter } from "next/navigation";
import FloatingLabelInput from "@/src/components/FloatingLabelInput";
import {
  getOrderStatsAction,
  getOrdersAction,
} from "@/src/actions/order.actions";
import { OrderListItem } from "../types";
import Link from "next/link";

const STATUS_META: Record<
  string,
  { label: string; dot: string; badge: string }
> = {
  pending: {
    label: "Pending",
    dot: "bg-yellow-500",
    badge:
      "bg-yellow-50 text-yellow-700 border-yellow-200/60 dark:bg-yellow-500/10 dark:border-yellow-500/20",
  },
  processing: {
    label: "Processing",
    dot: "bg-blue-500",
    badge:
      "bg-blue-50 text-blue-700 border-blue-200/60 dark:bg-blue-500/10 dark:border-blue-500/20",
  },
  fulfilled: {
    label: "Fulfilled",
    dot: "bg-emerald-500",
    badge:
      "bg-emerald-50 text-emerald-700 border-emerald-200/60 dark:bg-emerald-500/10 dark:border-emerald-500/20",
  },
  cancelled: {
    label: "Cancelled",
    dot: "bg-red-500",
    badge:
      "bg-red-50 text-red-700 border-red-200/60 dark:bg-red-500/10 dark:border-red-500/20",
  },
  abandoned: {
    label: "Abandoned",
    dot: "bg-gray-400",
    badge:
      "bg-gray-50 text-gray-600 border-gray-200/60 dark:bg-gray-500/10 dark:border-gray-500/20",
  },
};

const ORDER_STATUSES = [
  "pending",
  "processing",
  "fulfilled",
  "cancelled",
  "abandoned",
];

function formatCurrency(value: string | number) {
  const numeric = typeof value === "string" ? parseFloat(value) : value;
  if (isNaN(numeric)) return "NGN 0.00";
  return `NGN ${numeric.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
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

const OrdersPage: React.FC = () => {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState("pending");
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 15; // Increased density means we can show more rows comfortably

  const [stats, setStats] = useState({
    totalOrders: 0,
    totalVolume: 0,
    customers: 0,
    fulfilled: 0,
    statusCounts: {} as Record<string, number>,
  });
  const [orders, setOrders] = useState<OrderListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [listLoading, setListLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const monthLabels = useMemo(() => formatTwelveMonths(), []);
  const [allForChart, setAllForChart] = useState<OrderListItem[]>([]);

  const fetchStats = useCallback(async () => {
    try {
      const data = await getOrderStatsAction();
      setStats(data);
    } catch (err: unknown) {
      console.error("stats error", err);
    }
  }, []);

  const fetchChartData = useCallback(async () => {
    try {
      const data = await getOrdersAction({ page: 1, pageSize: 200 });
      setAllForChart(data.results);
    } catch (err) {
      // Non-blocking
    }
  }, []);

  const fetchOrders = useCallback(async () => {
    setListLoading(true);
    setError(null);
    try {
      const data = await getOrdersAction({
        page,
        pageSize,
        search: searchTerm,
        status: activeTab,
      });
      setOrders(data.results);
      setTotal(data.count);
    } catch (err: unknown) {
      setError(
        (err instanceof Error ? err.message : null) || "Failed to load orders.",
      );
    } finally {
      setListLoading(false);
    }
  }, [page, searchTerm, activeTab]);

  useEffect(() => {
    fetchStats();
    fetchChartData();
  }, [fetchStats, fetchChartData]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  useEffect(() => {
    setPage(1);
  }, [activeTab, searchTerm]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const startItem = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const endItem = Math.min(page * pageSize, total);
  const monthlyCounts = useMemo(
    () => buildMonthlyData(allForChart, monthLabels),
    [allForChart, monthLabels],
  );
  const maxMonthly = Math.max(1, ...monthlyCounts);

  const statCards = [
    {
      icon: ShoppingBagIcon,
      label: "Total Orders",
      value: stats.totalOrders.toLocaleString(),
      iconColor: "text-blue-500",
      bg: "bg-blue-50 dark:bg-blue-500/10",
    },
    {
      icon: BanknoteIcon,
      label: "Total Volume",
      value: formatCurrency(stats.totalVolume),
      iconColor: "text-purple-500",
      bg: "bg-purple-50 dark:bg-purple-500/10",
    },
    {
      icon: UsersIcon,
      label: "Customers",
      value: stats.customers.toLocaleString(),
      iconColor: "text-orange-500",
      bg: "bg-orange-50 dark:bg-orange-500/10",
    },
    {
      icon: CheckCircle2Icon,
      label: "Fulfilled",
      value: stats.fulfilled.toLocaleString(),
      iconColor: "text-emerald-500",
      bg: "bg-emerald-50 dark:bg-emerald-500/10",
    },
  ];

  return (
    <div className="min-h-screen bg-[var(--color-bg-primary)] text-[var(--color-text-secondary)]">
      {/* Top Header */}
      <div className="sticky top-0 z-50">
      <header className="store-settings bg-[var(--color-bg-surface)] border-b border-[var(--color-border-default)] px-2 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-[var(--color-text-secondary)]">
            <Link href="/dashboard/order">
              <span className="font-medium text-[var(--color-brand-primary)] hover:text-[var(--color-brand-hover)] transition-colors">
                Dashboard
              </span>
            </Link>
            <span>›</span>
            <span>Orders</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[var(--color-brand-primary)]">⚡</span>
            {/* <span className="text-sm font-medium">Quick Actions</span> */}
            <ChevronDownIcon className="w-4 h-4" />
          </div>
        </div>
      </header>

      {/* Page Header (matches templates gallery) */}
      <header className="w-full border-b border-[var(--color-border-default)] bg-[var(--color-bg-primary)]">
        <div className="w-full max-w-[1400px] mx-auto px-3 sm:px-6 py-3">
          {/* Row 1: Centered Search */}
          <div className="flex items-center justify-center gap-3">
            <div className="w-full max-w-xl relative group">
              <FloatingLabelInput
                name="order-search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search orders"
                margin="w-full"
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] text-[10px] z-10 font-medium"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* Row 2: Status Pills */}
          <div className="flex justify-center mt-3">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 max-w-full">
              {ORDER_STATUSES.map((status) => (
                <button
                  key={status}
                  onClick={() => setActiveTab(status)}
                  className={`
                    px-3 py-1 rounded-full text-[10px] font-bold whitespace-nowrap border
                    ${
                      activeTab === status
                        ? "bg-[var(--color-brand-primary)] text-[var(--color-on-brand)] border-[var(--color-brand-primary)]"
                        : "bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)] border-[var(--color-border-default)] hover:border-[var(--color-brand-primary)]/50"
                    }
                  `}
                >
                  {STATUS_META[status].label}
                  <span
                    className={`ml-1.5 tabular-nums ${
                      activeTab === status ? "opacity-90" : "opacity-60"
                    }`}
                  >
                    {stats.statusCounts[status] || 0}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>
      </div>

      {/* Main Container */}
      <div className="px-2 pt-12 pb-24 space-y-6 mx-auto max-w-6xl">
        {/* Top Widgets Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
          {/* Stats Cards (3/4 width on desktop) */}
          <div className="lg:col-span-3 grid grid-cols-2 lg:grid-cols-4 gap-4">
            {statCards.map((stat, index) => {
              const Icon = stat.icon;
              return (
                <div
                  key={index}
                  className="p-4 bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] rounded-xl shadow-xs flex flex-col justify-between"
                >
                  <div className="flex justify-between items-center mb-3">
                    <div className="text-[11px] font-medium text-[var(--color-text-muted)] uppercase tracking-wider">
                      {stat.label}
                    </div>
                    <div
                      className={`w-7 h-7 rounded-md flex items-center justify-center ${stat.bg} ${stat.iconColor}`}
                    >
                      <Icon className="w-3.5 h-3.5" strokeWidth={2.5} />
                    </div>
                  </div>
                  <div className="text-xl font-semibold text-[var(--color-text-primary)] tabular-nums tracking-tight">
                    {stat.value}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Mini Chart (1/4 width on desktop) */}
          <div className="bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] rounded-xl p-4 shadow-sm flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-[13px] font-semibold text-[var(--color-text-primary)]">
                  Volume
                </h3>
                <p className="text-[11px] text-[var(--color-text-muted)] mt-0.5">
                  12 months
                </p>
              </div>
              <TrendingUpIcon className="w-3.5 h-3.5 text-[var(--color-text-muted)]" />
            </div>

            <div className="flex-1 flex items-end gap-1 h-16 border-b border-[var(--color-border-default)]/60 pb-1 relative group">
              {monthLabels.map((label, i) => {
                const count = monthlyCounts[i];
                const height = Math.round((count / maxMonthly) * 100);
                return (
                  <div
                    key={label}
                    className="flex-1 flex flex-col items-center justify-end h-full relative"
                  >
                    <div className="absolute -top-7 bg-[var(--color-text-primary)] text-[var(--color-bg-primary)] text-[10px] py-0.5 px-1.5 rounded font-medium opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-10 hidden sm:block shadow-sm">
                      {count}
                    </div>
                    <div
                      className={`w-full max-w-[12px] rounded-t-[2px] transition-all duration-300 ease-out ${
                        count > 0
                          ? "bg-[var(--color-brand-primary)] opacity-80 hover:opacity-100"
                          : "bg-[var(--color-border-default)]"
                      }`}
                      style={{ height: `${Math.max(height, 2)}%` }}
                    />
                  </div>
                );
              })}
            </div>
            <div className="flex justify-between mt-1.5">
              <span className="text-[9px] font-medium text-[var(--color-text-muted)] uppercase">
                {monthLabels[0]}
              </span>
              <span className="text-[9px] font-medium text-[var(--color-text-muted)] uppercase">
                {monthLabels[monthLabels.length - 1]}
              </span>
            </div>
          </div>
        </div>

        {/* Data Table Section */}
        <div className="bg-[var(--color-bg-surface)] border border-[var(--color-border-strong)] rounded-xl shadow-sm overflow-hidden flex flex-col">
          {/* Table Content */}
          <div className="min-h-[450px]">
            {listLoading ? (
              <div className="flex flex-col items-center justify-center h-[450px] text-[var(--color-text-muted)]">
                <Loader2Icon className="w-5 h-5 animate-spin text-[var(--color-brand-primary)] mb-3" />
                <span className="text-[13px]">Loading records...</span>
              </div>
            ) : error ? (
              <div className="flex items-center justify-center h-[450px]">
                <div className="bg-red-50 text-red-600 px-3 py-2 rounded-md text-[13px] border border-red-100">
                  {error}
                </div>
              </div>
            ) : orders.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-[450px] text-center px-4">
                <div className="w-12 h-12 bg-[var(--color-bg-secondary)] rounded-xl flex items-center justify-center mb-3 border border-[var(--color-border-default)]">
                  <ShoppingBagIcon className="w-5 h-5 text-[var(--color-text-muted)]" />
                </div>
                <h3 className="text-[14px] font-medium text-[var(--color-text-primary)] mb-1">
                  No {STATUS_META[activeTab].label.toLowerCase()} orders
                </h3>
                <p className="text-[13px] text-[var(--color-text-muted)] max-w-sm">
                  There are currently no records matching this status.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[768px] text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--color-border-default)]">
                      <th className="px-4 py-2.5 text-[10px] font-semibold text-[var(--color-text-muted)] uppercase tracking-wider bg-[var(--color-bg-secondary)]/30 w-24">
                        Order ID
                      </th>
                      <th className="px-4 py-2.5 text-[10px] font-semibold text-[var(--color-text-muted)] uppercase tracking-wider bg-[var(--color-bg-secondary)]/30">
                        Customer
                      </th>
                      <th className="px-4 py-2.5 text-[10px] font-semibold text-[var(--color-text-muted)] uppercase tracking-wider bg-[var(--color-bg-secondary)]/30">
                        Status
                      </th>
                      <th className="px-4 py-2.5 text-[10px] font-semibold text-[var(--color-text-muted)] uppercase tracking-wider bg-[var(--color-bg-secondary)]/30">
                        Items
                      </th>
                      <th className="px-4 py-2.5 text-[10px] font-semibold text-[var(--color-text-muted)] uppercase tracking-wider bg-[var(--color-bg-secondary)]/30 text-right">
                        Total
                      </th>
                      <th className="px-4 py-2.5 text-[10px] font-semibold text-[var(--color-text-muted)] uppercase tracking-wider bg-[var(--color-bg-secondary)]/30 w-32">
                        Date
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border-default)]">
                    {orders.map((order) => (
                      <tr
                        key={order.id}
                        role="link"
                        tabIndex={0}
                        aria-label={`View order ${order.reference || order.id}`}
                        onClick={() =>
                          router.push(`/dashboard/order/${order.id}`)
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            router.push(`/dashboard/order/${order.id}`);
                          }
                        }}
                        className="hover:bg-[var(--color-bg-secondary)] transition-colors cursor-pointer focus:outline-none focus-visible:bg-[var(--color-bg-secondary)]"
                      >
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className="text-[13px] font-medium text-[var(--color-text-primary)] tabular-nums">
                            {order.reference || order.id.slice(0, 8)}
                          </span>
                          {order.invoice && (
                            <a
                              href={`/api/orders/${encodeURIComponent(order.id)}/invoice/pdf`}
                              onClick={(e) => e.stopPropagation()}
                              className="mt-1 flex items-center gap-1 text-[11px] font-medium text-[var(--color-brand-primary)] hover:text-[var(--color-brand-hover)] transition-colors"
                              title="Download invoice PDF"
                            >
                              <FileTextIcon className="w-3 h-3" />
                              {order.invoice.number}
                            </a>
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="flex flex-col">
                            <span className="text-[13px] font-medium text-[var(--color-text-primary)]">
                              {order.customer?.name || "Guest Checkout"}
                            </span>
                            <span className="text-[11px] text-[var(--color-text-muted)] mt-0.5">
                              {order.customer?.phone || "No phone provided"}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[4px] text-[10px] font-medium border ${
                              STATUS_META[order.status]?.badge
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${STATUS_META[order.status]?.dot}`}
                            />
                            {STATUS_META[order.status]?.label || order.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-[13px] text-[var(--color-text-secondary)] tabular-nums">
                          {order.itemsCount}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-right">
                          <span className="text-[13px] font-medium text-[var(--color-text-primary)] tabular-nums">
                            {formatCurrency(order.total)}
                          </span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-[12px] text-[var(--color-text-secondary)] tabular-nums">
                          {new Date(order.createdAt).toLocaleDateString(
                            "en-US",
                            {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            },
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Compact Pagination */}
          {!listLoading && orders.length > 0 && (
            <div className="flex justify-between items-center px-4 py-2.5 border-t border-[var(--color-border-default)] bg-[var(--color-bg-surface)]">
              <span className="text-[12px] text-[var(--color-text-muted)]">
                Showing{" "}
                <span className="font-medium text-[var(--color-text-primary)]">
                  {startItem}
                </span>{" "}
                –{" "}
                <span className="font-medium text-[var(--color-text-primary)]">
                  {endItem}
                </span>{" "}
                of{" "}
                <span className="font-medium text-[var(--color-text-primary)]">
                  {total}
                </span>
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setPage((p) => Math.max(p - 1, 1))}
                  disabled={page <= 1}
                  className="px-2.5 py-1 border border-[var(--color-border-strong)] bg-white dark:bg-[var(--color-bg-secondary)] hover:bg-[var(--color-bg-secondary)] dark:hover:bg-[var(--color-border-default)] text-[var(--color-text-primary)] rounded-[4px] text-[12px] font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-sm"
                >
                  Prev
                </button>
                <button
                  onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
                  disabled={page >= totalPages}
                  className="px-2.5 py-1 border border-[var(--color-border-strong)] bg-white dark:bg-[var(--color-bg-secondary)] hover:bg-[var(--color-bg-secondary)] dark:hover:bg-[var(--color-border-default)] text-[var(--color-text-primary)] rounded-[4px] text-[12px] font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-sm"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

function formatTwelveMonths() {
  const labels: string[] = [];
  const now = new Date();
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    labels.push(d.toLocaleString("en-US", { month: "short", year: "2-digit" }));
  }
  return labels;
}

export default OrdersPage;
