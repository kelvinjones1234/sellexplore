// src/lib/whatsapp.ts
// Buyer-facing and seller-sharing `wa.me` WhatsApp link helpers.
// Automated vendor Cloud API order alerts live in
// `@/src/lib/whatsapp/cloud-order-alert`.

/**
 * Normalizes phone numbers to Meta's expected E.164 format without the '+'
 * prefix (e.g. '2348012345678'). Strips spaces/dashes, strips a leading '+',
 * and converts local leading-zero prefixes into the international code.
 */
export function formatPhoneNumberForWhatsApp(
  phone: string,
  defaultCountryCode = "234",
): string {
  const cleaned = phone.replace(/\D/g, "");

  if (cleaned.startsWith("0")) {
    return defaultCountryCode + cleaned.substring(1);
  }

  return cleaned;
}

/**
 * Builds a buyer-facing WhatsApp order message including the SellExplore/Bachs
 * payment link for quick order settlement over chat.
 */
export function buildWhatsAppOrderPaymentMessage(params: {
  storeName: string;
  orderRef: string;
  totalFormatted: string;
  paymentUrl: string;
  customerName?: string | null;
}): string {
  const greeting = params.customerName
    ? `Hi ${params.customerName},`
    : "Hello,";

  return [
    greeting,
    `Thank you for your order (#${params.orderRef}) from ${params.storeName}.`,
    `Amount due: ${params.totalFormatted}`,
    `Complete your payment securely here: ${params.paymentUrl}`,
  ].join("\n\n");
}

export function buildWhatsAppShareUrl(phone: string, message: string): string {
  const normalized = formatPhoneNumberForWhatsApp(phone);
  const encoded = encodeURIComponent(message);
  return normalized
    ? `https://wa.me/${normalized}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

/**
 * Builds a WhatsApp share link (`https://wa.me/?text=...`) for a product page.
 */
export function buildProductWhatsAppShareUrl(params: {
  productName: string;
  storeName: string;
  productUrl: string;
  priceFormatted?: string;
}): string {
  const lines = [
    `Check out ${params.productName} from ${params.storeName}:`,
    ...(params.priceFormatted ? [`Price: ${params.priceFormatted}`] : []),
    params.productUrl,
  ];
  return buildWhatsAppShareUrl("", lines.join("\n"));
}
