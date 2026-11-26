// src/lib/bachs/money.ts
//
// Exact minor-unit (kobo/cent) and decimal string arithmetic for payment
// verification and payout amounts. Uses exact integer arithmetic (minor units)
// so amounts are never compared with floating-point drift.

const DECIMAL_PATTERN = /^\d+(?:\.\d+)?$/;

/**
 * Parses a decimal string or number (e.g. "25000.50") into exact integer
 * minor units (2 decimal places, e.g. 2500050) without IEEE-754 float drift.
 */
export function decimalToMinorUnits(value: string | number): number {
  const raw = typeof value === "number" ? value.toFixed(2) : value.trim();
  if (!DECIMAL_PATTERN.test(raw)) {
    throw new Error(`Invalid monetary amount: "${value}".`);
  }

  const [wholePart, fracPart = ""] = raw.split(".");
  if (fracPart.length > 2) {
    const padded = fracPart.slice(0, 2);
    const nextDigit = Number(fracPart[2] ?? "0");
    const base = Number(wholePart) * 100 + Number(padded);
    return nextDigit >= 5 ? base + 1 : base;
  }

  const paddedFrac = fracPart.padEnd(2, "0");
  return Number(wholePart) * 100 + Number(paddedFrac);
}

/** Formats exact integer minor units (e.g. 2500050) as a 2-decimal string ("25000.50"). */
export function minorUnitsToDecimal(minorUnits: number): string {
  const rounded = Math.round(minorUnits);
  const negative = rounded < 0;
  const abs = Math.abs(rounded);
  const whole = Math.floor(abs / 100);
  const frac = (abs % 100).toString().padStart(2, "0");
  return `${negative ? "-" : ""}${whole}.${frac}`;
}

/** Computes exact platform fee decimal string (default 0 -> "0.00"). */
export function computePlatformFeeDecimal(
  totalDecimal: string,
  feePercent: number,
): string {
  if (!Number.isFinite(feePercent) || feePercent <= 0) {
    return "0.00";
  }
  const clamped = Math.min(feePercent, 100);
  const scaledPct = Math.round(clamped * 100);
  const totalMinor = decimalToMinorUnits(totalDecimal);
  const feeMinor = Math.floor((totalMinor * scaledPct + 5000) / 10000);
  return minorUnitsToDecimal(feeMinor);
}

/**
 * Verifies that a webhook or API amount matches the expected order decimal
 * total exactly in minor units. Supports both decimal strings ("15000.00")
 * and integer minor-unit payloads when `receivedIsMinorUnits` is true.
 */
export function amountsMatchExact(
  expectedDecimal: string,
  receivedAmount: string | number | null | undefined,
  receivedIsMinorUnits = false,
): boolean {
  if (receivedAmount === null || receivedAmount === undefined) return false;
  try {
    const expectedMinor = decimalToMinorUnits(expectedDecimal);
    let receivedMinor: number;
    if (
      receivedIsMinorUnits &&
      typeof receivedAmount === "number" &&
      Number.isInteger(receivedAmount)
    ) {
      receivedMinor = receivedAmount;
    } else if (
      receivedIsMinorUnits &&
      typeof receivedAmount === "string" &&
      /^\d+$/.test(receivedAmount.trim())
    ) {
      receivedMinor = Number(receivedAmount.trim());
    } else {
      receivedMinor = decimalToMinorUnits(receivedAmount);
    }
    return expectedMinor === receivedMinor;
  } catch {
    return false;
  }
}

/** Normalizes any string/number monetary value into a canonical 2-decimal string. */
export function normalizeDecimalAmount(
  value: string | number | null | undefined,
): string {
  if (value === null || value === undefined || value === "") return "0.00";
  return minorUnitsToDecimal(decimalToMinorUnits(value));
}
