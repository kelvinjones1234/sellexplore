// src/lib/wholesale/pricing.ts
// Dependency-free wholesale-to-reseller pricing & rounding engine.
// Uses exact integer arithmetic in minor currency units (kobo = 1/100 NGN)
// and basis points (1/100 of 1%) to avoid floating-point drift when rounding.

export type WholesaleMarkupType = "FIXED" | "PERCENT";

export const WHOLESALE_ROUND_TO_OPTIONS = [0, 100, 500, 1000] as const;
export type WholesaleRoundTo = (typeof WHOLESALE_ROUND_TO_OPTIONS)[number];

export type NumericPriceInput = number | string | { toString(): string };

/** Matches PostgreSQL DECIMAL(10, 2) maximum representable value. */
export const MAX_WHOLESALE_PRICE = 99_999_999.99;
export const MAX_FIXED_MARKUP = 99_999_999.99;
export const MAX_PERCENT_MARKUP = 1_000;

const ZERO_BIGINT = BigInt(0);
const ONE_BIGINT = BigInt(1);
const TWO_BIGINT = BigInt(2);
const HUNDRED_BIGINT = BigInt(100);
const MAX_PRICE_MINOR = BigInt(9_999_999_999); // 99,999,999.99 * 100
const MAX_FIXED_MARKUP_MINOR = BigInt(9_999_999_999);
const MAX_PERCENT_BPS = BigInt(100_000); // 1,000.00% * 100
const BPS_SCALE = BigInt(10_000); // 100.00% in basis points

export type WholesalePricingErrorCode =
  | "INVALID_BASE_PRICE"
  | "INVALID_MARKUP_TYPE"
  | "INVALID_MARKUP_VALUE"
  | "INVALID_ROUND_TO"
  | "PRICE_EXCEEDS_MAX";

export class WholesalePricingError extends RangeError {
  readonly code: WholesalePricingErrorCode;

  constructor(code: WholesalePricingErrorCode, message: string) {
    super(message);
    this.name = "WholesalePricingError";
    this.code = code;
  }
}

export function isValidWholesaleMarkupType(
  value: unknown,
): value is WholesaleMarkupType {
  return value === "FIXED" || value === "PERCENT";
}

export function isValidWholesaleRoundTo(
  value: unknown,
): value is WholesaleRoundTo {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    (value === 0 || value === 100 || value === 500 || value === 1000)
  );
}

/**
 * Parses a non-negative decimal input (number, numeric string, or Prisma Decimal-like
 * object with `.toString()`) into exact minor units (1/100ths, half-up rounded).
 * Returns `null` if invalid, negative, NaN, or infinite.
 */
export function parseNonNegativeMinorUnits(
  input: NumericPriceInput | null | undefined,
): bigint | null {
  if (input === null || input === undefined) return null;

  let normalized: string;
  if (typeof input === "number") {
    if (!Number.isFinite(input) || input < 0) return null;
    if (Object.is(input, -0)) return ZERO_BIGINT;
    const raw = input.toString();
    normalized = /[eE]/.test(raw) ? input.toFixed(6) : raw;
  } else if (typeof input === "string") {
    normalized = input.trim();
  } else if (typeof input === "object" && typeof input.toString === "function") {
    normalized = input.toString().trim();
  } else {
    return null;
  }

  if (!normalized) return null;

  const match = /^(\d+)(?:\.(\d+))?$/.exec(normalized);
  if (!match) return null;

  const intPart = match[1];
  const fracPart = match[2] ?? "";

  const paddedFrac = `${fracPart}000`;
  const fracTwo = paddedFrac.slice(0, 2);
  const thirdDigit = paddedFrac.charCodeAt(2) - 48;
  const carry = thirdDigit >= 5 ? ONE_BIGINT : ZERO_BIGINT;

  return BigInt(intPart) * HUNDRED_BIGINT + BigInt(fracTwo) + carry;
}

export function minorUnitsToNumber(minor: bigint): number {
  return Number(minor) / 100;
}

export interface ValidateMarkupConfigInput {
  markupType: WholesaleMarkupType;
  markupValue: NumericPriceInput;
  roundTo?: number;
}

export type ValidateMarkupConfigResult =
  | {
      valid: true;
      markupType: WholesaleMarkupType;
      markupValue: number;
      roundTo: WholesaleRoundTo;
    }
  | {
      valid: false;
      code: WholesalePricingErrorCode;
      reason: string;
    };

export function validateMarkupConfig(
  input: ValidateMarkupConfigInput,
): ValidateMarkupConfigResult {
  if (!isValidWholesaleMarkupType(input.markupType)) {
    return {
      valid: false,
      code: "INVALID_MARKUP_TYPE",
      reason: 'Markup type must be "FIXED" or "PERCENT".',
    };
  }

  const roundTo = input.roundTo ?? 0;
  if (!isValidWholesaleRoundTo(roundTo)) {
    return {
      valid: false,
      code: "INVALID_ROUND_TO",
      reason: "Rounding step must be one of 0, 100, 500, or 1000.",
    };
  }

  const markupMinor = parseNonNegativeMinorUnits(input.markupValue);
  if (markupMinor === null) {
    return {
      valid: false,
      code: "INVALID_MARKUP_VALUE",
      reason: "Markup value must be a non-negative finite number.",
    };
  }

  if (input.markupType === "FIXED" && markupMinor > MAX_FIXED_MARKUP_MINOR) {
    return {
      valid: false,
      code: "INVALID_MARKUP_VALUE",
      reason: `Fixed markup cannot exceed ${MAX_FIXED_MARKUP.toLocaleString("en-US")}.`,
    };
  }

  if (input.markupType === "PERCENT" && markupMinor > MAX_PERCENT_BPS) {
    return {
      valid: false,
      code: "INVALID_MARKUP_VALUE",
      reason: `Percentage markup cannot exceed ${MAX_PERCENT_MARKUP}%.`,
    };
  }

  return {
    valid: true,
    markupType: input.markupType,
    markupValue: minorUnitsToNumber(markupMinor),
    roundTo,
  };
}

/**
 * Resolves the effective wholesale base cost for a source product:
 * uses `wholesalePrice` when set, otherwise falls back to `price`.
 */
export function resolveWholesaleBasePrice(
  price: NumericPriceInput,
  wholesalePrice?: NumericPriceInput | null,
): number {
  const hasExplicitWholesale =
    wholesalePrice !== null &&
    wholesalePrice !== undefined &&
    (typeof wholesalePrice !== "string" || wholesalePrice.trim().length > 0);

  const chosen = hasExplicitWholesale ? wholesalePrice : price;
  const minor = parseNonNegativeMinorUnits(chosen);

  if (minor === null) {
    throw new WholesalePricingError(
      "INVALID_BASE_PRICE",
      "Wholesale base price must be a non-negative finite number.",
    );
  }
  if (minor > MAX_PRICE_MINOR) {
    throw new WholesalePricingError(
      "PRICE_EXCEEDS_MAX",
      `Wholesale base price cannot exceed ${MAX_WHOLESALE_PRICE}.`,
    );
  }

  return minorUnitsToNumber(minor);
}

function computeMinorUnitBreakdown(
  basePrice: NumericPriceInput,
  markupType: WholesaleMarkupType,
  markupValue: NumericPriceInput,
  roundTo: WholesaleRoundTo = 0,
): { baseMinor: bigint; rawMinor: bigint; retailMinor: bigint } {
  const baseMinor = parseNonNegativeMinorUnits(basePrice);
  if (baseMinor === null) {
    throw new WholesalePricingError(
      "INVALID_BASE_PRICE",
      "Base price must be a non-negative finite number.",
    );
  }
  if (baseMinor > MAX_PRICE_MINOR) {
    throw new WholesalePricingError(
      "PRICE_EXCEEDS_MAX",
      `Base price cannot exceed ${MAX_WHOLESALE_PRICE}.`,
    );
  }

  const configCheck = validateMarkupConfig({ markupType, markupValue, roundTo });
  if (!configCheck.valid) {
    throw new WholesalePricingError(configCheck.code, configCheck.reason);
  }

  const markupMinor = parseNonNegativeMinorUnits(markupValue)!;

  let rawMinor: bigint;
  if (markupType === "FIXED") {
    rawMinor = baseMinor + markupMinor;
  } else {
    // base * (1 + percent / 100) = baseMinor * (10_000 + markupBps) / 10_000 (half-up)
    const numerator = baseMinor * (BPS_SCALE + markupMinor);
    rawMinor = (numerator + BPS_SCALE / TWO_BIGINT) / BPS_SCALE;
  }

  let retailMinor = rawMinor;
  if (roundTo > 0 && rawMinor > ZERO_BIGINT) {
    const stepMinor = BigInt(roundTo) * HUNDRED_BIGINT;
    retailMinor =
      ((rawMinor + stepMinor - ONE_BIGINT) / stepMinor) * stepMinor;
  }

  if (retailMinor > MAX_PRICE_MINOR) {
    throw new WholesalePricingError(
      "PRICE_EXCEEDS_MAX",
      `Computed reseller price exceeds the maximum allowed price (${MAX_WHOLESALE_PRICE}).`,
    );
  }

  return { baseMinor, rawMinor, retailMinor };
}

/**
 * Computes the final reseller retail price from a wholesale base price, markup
 * rule (`FIXED` or `PERCENT`), and optional ceiling rounding (`0`, `100`, `500`, `1000`).
 */
export function computeResellerPrice(
  basePrice: NumericPriceInput,
  markupType: WholesaleMarkupType,
  markupValue: NumericPriceInput,
  roundTo: WholesaleRoundTo = 0,
): number {
  const { retailMinor } = computeMinorUnitBreakdown(
    basePrice,
    markupType,
    markupValue,
    roundTo,
  );
  return minorUnitsToNumber(retailMinor);
}

export interface PreviewResellerPricingInput {
  basePrice: NumericPriceInput;
  markupType: WholesaleMarkupType;
  markupValue: NumericPriceInput;
  roundTo?: WholesaleRoundTo;
}

export interface ResellerPricingBreakdown {
  basePrice: number;
  rawPrice: number;
  retailPrice: number;
  profit: number;
  marginPercent: number;
}

/**
 * Computes the complete Wholesale -> Retail -> Profit breakdown for previews
 * and markup editors.
 */
export function previewResellerPricing(
  input: PreviewResellerPricingInput,
): ResellerPricingBreakdown {
  const { baseMinor, rawMinor, retailMinor } = computeMinorUnitBreakdown(
    input.basePrice,
    input.markupType,
    input.markupValue,
    input.roundTo ?? 0,
  );

  const profitMinor = retailMinor - baseMinor;
  const marginPercent =
    retailMinor > ZERO_BIGINT
      ? Number(
          (profitMinor * BPS_SCALE + retailMinor / TWO_BIGINT) / retailMinor,
        ) / 100
      : 0;

  return {
    basePrice: minorUnitsToNumber(baseMinor),
    rawPrice: minorUnitsToNumber(rawMinor),
    retailPrice: minorUnitsToNumber(retailMinor),
    profit: minorUnitsToNumber(profitMinor),
    marginPercent,
  };
}
