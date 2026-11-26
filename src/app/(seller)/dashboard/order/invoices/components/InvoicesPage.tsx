"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ChevronRightIcon,
  DownloadIcon,
  FileTextIcon,
  SearchIcon,
  TruckIcon,
  UsersIcon,
  XIcon,
} from "@/src/components/icons";
import FloatingLabelInput from "@/src/components/FloatingLabelInput";
import PageLoader from "@/src/components/PageLoader";
import { getInvoicesAction } from "@/src/actions/invoice.actions";
import type { InvoiceListFilter } from "@/src/lib/invoices/invoice.service";
import type { InvoiceListItem } from "@/src/lib/invoices/types";
import {
  INVOICE_PAYMENT_LABELS,
  INVOICE_STATUS_LABELS,
} from "@/src/lib/invoices/status";
import {
  CatalogEmptyState,
  CatalogErrorState,
  CatalogPagination,
} from "../../../product/components/CatalogPrimitives";

const FILTERS = [
  { value: "all", label: "All" },
  { value: "paid", label: "Paid" },
  { value: "unpaid", label: "Unpaid" },
  { value: "cancelled", label: "Cancelled" },
  { value: "void", label: "Void" },
] as const;

const VALID_FILTER_VALUES = new Set<InvoiceListFilter>(
  FILTERS.map((f) => f.value),
);

function formatCurrency(value: number) {
  if (!Number.isFinite(value)) return "NGN 0.00";
  return `NGN ${value.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatInvoiceDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function getPaymentStatusMeta(status: string) {
  switch (status) {
    case "paid":
      return {
        dot: "bg-[var(--dash-success)]",
        badge:
          "bg-[var(--dash-success-soft)] text-[var(--dash-success)] border border-[var(--dash-success-border)]",
      };
    case "unpaid":
    case "partially_paid":
      return {
        dot: "bg-[var(--dash-warning)]",
        badge:
          "bg-[var(--dash-warning-soft)] text-[var(--dash-warning)] border border-[var(--dash-warning)]/20",
      };
    default:
      return {
        dot: "bg-[var(--dash-ink-muted)]",
        badge:
          "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-tertiary)] border border-[var(--dash-border)]",
      };
  }
}

function getLifecycleBadgeClass(status: string) {
  switch (status) {
    case "issued":
      return "bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] border border-[var(--dash-brand-border)]";
    case "cancelled":
      return "bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] border border-[var(--dash-danger)]/20";
    default:
      return "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-tertiary)] border border-[var(--dash-border)]";
  }
}

const InvoicesPage: React.FC = () => {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const filterParam = searchParams.get("filter") as InvoiceListFilter | null;
  const activeFilter: InvoiceListFilter =
    filterParam && VALID_FILTER_VALUES.has(filterParam) ? filterParam : "all";

  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [refreshTick, setRefreshTick] = useState(0);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);

  const [invoices, setInvoices] = useState<InvoiceListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const requestKey = `${page}|${itemsPerPage}|${searchTerm}|${activeFilter}|${refreshTick}`;
  const loading = loadedKey !== requestKey;

  const handleFilterChange = useCallback(
    (filter: InvoiceListFilter) => {
      const params = new URLSearchParams(searchParams.toString());
      if (filter === "all") {
        params.delete("filter");
      } else {
        params.set("filter", filter);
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
    const run = async () => {
      try {
        const data = await getInvoicesAction({
          page,
          pageSize: itemsPerPage,
          search: searchTerm,
          filter: activeFilter,
        });
        if (cancelled) return;
        if (data.success) {
          setInvoices(data.results);
          setTotal(data.count);
          setError(null);
        } else {
          setError(data.message || "Failed to load invoices.");
        }
      } catch (err: unknown) {
        if (cancelled) return;
        setError(
          (err instanceof Error ? err.message : null) ||
            "Failed to load invoices.",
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
  }, [page, itemsPerPage, searchTerm, activeFilter, requestKey]);

  const totalPages = Math.max(1, Math.ceil(total / itemsPerPage));

  const openInvoiceDetail = (invoiceId: string) => {
    router.push(`/dashboard/order/invoices/${invoiceId}`);
  };

  const renderEmptyState = () => {
    if (searchTerm) {
      return (
        <CatalogEmptyState
          icon={<FileTextIcon className="w-5 h-5" strokeWidth={1.6} />}
          title="No matching invoices"
          description={`No invoices matched "${searchTerm}". Try an invoice number, order reference, or customer name.`}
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

    if (activeFilter !== "all") {
      return (
        <CatalogEmptyState
          icon={<FileTextIcon className="w-5 h-5" strokeWidth={1.6} />}
          title={`No ${activeFilter} invoices`}
          description="There are currently no invoices matching this filter."
          action={
            <button
              type="button"
              onClick={() => handleFilterChange("all")}
              className="dash-btn-secondary shadow-none h-9 px-4"
            >
              View all invoices
            </button>
          }
        />
      );
    }

    return (
      <CatalogEmptyState
        icon={<FileTextIcon className="w-5 h-5" strokeWidth={1.6} />}
        title="No invoices yet"
        description="Invoices are generated automatically for every order placed on your store."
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
          <p className="dash-overline">Sales &amp; billing</p>
          <h1 className="dash-title mt-1">Invoices</h1>
          <p className="dash-body-sm mt-1">
            Review payment status, view invoice details, and download PDF
            receipts.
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
            href="/dashboard/order/customers"
            className="dash-btn-secondary shadow-none h-9 px-3.5 inline-flex items-center gap-1.5"
          >
            <UsersIcon className="w-3.5 h-3.5" strokeWidth={1.6} />
            <span>Customers</span>
          </Link>
        </div>
      </section>

      {/* Invoices Workbench Card */}
      <section className="dash-card shadow-none overflow-hidden">
        {/* Filter Tabs + Search Toolbar */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 px-3 sm:px-4 pt-2 pb-2.5 md:py-0 border-b border-[var(--dash-border)] bg-[var(--dash-surface)]">
          <div
            role="tablist"
            aria-label="Invoice filters"
            className="flex items-center gap-1 overflow-x-auto no-scrollbar -mx-1 px-1"
          >
            {FILTERS.map((filter) => {
              const isActive = activeFilter === filter.value;
              return (
                <button
                  key={filter.value}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => handleFilterChange(filter.value)}
                  className={`relative inline-flex items-center gap-2 px-3 py-3 text-[13px] font-medium tracking-[-0.01em] whitespace-nowrap border-b-2 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--dash-brand)] ${
                    isActive
                      ? "border-[var(--dash-brand)] text-[var(--dash-ink)]"
                      : "border-transparent text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                  }`}
                >
                  <span>{filter.label}</span>
                  {isActive && !loading && total > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full text-[11px] font-medium tabular-nums leading-none bg-[var(--dash-brand-soft)] text-[var(--dash-brand)]">
                      {total}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-72 lg:w-80 md:py-2 shrink-0">
            <FloatingLabelInput
              type="search"
              name="invoice-search"
              value={searchTerm}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Search invoices..."
              aria-label="Search by invoice number, order, or customer"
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

        {/* Invoices Content */}
        {loading ? (
          <PageLoader message="Loading invoices..." className="min-h-[360px]" />
        ) : error ? (
          <CatalogErrorState
            title="Could not load invoices"
            message={error}
            onRetry={retryFetch}
          />
        ) : invoices.length === 0 ? (
          renderEmptyState()
        ) : (
          <>
            {/* Mobile List */}
            <div className="md:hidden divide-y divide-[var(--dash-border)]">
              {invoices.map((invoice) => {
                const paymentMeta = getPaymentStatusMeta(invoice.paymentStatus);
                const lifecycleLabel =
                  INVOICE_STATUS_LABELS[invoice.status] || invoice.status;
                return (
                  <div
                    key={invoice.id}
                    className="flex items-center gap-2 px-3.5 py-3.5 hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150"
                  >
                    <div className="flex-1 min-w-0">
                      <button
                        type="button"
                        onClick={() => openInvoiceDetail(invoice.id)}
                        className="w-full text-left rounded-[10px] active:scale-[0.99] transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-[13.5px] font-medium tracking-[-0.01em] tabular-nums text-[var(--dash-ink)] truncate">
                              {invoice.number}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium shrink-0 ${paymentMeta.badge}`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${paymentMeta.dot}`}
                              />
                              {INVOICE_PAYMENT_LABELS[invoice.paymentStatus] ||
                                invoice.paymentStatus}
                            </span>
                          </div>
                          <span className="text-[13.5px] font-semibold tabular-nums text-[var(--dash-ink)] shrink-0">
                            {formatCurrency(invoice.total)}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 mt-1.5 text-[12px] text-[var(--dash-ink-tertiary)]">
                          <span className="text-[var(--dash-ink-secondary)] truncate">
                            {invoice.customer.name || "Guest checkout"}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums shrink-0">
                            Order{" "}
                            {invoice.order.reference ||
                              invoice.order.id.slice(0, 8)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums shrink-0">
                            {formatInvoiceDate(invoice.issueDate)}
                          </span>
                        </div>
                      </button>

                      <div className="mt-2 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ${getLifecycleBadgeClass(invoice.status)}`}
                          >
                            {lifecycleLabel}
                          </span>
                          {invoice.amountDue > 0 && (
                            <span className="text-[11.5px] tabular-nums text-[var(--dash-warning)] truncate">
                              {formatCurrency(invoice.amountDue)} due
                            </span>
                          )}
                        </div>

                        <a
                          href={`/api/orders/${encodeURIComponent(invoice.order.id)}/invoice/pdf`}
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--dash-brand)] hover:text-[var(--dash-brand-hover)] transition-colors shrink-0"
                        >
                          <DownloadIcon
                            className="w-3.5 h-3.5"
                            strokeWidth={1.6}
                          />
                          <span>PDF</span>
                        </a>
                      </div>
                    </div>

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
              <table className="w-full min-w-[780px] border-collapse">
                <thead>
                  <tr className="bg-[var(--dash-surface-subtle)] border-b border-[var(--dash-border)]">
                    <th className="py-3 px-4 text-left dash-overline">
                      Invoice
                    </th>
                    <th className="py-3 px-4 text-left dash-overline">
                      Customer
                    </th>
                    <th className="py-3 px-4 text-left dash-overline">
                      Status
                    </th>
                    <th className="py-3 px-4 text-right dash-overline">
                      Total
                    </th>
                    <th className="py-3 px-4 text-right dash-overline">Date</th>
                    <th className="py-3 px-4 text-right dash-overline">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--dash-border)]">
                  {invoices.map((invoice) => {
                    const paymentMeta = getPaymentStatusMeta(
                      invoice.paymentStatus,
                    );
                    const lifecycleLabel =
                      INVOICE_STATUS_LABELS[invoice.status] || invoice.status;
                    return (
                      <tr
                        key={invoice.id}
                        role="link"
                        tabIndex={0}
                        aria-label={`View invoice ${invoice.number}`}
                        onClick={() => openInvoiceDetail(invoice.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            openInvoiceDetail(invoice.id);
                          }
                        }}
                        className="group hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--dash-brand)]"
                      >
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <Link
                            href={`/dashboard/order/invoices/${invoice.id}`}
                            onClick={(e) => e.stopPropagation()}
                            className="text-[13.5px] font-medium tracking-[-0.01em] tabular-nums text-[var(--dash-ink)] group-hover:text-[var(--dash-brand)] transition-colors block"
                          >
                            {invoice.number}
                          </Link>
                          <span className="text-[12px] tabular-nums text-[var(--dash-ink-tertiary)] mt-0.5 block">
                            Order{" "}
                            {invoice.order.reference ||
                              invoice.order.id.slice(0, 8)}
                          </span>
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <div className="min-w-0">
                            <p className="text-[13.5px] font-medium tracking-[-0.01em] text-[var(--dash-ink)] truncate max-w-[220px]">
                              {invoice.customer.name || "Guest checkout"}
                            </p>
                            <p className="text-[12px] tabular-nums text-[var(--dash-ink-tertiary)] mt-0.5 truncate max-w-[220px]">
                              {invoice.customer.phone || "No phone provided"}
                            </p>
                          </div>
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-medium ${paymentMeta.badge}`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${paymentMeta.dot}`}
                              />
                              {INVOICE_PAYMENT_LABELS[invoice.paymentStatus] ||
                                invoice.paymentStatus}
                            </span>
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11.5px] font-medium ${getLifecycleBadgeClass(invoice.status)}`}
                            >
                              {lifecycleLabel}
                            </span>
                          </div>
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap text-right">
                          <span className="text-[13.5px] font-medium tabular-nums text-[var(--dash-ink)] block">
                            {formatCurrency(invoice.total)}
                          </span>
                          {invoice.amountDue > 0 && (
                            <span className="text-[11.5px] tabular-nums text-[var(--dash-warning)] mt-0.5 block">
                              {formatCurrency(invoice.amountDue)} due
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap text-right">
                          <span className="text-[12.5px] tabular-nums text-[var(--dash-ink-tertiary)]">
                            {formatInvoiceDate(invoice.issueDate)}
                          </span>
                        </td>

                        <td
                          className="px-4 py-3.5 whitespace-nowrap text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <a
                            href={`/api/orders/${encodeURIComponent(invoice.order.id)}/invoice/pdf`}
                            className="dash-btn-secondary shadow-none h-8 px-3 text-[12px] inline-flex items-center gap-1.5"
                            title="Download PDF"
                          >
                            <DownloadIcon
                              className="w-3.5 h-3.5"
                              strokeWidth={1.6}
                            />
                            <span>PDF</span>
                          </a>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <CatalogPagination
              selectId="invoices-items-per-page"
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

export default InvoicesPage;
