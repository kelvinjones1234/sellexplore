// Pure, dependency-free formatting, delta, CSV-sanitization, and ad-pixel
// validation helpers for SellExplore Vendor Analytics.

export const META_PIXEL_ID_REGEX = /^\d{10,20}$/;
export const TIKTOK_PIXEL_ID_REGEX = /^[A-Za-z0-9]{10,30}$/;
export const GA4_MEASUREMENT_ID_REGEX = /^G-[A-Z0-9]{10}$/;

export interface PixelIdsInput {
  metaPixelId?: string | null;
  tiktokPixelId?: string | null;
  ga4MeasurementId?: string | null;
}

export interface SanitizedPixelIds {
  metaPixelId: string | null;
  tiktokPixelId: string | null;
  ga4MeasurementId: string | null;
}

export interface PixelIdsValidationResult {
  valid: boolean;
  values: SanitizedPixelIds;
  errors: Partial<Record<keyof PixelIdsInput, string>>;
}

/**
 * Formats Naira amounts compactly for mobile KPI cards and chart axes
 * (e.g. `₦1.2M`, `₦45.5k`, `₦8,500`, `₦0`).
 */
export function formatCompactNaira(amount: number): string {
  if (!Number.isFinite(amount) || amount === 0) return "₦0";
  const sign = amount < 0 ? "-" : "";
  const abs = Math.abs(amount);

  if (abs >= 1_000_000_000) {
    const val = abs / 1_000_000_000;
    return `${sign}₦${val.toFixed(1).replace(/\.0$/, "")}B`;
  }
  if (abs >= 1_000_000) {
    const val = abs / 1_000_000;
    return `${sign}₦${val.toFixed(1).replace(/\.0$/, "")}M`;
  }
  if (abs >= 10_000) {
    const val = abs / 1_000;
    if (val >= 999.5) return `${sign}₦1M`;
    const formatted =
      val >= 100 ? String(Math.round(val)) : val.toFixed(1).replace(/\.0$/, "");
    return `${sign}₦${formatted}k`;
  }
  return `${sign}₦${Math.round(abs).toLocaleString("en-NG")}`;
}

/**
 * Formats exact Naira values for tap-to-inspect tooltips and recovery cards
 * (e.g. `₦1,250,000`).
 */
export function formatExactNaira(amount: number): string {
  if (!Number.isFinite(amount)) return "₦0";
  const rounded = Math.round(amount);
  const safe = rounded === 0 ? 0 : rounded;
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(safe);
}

/**
 * Computes percentage delta between `current` and `previous`, safely handling
 * zero, null, undefined, and non-finite baselines without dividing by zero.
 */
export function computeDeltaPct(
  current: number,
  previous: number | null | undefined,
): number | null {
  if (
    previous === null ||
    previous === undefined ||
    !Number.isFinite(previous) ||
    !Number.isFinite(current)
  ) {
    return null;
  }
  if (previous === 0) {
    if (current === 0) return 0;
    return current > 0 ? 100 : -100;
  }
  const raw = ((current - previous) / Math.abs(previous)) * 100;
  const rounded = Math.round(raw * 10) / 10;
  return rounded === 0 ? 0 : rounded;
}

/**
 * Quotes a CSV cell when needed and neutralises spreadsheet formula injection
 * by prefixing values starting with `=`, `+`, `-`, `@`, `\t`, or `\r` with `'`.
 */
export function sanitizeCsvCell(
  value: string | number | boolean | null | undefined,
): string {
  if (value === null || value === undefined) return "";
  let text = String(value);
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

function validateSinglePixelId(
  raw: string | null | undefined,
  regex: RegExp,
  errorMessage: string,
): { value: string | null; error?: string } {
  if (raw === undefined || raw === null) {
    return { value: null };
  }
  if (typeof raw !== "string") {
    return { value: null, error: errorMessage };
  }
  const trimmed = raw.trim();
  if (trimmed === "") {
    return { value: null };
  }
  if (!regex.test(trimmed)) {
    return { value: null, error: errorMessage };
  }
  return { value: trimmed };
}

/**
 * Strictly validates optional storefront ad pixel identifiers to prevent
 * script/HTML injection before storing or injecting them on the storefront.
 *
 * - Meta Pixel ID: 10–20 digits (`^\d{10,20}$`)
 * - TikTok Pixel ID: 10–30 alphanumeric chars (`^[A-Za-z0-9]{10,30}$`)
 * - GA4 Measurement ID: `G-` followed by 10 uppercase alphanumeric chars (`^G-[A-Z0-9]{10}$`)
 */
export function validatePixelIds(
  input: PixelIdsInput,
): PixelIdsValidationResult {
  const errors: Partial<Record<keyof PixelIdsInput, string>> = {};

  const meta = validateSinglePixelId(
    input.metaPixelId,
    META_PIXEL_ID_REGEX,
    "Meta Pixel ID must be 10–20 digits.",
  );
  if (meta.error) errors.metaPixelId = meta.error;

  const tiktok = validateSinglePixelId(
    input.tiktokPixelId,
    TIKTOK_PIXEL_ID_REGEX,
    "TikTok Pixel ID must be 10–30 letters or digits.",
  );
  if (tiktok.error) errors.tiktokPixelId = tiktok.error;

  const ga4 = validateSinglePixelId(
    input.ga4MeasurementId,
    GA4_MEASUREMENT_ID_REGEX,
    "GA4 Measurement ID must match G-XXXXXXXXXX.",
  );
  if (ga4.error) errors.ga4MeasurementId = ga4.error;

  return {
    valid: Object.keys(errors).length === 0,
    values: {
      metaPixelId: meta.value,
      tiktokPixelId: tiktok.value,
      ga4MeasurementId: ga4.value,
    },
    errors,
  };
}
