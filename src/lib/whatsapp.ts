// src/lib/whatsapp.ts
// Buyer-facing and seller-sharing `wa.me` WhatsApp link helpers.
// Automated vendor Cloud API order alerts live in
// `@/src/lib/whatsapp/cloud-order-alert`.

const NIGERIAN_WHATSAPP_RE = /^234[789][01]\d{8}$/;

/**
 * Normalizes phone numbers to Meta's expected E.164 format without the '+'
 * prefix (e.g. '2348012345678'). Strips spaces/dashes/plus, collapses
 * international '00234' or double-zero '+2340...' typos, and prefixes
 * Nigerian local 10/11-digit numbers with '234'.
 */
export function formatPhoneNumberForWhatsApp(
  phone: string,
  defaultCountryCode = "234",
): string {
  let cleaned = phone.replace(/\D/g, "");
  if (!cleaned) return "";

  if (cleaned.startsWith(`00${defaultCountryCode}`)) {
    cleaned = cleaned.substring(2);
  }

  // Handle "+234 0801..." / "2340801..." double-zero entry typo
  if (
    defaultCountryCode === "234" &&
    /^2340[789][01]\d{8}$/.test(cleaned)
  ) {
    return `234${cleaned.substring(4)}`;
  }

  if (cleaned.startsWith("0")) {
    return defaultCountryCode + cleaned.substring(1);
  }

  // Handle bare 10-digit Nigerian mobile numbers like "8012345678"
  if (defaultCountryCode === "234" && /^[789][01]\d{8}$/.test(cleaned)) {
    return `234${cleaned}`;
  }

  return cleaned;
}

/**
 * Normalizes a Nigerian WhatsApp input (080..., +23480..., 234 080..., 80...)
 * into clean E.164 digits without '+' (e.g. '2348012345678').
 */
export function normalizeNigerianWhatsApp(raw: string): string {
  return formatPhoneNumberForWhatsApp(raw, "234");
}

export function isValidNigerianWhatsApp(normalized: string): boolean {
  return NIGERIAN_WHATSAPP_RE.test(normalized);
}

export function validateNigerianWhatsApp(
  raw: string,
): { valid: true; normalized: string } | { valid: false; error: string } {
  const normalized = normalizeNigerianWhatsApp(raw);
  if (!normalized || !isValidNigerianWhatsApp(normalized)) {
    return {
      valid: false,
      error:
        "Enter a valid Nigerian WhatsApp number (e.g. 0801 234 5678 or +234 801 234 5678).",
    };
  }
  return { valid: true, normalized };
}

/**
 * Builds a buyer-facing WhatsApp order message including the Riff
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
