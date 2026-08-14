"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  ChevronDownIcon,
  DownloadIcon,
  FileTextIcon,
  Loader2Icon,
} from "@/src/components/icons";
import { useRouter } from "next/navigation";
import Link from "next/link";
import FloatingLabelInput from "@/src/components/FloatingLabelInput";
import { getInvoicesAction } from "@/src/actions/invoice.actions";
import type { InvoiceListItem } from "@/src/lib/invoices/types";
import { INVOICE_PAYMENT_LABELS } from "@/src/lib/invoices/status";

const FILTERS = [
  { value: "all", label: "All" },
  { value: "paid", label: "Paid" },
  { value: "unpaid", label: "Unpaid" },
  { value: "cancelled", label: "Cancelled" },
  { value: "void", label: "Void" },
] as const;

function formatCurrency(value: number) {
  if (!Number.isFinite(value)) return "NGN 0.00";
  return `NGN ${value.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function paymentBadge(status: string) {
  switch (status) {
    case "paid":
      return "bg-emerald-50 text-emerald-700 border-emerald-200/60 dark:bg-emerald-500/10 dark:border-emerald-500/20";
    case "unpaid":
      return "bg-amber-50 text-amber-700 border-amber-200/60 dark:bg-amber-500/10 dark:border-amber-500/20";
    default:
      return "bg-gray-50 text-gray-600 border-gray-200/60 dark:bg-gray-500/10 dark:border-gray-500/20";
  }
}

function statusBadge(status: string) {
  switch (status) {
    case "issued":
      return "bg-blue-50 text-blue-700 border-blue-200/60 dark:bg-blue-500/10 dark:border-blue-500/20";
    case "cancelled":
      return "bg-red-50 text-red-700 border-red-200/60 dark:bg-red-500/10 dark:border-red-500/20";
    case "void":
      return "bg-gray-50 text-gray-600 border-gray-200/60 dark:bg-gray-500/10 dark:border-gray-500/20";
    default:
      return "bg-gray-50 text-gray-600 border-gray-200/60 dark:bg-gray-500/10 dark:border-gray-500/20";
  }
}

const InvoicesPage: React.FC = () => {
  const router = useRouter();
  const [activeFilter, setActiveFilter] = useState<(typeof FILTERS)[number]["value"]>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const [invoices, setInvoices] = useState<InvoiceListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchInvoices = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getInvoicesAction({
        page,
        pageSize,
        search: searchTerm,
        filter: activeFilter,
      });
      if (data.success) {
        setInvoices(data.results);
        setTotal(data.count);
      } else {
        setError(data.message || "Failed to load invoices.");
      }
    } catch (err: unknown) {
      setError(
        (err instanceof Error ? err.message : null) || "Failed to load invoices.",
      );
    } finally {
      setLoading(false);
    }
  }, [page, searchTerm, activeFilter]);

  useEffect(() => {
    fetchInvoices();
  }, [fetchInvoices]);

  useEffect(() => {
    setPage(1);
  }, [activeFilter, searchTerm]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const startItem = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const endItem = Math.min(page * pageSize, total);

  return (
    <div className="min-h-screen bg-[var(--color-bg-primary)] text-[var(--color-text-secondary)]">
      {/* Top Header */}
      <header className="store-settings bg-[var(--color-bg-surface)] border-b border-[var(--color-border-default)] px-2 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-[var(--color-text-secondary)]">
            <Link href="/dashboard/order">
              <span className="font-medium text-[var(--color-brand-primary)] hover:text-[var(--color-brand-hover)] transition-colors">
                Orders
              </span>
            </Link>
            <span>›</span>
            <span>Invoices</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[var(--color-brand-primary)]">⚡</span>
            <ChevronDownIcon className="w-4 h-4" />
          </div>
        </div>
      </header>

      {/* Page Header */}
      <header className="w-full border-b border-[var(--color-border-default)] bg-[var(--color-bg-primary)]">
        <div className="w-full max-w-[1400px] mx-auto px-3 sm:px-6 py-3">
          <div className="flex items-center justify-center gap-3">
            <div className="w-full max-w-xl relative group">
              <FloatingLabelInput
                name="invoice-search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by invoice number, order, or customer"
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

          {/* Filter Pills */}
          <div className="flex justify-center mt-3">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 max-w-full">
              {FILTERS.map((filter) => (
                <button
                  key={filter.value}
                  onClick={() => setActiveFilter(filter.value)}
                  className={`
                    px-3 py-1 rounded-full text-[10px] font-bold whitespace-nowrap border
                    ${
                      activeFilter === filter.value
                        ? "bg-[var(--color-brand-primary)] text-[var(--color-on-brand)] border-[var(--color-brand-primary)]"
                        : "bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)] border-[var(--color-border-default)] hover:border-[var(--color-brand-primary)]/50"
                    }
                  `}
                >
                  {filter.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <div className="px-2 pt-8 pb-24 space-y-6 mx-auto max-w-6xl">
        <div className="bg-[var(--color-bg-surface)] border border-[var(--color-border-strong)] rounded-xl shadow-sm overflow-hidden flex flex-col">
          <div className="min-h-[450px]">
            {loading ? (
              <div className="flex flex-col items-center justify-center h-[450px] text-[var(--color-text-muted)]">
                <Loader2Icon className="w-5 h-5 animate-spin text-[var(--color-brand-primary)] mb-3" />
                <span className="text-[13px]">Loading invoices...</span>
              </div>
            ) : error ? (
              <div className="flex items-center justify-center h-[450px]">
                <div className="bg-red-50 text-red-600 px-3 py-2 rounded-md text-[13px] border border-red-100">
                  {error}
                </div>
              </div>
            ) : invoices.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-[450px] text-center px-4">
                <div className="w-12 h-12 bg-[var(--color-bg-secondary)] rounded-xl flex items-center justify-center mb-3 border border-[var(--color-border-default)]">
                  <FileTextIcon className="w-5 h-5 text-[var(--color-text-muted)]" />
                </div>
                <h3 className="text-[14px] font-medium text-[var(--color-text-primary)] mb-1">
                  No invoices found
                </h3>
                <p className="text-[13px] text-[var(--color-text-muted)] max-w-sm">
                  Invoices are generated automatically for every order placed
                  on your store.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[860px] text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--color-border-default)]">
                      <th className="px-4 py-2.5 text-[10px] font-semibold text-[var(--color-text-muted)] uppercase tracking-wider bg-[var(--color-bg-secondary)]/30">
                        Invoice
                      </th>
                      <th className="px-4 py-2.5 text-[10px] font-semibold text-[var(--color-text-muted)] uppercase tracking-wider bg-[var(--color-bg-secondary)]/30">
                        Customer
                      </th>
                      <th className="px-4 py-2.5 text-[10px] font-semibold text-[var(--color-text-muted)] uppercase tracking-wider bg-[var(--color-bg-secondary)]/30">
                        Payment
                      </th>
                      <th className="px-4 py-2.5 text-[10px] font-semibold text-[var(--color-text-muted)] uppercase tracking-wider bg-[var(--color-bg-secondary)]/30 text-right">
                        Total
                      </th>
                      <th className="px-4 py-2.5 text-[10px] font-semibold text-[var(--color-text-muted)] uppercase tracking-wider bg-[var(--color-bg-secondary)]/30 w-32">
                        Date
                      </th>
                      <th className="px-4 py-2.5 text-[10px] font-semibold text-[var(--color-text-muted)] uppercase tracking-wider bg-[var(--color-bg-secondary)]/30 w-24 text-right">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border-default)]">
                    {invoices.map((invoice) => (
                      <tr
                        key={invoice.id}
                        role="link"
                        tabIndex={0}
                        aria-label={`View invoice ${invoice.number}`}
                        onClick={() =>
                          router.push(
                            `/dashboard/order/invoices/${invoice.id}`,
                          )
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            router.push(
                              `/dashboard/order/invoices/${invoice.id}`,
                            );
                          }
                        }}
                        className="hover:bg-[var(--color-bg-secondary)] transition-colors cursor-pointer focus:outline-none focus-visible:bg-[var(--color-bg-secondary)]"
                      >
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="flex flex-col">
                            <span className="text-[13px] font-semibold text-[var(--color-text-primary)] tabular-nums">
                              {invoice.number}
                            </span>
                            <span className="text-[11px] text-[var(--color-text-muted)] mt-0.5">
                              Order{" "}
                              {invoice.order.reference ||
                                invoice.order.id.slice(0, 8)}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="flex flex-col">
                            <span className="text-[13px] font-medium text-[var(--color-text-primary)]">
                              {invoice.customer.name || "Guest Checkout"}
                            </span>
                            <span className="text-[11px] text-[var(--color-text-muted)] mt-0.5">
                              {invoice.customer.phone || "No phone provided"}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="flex flex-col gap-1">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[4px] text-[10px] font-medium border w-fit ${
                                paymentBadge(invoice.paymentStatus)
                              }`}
                            >
                              {INVOICE_PAYMENT_LABELS[invoice.paymentStatus]}
                            </span>
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-[4px] text-[10px] font-medium border w-fit ${
                                statusBadge(invoice.status)
                              }`}
                            >
                              {invoice.status === "issued"
                                ? "Issued"
                                : invoice.status === "cancelled"
                                  ? "Cancelled"
                                  : invoice.status === "void"
                                    ? "Void"
                                    : "Draft"}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-right">
                          <span className="text-[13px] font-medium text-[var(--color-text-primary)] tabular-nums">
                            {formatCurrency(invoice.total)}
                          </span>
                          {invoice.amountDue > 0 && (
                            <span className="block text-[11px] text-amber-600 mt-0.5 tabular-nums">
                              {formatCurrency(invoice.amountDue)} due
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-[12px] text-[var(--color-text-secondary)] tabular-nums">
                          {new Date(invoice.issueDate).toLocaleDateString(
                            "en-US",
                            {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            },
                          )}
                        </td>
                        <td
                          className="px-4 py-3 whitespace-nowrap text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <a
                            href={`/api/orders/${encodeURIComponent(invoice.order.id)}/invoice/pdf`}
                            className="inline-flex items-center gap-1.5 h-8 px-2.5 text-[12px] font-medium text-[var(--color-brand-primary)] border border-[var(--color-border-strong)] rounded-lg hover:bg-[var(--color-brand-primary)]/5 transition-colors"
                            title="Download PDF"
                          >
                            <DownloadIcon className="w-3.5 h-3.5" />
                            PDF
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Compact Pagination */}
          {!loading && invoices.length > 0 && (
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

export default InvoicesPage;
