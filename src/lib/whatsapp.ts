// src/lib/whatsapp.ts
// WhatsApp Cloud API integration for seller-facing order notifications,
// plus buyer WhatsApp payment-link message builders.
// Dispatch is best-effort and NON-BLOCKING: every failure is caught and
// logged, never thrown, so the core checkout transaction is unaffected.

import { isPlatformLive } from "@/src/lib/platform-mode";

export function isWhatsAppLive(): boolean {
  return isPlatformLive();
}

interface SendOrderAlertParams {
  sellerPhone: string;
  orderId: string;
  storeName: string;
  itemsSummary: string;
  totalAmount: string;
  headerImageUrl?: string;
  paymentUrl?: string;
}

const DEFAULT_HEADER_IMAGE = "https://sellexplore.shop/favicon.png";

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

/**
 * Dispatches the pre-approved 'new_order_alert' WhatsApp utility template.
 * Returns a result object; it never throws.
 */
export async function sendWhatsAppOrderNotification({
  sellerPhone,
  orderId,
  storeName,
  itemsSummary,
  totalAmount,
  headerImageUrl,
  paymentUrl,
}: SendOrderAlertParams) {
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const token = process.env.WHATSAPP_ACCESS_TOKEN;

  const recipient = formatPhoneNumberForWhatsApp(sellerPhone);
  const endpoint = `https://graph.facebook.com/v20.0/${phoneNumberId}/messages`;

  const summaryWithLink = paymentUrl
    ? `${itemsSummary} (Payment link: ${paymentUrl})`
    : itemsSummary;

  const payload = {
    messaging_product: "whatsapp",
    to: recipient,
    type: "template",
    template: {
      name: "new_order_alert",
      language: {
        code: "en_GB",
      },
      components: [
        {
          type: "header",
          parameters: [
            {
              type: "image",
              image: { link: headerImageUrl || DEFAULT_HEADER_IMAGE },
            },
          ],
        },
        {
          type: "body",
          parameters: [
            { type: "text", text: String(orderId) },
            { type: "text", text: storeName },
            { type: "text", text: summaryWithLink },
            { type: "text", text: totalAmount },
          ],
        },
        {
          type: "button",
          sub_type: "url",
          index: "0",
          parameters: [{ type: "text", text: String(orderId) }],
        },
      ],
    },
  };

  if (!isWhatsAppLive()) {
    console.log("📱 [whatsapp demo] Would dispatch 'new_order_alert':", payload);
    return { success: true, demo: true, payload };
  }

  if (!phoneNumberId || !token) {
    console.warn(
      "⚠️ WhatsApp API credentials missing. Skipping notification dispatch.",
    );
    return { success: false, error: "Missing environment variables" };
  }

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json();

    if (!res.ok) {
      console.error("❌ WhatsApp API responded with error:", data);
      return { success: false, data };
    }

    console.log("✅ WhatsApp order alert dispatched successfully:", data);
    return { success: true, data };
  } catch (error) {
    console.error("❌ Network error sending WhatsApp notification:", error);
    return { success: false, error };
  }
}
