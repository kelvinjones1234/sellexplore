// src/lib/whatsapp.ts
// WhatsApp Cloud API integration for seller-facing order notifications.
// Dispatch is best-effort and NON-BLOCKING: every failure is caught and
// logged, never thrown, so the core checkout transaction is unaffected.

interface SendOrderAlertParams {
  sellerPhone: string;
  orderId: string;
  storeName: string;
  itemsSummary: string;
  totalAmount: string;
}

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
}: SendOrderAlertParams) {
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const token = process.env.WHATSAPP_ACCESS_TOKEN;

  if (!phoneNumberId || !token) {
    console.warn(
      "⚠️ WhatsApp API credentials missing. Skipping notification dispatch.",
    );
    return { success: false, error: "Missing environment variables" };
  }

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
