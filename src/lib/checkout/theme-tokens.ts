// src/lib/checkout/theme-tokens.ts
//
// Pure brand-color, WCAG 2.1 contrast, and checkout CSS custom-property engine.
// Produces strictly solid hex brand tokens paired with theme-independent utility
// surfaces (white/slate/red/emerald) so every storefront checkout stays legible
// regardless of the vendor's chosen brand color.

export const DEFAULT_CHECKOUT_BRAND_COLOR = "#130e30";
export const CHECKOUT_LIGHT_FOREGROUND = "#FFFFFF";
export const CHECKOUT_DARK_FOREGROUND = "#130e30";
export const WCAG_AA_CONTRAST_RATIO = 4.5;

/**
 * Solid, theme-independent utility surfaces per DESIGN.md.
 * Vendor brand color never bleeds into card fills, hairlines, or semantic states.
 */
export const CHECKOUT_UTILITY_SURFACE_TOKENS = {
  "--co-canvas": "#F5F6F8",
  "--co-surface": "#FFFFFF",
  "--co-surface-subtle": "#F8FAFC",
  "--co-border": "#E2E8F0",
  "--co-ink": "#130e30",
  "--co-ink-muted": "#475569",
  "--co-error": "#DC2626",
  "--co-error-bg": "#FEF2F2",
  "--co-error-border": "#FECACA",
  "--co-success": "#047857",
  "--co-success-bg": "#ECFDF5",
  "--co-success-border": "#A7F3D0",
} as const;

export interface CheckoutThemeTokenInput {
  primaryColor?: string | null;
  accentColor?: string | null;
  borderRadius?: string | null;
}

export interface CheckoutThemeTokens {
  "--co-brand": string;
  "--co-brand-fg": string;
  "--co-brand-hover": string;
  "--co-brand-border": string;
  "--co-brand-surface": string;
  "--co-brand-ink": string;
  "--co-accent": string;
  "--co-accent-fg": string;
  "--co-radius": string;
  "--co-canvas": string;
  "--co-surface": string;
  "--co-surface-subtle": string;
  "--co-border": string;
  "--co-ink": string;
  "--co-ink-muted": string;
  "--co-error": string;
  "--co-error-bg": string;
  "--co-error-border": string;
  "--co-success": string;
  "--co-success-bg": string;
  "--co-success-border": string;
  [key: `--co-${string}`]: string;
}

interface RgbChannels {
  r: number;
  g: number;
  b: number;
}

const HEX_3_OR_6_PATTERN = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const SAFE_CSS_LENGTH_PATTERN = /^\d+(?:\.\d+)?(?:px|rem|em)$/;

const RADIUS_PRESETS: Record<string, string> = {
  none: "0px",
  sharp: "4px",
  soft: "12px",
  pill: "24px",
  full: "9999px",
};

/**
 * Validates a 3- or 6-digit hex color string and expands 3-digit shorthand to
 * 6 digits. Falls back to `#130e30` (or the provided fallback) if invalid.
 */
export function normalizeHexColor(
  value: string | null | undefined,
  fallback: string = DEFAULT_CHECKOUT_BRAND_COLOR,
): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  const match = HEX_3_OR_6_PATTERN.exec(trimmed);
  if (!match) return fallback;

  const digits = match[1];
  if (digits.length === 3) {
    return `#${digits[0]}${digits[0]}${digits[1]}${digits[1]}${digits[2]}${digits[2]}`;
  }
  return `#${digits}`;
}

function hexToRgb(hex: string): RgbChannels {
  const normalized = normalizeHexColor(hex);
  const raw = normalized.slice(1);
  return {
    r: Number.parseInt(raw.slice(0, 2), 16),
    g: Number.parseInt(raw.slice(2, 4), 16),
    b: Number.parseInt(raw.slice(4, 6), 16),
  };
}

function rgbToHex({ r, g, b }: RgbChannels): string {
  const clampChannel = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, "0");
  return `#${clampChannel(r)}${clampChannel(g)}${clampChannel(b)}`;
}

/**
 * Mixes two solid hex colors linearly in sRGB space and returns a solid 6-digit
 * hex string (never alpha / rgba).
 */
export function mixSolidHex(
  baseHex: string,
  targetHex: string,
  weight: number,
): string {
  const t = Math.max(0, Math.min(1, weight));
  const a = hexToRgb(baseHex);
  const b = hexToRgb(targetHex);
  return rgbToHex({
    r: a.r + (b.r - a.r) * t,
    g: a.g + (b.g - a.g) * t,
    b: a.b + (b.b - a.b) * t,
  });
}

function linearizeChannel(channel255: number): number {
  const srgb = channel255 / 255;
  return srgb <= 0.04045 ? srgb / 12.92 : Math.pow((srgb + 0.055) / 1.055, 2.4);
}

/**
 * Computes WCAG 2.1 relative luminance in `[0, 1]` for a valid hex color.
 */
export function getRelativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  return (
    0.2126 * linearizeChannel(r) +
    0.7152 * linearizeChannel(g) +
    0.0722 * linearizeChannel(b)
  );
}

/**
 * Computes the WCAG 2.1 contrast ratio (`1` to `21`) between two hex colors.
 */
export function getContrastRatio(hexA: string, hexB: string): number {
  const lumA = getRelativeLuminance(hexA);
  const lumB = getRelativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Selects `#FFFFFF` or `#130e30` to maximize WCAG contrast against `bgHex`.
 * Guarantees >= 4.5:1 for all dark and light brand colors.
 */
export function getAccessibleForeground(bgHex: string): string {
  const normalized = normalizeHexColor(bgHex);
  const whiteContrast = getContrastRatio(normalized, CHECKOUT_LIGHT_FOREGROUND);
  const darkContrast = getContrastRatio(normalized, CHECKOUT_DARK_FOREGROUND);
  return whiteContrast >= darkContrast
    ? CHECKOUT_LIGHT_FOREGROUND
    : CHECKOUT_DARK_FOREGROUND;
}

/**
 * Ensures the brand background + chosen foreground always satisfy WCAG AA (>= 4.5:1),
 * even for narrow mid-luminance hues where both white and `#130e30` hover near ~4.3:1.
 * Standard light and dark colors are returned untouched.
 */
function ensureAccessibleBrandPair(brandHex: string): {
  brand: string;
  fg: string;
} {
  let brand = brandHex;
  let fg = getAccessibleForeground(brand);

  if (getContrastRatio(brand, fg) >= WCAG_AA_CONTRAST_RATIO) {
    return { brand, fg };
  }

  // Only reached in the narrow luminance band ~[0.184, 0.205].
  // Nudge solidly away from the foreground until >= 4.5:1 is met.
  const shiftTarget =
    fg === CHECKOUT_LIGHT_FOREGROUND ? "#000000" : "#FFFFFF";
  for (let step = 1; step <= 10; step += 1) {
    const candidate = mixSolidHex(brandHex, shiftTarget, step * 0.04);
    if (getContrastRatio(candidate, fg) >= WCAG_AA_CONTRAST_RATIO) {
      brand = candidate;
      fg = getAccessibleForeground(brand);
      break;
    }
  }

  return { brand, fg };
}

/**
 * Computes a solid hover hex without alpha/rgba:
 * - Very dark colors (L < 0.06) lighten solidly toward white so hover is perceptible.
 * - Mid/light colors darken solidly toward black while preserving >= 4.5:1 contrast.
 */
function computeSolidHoverHex(brandHex: string, fgHex: string): string {
  const luminance = getRelativeLuminance(brandHex);
  const target = luminance < 0.06 ? "#FFFFFF" : "#000000";
  const preferred = mixSolidHex(brandHex, target, luminance < 0.06 ? 0.14 : 0.12);

  if (getContrastRatio(preferred, fgHex) >= WCAG_AA_CONTRAST_RATIO) {
    return preferred;
  }

  // If darkening a light color or lightening a dark color dipped below 4.5:1,
  // step gently in the direction that preserves contrast with the foreground.
  const safeTarget = fgHex === CHECKOUT_LIGHT_FOREGROUND ? "#000000" : "#FFFFFF";
  return mixSolidHex(brandHex, safeTarget, 0.1);
}

/**
 * Computes a solid border hex for brand-colored controls so very light brand
 * fills (e.g. `#FFFFFF`, `#FFE228`) remain clearly defined on white surfaces.
 */
function computeSolidBrandBorderHex(brandHex: string): string {
  const luminance = getRelativeLuminance(brandHex);
  if (luminance > 0.72) {
    return mixSolidHex(brandHex, "#000000", 0.18);
  }
  return brandHex;
}

/**
 * Computes a solid, zero-alpha light tint of the brand color for selected
 * radio cards and subtle interactive backgrounds.
 */
function computeSolidBrandSurfaceHex(brandHex: string): string {
  return mixSolidHex(brandHex, "#FFFFFF", 0.93);
}

/**
 * Computes a solid ink hex guaranteed to satisfy >= 4.5:1 contrast on pure
 * white (`#FFFFFF`), keeping focused floating labels crisp even for light
 * store colors such as `#FFE228`.
 */
function computeSolidBrandInkHex(brandHex: string): string {
  if (getContrastRatio(brandHex, "#FFFFFF") >= WCAG_AA_CONTRAST_RATIO) {
    return brandHex;
  }
  for (let step = 1; step <= 18; step += 1) {
    const candidate = mixSolidHex(brandHex, "#111827", step * 0.05);
    if (getContrastRatio(candidate, "#FFFFFF") >= WCAG_AA_CONTRAST_RATIO) {
      return candidate;
    }
  }
  return "#111827";
}

/**
 * Resolves storefront border-radius presets (`sharp` | `soft` | `pill`) or safe
 * CSS lengths into a valid CSS length string, defaulting to `"12px"`.
 */
export function resolveCheckoutBorderRadius(
  borderRadius?: string | null,
): string {
  if (typeof borderRadius !== "string") return "12px";
  const trimmed = borderRadius.trim().toLowerCase();
  if (!trimmed) return "12px";
  if (trimmed in RADIUS_PRESETS) return RADIUS_PRESETS[trimmed];
  if (SAFE_CSS_LENGTH_PATTERN.test(trimmed)) return trimmed;
  return "12px";
}

/**
 * Builds the complete typed CSS custom-properties object for the unified
 * storefront checkout wrapper.
 */
export function buildCheckoutThemeTokens({
  primaryColor,
  accentColor,
  borderRadius,
}: CheckoutThemeTokenInput = {}): CheckoutThemeTokens {
  const normalizedPrimary = normalizeHexColor(
    primaryColor,
    DEFAULT_CHECKOUT_BRAND_COLOR,
  );
  const { brand, fg } = ensureAccessibleBrandPair(normalizedPrimary);
  const hover = computeSolidHoverHex(brand, fg);
  const brandBorder = computeSolidBrandBorderHex(brand);
  const brandSurface = computeSolidBrandSurfaceHex(brand);
  const brandInk = computeSolidBrandInkHex(brand);

  const normalizedAccent = normalizeHexColor(accentColor, brand);
  const { brand: accent, fg: accentFg } =
    ensureAccessibleBrandPair(normalizedAccent);

  const radius = resolveCheckoutBorderRadius(borderRadius);

  return {
    "--co-brand": brand,
    "--co-brand-fg": fg,
    "--co-brand-hover": hover,
    "--co-brand-border": brandBorder,
    "--co-brand-surface": brandSurface,
    "--co-brand-ink": brandInk,
    "--co-accent": accent,
    "--co-accent-fg": accentFg,
    "--co-radius": radius,
    ...CHECKOUT_UTILITY_SURFACE_TOKENS,
  };
}
