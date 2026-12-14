// src/app/(storefront)/[store]/invoice/[invoiceId]/page.tsx
//
// Buyer-facing invoice page. Guest checkouts have no accounts, so access is
// controlled by the HMAC token signed into the URL (see src/lib/invoices/auth).
// A missing/invalid token gets the same not-found as a bad invoice id — no
// probing signal for documents that exist but are not yours.

import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { RiffLogo } from "@/src/components/riff-logo";
import {
  ArrowLeftIcon,
  MailIcon,
  MapPinIcon,
  PhoneIcon,
  ShieldCheckIcon,
} from "@/src/components/icons";
import { CHECKOUT_FONT_FAMILY } from "@/src/components/checkout/checkout-ui-utils";
import {
  BuyerInvoiceActionBar,
  CopyInvoiceNumberButton,
  DownloadPdfButton,
} from "@/src/components/checkout/BuyerInvoiceActions";
import { verifyInvoiceToken } from "@/src/lib/invoices/auth";
import { loadInvoiceForBuyer } from "@/src/lib/invoices/invoice.service";
import { formatDateLong, formatMoney } from "@/src/lib/invoices/format";
import {
  INVOICE_PAYMENT_LABELS,
  INVOICE_STATUS_LABELS,
  type InvoicePaymentStatus,
} from "@/src/lib/invoices/status";
import { NOINDEX_ROBOTS } from "@/src/lib/seo/config";

interface BuyerInvoicePageProps {
  params: Promise<{ store: string; invoiceId: string }>;
  searchParams: Promise<{ token?: string }>;
}

export const metadata: Metadata = {
  title: "Invoice",
  robots: NOINDEX_ROBOTS,
};

const PAYMENT_STATUS_STYLES: Record<InvoicePaymentStatus, string> = {
  paid: "bg-[#047857] text-[#FFFFFF] border-[#047857]",
  partially_paid: "bg-[#B45309] text-[#FFFFFF] border-[#B45309]",
  unpaid: "bg-[#B45309] text-[#FFFFFF] border-[#B45309]",
  refunded: "bg-[#332F2D] text-[#FFFFFF] border-[#332F2D]",
  partially_refunded: "bg-[#332F2D] text-[#FFFFFF] border-[#332F2D]",
};

function formatPaymentProviderLabel(provider: string | null | undefined): string {
  const normalized = (provider ?? "").trim().toLowerCase();
  if (!normalized) return "Standard Checkout";
  if (normalized === "paystack") return "Paystack";
  if (normalized === "bachs") return "Bachs";
  if (normalized === "cash_on_delivery" || normalized === "pod") {
    return "Pay on Delivery";
  }
  return (
    normalized.charAt(0).toUpperCase() + normalized.slice(1).replace(/_/g, " ")
  );
}

function getStoreInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "ST";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export default async function BuyerInvoicePage({
  params,
  searchParams,
}: BuyerInvoicePageProps) {
  const resolvedParams = await params;
  const { token } = await searchParams;

  // Authorize the URL before we touch the database. Failing here returns a
  // generic not-found and never reveals whether the invoice id exists.
  if (!token || !verifyInvoiceToken(resolvedParams.invoiceId, token)) {
    notFound();
  }

  const invoice = await loadInvoiceForBuyer(
    resolvedParams.invoiceId,
    resolvedParams.store,
  );

  if (!invoice) notFound();

  const requestHeaders = await headers();
  const basePath =
    requestHeaders.get("x-storefront-base-path") ?? `/${invoice.store.slug}`;
  const storeHomeHref = basePath ? `${basePath}/` : "/";
  const pdfHref = `/api/invoices/${encodeURIComponent(invoice.id)}/pdf?token=${encodeURIComponent(token)}`;

  const orderRef = invoice.order.reference ?? invoice.order.id.slice(0, 8);
  const storeLocationLine =
    [invoice.store.address, invoice.store.location].filter(Boolean).join(" · ") ||
    invoice.store.website;
  const totalUnits = invoice.items.reduce((sum, item) => sum + item.quantity, 0);
  const paymentBadgeStyle = PAYMENT_STATUS_STYLES[invoice.paymentStatus];
  const paymentLabel = INVOICE_PAYMENT_LABELS[invoice.paymentStatus];
  const statusLabel = INVOICE_STATUS_LABELS[invoice.status];
  const providerLabel = formatPaymentProviderLabel(invoice.payment.provider);

  return (
    <div
      style={{ fontFamily: CHECKOUT_FONT_FAMILY }}
      className="flex-1 flex flex-col bg-[var(--co-canvas,#F5F6F8)] text-[#111827] antialiased print:bg-[#FFFFFF]"
    >
      {/* Top Bar */}
      <header className="print:hidden bg-[#FFFFFF] border-b border-[#E5E7EB]">
        <div className="mx-auto w-full max-w-[820px] px-3.5 sm:px-6 h-14 flex items-center justify-between gap-2.5">
          <Link
            href={storeHomeHref}
            className="h-9 -ml-1.5 px-2.5 inline-flex items-center gap-1.5 rounded-[10px] text-[12.5px] sm:text-[13px] font-medium text-[#52525B] hover:text-[#111827] hover:bg-[#F4F5F7] active:scale-[0.96] motion-reduce:active:scale-100 touch-manipulation transition-[background-color,color,transform] duration-150 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--co-brand-border)]"
          >
            <ArrowLeftIcon className="w-4 h-4 shrink-0" />
            <span>Back to Store</span>
          </Link>

         

          <DownloadPdfButton
            pdfHref={pdfHref}
            invoiceNumber={invoice.number}
            iconClassName="w-3.5 h-3.5 shrink-0"
            className="h-9 px-3 inline-flex items-center justify-center gap-1.5 rounded-[10px] bg-[var(--co-brand)] text-[var(--co-brand-fg)] border border-[var(--co-brand-border)] hover:bg-[var(--co-brand-hover)] disabled:bg-[#F4F5F7] disabled:text-[#52525B] disabled:border-[#E5E7EB] disabled:cursor-not-allowed text-[12px] font-semibold whitespace-nowrap active:scale-[0.96] disabled:active:scale-100 motion-reduce:active:scale-100 touch-manipulation transition-[background-color,border-color,color,transform] duration-150 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--co-brand-border)]"
          />
        </div>
      </header>

      {/* Main Document */}
      <main className="flex-1 mx-auto w-full max-w-[820px] px-3.5 sm:px-6 pt-4 sm:pt-8 pb-[max(2rem,env(safe-area-inset-bottom))] print:p-0 print:max-w-none">
        <article className="bg-[#FFFFFF] shadow-none overflow-hidden print:border-0 print:rounded-none">
          {/* Document Header */}
          <div className="px-4 py-4 sm:px-7 sm:py-6 flex items-center justify-between gap-3 sm:gap-4 bg-[#FFFFFF]">
            <div className="shrink-0 flex items-center">
              {invoice.store.logo ? (
                <img
                  src={invoice.store.logo}
                  alt={invoice.store.name}
                  className="h-6 sm:h-8 lg:h-12 w-auto max-w-[112px] xs:max-w-[140px] sm:max-w-[180px] object-contain object-left rounded-[8px]"
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="w-11 h-11 sm:w-12 sm:h-12 rounded-[12px] bg-[#111827] text-[#FFFFFF] text-[13px] font-semibold flex items-center justify-center"
                >
                  {getStoreInitials(invoice.store.name)}
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1 text-right">
              <div className="flex items-center justify-end gap-2 flex-wrap">
                <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#71717A] leading-none">
                  Invoice
                </p>
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-[6px] text-[10.5px] leading-none font-semibold border ${paymentBadgeStyle}`}
                >
                  {paymentLabel}
                </span>
                {invoice.status !== "issued" && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-[6px] text-[10.5px] leading-none font-medium bg-[#F4F5F7] text-[#332F2D] border border-[#E5E7EB]">
                    {statusLabel}
                  </span>
                )}
              </div>

              <div className="mt-1.5 flex items-center justify-end gap-1.5 flex-wrap">
                <h1 className="text-[16px] sm:text-[20px] font-semibold tracking-[-0.025em] text-[#111827] tabular-nums leading-none">
                  {invoice.number}
                </h1>
                <CopyInvoiceNumberButton invoiceNumber={invoice.number} />
              </div>
            </div>
          </div>

          {/* Key Metadata Strip */}
          <div className="bg-[#F8FAFC] border-y border-[#EBEBEB] px-4 py-3.5 sm:px-7 sm:py-4 grid grid-cols-2 sm:grid-cols-4 gap-3.5 sm:gap-4">
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#71717A] leading-none">
                Issued
              </p>
              <p className="mt-1.5 text-[12.5px] font-medium text-[#111827] tabular-nums">
                {formatDateLong(invoice.issueDate)}
              </p>
            </div>

            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#71717A] leading-none">
                Order Ref
              </p>
              <p className="mt-1.5 text-[12.5px] font-semibold text-[#111827] tabular-nums break-all">
                #{orderRef}
              </p>
            </div>

            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#71717A] leading-none">
                Payment
              </p>
              <p className="mt-1.5 text-[12.5px] font-medium text-[#111827] truncate">
                {providerLabel}
              </p>
              {invoice.payment.paidAt && (
                <p className="mt-0.5 text-[11px] text-[#71717A] tabular-nums">
                  {formatDateLong(invoice.payment.paidAt)}
                </p>
              )}
            </div>

            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#71717A] leading-none">
                Delivery Zone
              </p>
              <p className="mt-1.5 text-[12.5px] font-medium text-[#111827] truncate">
                {invoice.delivery?.location || "Standard Delivery"}
              </p>
            </div>
          </div>

          {/* From (Store) & Billed To (Customer) */}
          <div className="px-4 py-4 sm:px-7 sm:py-5 border-b border-[#EBEBEB] grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 bg-[#FFFFFF]">
            <div className="min-w-0 space-y-1.5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#71717A] leading-none">
                From
              </p>
              <p className="pt-0.5 text-[14px] font-semibold text-[#111827] leading-snug break-words">
                {invoice.store.name}
              </p>
              {storeLocationLine && (
                <p className="flex items-start gap-1.5 text-[12.5px] text-[#52525B] leading-snug">
                  <MapPinIcon className="w-3.5 h-3.5 text-[#71717A] shrink-0 mt-0.5" />
                  <span className="break-words">{storeLocationLine}</span>
                </p>
              )}
              {invoice.store.phone && (
                <p className="flex items-center gap-1.5 text-[12.5px] text-[#52525B] tabular-nums">
                  <PhoneIcon className="w-3.5 h-3.5 text-[#71717A] shrink-0" />
                  <span>{invoice.store.phone}</span>
                </p>
              )}
              {invoice.store.email && (
                <p className="flex items-center gap-1.5 text-[12.5px] text-[#52525B] min-w-0">
                  <MailIcon className="w-3.5 h-3.5 text-[#71717A] shrink-0" />
                  <span className="break-all">{invoice.store.email}</span>
                </p>
              )}
            </div>

            <div className="min-w-0 pt-4 border-t border-[#EBEBEB] sm:pt-0 sm:border-t-0 sm:border-l sm:border-[#EBEBEB] sm:pl-6 space-y-1.5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#71717A] leading-none">
                Billed To
              </p>
              <p className="pt-0.5 text-[14px] font-semibold text-[#111827] leading-snug break-words">
                {invoice.customer.name}
              </p>
              {invoice.customer.phone && (
                <p className="flex items-center gap-1.5 text-[12.5px] text-[#52525B] tabular-nums">
                  <PhoneIcon className="w-3.5 h-3.5 text-[#71717A] shrink-0" />
                  <span>{invoice.customer.phone}</span>
                </p>
              )}
              {invoice.customer.email && (
                <p className="flex items-center gap-1.5 text-[12.5px] text-[#52525B] min-w-0">
                  <MailIcon className="w-3.5 h-3.5 text-[#71717A] shrink-0" />
                  <span className="break-all">{invoice.customer.email}</span>
                </p>
              )}
              {invoice.customer.address && (
                <p className="flex items-start gap-1.5 text-[12.5px] text-[#52525B] leading-snug">
                  <MapPinIcon className="w-3.5 h-3.5 text-[#71717A] shrink-0 mt-0.5" />
                  <span className="break-words">{invoice.customer.address}</span>
                </p>
              )}
            </div>
          </div>

          {/* Line Items */}
          <div className="bg-[#FFFFFF]">
            <div className="px-4 py-3 sm:px-7 sm:py-3.5 flex items-center justify-between gap-2 border-b border-[#EBEBEB]">
              <h2 className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#71717A]">
                Items
              </h2>
              <span className="text-[11.5px] font-medium text-[#71717A] tabular-nums">
                {totalUnits} {totalUnits === 1 ? "unit" : "units"} ·{" "}
                {invoice.items.length}{" "}
                {invoice.items.length === 1 ? "item" : "items"}
              </span>
            </div>

            {/* Mobile Item List */}
            <ul className="sm:hidden divide-y divide-[#EBEBEB]">
              {invoice.items.map((item) => (
                <li
                  key={item.id}
                  className="px-4 py-3.5 flex items-start justify-between gap-3 min-w-0"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-[13.5px] font-medium text-[#111827] leading-snug break-words">
                      {item.name}
                    </p>
                    {item.option && item.option !== "default" && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-[6px] bg-[#F4F5F7] text-[11px] font-medium text-[#332F2D]">
                        {item.option}
                      </span>
                    )}
                    <p className="text-[12px] text-[#71717A] tabular-nums">
                      {formatMoney(item.unitPrice, invoice.currency)} ×{" "}
                      {item.quantity}
                      {item.listPrice > item.unitPrice && (
                        <span className="ml-1.5 line-through text-[#9CA3AF]">
                          {formatMoney(item.listPrice, invoice.currency)}
                        </span>
                      )}
                    </p>
                  </div>

                  <p className="text-[13.5px] font-semibold text-[#111827] tabular-nums shrink-0 pt-0.5">
                    {formatMoney(item.lineTotal, invoice.currency)}
                  </p>
                </li>
              ))}
            </ul>

            {/* Desktop & Tablet Table */}
            <div className="hidden sm:block">
              <table className="w-full text-[13px] border-collapse">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-[#EBEBEB] text-left text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#71717A]">
                    <th className="py-2.5 pl-7 pr-3 font-semibold">Item</th>
                    <th className="py-2.5 px-3 text-center font-semibold">
                      Qty
                    </th>
                    <th className="py-2.5 px-3 text-right font-semibold">
                      Unit Price
                    </th>
                    <th className="py-2.5 pl-3 pr-7 text-right font-semibold">
                      Total
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EBEBEB]">
                  {invoice.items.map((item) => (
                    <tr key={item.id}>
                      <td className="py-3.5 pl-7 pr-3 align-top">
                        <p className="font-medium text-[#111827] leading-snug">
                          {item.name}
                        </p>
                        {item.option && item.option !== "default" && (
                          <span className="mt-1 inline-flex items-center px-2 py-0.5 rounded-[6px] bg-[#F4F5F7] text-[11px] font-medium text-[#332F2D]">
                            {item.option}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-3 text-center text-[#52525B] tabular-nums align-top">
                        {item.quantity}
                      </td>
                      <td className="py-3.5 px-3 text-right text-[#52525B] tabular-nums align-top whitespace-nowrap">
                        <span>
                          {formatMoney(item.unitPrice, invoice.currency)}
                        </span>
                        {item.listPrice > item.unitPrice && (
                          <span className="block text-[11px] text-[#9CA3AF] line-through">
                            {formatMoney(item.listPrice, invoice.currency)}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 pl-3 pr-7 text-right font-semibold text-[#111827] tabular-nums align-top whitespace-nowrap">
                        {formatMoney(item.lineTotal, invoice.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Totals & Notes */}
          <div className="px-4 py-5 sm:px-7 sm:py-6 border-t border-[#EBEBEB] bg-[#FFFFFF] space-y-4">
            <div className="sm:ml-auto sm:w-[320px] rounded-[14px] bg-[#F8FAFC] shadow-none p-4">
              <dl className="space-y-2 text-[13px]">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[#52525B]">Subtotal</dt>
                  <dd className="font-medium text-[#111827] tabular-nums">
                    {formatMoney(invoice.subtotal, invoice.currency)}
                  </dd>
                </div>

                {invoice.discount > 0 && (
                  <div className="flex items-center justify-between gap-3 text-[#047857]">
                    <dt>Discount</dt>
                    <dd className="font-medium tabular-nums">
                      −{formatMoney(invoice.discount, invoice.currency)}
                    </dd>
                  </div>
                )}

                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[#52525B]">Shipping</dt>
                  <dd className="font-medium text-[#111827] tabular-nums">
                    {invoice.shippingFee > 0
                      ? formatMoney(invoice.shippingFee, invoice.currency)
                      : "Free"}
                  </dd>
                </div>

                {invoice.tax > 0 && (
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-[#52525B]">Tax</dt>
                    <dd className="font-medium text-[#111827] tabular-nums">
                      {formatMoney(invoice.tax, invoice.currency)}
                    </dd>
                  </div>
                )}

                <div className="pt-2.5 mt-1 border-t border-[#E5E7EB] flex items-baseline justify-between gap-3">
                  <dt className="text-[14px] font-semibold text-[#111827]">
                    Total
                  </dt>
                  <dd className="text-[16px] sm:text-[17px] font-semibold tracking-[-0.02em] text-[#111827] tabular-nums">
                    {formatMoney(invoice.total, invoice.currency)}
                  </dd>
                </div>

                {invoice.amountPaid > 0 && (
                  <div className="flex items-center justify-between gap-3 text-[#047857] pt-0.5">
                    <dt>Amount paid</dt>
                    <dd className="font-medium tabular-nums">
                      {formatMoney(invoice.amountPaid, invoice.currency)}
                    </dd>
                  </div>
                )}

                {invoice.amountDue > 0 && (
                  <div className="flex items-center justify-between gap-3 text-[#B45309]">
                    <dt className="font-medium">Amount due</dt>
                    <dd className="font-semibold tabular-nums">
                      {formatMoney(invoice.amountDue, invoice.currency)}
                    </dd>
                  </div>
                )}
              </dl>
            </div>

            {invoice.notes && invoice.notes.trim().length > 0 && (
              <div className="rounded-[14px] bg-[#F8FAFC] border border-[#EBEBEB] shadow-none p-3.5 space-y-1">
                <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#71717A] leading-none">
                  Note
                </p>
                <p className="text-[12.5px] leading-relaxed text-[#332F2D] whitespace-pre-wrap break-words">
                  {invoice.notes}
                </p>
              </div>
            )}
          </div>

          {/* Action Footer */}
          <div className="px-4 py-4 sm:px-7 sm:py-5 border-t border-[#EBEBEB] bg-[#F8FAFC] space-y-3">
            <BuyerInvoiceActionBar
              pdfHref={pdfHref}
              invoiceNumber={invoice.number}
              storeHomeHref={storeHomeHref}
            />

            <p className="text-[11.5px] text-[#71717A] text-center sm:text-left">
              {statusLabel} · {invoice.store.name}
            </p>
          </div>
        </article>

        {/* Subtle Trust Footer */}
        <footer className="print:hidden mt-6 pt-2 flex items-center justify-center gap-1.5 text-[12px] text-[#71717A]">
          <ShieldCheckIcon className="w-3.5 h-3.5 shrink-0" />
          <span>Storefront by</span>
          <RiffLogo variant="orange" className="h-[18px] w-auto" alt="Riff" />
        </footer>
      </main>
    </div>
  );
}
