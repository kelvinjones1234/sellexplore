// src/lib/whatsapp.ts
// WhatsApp Cloud API integration for seller-facing order notifications.
// Dispatch is best-effort and NON-BLOCKING: every failure is caught and
// logged, never thrown, so the core checkout transaction is unaffected.

// WhatsApp follows the platform-wide PLATFORM_MODE switch
// (see src/lib/platform-mode.ts): demo → simulated dispatch (no network),
// live → real calls to the WhatsApp Cloud API.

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
}

// Header image used when the store has no logo. Served from the platform's
// production public folder so WhatsApp can always fetch it over HTTPS.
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
  let cleaned = phone.replace(/\D/g, ""); // Remove non-numeric characters

  if (cleaned.startsWith("0")) {
    cleaned = defaultCountryCode + cleaned.substring(1);
  }

  return cleaned;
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
}: SendOrderAlertParams) {
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const token = process.env.WHATSAPP_ACCESS_TOKEN;

  const recipient = formatPhoneNumberForWhatsApp(sellerPhone);
  const endpoint = `https://graph.facebook.com/v20.0/${phoneNumberId}/messages`;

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
            { type: "text", text: itemsSummary },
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

  // Demo mode: simulate a successful dispatch so the full checkout → alert
  // flow can be exercised without touching Meta. No credentials required.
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
