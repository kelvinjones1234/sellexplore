"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeftIcon,
  CalendarIcon,
  CheckCircle2Icon,
  CopyIcon,
  DownloadIcon,
  FileTextIcon,
  MailIcon,
} from "@/src/components/icons";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  getInvoiceDetailAction,
  resendInvoiceEmailAction,
} from "@/src/actions/invoice.actions";
import { useToast } from "@/src/context/toast-context";
import PageLoader from "@/src/components/page-loader";
import { formatMoney, formatDateLong } from "@/src/lib/invoices/format";
import {
  INVOICE_PAYMENT_LABELS,
  INVOICE_STATUS_LABELS,
} from "@/src/lib/invoices/status";
import type { InvoiceData } from "@/src/lib/invoices/invoice.types";

function paymentBadge(status: string) {
  switch (status) {
    case "paid":
      return "bg-emerald-50 text-emerald-700 border-emerald-200/60";
    case "unpaid":
      return "bg-amber-50 text-amber-700 border-amber-200/60";
    default:
      return "bg-gray-50 text-gray-600 border-gray-200/60";
  }
}

const DetailPage = ({ invoiceId }: { invoiceId: string }) => {
  const router = useRouter();
  const { showToast } = useToast();
  const [invoice, setInvoice] = useState<InvoiceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const fetchInvoice = useCallback(async () => {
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
  }, [invoiceId]);

  const copyToClipboard = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast?.(`${label} copied`);
    } catch {
      showToast?.("Could not copy to clipboard");
    }
  };

  const handleResend = async () => {
    setSending(true);
    try {
      const result = await resendInvoiceEmailAction(invoiceId);
      showToast?.(result.message || "Invoice email sent.");
      if (result.success) fetchInvoice();
    } catch (err: unknown) {
      showToast?.(
        (err instanceof Error ? err.message : null) || "Failed to send email.",
      );
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <PageLoader message="Loading invoice..." className="min-h-screen" />
    );
  }

  if (error || !invoice) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="text-center">
          <div className="w-12 h-12 bg-red-50 text-red-600 rounded-xl flex items-center justify-center mx-auto mb-3">
            <FileTextIcon className="w-5 h-5" />
          </div>
          <p className="text-sm font-medium text-[var(--color-text-primary)]">
            {error || "Invoice not found."}
          </p>
          <button
            onClick={() => router.push("/dashboard/order/invoices")}
            className="mt-4 text-sm font-medium text-[var(--color-brand-primary)]"
          >
            Back to invoices
          </button>
        </div>
      </div>
    );
  }

  const orderRef = invoice.order.reference || invoice.order.id.slice(0, 8);
  const invoiceLink = `/api/invoices/${encodeURIComponent(invoice.id)}/pdf`;
  const dueLabel =
    invoice.amountDue <= 0
      ? "Paid in full"
      : `${formatMoney(invoice.amountDue, invoice.currency)} due`;

  return (
    <div className="min-h-screen bg-[var(--color-bg-primary)] text-[var(--color-text-secondary)]">
      {/* Top Header */}
      <header className="store-settings bg-[var(--color-bg-surface)] border-b border-[var(--color-border-default)] px-2 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-[var(--color-text-secondary)]">
            <Link
              href="/dashboard/order"
              className="font-medium text-[var(--color-brand-primary)] hover:text-[var(--color-brand-hover)] transition-colors"
            >
              Orders
            </Link>
            <span>›</span>
            <Link
              href="/dashboard/order/invoices"
              className="font-medium text-[var(--color-brand-primary)] hover:text-[var(--color-brand-hover)] transition-colors"
            >
              Invoices
            </Link>
            <span>›</span>
            <span>{invoice.number}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[var(--color-brand-primary)]">⚡</span>
          </div>
        </div>
      </header>

      {/* Page Header */}
      <div className="w-full border-b border-[var(--color-border-default)] bg-[var(--color-bg-primary)]">
        <div className="w-full max-w-[1400px] mx-auto px-3 sm:px-6 py-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                onClick={() => router.back()}
                className="inline-flex items-center justify-center w-9 h-9 border border-[var(--color-border-strong)] rounded-lg text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-secondary)] transition-colors"
                aria-label="Back"
              >
                <ArrowLeftIcon className="w-4 h-4" />
              </button>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-lg font-semibold text-[var(--color-heading)]">
                    {invoice.number}
                  </h1>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-[4px] text-[10px] font-medium border w-fit ${
                      paymentBadge(invoice.paymentStatus)
                    }`}
                  >
                    {INVOICE_PAYMENT_LABELS[invoice.paymentStatus]}
                  </span>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-[4px] text-[10px] font-medium border w-fit bg-gray-50 text-gray-600 border-gray-200/60">
                    {INVOICE_STATUS_LABELS[invoice.status]}
                  </span>
                </div>
                <p className="text-xs text-[var(--color-text-muted)] mt-1 flex items-center gap-1.5">
                  <CalendarIcon className="w-3.5 h-3.5" />
                  Issued {formatDateLong(invoice.issueDate)} · Order #
                  {orderRef}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => copyToClipboard(invoiceLink, "Invoice link")}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 text-sm font-medium text-[var(--color-text-secondary)] border border-[var(--color-border-strong)] rounded-lg hover:bg-[var(--color-bg-secondary)] hover:text-[var(--color-text-primary)] transition-colors"
              >
                <CopyIcon className="w-3.5 h-3.5" />
                Copy link
              </button>
              <button
                onClick={handleResend}
                disabled={sending}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 text-sm font-medium text-[var(--color-text-secondary)] border border-[var(--color-border-strong)] rounded-lg hover:bg-[var(--color-bg-secondary)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {sending ? (
                  "Sending..."
                ) : (
                  <>
                    <MailIcon className="w-3.5 h-3.5" />
                    Resend email
                  </>
                )}
              </button>
              <a
                href={invoiceLink}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 text-sm font-medium text-[var(--color-brand-primary)] border border-[var(--color-brand-primary)] rounded-lg hover:bg-[var(--color-brand-primary)]/5 transition-colors"
              >
                <DownloadIcon className="w-3.5 h-3.5" />
                Download PDF
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Document Preview */}
      <div className="px-2 pt-8 pb-24">
        <div className="w-full max-w-[820px] mx-auto">
          <div className="bg-[var(--color-bg-surface)] border border-[var(--color-border-strong)] rounded-xl shadow-sm overflow-hidden">
            <div className="p-6 sm:p-10">
              {/* Header */}
              <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-start gap-4">
                  {invoice.store.logo && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={invoice.store.logo}
                      alt=""
                      className="h-12 w-12 rounded-xl object-cover ring-1 ring-black/5"
                    />
                  )}
                  <div>
                    <p className="text-lg font-semibold text-[var(--color-heading)]">
                      {invoice.store.name}
                    </p>
                    <p className="mt-0.5 text-sm text-[var(--color-text-muted)]">
                      {[
                        invoice.store.address,
                        invoice.store.location,
                        invoice.store.email,
                      ]
                        .filter(Boolean)
                        .join(" · ") || invoice.store.website}
                    </p>
                  </div>
                </div>
                <div className="text-left sm:text-right">
                  <p className="text-xs font-medium uppercase tracking-wide text-[var(--color-text-muted)]">
                    Invoice
                  </p>
                  <p className="mt-1 text-2xl font-bold text-[var(--color-heading)]">
                    {invoice.number}
                  </p>
                  <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                    Issued {formatDateLong(invoice.issueDate)}
                  </p>
                </div>
              </div>

              {/* Bill To */}
              <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-[var(--color-text-muted)]">
                    Billed to
                  </p>
                  <p className="mt-2 text-sm font-medium text-[var(--color-heading)]">
                    {invoice.customer.name}
                  </p>
                  {invoice.customer.phone && (
                    <p className="text-sm text-[var(--color-text-muted)]">
                      {invoice.customer.phone}
                    </p>
                  )}
                  {invoice.customer.email && (
                    <p className="text-sm text-[var(--color-text-muted)]">
                      {invoice.customer.email}
                    </p>
                  )}
                  {invoice.customer.address && (
                    <p className="text-sm text-[var(--color-text-muted)]">
                      {invoice.customer.address}
                    </p>
                  )}
                </div>
                <div className="sm:text-right">
                  <p className="text-xs font-medium uppercase tracking-wide text-[var(--color-text-muted)]">
                    Details
                  </p>
                  <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
                    Order{" "}
                    <span className="font-medium text-[var(--color-heading)]">
                      #{orderRef}
                    </span>
                  </p>
                  <p className="text-sm text-[var(--color-text-muted)]">
                    Currency: {invoice.currency}
                  </p>
                  {invoice.emailSentAt && (
                    <p className="text-sm text-emerald-600 flex items-center gap-1 justify-end sm:mt-2">
                      <CheckCircle2Icon className="w-3.5 h-3.5" />
                      Emailed {formatDateLong(invoice.emailSentAt)}
                    </p>
                  )}
                </div>
              </div>

              {/* Items */}
              <div className="mt-8 overflow-hidden rounded-xl ring-1 ring-[var(--color-border-default)]">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-[var(--color-bg-secondary)]/50 text-left text-xs uppercase tracking-wide text-[var(--color-text-muted)]">
                      <th className="px-4 py-3 font-medium">Item</th>
                      <th className="px-4 py-3 text-center font-medium">Qty</th>
                      <th className="px-4 py-3 text-right font-medium">
                        Unit price
                      </th>
                      <th className="px-4 py-3 text-right font-medium">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border-default)]">
                    {invoice.items.map((item) => (
                      <tr key={item.id}>
                        <td className="px-4 py-3">
                          <p className="font-medium text-[var(--color-heading)]">
                            {item.name}
                          </p>
                          {item.option && (
                            <p className="text-xs text-[var(--color-text-muted)]">
                              {item.option}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3 text-center text-[var(--color-text-secondary)]">
                          {item.quantity}
                        </td>
                        <td className="px-4 py-3 text-right text-[var(--color-text-secondary)] tabular-nums">
                          {formatMoney(item.unitPrice, invoice.currency)}
                        </td>
                        <td className="px-4 py-3 text-right font-medium text-[var(--color-heading)] tabular-nums">
                          {formatMoney(item.lineTotal, invoice.currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Totals */}
              <div className="mt-6 flex justify-end">
                <dl className="w-full max-w-sm space-y-2 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-[var(--color-text-muted)]">Subtotal</dt>
                    <dd className="font-medium text-[var(--color-heading)] tabular-nums">
                      {formatMoney(invoice.subtotal, invoice.currency)}
                    </dd>
                  </div>
                  {invoice.discount > 0 && (
                    <div className="flex justify-between">
                      <dt className="text-[var(--color-text-muted)]">
                        Discount
                      </dt>
                      <dd className="font-medium text-emerald-600 tabular-nums">
                        −{formatMoney(invoice.discount, invoice.currency)}
                      </dd>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <dt className="text-[var(--color-text-muted)]">Shipping</dt>
                    <dd className="font-medium text-[var(--color-heading)] tabular-nums">
                      {formatMoney(invoice.shippingFee, invoice.currency)}
                    </dd>
                  </div>
                  {invoice.tax > 0 && (
                    <div className="flex justify-between">
                      <dt className="text-[var(--color-text-muted)]">Tax</dt>
                      <dd className="font-medium text-[var(--color-heading)] tabular-nums">
                        {formatMoney(invoice.tax, invoice.currency)}
                      </dd>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-[var(--color-border-default)] pt-2">
                    <dt className="font-semibold text-[var(--color-heading)]">
                      Total
                    </dt>
                    <dd className="font-bold text-[var(--color-heading)] tabular-nums">
                      {formatMoney(invoice.total, invoice.currency)}
                    </dd>
                  </div>
                  {invoice.amountPaid > 0 && (
                    <div className="flex justify-between">
                      <dt className="text-[var(--color-text-muted)]">
                        Amount paid
                      </dt>
                      <dd className="font-medium text-emerald-600 tabular-nums">
                        {formatMoney(invoice.amountPaid, invoice.currency)}
                      </dd>
                    </div>
                  )}
                  {invoice.amountDue > 0 && (
                    <div className="flex justify-between">
                      <dt className="text-[var(--color-text-muted)]">
                        Amount due
                      </dt>
                      <dd className="font-semibold text-amber-600 tabular-nums">
                        {formatMoney(invoice.amountDue, invoice.currency)}
                      </dd>
                    </div>
                  )}
                </dl>
              </div>

              {invoice.notes && (
                <p className="mt-6 rounded-xl bg-[var(--color-bg-secondary)] px-4 py-3 text-sm text-[var(--color-text-secondary)]">
                  {invoice.notes}
                </p>
              )}
            </div>

            <div className="flex items-center justify-between px-6 sm:px-10 py-4 border-t border-[var(--color-border-default)] bg-[var(--color-bg-secondary)]/30">
              <span className="text-xs text-[var(--color-text-muted)]">
                {invoice.store.name} · {dueLabel}
              </span>
              <a
                href={invoiceLink}
                className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium text-[var(--color-brand-primary)] border border-[var(--color-border-strong)] rounded-lg hover:bg-[var(--color-brand-primary)]/5 transition-colors"
              >
                <DownloadIcon className="w-3.5 h-3.5" />
                Download PDF
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DetailPage;
