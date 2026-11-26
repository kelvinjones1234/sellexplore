"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ChevronRightIcon,
  FileTextIcon,
  MapPinIcon,
  SearchIcon,
  ShoppingCartIcon,
  TruckIcon,
  XIcon,
} from "@/src/components/icons";
import FloatingLabelInput from "@/src/components/FloatingLabelInput";
import PageLoader from "@/src/components/PageLoader";
import { getOrdersAction } from "@/src/actions/order.actions";
import {
  CatalogEmptyState,
  CatalogErrorState,
  CatalogPagination,
} from "../../../product/components/CatalogPrimitives";
import { OrderListItem } from "../../types";
import CartDetailsModal from "./CartDetailsModal";

const STATUS_TABS = [
  { value: "all", label: "All" },
  { value: "abandoned", label: "Abandoned" },
  { value: "pending", label: "Pending" },
  { value: "processing", label: "Processing" },
  { value: "fulfilled", label: "Fulfilled" },
  { value: "cancelled", label: "Cancelled" },
] as const;

const VALID_STATUS_TABS = new Set<string>(STATUS_TABS.map((t) => t.value));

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

function formatCurrency(value: string | number) {
  const numeric = typeof value === "string" ? parseFloat(value) : value;
  if (isNaN(numeric)) return "NGN 0.00";
  return `NGN ${numeric.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatCartDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

const CartPage: React.FC = () => {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const statusParam = searchParams.get("status");
  const activeStatus =
    statusParam && VALID_STATUS_TABS.has(statusParam) ? statusParam : "all";

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [searchTerm, setSearchTerm] = useState("");
  const [refreshTick, setRefreshTick] = useState(0);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);

  const [orders, setOrders] = useState<OrderListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<OrderListItem | null>(
    null,
  );
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);

  const requestKey = `${currentPage}|${pageSize}|${searchTerm}|${activeStatus}|${refreshTick}`;
  const loading = loadedKey !== requestKey;

  const handleStatusChange = useCallback(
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
      setCurrentPage(1);
    },
    [pathname, router, searchParams],
  );

  const handleSearchChange = useCallback((value: string) => {
    setSearchTerm(value);
    setCurrentPage(1);
  }, []);

  const retryFetch = useCallback(() => {
    setRefreshTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        const data = await getOrdersAction({
          page: currentPage,
          pageSize,
          search: searchTerm,
          status: activeStatus === "all" ? undefined : activeStatus,
        });
        if (cancelled) return;
        setOrders(data.results);
        setTotal(data.count);
        setError(null);
      } catch (err: unknown) {
        if (cancelled) return;
        setError(
          (err instanceof Error ? err.message : null) ||
            "Failed to load carts.",
        );
      } finally {
        if (!cancelled) {
          setLoadedKey(requestKey);
        }
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [currentPage, pageSize, searchTerm, activeStatus, requestKey]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const openDetails = (order: OrderListItem) => {
    setSelectedOrder(order);
    setIsDetailsModalOpen(true);
  };

  const renderEmptyState = () => {
    if (searchTerm) {
      return (
        <CatalogEmptyState
          icon={<ShoppingCartIcon className="w-5 h-5" strokeWidth={1.6} />}
          title="No matching carts"
          description={`No carts matched "${searchTerm}". Try another order ID or customer name.`}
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

    if (activeStatus !== "all") {
      return (
        <CatalogEmptyState
          icon={<ShoppingCartIcon className="w-5 h-5" strokeWidth={1.6} />}
          title={`No ${STATUS_META[activeStatus]?.label.toLowerCase() || activeStatus} carts`}
          description="There are currently no carts with this status."
          action={
            <button
              type="button"
              onClick={() => handleStatusChange("all")}
              className="dash-btn-secondary shadow-none h-9 px-4"
            >
              View all carts
            </button>
          }
        />
      );
    }

    return (
      <CatalogEmptyState
        icon={<ShoppingCartIcon className="w-5 h-5" strokeWidth={1.6} />}
        title="No carts yet"
        description="Customer checkouts and abandoned carts will appear here once activity starts."
        action={
          <Link
            href="/dashboard/order"
            className="dash-btn-secondary shadow-none h-9 px-4 inline-flex items-center"
          >
            View orders
          </Link>
        }
      />
    );
  };

  return (
    <div className="mx-auto w-full max-w-[1160px] px-3 sm:px-6 lg:px-8 py-5 md:py-8 space-y-5">
      {/* Page Header */}
      <section className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3.5">
        <div className="min-w-0">
          <p className="dash-overline">Sales &amp; checkout</p>
          <h1 className="dash-title mt-1">Carts</h1>
          <p className="dash-body-sm mt-1">
            Inspect customer checkouts, abandoned carts, and delivery locations.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/dashboard/order"
            className="dash-btn-secondary shadow-none h-9 px-3.5 inline-flex items-center gap-1.5"
          >
            <TruckIcon className="w-3.5 h-3.5" strokeWidth={1.6} />
            <span>Orders</span>
          </Link>
          <Link
            href="/dashboard/order/invoices"
            className="dash-btn-secondary shadow-none h-9 px-3.5 inline-flex items-center gap-1.5"
          >
            <FileTextIcon className="w-3.5 h-3.5" strokeWidth={1.6} />
            <span>Invoices</span>
          </Link>
        </div>
      </section>

      {/* Carts Workbench Card */}
      <section className="dash-card shadow-none overflow-hidden">
        {/* Status Tabs + Search Toolbar */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 px-3 sm:px-4 pt-2 pb-2.5 md:py-0 border-b border-[var(--dash-border)] bg-[var(--dash-surface)]">
          <div
            role="tablist"
            aria-label="Cart statuses"
            className="flex items-center gap-1 overflow-x-auto no-scrollbar -mx-1 px-1"
          >
            {STATUS_TABS.map((tab) => {
              const isActive = activeStatus === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => handleStatusChange(tab.value)}
                  className={`relative inline-flex items-center gap-2 px-3 py-3 text-[13px] font-medium tracking-[-0.01em] whitespace-nowrap border-b-2 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--dash-brand)] ${
                    isActive
                      ? "border-[var(--dash-brand)] text-[var(--dash-ink)]"
                      : "border-transparent text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                  }`}
                >
                  <span>{tab.label}</span>
                  {isActive && !loading && total > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full text-[11px] font-medium tabular-nums leading-none bg-[var(--dash-brand-soft)] text-[var(--dash-brand)]">
                      {total}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-64 lg:w-72 md:py-2 shrink-0">
            <FloatingLabelInput
              type="search"
              name="cart-search"
              value={searchTerm}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Search carts..."
              aria-label="Search carts"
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

        {/* Carts Content */}
        {loading ? (
          <PageLoader message="Loading carts..." className="min-h-[360px]" />
        ) : error ? (
          <CatalogErrorState
            title="Could not load carts"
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
                const customerName = order.customer?.name || "Guest checkout";
                return (
                  <button
                    key={order.id}
                    type="button"
                    onClick={() => openDetails(order)}
                    className="w-full flex items-center gap-3 px-3.5 py-3.5 text-left hover:bg-[var(--dash-surface-subtle)] active:scale-[0.99] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--dash-brand)]"
                  >
                    <div className="w-10 h-10 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] flex items-center justify-center text-[13px] font-semibold text-[var(--dash-ink-secondary)] shrink-0">
                      {customerName.charAt(0).toUpperCase()}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-[13.5px] font-medium tracking-[-0.01em] text-[var(--dash-ink)] truncate">
                            {customerName}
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

                      <div className="flex items-center gap-2 mt-1 text-[12px] text-[var(--dash-ink-tertiary)]">
                        <span className="tabular-nums shrink-0">
                          {order.itemsCount}{" "}
                          {order.itemsCount === 1 ? "item" : "items"}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">
                          {order.deliveryArea?.location || "No location"}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums shrink-0">
                          {formatCartDate(order.createdAt)}
                        </span>
                      </div>
                    </div>

                    <ChevronRightIcon
                      className="w-4 h-4 text-[var(--dash-ink-muted)] shrink-0"
                      strokeWidth={1.6}
                    />
                  </button>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse">
                <thead>
                  <tr className="bg-[var(--dash-surface-subtle)] border-b border-[var(--dash-border)]">
                    <th className="py-3 px-4 text-left dash-overline">
                      Customer
                    </th>
                    <th className="py-3 px-4 text-left dash-overline">Items</th>
                    <th className="py-3 px-4 text-left dash-overline">
                      Location
                    </th>
                    <th className="py-3 px-4 text-right dash-overline">
                      Total
                    </th>
                    <th className="py-3 px-4 text-left dash-overline">
                      Status
                    </th>
                    <th className="py-3 px-4 text-right dash-overline">Date</th>
                    <th className="w-10 py-3 pr-4" aria-hidden="true" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--dash-border)]">
                  {orders.map((order) => {
                    const statusInfo = STATUS_META[order.status];
                    const customerName =
                      order.customer?.name || "Guest checkout";
                    return (
                      <tr
                        key={order.id}
                        role="button"
                        tabIndex={0}
                        aria-label={`Inspect cart for ${customerName}`}
                        onClick={() => openDetails(order)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            openDetails(order);
                          }
                        }}
                        className="group hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--dash-brand)]"
                      >
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-9 h-9 rounded-[8px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] flex items-center justify-center text-[12.5px] font-semibold text-[var(--dash-ink-secondary)] shrink-0">
                              {customerName.charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <p className="text-[13.5px] font-medium tracking-[-0.01em] text-[var(--dash-ink)] group-hover:text-[var(--dash-brand)] transition-colors truncate max-w-[200px]">
                                {customerName}
                              </p>
                              <p className="text-[12px] tabular-nums text-[var(--dash-ink-tertiary)] mt-0.5 truncate max-w-[200px]">
                                {order.customer?.phone || "No phone provided"}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span className="text-[13.5px] font-medium tabular-nums text-[var(--dash-ink-secondary)]">
                            {order.itemsCount}{" "}
                            {order.itemsCount === 1 ? "item" : "items"}
                          </span>
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5 text-[13px] text-[var(--dash-ink-secondary)]">
                            <MapPinIcon
                              className="w-3.5 h-3.5 text-[var(--dash-ink-tertiary)] shrink-0"
                              strokeWidth={1.6}
                            />
                            <span className="truncate max-w-[180px]">
                              {order.deliveryArea?.location || "Not specified"}
                            </span>
                          </div>
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap text-right">
                          <span className="text-[13.5px] font-medium tabular-nums text-[var(--dash-ink)]">
                            {formatCurrency(order.total)}
                          </span>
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

                        <td className="px-4 py-3.5 whitespace-nowrap text-right">
                          <span className="text-[12.5px] tabular-nums text-[var(--dash-ink-tertiary)]">
                            {formatCartDate(order.createdAt)}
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
              selectId="carts-items-per-page"
              page={currentPage}
              totalPages={totalPages}
              totalItems={total}
              itemsPerPage={pageSize}
              pageSizeOptions={[10, 20, 50]}
              onPageChange={setCurrentPage}
              onItemsPerPageChange={(newSize) => {
                setPageSize(newSize);
                setCurrentPage(1);
              }}
            />
          </>
        )}
      </section>

      <CartDetailsModal
        key={selectedOrder?.id ?? "none"}
        isOpen={isDetailsModalOpen}
        onClose={() => setIsDetailsModalOpen(false)}
        cart={selectedOrder}
      />
    </div>
  );
};

export default CartPage;
