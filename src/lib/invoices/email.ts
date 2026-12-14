// src/lib/invoices/email.ts
//
// Invoice email template + delivery. Uses the store's own branding, never a
// hardcoded store name, and points the buyer at the signed invoice view/PDF
// URLs. Delivery results are returned to the caller (`invoice.service`) which
// records them on the invoice for idempotency.

import { sendMail } from "@/src/lib/email/mailer";
import {
  EMAIL_BRAND_TOKENS,
  EMAIL_FONT_STACK,
  escapeHtml,
  renderDetailRows,
  safeUrl,
  sanitizeHeaderText,
} from "@/src/lib/email/templates/layout";
import { buildBuyerInvoicePdfUrl, buildBuyerInvoiceUrl } from "./auth";
import { formatDateLong, formatMoney } from "./format";
import { INVOICE_PAYMENT_LABELS } from "./status";
import type { InvoiceData } from "./invoice.types";

function buildInvoiceEmailHtml(
  invoice: InvoiceData,
  viewUrl: string,
  pdfUrl: string,
): string {
  const rawStoreName = invoice.store.name.trim() || "Store";
  const storeName = escapeHtml(rawStoreName);
  const rawOrderRef = invoice.order.reference || invoice.order.id.slice(0, 8);
  const safeOrderRef = escapeHtml(rawOrderRef);
  const safeInvoiceNumber = escapeHtml(invoice.number);
  const paymentLabel = INVOICE_PAYMENT_LABELS[invoice.paymentStatus];
  const isPaid = invoice.paymentStatus === "paid";

  const badgePalette = isPaid
    ? { bg: "#EEF8F3", border: "#C3DFD2", text: "#16794F" }
    : { bg: "#FEF9EC", border: "#F3DFB0", text: "#854D0E" };

  const validLogoUrl = invoice.store.logo ? safeUrl(invoice.store.logo) : "";
  const logoHtml = validLogoUrl
    ? `<img src="${escapeHtml(validLogoUrl)}" alt="" width="32" height="32" style="border-radius:8px;vertical-align:middle;margin-right:10px;border:1px solid ${EMAIL_BRAND_TOKENS.border};" />`
    : "";

  const validViewUrl = safeUrl(viewUrl);
  const safeViewUrl = validViewUrl ? escapeHtml(validViewUrl) : "";
  const validPdfUrl = safeUrl(pdfUrl);
  const safePdfUrl = validPdfUrl ? escapeHtml(validPdfUrl) : "";

  const formattedIssued = formatDateLong(invoice.issueDate);
  const formattedTotal = formatMoney(invoice.total, invoice.currency);

  const detailTable = renderDetailRows([
    { label: "Invoice", value: invoice.number },
    { label: "Issued", value: formattedIssued },
    { label: "Total", value: formattedTotal },
    { label: "Payment", value: paymentLabel },
  ]);

  const actionsHtml = [
    safeViewUrl
      ? `<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:24px 0 8px 0;border-collapse:separate;">
  <tr>
    <td align="center" bgcolor="${EMAIL_BRAND_TOKENS.brandPrimary}" style="background-color:${EMAIL_BRAND_TOKENS.brandPrimary};border-radius:${EMAIL_BRAND_TOKENS.pillRadius};">
      <a href="${safeViewUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 22px;min-height:44px;box-sizing:border-box;font-family:${EMAIL_FONT_STACK};font-size:14px;font-weight:600;line-height:20px;color:${EMAIL_BRAND_TOKENS.brandOnPrimary};text-decoration:none;border-radius:${EMAIL_BRAND_TOKENS.pillRadius};background-color:${EMAIL_BRAND_TOKENS.brandPrimary};">View invoice</a>
    </td>
  </tr>
</table>`
      : "",
    safePdfUrl
      ? `<p style="margin:6px 0 0 0;font-family:${EMAIL_FONT_STACK};font-size:13px;line-height:1.5;"><a href="${safePdfUrl}" target="_blank" rel="noopener noreferrer" style="color:${EMAIL_BRAND_TOKENS.brandPrimary};font-weight:600;text-decoration:underline;">Download PDF</a></p>`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  const rawWebsite = invoice.store.website?.trim() || "";
  const footerMeta = rawWebsite
    ? `${storeName} &middot; <span style="word-break:break-all;">${escapeHtml(rawWebsite)}</span>`
    : storeName;

  const preheader = escapeHtml(
    `Invoice ${invoice.number} (${formattedTotal}) from ${rawStoreName}.`,
  );

  return [
    `<!DOCTYPE html>`,
    `<html lang="en">`,
    `<head>`,
    `  <meta charset="utf-8" />`,
    `  <meta name="viewport" content="width=device-width, initial-scale=1.0" />`,
    `  <title>Invoice ${safeInvoiceNumber}</title>`,
    `</head>`,
    `<body style="margin:0;padding:0;background-color:${EMAIL_BRAND_TOKENS.canvasBg};font-family:${EMAIL_FONT_STACK};color:${EMAIL_BRAND_TOKENS.inkSecondary};-webkit-font-smoothing:antialiased;">`,
    `  <div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;color:${EMAIL_BRAND_TOKENS.canvasBg};mso-hide:all;">${preheader}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;</div>`,
    `  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${EMAIL_BRAND_TOKENS.canvasBg}" style="background-color:${EMAIL_BRAND_TOKENS.canvasBg};border-collapse:collapse;">`,
    `    <tr>`,
    `      <td align="center" style="padding:28px 12px 36px 12px;">`,
    `        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background-color:${EMAIL_BRAND_TOKENS.cardBg};border:1px solid ${EMAIL_BRAND_TOKENS.border};border-radius:${EMAIL_BRAND_TOKENS.cardRadius};overflow:hidden;border-collapse:separate;">`,
    `          <tr>`,
    `            <td style="padding:22px 24px 18px 24px;border-bottom:1px solid ${EMAIL_BRAND_TOKENS.border};">`,
    `              <span style="font-family:${EMAIL_FONT_STACK};font-size:17px;font-weight:600;line-height:1.25;letter-spacing:-0.025em;color:${EMAIL_BRAND_TOKENS.inkPrimary};">${logoHtml}${storeName}</span>`,
    `            </td>`,
    `          </tr>`,
    `          <tr>`,
    `            <td style="padding:26px 24px 24px 24px;">`,
    `              <div style="margin:0 0 12px 0;"><span style="display:inline-block;padding:4px 10px;border-radius:${EMAIL_BRAND_TOKENS.pillRadius};background-color:${badgePalette.bg};border:1px solid ${badgePalette.border};color:${badgePalette.text};font-size:11px;font-weight:600;line-height:1.2;letter-spacing:0.04em;text-transform:uppercase;">${escapeHtml(paymentLabel)}</span></div>`,
    `              <h1 style="margin:0 0 14px 0;font-family:${EMAIL_FONT_STACK};font-size:22px;font-weight:600;line-height:1.25;letter-spacing:-0.035em;color:${EMAIL_BRAND_TOKENS.inkPrimary};">Invoice ${safeInvoiceNumber}</h1>`,
    `              <p style="margin:0;color:${EMAIL_BRAND_TOKENS.inkSecondary};font-size:15px;line-height:1.55;">Your invoice for order <strong style="color:${EMAIL_BRAND_TOKENS.inkPrimary};">#${safeOrderRef}</strong> from ${storeName} is ready.</p>`,
    `              ${detailTable}`,
    `              ${actionsHtml}`,
    `            </td>`,
    `          </tr>`,
    `        </table>`,
    `        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;border-collapse:collapse;">`,
    `          <tr>`,
    `            <td style="padding:16px 8px 0 8px;">`,
    `              <p style="margin:0;font-family:${EMAIL_FONT_STACK};font-size:12px;line-height:1.5;color:${EMAIL_BRAND_TOKENS.inkMuted};">${footerMeta}</p>`,
    `            </td>`,
    `          </tr>`,
    `        </table>`,
    `      </td>`,
    `    </tr>`,
    `  </table>`,
    `</body>`,
    `</html>`,
  ].join("\n");
}

function buildInvoiceEmailText(
  invoice: InvoiceData,
  viewUrl: string,
  pdfUrl: string,
): string {
  const storeName = invoice.store.name.trim() || "Store";
  const orderRef = invoice.order.reference || invoice.order.id.slice(0, 8);
  const paymentLabel = INVOICE_PAYMENT_LABELS[invoice.paymentStatus];
  const validViewUrl = safeUrl(viewUrl);
  const validPdfUrl = safeUrl(pdfUrl);
  const website = invoice.store.website?.trim() || "";

  return [
    `Invoice ${invoice.number}`,
    "",
    `Your invoice for order #${orderRef} from ${storeName} is ready.`,
    "",
    `Invoice: ${invoice.number}`,
    `Issued: ${formatDateLong(invoice.issueDate)}`,
    `Total: ${formatMoney(invoice.total, invoice.currency)}`,
    `Payment: ${paymentLabel}`,
    ...(validViewUrl ? ["", "View invoice:", validViewUrl] : []),
    ...(validPdfUrl ? ["", "Download PDF:", validPdfUrl] : []),
    "",
    "---",
    website ? `${storeName} · ${website}` : storeName,
  ].join("\n");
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
    subject: sanitizeHeaderText(
      `Your invoice ${invoice.number} from ${invoice.store.name}`,
    ),
    html: buildInvoiceEmailHtml(invoice, viewUrl, pdfUrl),
    text: buildInvoiceEmailText(invoice, viewUrl, pdfUrl),
  });
}
