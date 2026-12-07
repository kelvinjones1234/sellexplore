// src/lib/whatsapp/cloud-order-alert.ts
// Server-only WhatsApp Cloud API helpers for sending automated vendor order
// alerts using the approved Meta Utility template (`store_new_order_alert`).
//
// All helpers in this module are pure and unit-testable, and the sender is
// non-throwing with an 8s timeout so WhatsApp outages never block checkout
// or fail payment webhooks.

import { isPlatformLive } from "@/src/lib/platform-mode";

const DEFAULT_API_VERSION = "v22.0";
const DEFAULT_TEMPLATE_NAME = "store_new_order_alert";
const DEFAULT_TEMPLATE_LANG = "en";
const WHATSAPP_TIMEOUT_MS = 8000;
const MAX_ITEMS_IN_SUMMARY = 3;
const MAX_ITEMS_SUMMARY_LENGTH = 180;

export interface OrderAlertItemInput {
  quantity: number;
  name?: string | null;
  option?: string | null;
}

export interface StoreOrderAlertPayloadInput {
  to: string;
  orderId: string;
  orderReference?: string | null;
  storeName?: string | null;
  totalAmount: string | number;
  currency?: string | null;
  paymentStatus?: string | null;
  paymentMethod?: string | null;
  customerName?: string | null;
  customerPhone?: string | null;
  items: ReadonlyArray<OrderAlertItemInput>;
  deliveryAddress?: string | null;
  templateName?: string;
  templateLang?: string;
}

export interface WhatsAppTemplateTextParameter {
  type: "text";
  text: string;
}

export interface StoreOrderAlertPayload {
  messaging_product: "whatsapp";
  recipient_type: "individual";
  to: string;
  type: "template";
  template: {
    name: string;
    language: {
      code: string;
    };
    components: [
      {
        type: "body";
        parameters: [
          WhatsAppTemplateTextParameter,
          WhatsAppTemplateTextParameter,
          WhatsAppTemplateTextParameter,
          WhatsAppTemplateTextParameter,
          WhatsAppTemplateTextParameter,
          WhatsAppTemplateTextParameter,
          WhatsAppTemplateTextParameter,
        ];
      },
      {
        type: "button";
        sub_type: "url";
        index: "0";
        parameters: [WhatsAppTemplateTextParameter];
      },
    ];
  };
}

export interface SendVendorOrderWhatsAppAlertInput
  extends Omit<StoreOrderAlertPayloadInput, "to"> {
  storeId: string;
  vendorPhone: string | null | undefined;
}

export type SendVendorOrderWhatsAppAlertResult =
  | {
      sent: true;
      skipped: false;
      httpStatus: number;
      messageId: string | null;
    }
  | {
      sent: false;
      skipped: true;
      reason:
        | "whatsapp_cloud_disabled"
        | "missing_whatsapp_credentials"
        | "invalid_vendor_phone";
    }
  | {
      sent: false;
      skipped: false;
      httpStatus: number | null;
      metaErrorCode: number | string | null;
      metaErrorMessage: string | null;
    };

/**
 * Determines whether WhatsApp Cloud API order alerts are enabled.
 * Explicit `WHATSAPP_CLOUD_ENABLED` ("true"/"false") overrides runtime defaults;
 * when omitted, falls back to `isPlatformLive()`.
 */
export function isWhatsAppCloudEnabled(): boolean {
  const raw = process.env.WHATSAPP_CLOUD_ENABLED?.trim().toLowerCase();
  if (raw === "true") return true;
  if (raw === "false") return false;
  return isPlatformLive();
}

/**
 * Returns true unless the seller has explicitly opted out (`new_order: false`).
 */
export function wantsNewOrderNotifications(notifications: unknown): boolean {
  if (typeof notifications !== "object" || notifications === null) return true;
  return (notifications as Record<string, unknown>)["new_order"] !== false;
}

/**
 * Normalizes a seller's `notifications` JSON record and defaults `new_order`
 * to `true` when omitted so UI state and runtime dispatch stay aligned.
 */
export function normalizeSellerNotifications(
  raw: unknown,
): Record<string, boolean> {
  const base: Record<string, boolean> = {};
  if (typeof raw === "object" && raw !== null && !Array.isArray(raw)) {
    for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
      if (typeof value === "boolean") {
        base[key] = value;
      }
    }
  }
  if (base.new_order === undefined) {
    base.new_order = true;
  }
  return base;
}

function extractWhatsAppFromSocialLinks(socialLinks: unknown): string | null {
  if (
    typeof socialLinks !== "object" ||
    socialLinks === null ||
    Array.isArray(socialLinks)
  ) {
    return null;
  }

  const raw = (socialLinks as Record<string, unknown>).whatsapp;
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (
    /^https?:\/\//i.test(trimmed) ||
    /^(?:wa\.me|api\.whatsapp\.com|web\.whatsapp\.com)\b/i.test(trimmed)
  ) {
    try {
      const url = new URL(
        /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`,
      );
      const queryPhone = url.searchParams.get("phone")?.trim();
      if (queryPhone) return queryPhone;

      const pathSegment = url.pathname.replace(/^\/+/, "").split("/")[0]?.trim();
      if (pathSegment) return pathSegment;
    } catch {
      return trimmed;
    }
    return null;
  }

  return trimmed;
}

/**
 * Resolves the best phone number for vendor WhatsApp alerts, preferring
 * `storePhone`, then `socialLinks.whatsapp`, then `ownerPhone`.
 */
export function resolveVendorAlertPhone(input: {
  storePhone?: string | null;
  socialLinks?: unknown;
  ownerPhone?: string | null;
}): string | null {
  const storePhone = input.storePhone?.trim() || "";
  if (storePhone) return storePhone;

  const socialWhatsApp = extractWhatsAppFromSocialLinks(input.socialLinks);
  if (socialWhatsApp) return socialWhatsApp;

  const ownerPhone = input.ownerPhone?.trim() || "";
  return ownerPhone || null;
}

/**
 * Normalizes a phone number to Meta E.164 digits without a leading `+`.
 * Converts 11-digit Nigerian local numbers (`0803...`, `070...`, `081...`,
 * `090...`, `091...`, etc.) to `234...` and accepts valid international
 * numbers (10–15 digits). Returns `null` if the input is invalid.
 */
export function normalizeWhatsAppRecipient(
  phone: string | null | undefined,
): string | null {
  if (typeof phone !== "string") return null;
  const trimmed = phone.trim();
  if (!trimmed) return null;

  const stripped = trimmed.replace(/^\+/, "").replace(/[\s\-()]+/g, "");
  if (!/^\d+$/.test(stripped)) return null;

  if (stripped.startsWith("0")) {
    return /^0[1-9]\d{9}$/.test(stripped) ? `234${stripped.slice(1)}` : null;
  }

  return /^\d{10,15}$/.test(stripped) ? stripped : null;
}

function cleanAndTruncate(text: string, maxLength: number): string {
  const safeMax = Math.max(1, Math.trunc(maxLength));
  if (text.length <= safeMax) return text;
  if (safeMax <= 3) return text.slice(0, safeMax);
  return `${text.slice(0, safeMax - 3).trimEnd()}...`;
}

function normalizeSingleLineText(value: string): string {
  const segments = value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .split(/[\r\n\t]+/)
    .map((segment) =>
      segment.replace(/\s+/g, " ").trim().replace(/,+$/, "").trim(),
    )
    .filter(Boolean);

  return segments.join(", ").replace(/\s+/g, " ").trim();
}

/**
 * Sanitizes a Meta template text parameter so it contains zero `\r`, `\n`,
 * `\t`, empty strings, or 4+ consecutive spaces, and fits within `maxLength`.
 */
export function sanitizeWhatsAppParam(
  value: string | null | undefined,
  maxLength = 160,
  fallback = "Not provided",
): string {
  const cleaned =
    typeof value === "string" ? normalizeSingleLineText(value) : "";

  if (cleaned) {
    return cleanAndTruncate(cleaned, maxLength);
  }

  const cleanedFallback = normalizeSingleLineText(fallback) || "Not provided";
  return cleanAndTruncate(cleanedFallback, maxLength);
}

/**
 * Formats an order total into Naira (e.g. `₦24,500` or `₦24,500.50`).
 */
export function formatNairaOrderTotal(
  amount: string | number | null | undefined,
  currency?: string | null,
): string {
  const numeric =
    typeof amount === "number" ? amount : Number(String(amount ?? "").trim());
  if (!Number.isFinite(numeric)) return "₦0";

  const fractionDigits = Number.isInteger(numeric) ? 0 : 2;
  const code = (currency ?? "NGN").trim().toUpperCase() || "NGN";

  if (code === "NGN") {
    return `₦${numeric.toLocaleString("en-NG", {
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: 2,
    })}`;
  }

  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: code,
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: 2,
  }).format(numeric);
}

/**
 * Maps stored order payment status & method into a concise human-readable label.
 */
export function formatOrderPaymentStatusLabel(input: {
  paymentStatus?: string | null;
  paymentMethod?: string | null;
}): string {
  const status = (input.paymentStatus ?? "").trim().toLowerCase();
  const method = (input.paymentMethod ?? "").trim().toLowerCase();

  if (status === "paid") {
    return method === "cash_on_delivery" ? "Paid on Delivery" : "Paid Online";
  }
  if (method === "cash_on_delivery" || method === "pod") {
    return "Pay on Delivery";
  }
  if (
    method === "bank_transfer" ||
    method === "manual_transfer" ||
    method === "transfer"
  ) {
    return "Pending Bank Transfer";
  }
  if (method === "whatsapp") {
    return "Pending WhatsApp Order";
  }
  if (status === "failed") return "Payment Failed";
  if (status === "refunded") return "Refunded";
  if (status === "disputed") return "Disputed";

  return "Pending Payment";
}

/**
 * Formats customer name and phone as `"Amina Bello (+2348031234567)"`.
 */
export function formatCustomerContactParam(
  name?: string | null,
  phone?: string | null,
): string {
  const cleanName =
    typeof name === "string" ? normalizeSingleLineText(name) : "";
  const normalizedPhone = normalizeWhatsAppRecipient(phone);
  const formattedPhone = normalizedPhone
    ? `+${normalizedPhone}`
    : typeof phone === "string"
      ? normalizeSingleLineText(phone)
      : "";

  if (cleanName && formattedPhone) {
    return sanitizeWhatsAppParam(
      `${cleanName} (${formattedPhone})`,
      160,
      "Guest Customer",
    );
  }
  if (cleanName) {
    return sanitizeWhatsAppParam(cleanName, 160, "Guest Customer");
  }
  if (formattedPhone) {
    return sanitizeWhatsAppParam(formattedPhone, 160, "Guest Customer");
  }
  return "Guest Customer";
}

/**
 * Builds a single-line items summary of up to 3 items formatted as
 * `"{qty}x {name} ({variant})"`, appending `" (+N more)"` when >3 items exist.
 */
export function formatOrderItemsSummary(
  items: ReadonlyArray<OrderAlertItemInput>,
): string {
  if (!items.length) return "Order items";

  const visibleParts = items.slice(0, MAX_ITEMS_IN_SUMMARY).map((item) => {
    const qty = Math.max(1, Math.trunc(Number(item.quantity) || 1));
    const name = sanitizeWhatsAppParam(item.name, 80, "Item");
    const rawVariant =
      typeof item.option === "string" ? normalizeSingleLineText(item.option) : "";
    const variant = rawVariant ? cleanAndTruncate(rawVariant, 40) : "";

    return variant ? `${qty}x ${name} (${variant})` : `${qty}x ${name}`;
  });

  const baseSummary = visibleParts.join(", ");
  const extraCount = items.length - MAX_ITEMS_IN_SUMMARY;

  if (extraCount <= 0) {
    return sanitizeWhatsAppParam(
      baseSummary,
      MAX_ITEMS_SUMMARY_LENGTH,
      "Order items",
    );
  }

  const suffix = ` (+${extraCount} more)`;
  const normalizedBase = normalizeSingleLineText(baseSummary);

  if (normalizedBase.length + suffix.length <= MAX_ITEMS_SUMMARY_LENGTH) {
    return `${normalizedBase}${suffix}`;
  }

  const prefixLimit = Math.max(10, MAX_ITEMS_SUMMARY_LENGTH - suffix.length);
  const truncatedPrefix = cleanAndTruncate(normalizedBase, prefixLimit);
  return `${truncatedPrefix}${suffix}`;
}

/**
 * Builds the exact Meta Cloud API payload for the `store_new_order_alert`
 * utility template: 7 ordered body text parameters + 1 dynamic URL button
 * parameter containing only `order.id`.
 */
export function buildStoreOrderAlertPayload(
  input: StoreOrderAlertPayloadInput,
): StoreOrderAlertPayload {
  const recipient =
    normalizeWhatsAppRecipient(input.to) ?? input.to.replace(/\D/g, "");
  const templateName =
    input.templateName?.trim() ||
    process.env.WHATSAPP_ORDER_TEMPLATE_NAME?.trim() ||
    DEFAULT_TEMPLATE_NAME;
  const templateLang =
    input.templateLang?.trim() ||
    process.env.WHATSAPP_ORDER_TEMPLATE_LANG?.trim() ||
    DEFAULT_TEMPLATE_LANG;

  const cleanOrderId = sanitizeWhatsAppParam(input.orderId, 128, "order");
  const rawOrderRef = (input.orderReference ?? "").trim().replace(/^#+/, "");
  const orderRefFallback = cleanOrderId.replace(/^#+/, "") || "Order";

  const param1StoreName = sanitizeWhatsAppParam(
    input.storeName,
    100,
    "your store",
  );
  const param2OrderRef = sanitizeWhatsAppParam(
    rawOrderRef || orderRefFallback,
    64,
    orderRefFallback,
  );
  const param3Total = sanitizeWhatsAppParam(
    formatNairaOrderTotal(input.totalAmount, input.currency),
    40,
    "₦0",
  );
  const param4PaymentStatus = sanitizeWhatsAppParam(
    formatOrderPaymentStatusLabel({
      paymentStatus: input.paymentStatus,
      paymentMethod: input.paymentMethod,
    }),
    64,
    "Pending Payment",
  );
  const param5Customer = formatCustomerContactParam(
    input.customerName,
    input.customerPhone,
  );
  const param6Items = formatOrderItemsSummary(input.items);
  const param7Address = sanitizeWhatsAppParam(
    input.deliveryAddress,
    160,
    "Pickup / Not provided",
  );

  return {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to: recipient,
    type: "template",
    template: {
      name: templateName,
      language: {
        code: templateLang,
      },
      components: [
        {
          type: "body",
          parameters: [
            { type: "text", text: param1StoreName },
            { type: "text", text: param2OrderRef },
            { type: "text", text: param3Total },
            { type: "text", text: param4PaymentStatus },
            { type: "text", text: param5Customer },
            { type: "text", text: param6Items },
            { type: "text", text: param7Address },
          ],
        },
        {
          type: "button",
          sub_type: "url",
          index: "0",
          parameters: [{ type: "text", text: cleanOrderId }],
        },
      ],
    },
  };
}

/**
 * Dispatches `store_new_order_alert` to the vendor via Meta Cloud API.
 * Never throws; skips cleanly when disabled, misconfigured, or given an
 * invalid phone number, and logs structured JSON for Vercel observability.
 */
export async function sendVendorOrderWhatsAppAlert(
  input: SendVendorOrderWhatsAppAlertInput,
): Promise<SendVendorOrderWhatsAppAlertResult> {
  const cloudEnabled = isWhatsAppCloudEnabled();
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim() || "";
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim() || "";
  const wabaId = process.env.WHATSAPP_WABA_ID?.trim() || undefined;

  if (!cloudEnabled) {
    console.info(
      JSON.stringify({
        event: "whatsapp_order_alert_skipped",
        reason: "whatsapp_cloud_disabled",
        orderId: input.orderId,
        storeId: input.storeId,
      }),
    );
    return {
      sent: false,
      skipped: true,
      reason: "whatsapp_cloud_disabled",
    };
  }

  if (!accessToken || !phoneNumberId) {
    console.info(
      JSON.stringify({
        event: "whatsapp_order_alert_skipped",
        reason: "missing_whatsapp_credentials",
        orderId: input.orderId,
        storeId: input.storeId,
        hasAccessToken: Boolean(accessToken),
        hasPhoneNumberId: Boolean(phoneNumberId),
      }),
    );
    return {
      sent: false,
      skipped: true,
      reason: "missing_whatsapp_credentials",
    };
  }

  const recipient = normalizeWhatsAppRecipient(input.vendorPhone);
  if (!recipient) {
    console.info(
      JSON.stringify({
        event: "whatsapp_order_alert_skipped",
        reason: "invalid_vendor_phone",
        orderId: input.orderId,
        storeId: input.storeId,
      }),
    );
    return {
      sent: false,
      skipped: true,
      reason: "invalid_vendor_phone",
    };
  }

  const apiVersion =
    process.env.WHATSAPP_API_VERSION?.trim() || DEFAULT_API_VERSION;
  const endpoint = `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`;
  const payload = buildStoreOrderAlertPayload({
    ...input,
    to: recipient,
  });

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(WHATSAPP_TIMEOUT_MS),
    });

    const rawText = await response.text();
    type MetaGraphResponse = {
      messages?: Array<{ id?: string }>;
      error?: {
        code?: number | string;
        error_subcode?: number | string;
        message?: string;
        fbtrace_id?: string;
      };
    };
    let parsed: MetaGraphResponse | null = null;

    if (rawText) {
      try {
        parsed = JSON.parse(rawText) as MetaGraphResponse;
      } catch {
        parsed = null;
      }
    }

    if (!response.ok) {
      const metaErrorCode = parsed?.error?.code ?? null;
      const metaErrorMessage =
        parsed?.error?.message ?? (rawText ? rawText.slice(0, 300) : null);

      console.error(
        JSON.stringify({
          event: "whatsapp_order_alert_failed",
          orderId: input.orderId,   
          storeId: input.storeId,
          wabaId,
          templateName: payload.template.name,
          templateLang: payload.template.language.code,
          httpStatus: response.status,
          metaErrorCode,
          metaErrorSubcode: parsed?.error?.error_subcode ?? null,
          metaErrorMessage,
          fbtraceId: parsed?.error?.fbtrace_id ?? null,
        }),
      );

      return {
        sent: false,
        skipped: false,
        httpStatus: response.status,
        metaErrorCode,
        metaErrorMessage,
      };
    }

    const messageId = parsed?.messages?.[0]?.id ?? null;
    console.info(
      JSON.stringify({
        event: "whatsapp_order_alert_sent",
        orderId: input.orderId,
        storeId: input.storeId,
        wabaId,
        templateName: payload.template.name,
        templateLang: payload.template.language.code,
        httpStatus: response.status,
        messageId,
      }),
    );

    return {
      sent: true,
      skipped: false,
      httpStatus: response.status,
      messageId,
    };
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "whatsapp_order_alert_error",
        orderId: input.orderId,
        storeId: input.storeId,
        wabaId,
        templateName: payload.template.name,
        templateLang: payload.template.language.code,
        httpStatus: null,
        metaErrorCode: null,
        metaErrorMessage:
          error instanceof Error ? error.message : String(error),
        errorName: error instanceof Error ? error.name : "UnknownError",
      }),
    );

    return {
      sent: false,
      skipped: false,
      httpStatus: null,
      metaErrorCode: null,
      metaErrorMessage:
        error instanceof Error ? error.message : String(error),
    };
  }
}
