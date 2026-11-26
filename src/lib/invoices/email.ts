// src/lib/invoices/email.ts
//
// Invoice email template + delivery. Uses the store's own branding, never a
// hardcoded store name, and points the buyer at the signed invoice view/PDF
// URLs. Delivery results are returned to the caller (`invoice.service`) which
// records them on the invoice for idempotency.

import { sendMail } from "@/src/lib/email/mailer";
import { buildBuyerInvoicePdfUrl, buildBuyerInvoiceUrl } from "./auth";
import { formatDateLong, formatMoney } from "./format";
import { INVOICE_PAYMENT_LABELS } from "./status";
import type { InvoiceData } from "./invoice.types";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildInvoiceEmailHtml(
  invoice: InvoiceData,
  viewUrl: string,
  pdfUrl: string,
): string {
  const storeName = escapeHtml(invoice.store.name);
  const buyerName = escapeHtml(invoice.customer.name);
  const orderRef = invoice.order.reference || invoice.order.id.slice(0, 8);
  const paymentLabel = INVOICE_PAYMENT_LABELS[invoice.paymentStatus];

  return `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;padding:24px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <tr>
    <td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e5e7eb;">
        <tr>
          <td style="padding:24px 28px;border-bottom:1px solid #e5e7eb;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
              <tr>
                <td style="font-size:16px;font-weight:600;color:#111827;">
                  ${invoice.store.logo ? `<img src="${escapeHtml(invoice.store.logo)}" alt="" width="36" height="36" style="border-radius:8px;vertical-align:middle;margin-right:10px;">` : ""}${storeName}
                </td>
                <td align="right" style="font-size:12px;color:#6b7280;">
                  Invoice
                </td>
              </tr>
            </table>
          </td>
        </tr>
        <tr>
          <td style="padding:24px 28px;">
            <p style="margin:0 0 4px;font-size:14px;color:#6b7280;">Hello ${buyerName},</p>
            <p style="margin:0 0 20px;font-size:14px;color:#374151;line-height:1.5;">
              Your invoice for order <strong>#${escapeHtml(orderRef)}</strong> from ${storeName} is ready.
            </p>

            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f9fafb;border-radius:8px;margin-bottom:20px;">
              <tr>
                <td style="padding:14px 16px;border-bottom:1px solid #e5e7eb;">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                    <tr>
                      <td style="font-size:12px;color:#6b7280;">Invoice</td>
                      <td align="right" style="font-size:14px;font-weight:600;color:#111827;">${escapeHtml(invoice.number)}</td>
                    </tr>
                  </table>
                </td>
              </tr>
              <tr>
                <td style="padding:14px 16px;border-bottom:1px solid #e5e7eb;">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                    <tr>
                      <td style="font-size:12px;color:#6b7280;">Issued</td>
                      <td align="right" style="font-size:14px;color:#111827;">${formatDateLong(invoice.issueDate)}</td>
                    </tr>
                  </table>
                </td>
              </tr>
              <tr>
                <td style="padding:14px 16px;border-bottom:1px solid #e5e7eb;">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                    <tr>
                      <td style="font-size:12px;color:#6b7280;">Total</td>
                      <td align="right" style="font-size:14px;font-weight:600;color:#111827;">${formatMoney(invoice.total, invoice.currency)}</td>
                    </tr>
                  </table>
                </td>
              </tr>
              <tr>
                <td style="padding:14px 16px;">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                    <tr>
                      <td style="font-size:12px;color:#6b7280;">Payment</td>
                      <td align="right" style="font-size:14px;font-weight:600;color:${invoice.paymentStatus === "paid" ? "#059669" : "#b45309"};">${paymentLabel}</td>
                    </tr>
                  </table>
                </td>
              </tr>
            </table>

            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:8px;">
              <tr>
                <td align="center" style="padding-bottom:8px;">
                  <a href="${escapeHtml(viewUrl)}" style="display:inline-block;background:#bc5633;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:12px 24px;border-radius:8px;">View invoice</a>
                </td>
              </tr>
              <tr>
                <td align="center" style="padding-bottom:20px;">
                  <a href="${escapeHtml(pdfUrl)}" style="display:inline-block;color:#bc5633;text-decoration:none;font-size:13px;font-weight:600;padding:6px 12px;">Download PDF</a>
                </td>
              </tr>
            </table>

            <p style="margin:0;font-size:13px;color:#6b7280;line-height:1.5;">Thank you for shopping with us.</p>
          </td>
        </tr>
        <tr>
          <td style="padding:16px 28px;border-top:1px solid #e5e7eb;font-size:11px;color:#9ca3af;">
            ${storeName} · ${escapeHtml(invoice.store.website || "")}
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>`;
}

export async function sendInvoiceEmail(
  invoice: InvoiceData,
): Promise<{ delivered: boolean; error?: string }> {
  if (!invoice.customer.email) {
    return {
      delivered: false,
      error: "No customer email on record.",
    };
  }

  const viewUrl = buildBuyerInvoiceUrl(invoice.id, invoice.store.website);
  const pdfUrl = buildBuyerInvoicePdfUrl(invoice.id, invoice.store.website);

  return sendMail({
    to: invoice.customer.email,
    subject: `Your invoice ${invoice.number} from ${invoice.store.name}`,
    html: buildInvoiceEmailHtml(invoice, viewUrl, pdfUrl),
  });
}
