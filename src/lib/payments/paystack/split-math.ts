// src/lib/payments/paystack/split-math.ts
//
// Pure, zero-DB-dependency NGN money conversion, Paystack fee estimation,
// safe subaccount split calculation, order reference generation, and
// Starter Business ₦8M cumulative cap tracking.

import { randomBytes } from "node:crypto";

export const PAYSTACK_MIN_ORDER_KOBO = 10_000; // ₦100.00
export const PAYSTACK_NGN_WAIVER_THRESHOLD_KOBO = 250_000; // ₦2,500.00
export const PAYSTACK_NGN_FLAT_FEE_KOBO = 10_000; // ₦100.00
export const PAYSTACK_NGN_FEE_CAP_KOBO = 200_000; // ₦2,000.00

export type PaystackFeeBearer = "subaccount" | "account";
export type StarterCapAlertLevel = "OK" | "WARN_50" | "CRITICAL_80" | "CAPPED";

export class PaystackSplitError extends Error {
  readonly code:
    | "INVALID_AMOUNT"
    | "INVALID_PERCENTAGE"
    | "BELOW_MINIMUM_AMOUNT";

  constructor(
    message: string,
    code: "INVALID_AMOUNT" | "INVALID_PERCENTAGE" | "BELOW_MINIMUM_AMOUNT",
  ) {
    super(message);
    this.name = "PaystackSplitError";
    this.code = code;
  }
}

const POSITIVE_DECIMAL_RE = /^\d+(?:\.\d+)?$/;

/**
 * Converts a Naira decimal value (string, number, or Prisma Decimal-like object)
 * into exact integer kobo with zero floating-point drift.
 */
export function toKobo(
  internalAmount: string | number | { toString(): string },
): number {
  let raw: string;
  if (typeof internalAmount === "number") {
    if (!Number.isFinite(internalAmount) || internalAmount < 0) {
      throw new PaystackSplitError(
        `Invalid Naira amount: "${internalAmount}".`,
        "INVALID_AMOUNT",
      );
    }
    raw = internalAmount.toFixed(2);
  } else {
    raw = String(internalAmount).trim();
  }

  if (!POSITIVE_DECIMAL_RE.test(raw)) {
    throw new PaystackSplitError(
      `Invalid Naira amount: "${raw}".`,
      "INVALID_AMOUNT",
    );
  }

  const [wholePart, fracPart = ""] = raw.split(".");
  const whole = Number(wholePart);
  if (!Number.isSafeInteger(whole)) {
    throw new PaystackSplitError(
      `Naira amount exceeds safe integer range: "${raw}".`,
      "INVALID_AMOUNT",
    );
  }

  let kobo: number;
  if (fracPart.length > 2) {
    const firstTwo = Number(fracPart.slice(0, 2));
    const thirdDigit = Number(fracPart[2] ?? "0");
    const base = whole * 100 + firstTwo;
    kobo = thirdDigit >= 5 ? base + 1 : base;
  } else {
    kobo = whole * 100 + Number(fracPart.padEnd(2, "0"));
  }

  if (!Number.isSafeInteger(kobo)) {
    throw new PaystackSplitError(
      `Converted kobo amount exceeds safe integer range: "${raw}".`,
      "INVALID_AMOUNT",
    );
  }

  return kobo;
}

/**
 * Converts exact integer kobo back into a canonical 2-decimal Naira string
 * (e.g. `250050` -> `"2500.50"`).
 */
export function fromKobo(kobo: number): string {
  if (!Number.isSafeInteger(kobo)) {
    throw new PaystackSplitError(
      `Invalid integer kobo value: "${kobo}".`,
      "INVALID_AMOUNT",
    );
  }

  const negative = kobo < 0;
  const abs = Math.abs(kobo);
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, "0");
  return `${negative ? "-" : ""}${whole}.${frac}`;
}

/**
 * Estimates Paystack's local Nigerian transaction fee in kobo:
 *   - 1.5% + ₦100 flat fee
 *   - ₦100 flat fee is waived for transactions strictly below ₦2,500
 *   - Total fee is capped at ₦2,000
 */
export function estimatePaystackNgnFeeKobo(amountKobo: number): number {
  if (!Number.isSafeInteger(amountKobo) || amountKobo < 0) {
    throw new PaystackSplitError(
      `Invalid transaction amount in kobo: "${amountKobo}".`,
      "INVALID_AMOUNT",
    );
  }
  if (amountKobo === 0) return 0;

  // Exact integer ceiling of 1.5% = (amountKobo * 15) / 1000
  const percentageFee = Math.ceil((amountKobo * 15) / 1000);
  const flatFee =
    amountKobo < PAYSTACK_NGN_WAIVER_THRESHOLD_KOBO
      ? 0
      : PAYSTACK_NGN_FLAT_FEE_KOBO;

  return Math.min(PAYSTACK_NGN_FEE_CAP_KOBO, percentageFee + flatFee);
}

export interface ComputePaystackSplitInput {
  grossKobo: number;
  platformPercentageCharge: number;
  platformFeeCapKobo?: number;
  minOrderKobo?: number;
}

export interface ComputePaystackSplitResult {
  grossKobo: number;
  platformPercentageCharge: number;
  platformShareKobo: number;
  subaccountShareKobo: number;
  estimatedFeeKobo: number;
  bearer: PaystackFeeBearer;
  bearerFallbackApplied: boolean;
  estimatedVendorNetKobo: number;
  estimatedPlatformNetKobo: number;
}

/**
 * Computes Paystack subaccount split shares and safe fee bearer.
 *
 * Sets `bearer: "subaccount"` ONLY when `subaccountShareKobo > estimatedFeeKobo`;
 * otherwise safely falls back to `bearer: "account"` so Paystack never rejects the
 * initialization with `400 Bad Request` ("Transaction charge cannot exceed subaccount share").
 * Rejects sub-minimum orders (< ₦100 default or <= estimated gateway fee).
 */
export function computePaystackSplit(
  input: ComputePaystackSplitInput,
): ComputePaystackSplitResult {
  const {
    grossKobo,
    platformPercentageCharge,
    platformFeeCapKobo,
    minOrderKobo = PAYSTACK_MIN_ORDER_KOBO,
  } = input;

  if (!Number.isSafeInteger(grossKobo) || grossKobo <= 0) {
    throw new PaystackSplitError(
      `grossKobo must be a positive integer (received "${grossKobo}").`,
      "INVALID_AMOUNT",
    );
  }

  if (
    !Number.isFinite(platformPercentageCharge) ||
    platformPercentageCharge < 0 ||
    platformPercentageCharge > 100
  ) {
    throw new PaystackSplitError(
      `platformPercentageCharge must be between 0 and 100 (received "${platformPercentageCharge}").`,
      "INVALID_PERCENTAGE",
    );
  }

  const estimatedFeeKobo = estimatePaystackNgnFeeKobo(grossKobo);
  if (grossKobo < minOrderKobo || grossKobo <= estimatedFeeKobo) {
    throw new PaystackSplitError(
      `Order amount (${fromKobo(grossKobo)} NGN) is below the minimum supported Paystack checkout amount (${fromKobo(minOrderKobo)} NGN).`,
      "BELOW_MINIMUM_AMOUNT",
    );
  }

  // Basis-point integer arithmetic (1% = 100 bps, 100% = 10,000 bps)
  const scaledBps = Math.round(platformPercentageCharge * 100);
  const rawPlatformShareKobo = Math.floor((grossKobo * scaledBps + 5_000) / 10_000);
  const platformShareKobo =
    typeof platformFeeCapKobo === "number" &&
    Number.isInteger(platformFeeCapKobo) &&
    platformFeeCapKobo > 0
      ? Math.min(rawPlatformShareKobo, platformFeeCapKobo)
      : rawPlatformShareKobo;
  const subaccountShareKobo = grossKobo - platformShareKobo;

  const canSubaccountBearFee = subaccountShareKobo > estimatedFeeKobo;
  const bearer: PaystackFeeBearer = canSubaccountBearFee
    ? "subaccount"
    : "account";

  return {
    grossKobo,
    platformPercentageCharge,
    platformShareKobo,
    subaccountShareKobo,
    estimatedFeeKobo,
    bearer,
    bearerFallbackApplied: !canSubaccountBearFee,
    estimatedVendorNetKobo:
      bearer === "subaccount"
        ? subaccountShareKobo - estimatedFeeKobo
        : subaccountShareKobo,
    estimatedPlatformNetKobo:
      bearer === "account"
        ? platformShareKobo - estimatedFeeKobo
        : platformShareKobo,
  };
}

/**
 * Generates a unique, URL-safe Paystack transaction reference (`<= 100` chars).
 */
export function buildOrderPaymentReference(
  orderId: string,
  attemptNumber: number,
): string {
  const sanitizedId = orderId.trim().replace(/[^a-zA-Z0-9_-]/g, "");
  if (!sanitizedId) {
    throw new PaystackSplitError(
      "orderId must contain at least one URL-safe character.",
      "INVALID_AMOUNT",
    );
  }
  if (!Number.isInteger(attemptNumber) || attemptNumber < 1) {
    throw new PaystackSplitError(
      `attemptNumber must be a positive integer (received "${attemptNumber}").`,
      "INVALID_AMOUNT",
    );
  }

  const attemptTag = `a${attemptNumber}`;
  const entropy = randomBytes(4).toString("hex");
  const maxOrderSlice = 100 - "se_ord_".length - attemptTag.length - entropy.length - 2;
  const shortOrderId = sanitizedId.slice(0, Math.max(8, maxOrderSlice));
  return `se_ord_${shortOrderId}_${attemptTag}_${entropy}`;
}

export interface StarterCapProgress {
  usedPct: number;
  remainingNgn: number | null;
  alertLevel: StarterCapAlertLevel;
}

/**
 * Tracks Paystack Starter Business cumulative volume against the ₦8,000,000 cap.
 * Set `capNgn = 0` once upgraded to Registered Business (uncapped).
 */
export function computeStarterCapProgress(
  processedNgn: number,
  capNgn: number,
): StarterCapProgress {
  const safeProcessed =
    Number.isFinite(processedNgn) && processedNgn > 0 ? processedNgn : 0;

  if (!Number.isFinite(capNgn) || capNgn <= 0) {
    return {
      usedPct: 0,
      remainingNgn: null,
      alertLevel: "OK",
    };
  }

  const rawPct = (safeProcessed / capNgn) * 100;
  const usedPct = Number(rawPct.toFixed(2));
  const remainingNgn = Number(Math.max(0, capNgn - safeProcessed).toFixed(2));

  let alertLevel: StarterCapAlertLevel = "OK";
  if (rawPct >= 100) {
    alertLevel = "CAPPED";
  } else if (rawPct >= 80) {
    alertLevel = "CRITICAL_80";
  } else if (rawPct >= 50) {
    alertLevel = "WARN_50";
  }

  return {
    usedPct,
    remainingNgn,
    alertLevel,
  };
}
