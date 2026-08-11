// src/lib/invoices/format.ts
//
// Money + date formatting shared by the invoice UI, the PDF renderer and the
// email template. All monetary math stays in Decimal/int minor units upstream;
// this module only shapes display strings.

const CURRENCY_SYMBOLS: Record<string, string> = {
  NGN: "₦",
  USD: "$",
  GBP: "£",
  EUR: "€",
  GHS: "₵",
  KES: "KSh",
};

export function formatMoney(
  value: string | number,
  currency = "NGN",
): string {
  const numeric = typeof value === "string" ? Number(value) : value;
  if (!Number.isFinite(numeric)) return `${currency} 0.00`;

  const symbol = CURRENCY_SYMBOLS[currency] ?? `${currency} `;
  const formatted = numeric.toLocaleString("en-NG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  return `${symbol}${formatted}`;
}

/** Whole-naira display (no decimals) used in compact table cells. */
export function formatMoneyCompact(
  value: string | number,
  currency = "NGN",
): string {
  const numeric = typeof value === "string" ? Number(value) : value;
  if (!Number.isFinite(numeric)) return `${currency} 0`;
  const symbol = CURRENCY_SYMBOLS[currency] ?? `${currency} `;
  return `${symbol}${numeric.toLocaleString("en-NG", {
    maximumFractionDigits: 0,
  })}`;
}

/**
 * PDF-safe money formatting. The PDF renderer uses built-in WinAnsi fonts that
 * cannot encode the Naira glyph (₦, U+20A6), so amounts are rendered with the
 * ISO currency code (e.g. "NGN 58,000.00") instead of the symbol.
 */
export function formatMoneyPdf(
  value: string | number,
  currency = "NGN",
): string {
  const numeric = typeof value === "string" ? Number(value) : value;
  if (!Number.isFinite(numeric)) return `${currency} 0.00`;
  const formatted = numeric.toLocaleString("en-NG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${currency} ${formatted}`;
}

export function formatDateLong(value: string | Date): string {
  return new Date(value).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export function formatDateShort(value: string | Date): string {
  return new Date(value).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function formatDateTime(value: string | Date): string {
  return new Date(value).toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}
