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
  extractGreetingName,
  renderActionButtons,
  renderBadgePill,
  renderEmailHead,
  renderGreeting,
  renderPreheader,
  renderSummaryCard,
  safeUrl,
  sanitizeHeaderText,
  type EmailBadgeTone,
  type EmailMetricHero,
} from "@/src/lib/email/templates/layout";
import { buildBuyerInvoicePdfUrl, buildBuyerInvoiceUrl } from "./auth";
import { formatDateLong, formatMoney } from "./format";
import { INVOICE_PAYMENT_LABELS, type InvoicePaymentStatus } from "./status";
import type { InvoiceData } from "./invoice.types";

const MAX_PREVIEW_ITEMS = 4;

function getPaymentBadgeTone(status: InvoicePaymentStatus): EmailBadgeTone {
  switch (status) {
    case "paid":
      return "success";
    case "refunded":
    case "partially_refunded":
      return "neutral";
    case "partially_paid":
    case "unpaid":
    default:
      return "warning";
  }
}

function buildInvoiceMetricHero(invoice: InvoiceData): EmailMetricHero {
  const formattedTotal = formatMoney(invoice.total, invoice.currency);
  const tone = getPaymentBadgeTone(invoice.paymentStatus);

  if (invoice.paymentStatus === "paid") {
    return {
      label: "Amount paid",
      value: formattedTotal,
      caption: "Paid in full",
      tone,
    };
  }

  if (invoice.paymentStatus === "refunded") {
    return {
      label: "Invoice total",
      value: formattedTotal,
      caption: "Refunded",
      tone,
    };
  }

  if (invoice.paymentStatus === "partially_refunded") {
    return {
      label: "Invoice total",
      value: formattedTotal,
      caption: "Partially refunded",
      tone,
    };
  }

  if (
    invoice.paymentStatus === "partially_paid" &&
    invoice.amountPaid > 0 &&
    invoice.amountDue > 0
  ) {
    return {
      label: "Balance due",
      value: formatMoney(invoice.amountDue, invoice.currency),
      caption: `Total ${formattedTotal} · Paid ${formatMoney(invoice.amountPaid, invoice.currency)}`,
      tone,
    };
  }

  const dueCaption = invoice.dueDate
    ? `Due ${formatDateLong(invoice.dueDate)}`
    : "Payment pending";

  return {
    label: "Amount due",
    value: formattedTotal,
    caption: dueCaption,
    tone,
  };
}

function renderLineItemsPreview(invoice: InvoiceData): string {
  if (!invoice.items || invoice.items.length === 0) return "";

  const visibleItems = invoice.items.slice(0, MAX_PREVIEW_ITEMS);
  const remainingCount = invoice.items.length - visibleItems.length;

  const itemRows = visibleItems
    .map((item, index) => {
      const hasDivider = index < visibleItems.length - 1 || remainingCount > 0;
      const borderStyle = hasDivider
        ? `border-bottom:1px solid ${EMAIL_BRAND_TOKENS.border};`
        : "";
      const meta = [
        `Qty ${item.quantity}`,
        item.option?.trim() ? item.option.trim() : null,
      ]
        .filter(Boolean)
        .join(" · ");

      return [
        `  <tr>`,
        `    <td style="padding:11px 12px 11px 0;${borderStyle}vertical-align:top;">`,
        `      <p style="margin:0 0 2px 0;font-family:${EMAIL_FONT_STACK};font-size:14px;font-weight:500;line-height:1.35;color:${EMAIL_BRAND_TOKENS.inkPrimary};word-break:break-word;">${escapeHtml(item.name)}</p>`,
        `      <p style="margin:0;font-family:${EMAIL_FONT_STACK};font-size:12px;font-weight:400;line-height:1.35;color:${EMAIL_BRAND_TOKENS.inkTertiary};font-variant-numeric:tabular-nums;">${escapeHtml(meta)}</p>`,
        `    </td>`,
        `    <td align="right" style="padding:11px 0 11px 12px;${borderStyle}vertical-align:top;white-space:nowrap;font-family:${EMAIL_FONT_STACK};font-size:14px;font-weight:600;line-height:1.35;color:${EMAIL_BRAND_TOKENS.inkPrimary};font-variant-numeric:tabular-nums;">${escapeHtml(formatMoney(item.lineTotal, invoice.currency))}</td>`,
        `  </tr>`,
      ].join("\n");
    })
    .join("\n");

  const overflowRow =
    remainingCount > 0
      ? [
          `  <tr>`,
          `    <td colspan="2" style="padding:10px 0 2px 0;font-family:${EMAIL_FONT_STACK};font-size:12px;font-weight:500;line-height:1.4;color:${EMAIL_BRAND_TOKENS.inkTertiary};">+ ${remainingCount} more ${remainingCount === 1 ? "item" : "items"} on the full invoice</td>`,
          `  </tr>`,
        ].join("\n")
      : "";

  return [
    `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:16px 0 0 0;background-color:${EMAIL_BRAND_TOKENS.cardBg};border:1px solid ${EMAIL_BRAND_TOKENS.border};border-radius:${EMAIL_BRAND_TOKENS.innerRadius};border-collapse:separate;">`,
    `  <tr>`,
    `    <td style="padding:14px 16px;">`,
    `      <p style="margin:0 0 6px 0;font-family:${EMAIL_FONT_STACK};font-size:11px;font-weight:600;line-height:1.25;letter-spacing:0.05em;text-transform:uppercase;color:${EMAIL_BRAND_TOKENS.inkTertiary};">Order summary</p>`,
    `      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:collapse;">`,
    itemRows,
    overflowRow,
    `      </table>`,
    `    </td>`,
    `  </tr>`,
    `</table>`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function buildInvoiceEmailHtml(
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
  const badgeTone = getPaymentBadgeTone(invoice.paymentStatus);

  const validLogoUrl = invoice.store.logo ? safeUrl(invoice.store.logo) : "";
  const logoCellHtml = validLogoUrl
    ? `<td width="44" valign="middle" style="padding:0 10px 0 0;"><img src="${escapeHtml(validLogoUrl)}" alt="${storeName}" width="34" height="34" style="display:block;width:34px;height:34px;border-radius:9px;object-fit:cover;border:1px solid rgba(0,0,0,0.1);" /></td>`
    : "";

  const formattedIssued = formatDateLong(invoice.issueDate);
  const formattedTotal = formatMoney(invoice.total, invoice.currency);
  const badgeHtml = renderBadgePill(paymentLabel, badgeTone);

  const detailRows: Array<{ label: string; value: string }> = [
    { label: "Invoice", value: invoice.number },
    { label: "Order", value: `#${rawOrderRef}` },
    { label: "Issued", value: formattedIssued },
  ];
  if (invoice.dueDate && invoice.paymentStatus !== "paid") {
    detailRows.push({ label: "Due date", value: formatDateLong(invoice.dueDate) });
  }
  detailRows.push({ label: "Payment status", value: paymentLabel });

  const summaryCardHtml = renderSummaryCard(
    buildInvoiceMetricHero(invoice),
    detailRows,
  );
  const itemsPreview = renderLineItemsPreview(invoice);
  const greetingHtml = renderGreeting(invoice.customer.name);

  const actionsHtml = renderActionButtons({
    primaryLabel: "View invoice",
    primaryUrl: viewUrl,
    secondaryLabel: "Download PDF",
    secondaryUrl: pdfUrl,
  });

  const rawWebsite = invoice.store.website?.trim() || "";
  const validWebsiteUrl = rawWebsite ? safeUrl(rawWebsite) : "";
  const rawStoreEmail = invoice.store.email?.trim() || "";

  const footerParts: string[] = [storeName];
  if (validWebsiteUrl) {
    const displayHost = rawWebsite.replace(/^https?:\/\//i, "").replace(/\/$/, "");
    footerParts.push(
      `<a href="${escapeHtml(validWebsiteUrl)}" target="_blank" rel="noopener noreferrer" style="color:${EMAIL_BRAND_TOKENS.brandPrimary};font-weight:500;text-decoration:underline;word-break:break-all;">${escapeHtml(displayHost)}</a>`,
    );
  } else if (rawWebsite) {
    footerParts.push(`<span style="word-break:break-all;">${escapeHtml(rawWebsite)}</span>`);
  }
  if (rawStoreEmail) {
    footerParts.push(
      `<a href="mailto:${escapeHtml(rawStoreEmail)}" style="color:${EMAIL_BRAND_TOKENS.brandPrimary};font-weight:500;text-decoration:underline;word-break:break-all;">${escapeHtml(rawStoreEmail)}</a>`,
    );
  }

  const preheader = `Invoice ${invoice.number} (${formattedTotal}) from ${rawStoreName}.`;

  return [
    `<!DOCTYPE html>`,
    `<html lang="en" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">`,
    renderEmailHead(`Invoice ${invoice.number} — ${rawStoreName}`),
    `<body id="body" style="margin:0;padding:0;background-color:${EMAIL_BRAND_TOKENS.canvasBg};font-family:${EMAIL_FONT_STACK};color:${EMAIL_BRAND_TOKENS.inkSecondary};-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;">`,
    `  ${renderPreheader(preheader)}`,
    `  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${EMAIL_BRAND_TOKENS.canvasBg}" style="background-color:${EMAIL_BRAND_TOKENS.canvasBg};border-collapse:collapse;">`,
    `    <tr>`,
    `      <td align="center" class="email-outer-pad" style="padding:32px 16px 40px 16px;">`,
    `        <!--[if mso]>`,
    `        <table role="presentation" align="center" width="560" cellspacing="0" cellpadding="0" border="0" style="width:560px;"><tr><td>`,
    `        <![endif]-->`,
    `        <table role="presentation" class="email-card" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${EMAIL_BRAND_TOKENS.cardBg}" style="max-width:560px;margin:0 auto;background-color:${EMAIL_BRAND_TOKENS.cardBg};border:1px solid ${EMAIL_BRAND_TOKENS.border};border-radius:${EMAIL_BRAND_TOKENS.cardRadius};box-shadow:0 1px 2px rgba(15,14,13,0.04),0 4px 16px rgba(15,14,13,0.03);overflow:hidden;border-collapse:separate;">`,
    `          <tr>`,
    `            <td class="email-header-pad" style="padding:20px 32px;border-bottom:1px solid ${EMAIL_BRAND_TOKENS.border};">`,
    `              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:collapse;">`,
    `                <tr>`,
    `                  <td align="left" valign="middle">`,
    `                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="border-collapse:collapse;">`,
    `                      <tr>`,
    logoCellHtml ? `                        ${logoCellHtml}` : "",
    `                        <td valign="middle"><span style="font-family:${EMAIL_FONT_STACK};font-size:17px;font-weight:600;line-height:1.25;letter-spacing:-0.025em;color:${EMAIL_BRAND_TOKENS.inkPrimary};">${storeName}</span></td>`,
    `                      </tr>`,
    `                    </table>`,
    `                  </td>`,
    `                  <td align="right" valign="middle">${badgeHtml}</td>`,
    `                </tr>`,
    `              </table>`,
    `            </td>`,
    `          </tr>`,
    `          <tr>`,
    `            <td class="email-body-pad" style="padding:28px 32px 32px 32px;">`,
    `              <h1 class="email-heading" style="margin:0 0 16px 0;font-family:${EMAIL_FONT_STACK};font-size:22px;font-weight:600;line-height:1.25;letter-spacing:-0.03em;color:${EMAIL_BRAND_TOKENS.inkPrimary};">Invoice ${safeInvoiceNumber}</h1>`,
    greetingHtml ? `              ${greetingHtml}` : "",
    `              <p style="margin:0;font-family:${EMAIL_FONT_STACK};color:${EMAIL_BRAND_TOKENS.inkSecondary};font-size:15px;line-height:1.6;">Your invoice for order <strong style="color:${EMAIL_BRAND_TOKENS.inkPrimary};font-weight:600;">#${safeOrderRef}</strong> from ${storeName} is ready.</p>`,
    `              ${summaryCardHtml}`,
    itemsPreview ? `              ${itemsPreview}` : "",
    actionsHtml ? `              ${actionsHtml}` : "",
    `            </td>`,
    `          </tr>`,
    `        </table>`,
    `        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;margin:0 auto;border-collapse:collapse;">`,
    `          <tr>`,
    `            <td style="padding:20px 8px 0 8px;">`,
    `              <p style="margin:0 0 4px 0;font-family:${EMAIL_FONT_STACK};font-size:12px;line-height:1.55;color:${EMAIL_BRAND_TOKENS.inkTertiary};">This invoice was sent by ${storeName} regarding your order.</p>`,
    `              <p style="margin:0;font-family:${EMAIL_FONT_STACK};font-size:12px;line-height:1.55;color:${EMAIL_BRAND_TOKENS.inkTertiary};">${footerParts.join(" &middot; ")}</p>`,
    `            </td>`,
    `          </tr>`,
    `        </table>`,
    `        <!--[if mso]>`,
    `        </td></tr></table>`,
    `        <![endif]-->`,
    `      </td>`,
    `    </tr>`,
    `  </table>`,
    `</body>`,
    `</html>`,
  ]
    .filter((line) => line !== "")
    .join("\n");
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
  const firstName = extractGreetingName(invoice.customer.name);

  const itemLines =
    invoice.items.length > 0
      ? [
          "",
          "Items:",
          ...invoice.items.slice(0, MAX_PREVIEW_ITEMS).map((item) => {
            const opt = item.option?.trim() ? ` (${item.option.trim()})` : "";
            return `- ${item.name}${opt} x${item.quantity} — ${formatMoney(item.lineTotal, invoice.currency)}`;
          }),
          ...(invoice.items.length > MAX_PREVIEW_ITEMS
            ? [`+ ${invoice.items.length - MAX_PREVIEW_ITEMS} more item(s)`]
            : []),
        ]
      : [];

  return [
    `Invoice ${invoice.number}`,
    "",
    ...(firstName ? [`Hi ${firstName},`, ""] : []),
    `Your invoice for order #${orderRef} from ${storeName} is ready.`,
    "",
    `Invoice: ${invoice.number}`,
    `Order: #${orderRef}`,
    `Issued: ${formatDateLong(invoice.issueDate)}`,
    ...(invoice.dueDate && invoice.paymentStatus !== "paid"
      ? [`Due date: ${formatDateLong(invoice.dueDate)}`]
      : []),
    `Total: ${formatMoney(invoice.total, invoice.currency)}`,
    `Payment status: ${paymentLabel}`,
    ...itemLines,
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
