// src/lib/checkout/order-confirmation-helpers.ts
//
// Pure helpers shared between UnifiedCheckoutFlow, UnifiedOrderConfirmation,
// and unit tests: authoritative confirmation state derivation, exact kobo
// checkout totals, address formatting, Nigerian states list, and WhatsApp
// order message builders.

import { decimalToMinorUnits } from "@/src/lib/bachs/money";
import type { CheckoutCartItem } from "@/src/lib/checkout/cart-engine";
import type { NormalizedCheckoutValues } from "@/src/lib/checkout/validation";

export const ORDER_POLL_INTERVAL_MS = 2500;
export const ORDER_POLL_MAX_ATTEMPTS = 8; // 8 × 2.5s = 20s bounded poll

export type OrderConfirmationState =
  | "confirming"
  | "confirmed"
  | "incomplete";

export interface DeriveOrderConfirmationInput {
  paymentMethod?: string | null;
  paymentStatus: string;
  status: string;
  attemptStatus?: string | null;
  wasCancelled?: boolean;
  pollCount: number;
  maxPollAttempts?: number;
}

/**
 * Strictly derives the UI state from authoritative server-side order & attempt
 * fields. Never marks an order confirmed from URL query parameters alone.
 */
export function deriveOrderConfirmationState(
  input: DeriveOrderConfirmationInput,
): OrderConfirmationState {
  const paymentMethod = (input.paymentMethod ?? "online").toLowerCase();
  const paymentStatus = (input.paymentStatus ?? "pending").toLowerCase();
  const status = (input.status ?? "pending").toLowerCase();
  const attemptStatus = (input.attemptStatus ?? "").toUpperCase();
  const maxAttempts = input.maxPollAttempts ?? ORDER_POLL_MAX_ATTEMPTS;

  if (paymentMethod === "cash_on_delivery") {
    if (status === "cancelled" || status === "abandoned") {
      return "incomplete";
    }
    return "confirmed";
  }

  if (paymentStatus === "paid") {
    return "confirmed";
  }

  if (
    paymentStatus === "failed" ||
    attemptStatus === "FAILED" ||
    attemptStatus === "ABANDONED" ||
    status === "cancelled" ||
    status === "abandoned" ||
    Boolean(input.wasCancelled) ||
    input.pollCount >= maxAttempts
  ) {
    return "incomplete";
  }

  return "confirming";
}

export interface ComputeCheckoutTotalsInput {
  subtotalKobo: number;
  discountAmountNaira?: number | null;
  discountPercentage?: number | null;
  deliveryFeeNaira?: number | null;
}

export interface ComputedCheckoutTotals {
  subtotalKobo: number;
  discountKobo: number;
  deliveryFeeKobo: number;
  totalKobo: number;
  subtotal: number;
  discount: number;
  deliveryFee: number;
  total: number;
}

function safePositiveNairaToKobo(value: number | null | undefined): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    return 0;
  }
  return decimalToMinorUnits(Math.round(value * 100) / 100);
}

/**
 * Computes exact coupon discount, delivery fee, and grand total in integer
 * kobo, matching the server-side rounding in `prepareValidatedOrderData`.
 */
export function computeCheckoutTotalsKobo(
  input: ComputeCheckoutTotalsInput,
): ComputedCheckoutTotals {
  const subtotalKobo = Math.max(
    0,
    Number.isFinite(input.subtotalKobo) ? Math.round(input.subtotalKobo) : 0,
  );

  let discountKobo = 0;
  if (
    typeof input.discountAmountNaira === "number" &&
    Number.isFinite(input.discountAmountNaira) &&
    input.discountAmountNaira > 0
  ) {
    discountKobo = safePositiveNairaToKobo(input.discountAmountNaira);
  } else if (
    typeof input.discountPercentage === "number" &&
    Number.isFinite(input.discountPercentage) &&
    input.discountPercentage > 0
  ) {
    const pctBps = Math.round(input.discountPercentage * 100);
    discountKobo = Math.floor((subtotalKobo * pctBps + 5000) / 10000);
  }

  if (discountKobo > subtotalKobo) {
    discountKobo = subtotalKobo;
  }

  const deliveryFeeKobo = safePositiveNairaToKobo(input.deliveryFeeNaira);
  const netSubtotalKobo = Math.max(0, subtotalKobo - discountKobo);
  const totalKobo = netSubtotalKobo + deliveryFeeKobo;

  return {
    subtotalKobo,
    discountKobo,
    deliveryFeeKobo,
    totalKobo,
    subtotal: subtotalKobo / 100,
    discount: discountKobo / 100,
    deliveryFee: deliveryFeeKobo / 100,
    total: totalKobo / 100,
  };
}

/**
 * Combines street address, city, and state into a single clean delivery line
 * stored on `Customer.address`.
 */
export function composeCustomerDeliveryAddress(
  normalized: Pick<NormalizedCheckoutValues, "address" | "city" | "state">,
): string {
  return [normalized.address, normalized.city, normalized.state]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(", ");
}

function formatPlainNaira(amount: number): string {
  const safe =
    typeof amount === "number" && Number.isFinite(amount) && amount >= 0
      ? amount
      : 0;
  const rounded = Math.round(safe * 100) / 100;
  const hasKobo = Math.round(rounded * 100) % 100 !== 0;
  return `₦${new Intl.NumberFormat("en-NG", {
    minimumFractionDigits: hasKobo ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(rounded)}`;
}

export interface BuildWhatsAppOrderMessageInput {
  storeName: string;
  orderRef: string;
  items: Pick<
    CheckoutCartItem,
    "name" | "variantName" | "quantity" | "unitPrice"
  >[];
  subtotal: number;
  discount: number;
  deliveryFee: number;
  total: number;
  deliveryAreaLabel?: string | null;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  deliveryNote?: string;
}

/**
 * Formats a clean pre-filled WhatsApp message for a newly saved WhatsApp /
 * Pay-on-Delivery order, including the saved order reference.
 */
export function buildWhatsAppOrderMessage(
  input: BuildWhatsAppOrderMessageInput,
): string {
  const lines: string[] = [
    `Hello ${input.storeName}, I just placed an order (#${input.orderRef}):`,
    "",
  ];

  for (const item of input.items) {
    const variant = item.variantName ? ` (${item.variantName})` : "";
    const lineTotal = (Math.round(item.unitPrice * 100) * item.quantity) / 100;
    lines.push(
      `• ${item.quantity}x ${item.name}${variant} — ${formatPlainNaira(lineTotal)}`,
    );
  }

  lines.push("");
  lines.push(`Subtotal: ${formatPlainNaira(input.subtotal)}`);
  if (input.discount > 0) {
    lines.push(`Discount: -${formatPlainNaira(input.discount)}`);
  }
  lines.push(
    `Delivery: ${input.deliveryFee > 0 ? formatPlainNaira(input.deliveryFee) : "Free"}${input.deliveryAreaLabel ? ` (${input.deliveryAreaLabel})` : ""}`,
  );
  lines.push(`Total: ${formatPlainNaira(input.total)}`);
  lines.push("");
  lines.push(`Name: ${input.customerName}`);
  lines.push(`Phone: ${input.customerPhone}`);
  lines.push(`Address: ${input.deliveryAddress}`);
  if (input.deliveryNote?.trim()) {
    lines.push(`Note: ${input.deliveryNote.trim()}`);
  }

  return lines.join("\n");
}

/**
 * Formats a concise follow-up WhatsApp message from the order confirmation or
 * incomplete-payment recovery screen.
 */
export function buildWhatsAppOrderFollowUpMessage(params: {
  storeName: string;
  orderRef: string;
  totalFormatted: string;
  mode: "confirmed" | "retry_fallback";
}): string {
  if (params.mode === "retry_fallback") {
    return [
      `Hello ${params.storeName}, I saved order #${params.orderRef} (${params.totalFormatted}) and would like to complete payment via WhatsApp.`,
    ].join("\n");
  }
  return [
    `Hello ${params.storeName}, I'm following up on my order #${params.orderRef} (${params.totalFormatted}).`,
  ].join("\n");
}

export const NIGERIAN_STATES = [
  "Lagos",
  "Abuja (FCT)",
  "Abia",
  "Adamawa",
  "Akwa Ibom",
  "Anambra",
  "Bauchi",
  "Bayelsa",
  "Benue",
  "Borno",
  "Cross River",
  "Delta",
  "Ebonyi",
  "Edo",
  "Ekiti",
  "Enugu",
  "Gombe",
  "Imo",
  "Jigawa",
  "Kaduna",
  "Kano",
  "Katsina",
  "Kebbi",
  "Kogi",
  "Kwara",
  "Nasarawa",
  "Niger",
  "Ogun",
  "Ondo",
  "Osun",
  "Oyo",
  "Plateau",
  "Rivers",
  "Sokoto",
  "Taraba",
  "Yobe",
  "Zamfara",
] as const;
