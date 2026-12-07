"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircleIcon,
  CheckCircle2Icon,
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  InfoIcon,
  MailIcon,
  MapPinIcon,
  MessageCircleIcon,
  PhoneIcon,
  RefreshCwIcon,
} from "@/src/components/icons";
import DashboardPageHeader from "@/src/app/(seller)/components/dashboard-page-header";
import PageLoader from "@/src/components/page-loader";
import {
  getInvoiceDetailAction,
  resendInvoiceEmailAction,
} from "@/src/actions/invoice.actions";
import { useToast } from "@/src/context/toast-context";
import {
  INVOICE_PAYMENT_LABELS,
  INVOICE_STATUS_LABELS,
  type InvoicePaymentStatus,
  type InvoiceStatus,
} from "@/src/lib/invoices/status";
import type { InvoiceData } from "@/src/lib/invoices/invoice.types";
import { buildWhatsAppShareUrl } from "@/src/lib/whatsapp";

interface InvoiceDetailPageProps {
  invoiceId: string;
  initialInvoice?: InvoiceData | null;
  initialError?: string | null;
}

type CopyKey = "link" | "email" | "address" | "phone" | "reference";

const PAYMENT_BADGE_MAP: Record<InvoicePaymentStatus, string> = {
  paid: "bg-[#16794f] text-white",
  partially_paid: "bg-[#b45309] text-white",
  unpaid: "bg-[#c83232] text-white",
  refunded: "bg-[#332f2d] text-white",
  partially_refunded: "bg-[#332f2d] text-white",
};

const INVOICE_STATUS_BADGE_MAP: Record<InvoiceStatus, string> = {
  issued: "bg-[#0f0e0d] text-white",
  draft: "bg-[#6e6a68] text-white",
  cancelled: "bg-[#c83232] text-white",
  void: "bg-[#332f2d] text-white",
};

function formatCurrency(value: number, currency = "NGN"): string {
  const code = (currency || "NGN").trim().toUpperCase() || "NGN";
  if (!Number.isFinite(value)) {
    return code === "NGN" ? "₦0" : `${code} 0`;
  }

  const fractionDigits = Number.isInteger(value) ? 0 : 2;
  if (code === "NGN") {
    return `₦${value.toLocaleString("en-NG", {
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: 2,
    })}`;
  }

  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: code,
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: 2,
  }).format(value);
}

function formatLagosDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-NG", {
    timeZone: "Africa/Lagos",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

function formatPaymentProviderLabel(provider: string | null | undefined): string {
  const normalized = (provider ?? "").trim().toLowerCase();
  if (!normalized) return "Not specified";
  if (normalized === "paystack") return "Paystack";
  if (normalized === "bachs") return "Bachs";
  if (normalized === "cash_on_delivery" || normalized === "pod") {
    return "Pay on Delivery";
  }
  return (
    normalized.charAt(0).toUpperCase() + normalized.slice(1).replace(/_/g, " ")
  );
}

function getInitials(name: string | null | undefined): string {
  const clean = (name ?? "").trim();
  if (!clean) return "GU";
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const InvoiceDetailPage: React.FC<InvoiceDetailPageProps> = ({
  invoiceId,
  initialInvoice,
  initialError,
}) => {
  const { showToast } = useToast();
  const hasServerPayload =
    initialInvoice !== undefined || initialError !== undefined;

  const [invoice, setInvoice] = useState<InvoiceData | null>(
    initialInvoice ?? null,
  );
  const [loading, setLoading] = useState(!hasServerPayload);
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [sending, setSending] = useState(false);
  const [copiedKey, setCopiedKey] = useState<CopyKey | null>(null);
  const [logoFailed, setLogoFailed] = useState(false);

  const fetchInvoice = useCallback(async () => {
    if (!invoiceId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await getInvoiceDetailAction(invoiceId);
      if (data.success) {
        setInvoice(data.invoice);
      } else {
        setError(data.message || "Failed to load invoice.");
      }
    } catch (err: unknown) {
      setError(
        (err instanceof Error ? err.message : null) || "Failed to load invoice.",
      );
    } finally {
      setLoading(false);
    }
  }, [invoiceId]);

  useEffect(() => {
    if (hasServerPayload || !invoiceId) return;
    let cancelled = false;
    (async () => {
      try {
        const data = await getInvoiceDetailAction(invoiceId);
        if (cancelled) return;
        if (data.success) {
          setInvoice(data.invoice);
          setError(null);
        } else {
          setError(data.message || "Failed to load invoice.");
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setError(
            (err instanceof Error ? err.message : null) ||
              "Failed to load invoice.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [hasServerPayload, invoiceId]);

  const copyToClipboard = useCallback(
    async (text: string, label: string, key: CopyKey) => {
      try {
        await navigator.clipboard.writeText(text);
        setCopiedKey(key);
        showToast(`${label} copied`, text, "success");
        window.setTimeout(() => {
          setCopiedKey((prev) => (prev === key ? null : prev));
        }, 2000);
      } catch {
        showToast(
          "Copy failed",
          `Could not copy ${label.toLowerCase()}`,
          "error",
        );
      }
    },
    [showToast],
  );

  const handleResend = useCallback(async () => {
    if (!invoiceId) return;
    setSending(true);
    try {
      const result = await resendInvoiceEmailAction(invoiceId);
      if (result.success) {
        showToast(
          result.delivered ? "Invoice email sent" : "Email not delivered",
          result.message,
          result.delivered ? "success" : "error",
        );
        if (result.delivered) {
          await fetchInvoice();
        }
      } else {
        showToast("Failed to send email", result.message, "error");
      }
    } catch (err: unknown) {
      showToast(
        "Failed to send email",
        (err instanceof Error ? err.message : null) || "Please try again.",
        "error",
      );
    } finally {
      setSending(false);
    }
  }, [fetchInvoice, invoiceId, showToast]);

  if (loading) {
    return <PageLoader message="Loading invoice..." />;
  }

  if (error || !invoice) {
    return (
      <div className="max-w-[1200px] mx-auto px-3 sm:px-6 py-8 md:py-14">
        <div className="rounded-[20px] bg-[#ffffff] border border-[#ebebeb] p-6 sm:p-8 max-w-md mx-auto text-center space-y-4">
          <div className="w-11 h-11 rounded-full bg-[#c83232] text-white flex items-center justify-center mx-auto">
            <AlertCircleIcon className="w-5 h-5" strokeWidth={1.75} />
          </div>
          <div className="space-y-1">
            <h1 className="dash-section-title">Invoice not found</h1>
            <p className="dash-body-sm">
              {error || "This invoice doesn't exist or may have been removed."}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => void fetchInvoice()}
              className="dash-btn-secondary w-full sm:w-auto min-h-[44px] sm:min-h-[38px] px-4 inline-flex items-center justify-center gap-1.5"
            >
              <RefreshCwIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Try again</span>
            </button>
            <Link
              href="/dashboard/order/invoices"
              className="dash-btn-primary shadow-none w-full sm:w-auto min-h-[44px] sm:min-h-[38px] px-5 inline-flex items-center justify-center"
            >
              Back to invoices
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const currency = invoice.currency || "NGN";
  const orderRef = invoice.order.reference || invoice.order.id.slice(0, 8);
  const invoicePdfPath = `/api/invoices/${encodeURIComponent(invoice.id)}/pdf`;
  const invoiceShareUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}${invoicePdfPath}`
      : invoicePdfPath;

  const totalUnits = invoice.items.reduce((sum, item) => sum + item.quantity, 0);
  const dueLabel =
    invoice.amountDue <= 0
      ? "Paid in full"
      : `${formatCurrency(invoice.amountDue, currency)} due`;

  const heroAmount =
    invoice.amountDue > 0 ? invoice.amountDue : invoice.total;
  const heroOverline =
    invoice.amountDue > 0 ? "Amount Due" : "Invoice Total";

  const paymentBadge =
    PAYMENT_BADGE_MAP[invoice.paymentStatus] ?? "bg-[#c83232] text-white";
  const statusBadge =
    INVOICE_STATUS_BADGE_MAP[invoice.status] ?? "bg-[#0f0e0d] text-white";

  const customerWhatsAppHref = invoice.customer.phone
    ? buildWhatsAppShareUrl(
        invoice.customer.phone,
        `Hello ${invoice.customer.name || "there"}, here is your invoice ${invoice.number} for order #${orderRef} from ${invoice.store.name} (${formatCurrency(invoice.total, currency)}).`,
      )
    : null;

  const storeMetaLines = [
    invoice.store.address,
    invoice.store.location,
    invoice.store.email,
    invoice.store.phone,
  ].filter((v): v is string => Boolean(v && v.trim()));

  return (
    <div className="max-w-[1200px] mx-auto px-3 sm:px-6 py-4 md:py-7 pb-[calc(2rem+env(safe-area-inset-bottom))] space-y-4 md:space-y-5 min-w-0">
      {/* Header */}
      <DashboardPageHeader
        title={invoice.number}
        backHref="/dashboard/order/invoices"
        backLabel="Back to invoices"
        stackActionsOnMobile
        actions={
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 flex-nowrap">
            <button
              type="button"
              onClick={() =>
                void copyToClipboard(invoiceShareUrl, "Invoice link", "link")
              }
              className="dash-btn-secondary h-7 sm:h-8 px-2.5 sm:px-3 text-[11px] sm:text-[12.5px] inline-flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap"
            >
              {copiedKey === "link" ? (
                <CheckIcon
                  className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#16794f] shrink-0"
                  strokeWidth={2}
                />
              ) : (
                <CopyIcon
                  className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0"
                  strokeWidth={1.75}
                />
              )}
              <span>{copiedKey === "link" ? "Copied" : "Copy link"}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleResend()}
              disabled={sending}
              className="dash-btn-secondary h-7 sm:h-8 px-2.5 sm:px-3 text-[11px] sm:text-[12.5px] inline-flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap disabled:opacity-50"
            >
              <MailIcon
                className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0"
                strokeWidth={1.75}
              />
              <span>{sending ? "Sending..." : "Resend email"}</span>
            </button>

            <a
              href={invoicePdfPath}
              className="dash-btn-primary shadow-none h-7 sm:h-8 px-2.5 sm:px-3 text-[11px] sm:text-[12.5px] inline-flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap"
            >
              <DownloadIcon
                className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0"
                strokeWidth={1.75}
              />
              <span>Download PDF</span>
            </a>
          </div>
        }
      />

      {/* Hero Invoice Summary Strip */}
      <section
        aria-label="Invoice summary"
        className="rounded-[20px] bg-[#ffffff] border border-[#ebebeb] overflow-hidden min-w-0"
      >
        <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <p className="dash-overline">{heroOverline}</p>
            <p className="text-[28px] sm:text-[32px] font-semibold tracking-[-0.035em] leading-[1.1] text-[#0f0e0d] tabular-nums">
              {formatCurrency(heroAmount, currency)}
            </p>
            <p className="text-[12.5px] text-[#6e6a68] tabular-nums">
              {invoice.items.length}{" "}
              {invoice.items.length === 1 ? "item" : "items"} · {totalUnits}{" "}
              {totalUnits === 1 ? "unit" : "units"} · {dueLabel}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <span
              className={`inline-flex items-center px-3 py-1 rounded-full text-[12px] font-medium ${paymentBadge}`}
            >
              {INVOICE_PAYMENT_LABELS[invoice.paymentStatus]}
            </span>
            <span
              className={`inline-flex items-center px-3 py-1 rounded-full text-[12px] font-medium ${statusBadge}`}
            >
              {INVOICE_STATUS_LABELS[invoice.status]}
            </span>
          </div>
        </div>

        <div className="px-4 sm:px-5 py-3 bg-[#f8f9fa] border-t border-[#ebebeb] flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
          <div className="flex items-center gap-1.5 text-[#6e6a68]">
            <span>Order</span>
            <Link
              href={`/dashboard/order/${encodeURIComponent(invoice.order.id)}`}
              className="font-medium text-[#BC5633] hover:text-[#A34828] hover:underline tabular-nums"
            >
              #{orderRef}
            </Link>
          </div>

          {invoice.emailSentAt ? (
            <span className="inline-flex items-center gap-1.5 text-[#16794f] font-medium tabular-nums">
              <CheckCircle2Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
              <span>Emailed {formatLagosDateTime(invoice.emailSentAt)}</span>
            </span>
          ) : (
            <span className="text-[#6e6a68]">Not emailed yet</span>
          )}
        </div>
      </section>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start min-w-0">
        {/* Left Primary Column */}
        <div className="lg:col-span-7 space-y-4 md:space-y-5 min-w-0">
          {/* Line Items & Totals */}
          <section
            aria-label="Invoice line items and totals"
            className="rounded-[20px] bg-[#ffffff] border border-[#ebebeb] overflow-hidden min-w-0"
          >
            <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-[#ebebeb] flex items-center justify-between gap-2">
              <h2 className="dash-section-title">Line Items</h2>
              <span className="text-[12px] font-medium text-[#6e6a68] tabular-nums">
                {totalUnits} {totalUnits === 1 ? "unit" : "units"} ·{" "}
                {invoice.items.length}{" "}
                {invoice.items.length === 1 ? "item" : "items"}
              </span>
            </div>

            <div className="divide-y divide-[#ebebeb]">
              {invoice.items.map((item) => (
                <div
                  key={item.id}
                  className="px-4 sm:px-5 py-3.5 flex items-start justify-between gap-3 min-w-0"
                >
                  <div className="flex-1 min-w-0 space-y-1">
                    <p className="text-[14px] font-medium text-[#0f0e0d] leading-[1.35] break-words">
                      {item.name}
                    </p>

                    {item.option && item.option !== "default" && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-[6px] bg-[#f2f4f5] text-[11px] font-medium text-[#332f2d]">
                        {item.option}
                      </span>
                    )}

                    <p className="text-[12px] text-[#6e6a68] tabular-nums">
                      {formatCurrency(item.unitPrice, currency)} × {item.quantity}
                      {item.listPrice > item.unitPrice && (
                        <span className="line-through text-[#9a9694] ml-2">
                          {formatCurrency(item.listPrice, currency)}
                        </span>
                      )}
                    </p>
                  </div>

                  <p className="text-[14px] font-semibold text-[#0f0e0d] tabular-nums shrink-0 pt-0.5">
                    {formatCurrency(item.lineTotal, currency)}
                  </p>
                </div>
              ))}
            </div>

            <div className="bg-[#f8f9fa] border-t border-[#ebebeb] px-4 sm:px-5 py-4 space-y-2">
              <div className="flex items-center justify-between gap-3 text-[13px] text-[#332f2d]">
                <span>Subtotal</span>
                <span className="tabular-nums font-medium">
                  {formatCurrency(invoice.subtotal, currency)}
                </span>
              </div>

              {invoice.discount > 0 && (
                <div className="flex items-center justify-between gap-3 text-[13px] text-[#16794f]">
                  <span>Discount</span>
                  <span className="tabular-nums font-medium">
                    -{formatCurrency(invoice.discount, currency)}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between gap-3 text-[13px] text-[#332f2d]">
                <span className="truncate">
                  Delivery
                  {invoice.delivery?.location
                    ? ` · ${invoice.delivery.location}`
                    : ""}
                </span>
                <span className="tabular-nums font-medium shrink-0">
                  {invoice.shippingFee > 0
                    ? formatCurrency(invoice.shippingFee, currency)
                    : "Free"}
                </span>
              </div>

              {invoice.tax > 0 && (
                <div className="flex items-center justify-between gap-3 text-[13px] text-[#332f2d]">
                  <span>Tax</span>
                  <span className="tabular-nums font-medium">
                    {formatCurrency(invoice.tax, currency)}
                  </span>
                </div>
              )}

              <div className="pt-2.5 mt-1 border-t border-[#ebebeb] flex items-center justify-between gap-3">
                <span className="text-[14px] font-semibold text-[#0f0e0d]">
                  Total
                </span>
                <span className="text-[16px] sm:text-[18px] font-semibold tracking-[-0.02em] text-[#0f0e0d] tabular-nums">
                  {formatCurrency(invoice.total, currency)}
                </span>
              </div>

              {invoice.amountPaid > 0 && (
                <div className="flex items-center justify-between gap-3 text-[13px] text-[#16794f] pt-1">
                  <span>Amount paid</span>
                  <span className="tabular-nums font-medium">
                    {formatCurrency(invoice.amountPaid, currency)}
                  </span>
                </div>
              )}

              {invoice.amountDue > 0 && (
                <div className="flex items-center justify-between gap-3 text-[13px] text-[#c83232]">
                  <span className="font-medium">Amount due</span>
                  <span className="tabular-nums font-semibold">
                    {formatCurrency(invoice.amountDue, currency)}
                  </span>
                </div>
              )}
            </div>
          </section>

          {/* Invoice Notes */}
          {invoice.notes && invoice.notes.trim().length > 0 && (
            <section
              aria-label="Invoice notes"
              className="rounded-[20px] bg-[#ffffff] border border-[#ebebeb] p-4 sm:p-5 space-y-2.5 min-w-0"
            >
              <div className="flex items-center gap-2">
                <InfoIcon
                  className="w-4 h-4 text-[#BC5633] shrink-0"
                  strokeWidth={1.75}
                />
                <h2 className="dash-section-title">Notes</h2>
              </div>
              <p className="rounded-[14px] bg-[#f8f9fa] border border-[#ebebeb] p-3.5 text-[13.5px] text-[#332f2d] leading-[1.5] whitespace-pre-wrap break-words">
                {invoice.notes}
              </p>
            </section>
          )}
        </div>

        {/* Right Unified Dossier Card */}
        <aside className="lg:col-span-5 min-w-0 lg:sticky lg:top-6">
          <div className="rounded-[20px] bg-[#ffffff] border border-[#ebebeb] divide-y divide-[#ebebeb] min-w-0">
            {/* Section 1: Billed To */}
            <section aria-label="Billed to" className="p-4 sm:p-5 space-y-3.5">
              <p className="dash-overline">Billed To</p>

              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-10 h-10 rounded-full bg-[#0f0e0d] text-white text-[13px] font-semibold flex items-center justify-center shrink-0"
                  aria-hidden="true"
                >
                  {getInitials(invoice.customer.name)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[14.5px] font-semibold text-[#0f0e0d] truncate">
                    {invoice.customer.name || "Guest Customer"}
                  </p>
                  <p className="text-[13px] text-[#6e6a68] tabular-nums truncate">
                    {invoice.customer.phone || "No phone provided"}
                  </p>
                </div>
              </div>

              {invoice.customer.email && (
                <div className="flex items-center justify-between gap-2 pt-1 text-[13px] text-[#332f2d] min-w-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <MailIcon
                      className="w-3.5 h-3.5 text-[#787574] shrink-0"
                      strokeWidth={1.75}
                    />
                    <span className="truncate">{invoice.customer.email}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void copyToClipboard(
                        invoice.customer.email!,
                        "Customer email",
                        "email",
                      )
                    }
                    aria-label="Copy customer email"
                    className="w-8 h-8 rounded-full inline-flex items-center justify-center text-[#6e6a68] hover:text-[#0f0e0d] hover:bg-[#f2f4f5] shrink-0 transition-colors"
                  >
                    {copiedKey === "email" ? (
                      <CheckIcon
                        className="w-3.5 h-3.5 text-[#16794f]"
                        strokeWidth={2}
                      />
                    ) : (
                      <CopyIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                    )}
                  </button>
                </div>
              )}

              {invoice.customer.address && (
                <div className="flex items-start justify-between gap-2 text-[13px] text-[#332f2d] min-w-0">
                  <div className="flex items-start gap-2 min-w-0">
                    <MapPinIcon
                      className="w-3.5 h-3.5 text-[#787574] shrink-0 mt-0.5"
                      strokeWidth={1.75}
                    />
                    <span className="leading-[1.45] break-words">
                      {invoice.customer.address}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void copyToClipboard(
                        invoice.customer.address,
                        "Address",
                        "address",
                      )
                    }
                    aria-label="Copy address"
                    className="w-8 h-8 rounded-full inline-flex items-center justify-center text-[#6e6a68] hover:text-[#0f0e0d] hover:bg-[#f2f4f5] shrink-0 transition-colors"
                  >
                    {copiedKey === "address" ? (
                      <CheckIcon
                        className="w-3.5 h-3.5 text-[#16794f]"
                        strokeWidth={2}
                      />
                    ) : (
                      <CopyIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                    )}
                  </button>
                </div>
              )}

              {invoice.customer.phone && (
                <div className="flex items-center gap-2 pt-0.5">
                  {customerWhatsAppHref && (
                    <a
                      href={customerWhatsAppHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 min-h-[44px] sm:min-h-[38px] px-3.5 rounded-full bg-[#16794f] hover:bg-[#126341] text-white text-[13px] font-medium inline-flex items-center justify-center gap-1.5 active:scale-[0.96] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16794f]"
                    >
                      <MessageCircleIcon
                        className="w-4 h-4 shrink-0"
                        strokeWidth={1.75}
                      />
                      <span>WhatsApp</span>
                    </a>
                  )}

                  <a
                    href={`tel:${invoice.customer.phone}`}
                    className="min-h-[44px] sm:min-h-[38px] px-3.5 rounded-full bg-[#ffffff] border border-[#d9d9d9] hover:bg-[#f2f4f5] text-[13px] font-medium text-[#0f0e0d] inline-flex items-center justify-center gap-1.5 active:scale-[0.96] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BC5633]"
                  >
                    <PhoneIcon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                    <span>Call</span>
                  </a>

                  <button
                    type="button"
                    onClick={() =>
                      void copyToClipboard(
                        invoice.customer.phone,
                        "Phone number",
                        "phone",
                      )
                    }
                    aria-label="Copy phone number"
                    title="Copy phone number"
                    className="min-w-[44px] min-h-[44px] sm:min-w-[38px] sm:min-h-[38px] rounded-full bg-[#ffffff] border border-[#d9d9d9] hover:bg-[#f2f4f5] text-[#332f2d] inline-flex items-center justify-center active:scale-[0.96] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BC5633]"
                  >
                    {copiedKey === "phone" ? (
                      <CheckIcon
                        className="w-4 h-4 text-[#16794f]"
                        strokeWidth={2}
                      />
                    ) : (
                      <CopyIcon className="w-4 h-4" strokeWidth={1.75} />
                    )}
                  </button>
                </div>
              )}
            </section>

            {/* Section 2: Invoice Details */}
            <section
              aria-label="Invoice details"
              className="p-4 sm:p-5 space-y-3"
            >
              <p className="dash-overline">Invoice Details</p>

              <dl className="space-y-2.5 text-[13px]">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[#6e6a68]">Issued</dt>
                  <dd className="font-medium text-[#0f0e0d] tabular-nums text-right">
                    {formatLagosDateTime(invoice.issueDate)}
                  </dd>
                </div>

                {invoice.dueDate && (
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-[#6e6a68]">Due date</dt>
                    <dd className="font-medium text-[#0f0e0d] tabular-nums text-right">
                      {formatLagosDateTime(invoice.dueDate)}
                    </dd>
                  </div>
                )}

                {invoice.payment.paidAt && (
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-[#6e6a68]">Paid</dt>
                    <dd className="font-medium text-[#0f0e0d] tabular-nums text-right">
                      {formatLagosDateTime(invoice.payment.paidAt)}
                    </dd>
                  </div>
                )}

                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[#6e6a68]">Order</dt>
                  <dd>
                    <Link
                      href={`/dashboard/order/${encodeURIComponent(invoice.order.id)}`}
                      className="font-medium text-[#BC5633] hover:text-[#A34828] hover:underline tabular-nums"
                    >
                      #{orderRef}
                    </Link>
                  </dd>
                </div>

                {invoice.payment.provider && (
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-[#6e6a68]">Payment</dt>
                    <dd className="font-medium text-[#0f0e0d] text-right">
                      {formatPaymentProviderLabel(invoice.payment.provider)}
                    </dd>
                  </div>
                )}

                {invoice.payment.reference && (
                  <div className="flex items-center justify-between gap-3 min-w-0">
                    <dt className="text-[#6e6a68] shrink-0">Reference</dt>
                    <dd className="flex items-center gap-1.5 min-w-0">
                      <span className="font-medium text-[#0f0e0d] tabular-nums truncate">
                        {invoice.payment.reference}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          void copyToClipboard(
                            invoice.payment.reference!,
                            "Payment reference",
                            "reference",
                          )
                        }
                        aria-label="Copy payment reference"
                        className="w-7 h-7 rounded-full inline-flex items-center justify-center text-[#6e6a68] hover:text-[#0f0e0d] hover:bg-[#f2f4f5] shrink-0 transition-colors"
                      >
                        {copiedKey === "reference" ? (
                          <CheckIcon
                            className="w-3.5 h-3.5 text-[#16794f]"
                            strokeWidth={2}
                          />
                        ) : (
                          <CopyIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                        )}
                      </button>
                    </dd>
                  </div>
                )}

                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[#6e6a68]">Currency</dt>
                  <dd className="font-medium text-[#0f0e0d] tabular-nums">
                    {currency}
                  </dd>
                </div>
              </dl>
            </section>

            {/* Section 3: Issued By */}
            <section aria-label="Issued by" className="p-4 sm:p-5 space-y-3">
              <p className="dash-overline">Issued By</p>

              <div className="flex items-start gap-3 min-w-0">
                {invoice.store.logo && !logoFailed ? (
                  <img
                    src={invoice.store.logo}
                    alt={invoice.store.name}
                    className="w-10 h-10 rounded-full object-contain bg-[#ffffff] p-1 border border-[#ebebeb] shrink-0"
                    onError={() => setLogoFailed(true)}
                  />
                ) : (
                  <div
                    className="w-10 h-10 rounded-full bg-[#0f0e0d] text-white text-[13px] font-semibold flex items-center justify-center shrink-0"
                    aria-hidden="true"
                  >
                    {getInitials(invoice.store.name)}
                  </div>
                )}

                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="text-[14px] font-semibold text-[#0f0e0d] truncate">
                    {invoice.store.name}
                  </p>
                  {storeMetaLines.length > 0 ? (
                    storeMetaLines.map((line, i) => (
                      <p
                        key={i}
                        className="text-[12.5px] text-[#6e6a68] leading-[1.4] break-words"
                      >
                        {line}
                      </p>
                    ))
                  ) : (
                    <p className="text-[12.5px] text-[#6e6a68] truncate">
                      {invoice.store.website}
                    </p>
                  )}
                </div>
              </div>
            </section>
          </div>
        </aside>
      </div>
    </div>
  );
};

export default InvoiceDetailPage;
