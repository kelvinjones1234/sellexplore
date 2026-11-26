// src/app/(storefront)/[store]/invoice/[invoiceId]/page.tsx
//
// Buyer-facing invoice page. Guest checkouts have no accounts, so access is
// controlled by the HMAC token signed into the URL (see src/lib/invoices/auth).
// A missing/invalid token gets the same not-found as a bad invoice id — no
// probing signal for documents that exist but are not yours.

import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { verifyInvoiceToken } from "@/src/lib/invoices/auth";
import { loadInvoiceForBuyer } from "@/src/lib/invoices/invoice.service";
import { formatDateLong, formatMoney } from "@/src/lib/invoices/format";
import {
  INVOICE_PAYMENT_LABELS,
  INVOICE_STATUS_LABELS,
} from "@/src/lib/invoices/status";

interface BuyerInvoicePageProps {
  params: Promise<{ store: string; invoiceId: string }>;
  searchParams: Promise<{ token?: string }>;
}

export const metadata: Metadata = {
  title: "Invoice",
  robots: { index: false, follow: false },
};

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

  const statusColor =
    invoice.amountDue <= 0
      ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
      : "bg-amber-50 text-amber-700 ring-amber-200";

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10 sm:py-14">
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
            <p className="text-lg font-semibold text-gray-900">
              {invoice.store.name}
            </p>
            <p className="mt-0.5 text-sm text-gray-500">
              {[invoice.store.address, invoice.store.location].filter(Boolean).join(" · ") ||
                invoice.store.website}
            </p>
          </div>
        </div>

        <div className="text-left sm:text-right">
          <p className="text-xs font-medium uppercase tracking-wide text-gray-400">
            Invoice
          </p>
          <p className="mt-1 text-2xl font-bold text-gray-900">{invoice.number}</p>
          <span
            className={`mt-2 inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${statusColor}`}
          >
            {INVOICE_PAYMENT_LABELS[invoice.paymentStatus]}
          </span>
        </div>
      </div>

      {/* Meta */}
      <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-gray-400">
            Billed to
          </p>
          <p className="mt-2 text-sm text-gray-900">{invoice.customer.name}</p>
          {invoice.customer.phone && (
            <p className="text-sm text-gray-500">{invoice.customer.phone}</p>
          )}
          {invoice.customer.email && (
            <p className="text-sm text-gray-500">{invoice.customer.email}</p>
          )}
          {invoice.customer.address && (
            <p className="text-sm text-gray-500">{invoice.customer.address}</p>
          )}
        </div>
        <div className="sm:text-right">
          <p className="text-xs font-medium uppercase tracking-wide text-gray-400">
            Details
          </p>
          <p className="mt-2 text-sm text-gray-700">
            Order{" "}
            <span className="font-medium text-gray-900">
              #{invoice.order.reference ?? invoice.order.id.slice(0, 8)}
            </span>
          </p>
          <p className="text-sm text-gray-500">
            Issued {formatDateLong(invoice.issueDate)}
          </p>
          {invoice.delivery?.location && (
            <p className="text-sm text-gray-500">
              Deliver to {invoice.delivery.location}
            </p>
          )}
        </div>
      </div>

      {/* Items */}
      <div className="mt-10 overflow-hidden rounded-2xl ring-1 ring-gray-200">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-400">
              <th className="px-4 py-3 font-medium">Item</th>
              <th className="px-4 py-3 text-center font-medium">Qty</th>
              <th className="px-4 py-3 text-right font-medium">Unit price</th>
              <th className="px-4 py-3 text-right font-medium">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {invoice.items.map((item) => (
              <tr key={item.id}>
                <td className="px-4 py-3">
                  <p className="font-medium text-gray-900">{item.name}</p>
                  {item.option && (
                    <p className="text-xs text-gray-500">{item.option}</p>
                  )}
                </td>
                <td className="px-4 py-3 text-center text-gray-700">
                  {item.quantity}
                </td>
                <td className="px-4 py-3 text-right text-gray-700">
                  {formatMoney(item.unitPrice, invoice.currency)}
                </td>
                <td className="px-4 py-3 text-right font-medium text-gray-900">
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
            <dt className="text-gray-500">Subtotal</dt>
            <dd className="font-medium text-gray-900">
              {formatMoney(invoice.subtotal, invoice.currency)}
            </dd>
          </div>
          {invoice.discount > 0 && (
            <div className="flex justify-between">
              <dt className="text-gray-500">Discount</dt>
              <dd className="font-medium text-emerald-600">
                −{formatMoney(invoice.discount, invoice.currency)}
              </dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt className="text-gray-500">Shipping</dt>
            <dd className="font-medium text-gray-900">
              {formatMoney(invoice.shippingFee, invoice.currency)}
            </dd>
          </div>
          {invoice.tax > 0 && (
            <div className="flex justify-between">
              <dt className="text-gray-500">Tax</dt>
              <dd className="font-medium text-gray-900">
                {formatMoney(invoice.tax, invoice.currency)}
              </dd>
            </div>
          )}
          <div className="flex justify-between border-t border-gray-200 pt-2">
            <dt className="font-semibold text-gray-900">Total</dt>
            <dd className="font-bold text-gray-900">
              {formatMoney(invoice.total, invoice.currency)}
            </dd>
          </div>
          {invoice.amountPaid > 0 && (
            <div className="flex justify-between">
              <dt className="text-gray-500">Amount paid</dt>
              <dd className="font-medium text-emerald-600">
                {formatMoney(invoice.amountPaid, invoice.currency)}
              </dd>
            </div>
          )}
          {invoice.amountDue > 0 && (
            <div className="flex justify-between">
              <dt className="text-gray-500">Amount due</dt>
              <dd className="font-semibold text-amber-600">
                {formatMoney(invoice.amountDue, invoice.currency)}
              </dd>
            </div>
          )}
        </dl>
      </div>

      {invoice.notes && (
        <p className="mt-6 rounded-xl bg-gray-50 px-4 py-3 text-sm text-gray-600">
          {invoice.notes}
        </p>
      )}

      {/* Footer */}
      <div className="mt-10 flex flex-col gap-4 border-t border-gray-100 pt-6 sm:flex-row sm:items-center sm:justify-between">
        <a
          href={`/api/invoices/${encodeURIComponent(invoice.id)}/pdf?token=${encodeURIComponent(token)}`}
          download
          referrerPolicy="no-referrer"
          className="inline-flex items-center justify-center rounded-xl bg-[var(--color-brand-primary)] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:opacity-90"
        >
          Download PDF
        </a>
        <p className="text-xs text-gray-400">
          {INVOICE_STATUS_LABELS[invoice.status]} · {invoice.store.name}
        </p>
      </div>
    </main>
  );
}
