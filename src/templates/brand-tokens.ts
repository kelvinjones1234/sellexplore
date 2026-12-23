// src/templates/brand-tokens.ts
// Single source of truth for OS 2.0 storefront CSS custom-property tokens.
// Pure & zero-runtime-DOM so both server layouts (`[store]/layout.tsx`),
// unified client rendering (`OS2ThemeRenderer`), and builder frames stay 1:1.

import type React from "react";
import { RIFF_BRAND_ASSETS } from "@/src/lib/brand/logo";
import {
  buildCheckoutThemeTokens,
  getAccessibleForeground,
  getContrastRatio,
  getRelativeLuminance,
  mixSolidHex,
  normalizeHexColor,
} from "@/src/lib/checkout/theme-tokens";
import { resolveNavbarHeight } from "@/src/storefront-core/layout-utils";
import type { GlobalBrandDefaults } from "@/src/templates/template.types";
import { sanitizeStorefrontUrl } from "./os2-normalizer";

export interface StorefrontThemeTokenInput {
  settingsData?: Record<string, unknown> | null;
  brandDefaults: GlobalBrandDefaults;
  storeLogo?: string | null;
}

function pickNonEmptyString(
  source: Record<string, unknown> | null | undefined,
  key: string,
  fallback: string,
): string {
  const val = source?.[key];
  if (typeof val === "string" && val.trim().length > 0) {
    return val.trim();
  }
  return fallback;
}

function sanitizeFontToken(value: string, fallback: string): string {
  const cleaned = value.replace(/[;{}<>]/g, "").trim().slice(0, 120);
  return cleaned || fallback;
}

function sanitizeContainerWidth(value: unknown, fallback = "1200px"): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  if (/^\d{3,4}px$/.test(trimmed)) return trimmed;
  return fallback;
}

function sanitizeSectionSpacing(
  value: unknown,
): "compact" | "normal" | "spacious" {
  if (value === "compact" || value === "spacious") return value;
  return "normal";
}

/**
 * Derives a complete, 100% solid (zero-alpha), contrast-safe CSS custom
 * property map from a merchant's brand settings and template manifest defaults.
 * Supports both light canvases (e.g. `#FFFFFF`, `#FAF8F5`) and dark studio
 * presets (e.g. `#0F0E0D`) seamlessly when switching themes.
 */
export function buildStorefrontThemeTokens({
  settingsData,
  brandDefaults,
  storeLogo,
}: StorefrontThemeTokenInput): {
  cssVars: React.CSSProperties;
  resolved: {
    primaryColor: string;
    secondaryColor: string;
    backgroundColor: string;
    textColor: string;
    headingFont: string;
    bodyFont: string;
    borderRadiusKey: string;
    borderRadius: string;
    navbarHeight: string;
    containerWidth: string;
    sectionSpacing: "compact" | "normal" | "spacious";
    logoUrl: string;
  };
} {
  const rawBg = pickNonEmptyString(
    settingsData,
    "backgroundColor",
    brandDefaults.backgroundColor || "#FFFFFF",
  );
  const bgHex = normalizeHexColor(rawBg, "#FFFFFF");

  const rawText = pickNonEmptyString(
    settingsData,
    "textColor",
    brandDefaults.textColor || "#0F0E0D",
  );
  const candidateTextHex = normalizeHexColor(
    rawText,
    getAccessibleForeground(bgHex),
  );
  // Guarantee WCAG AA readable body/header text if bg & text lack contrast
  const textHex =
    getContrastRatio(bgHex, candidateTextHex) >= 4.5
      ? candidateTextHex
      : getAccessibleForeground(bgHex);

  const rawPrimary = pickNonEmptyString(
    settingsData,
    "primaryColor",
    brandDefaults.primaryColor || "#BC5633",
  );
  const primaryHex = normalizeHexColor(rawPrimary, "#BC5633");

  const rawSecondary = pickNonEmptyString(
    settingsData,
    "secondaryColor",
    brandDefaults.secondaryColor || "#787574",
  );
  const secondaryHex = normalizeHexColor(rawSecondary, "#787574");

  const headingFont = sanitizeFontToken(
    pickNonEmptyString(
      settingsData,
      "headingFont",
      brandDefaults.headingFont || "Inter, sans-serif",
    ),
    "Inter, sans-serif",
  );
  const bodyFont = sanitizeFontToken(
    pickNonEmptyString(
      settingsData,
      "bodyFont",
      brandDefaults.bodyFont || "Inter, sans-serif",
    ),
    "Inter, sans-serif",
  );

  const borderRadiusKey = pickNonEmptyString(
    settingsData,
    "borderRadius",
    brandDefaults.borderRadius || "soft",
  );
  const resolvedNavHeight = resolveNavbarHeight(
    pickNonEmptyString(
      settingsData,
      "navbarHeight",
      brandDefaults.navbarHeight || "64px",
    ),
  );
  const containerWidth = sanitizeContainerWidth(settingsData?.containerWidth);
  const sectionSpacing = sanitizeSectionSpacing(settingsData?.sectionSpacing);
  const sectionPyMobile =
    sectionSpacing === "compact"
      ? "1.25rem"
      : sectionSpacing === "spacious"
        ? "3rem"
        : "2rem";
  const sectionPyDesktop =
    sectionSpacing === "compact"
      ? "2.25rem"
      : sectionSpacing === "spacious"
        ? "5.5rem"
        : "3.75rem";
  const safeLogo =
    sanitizeStorefrontUrl(storeLogo, "") || RIFF_BRAND_ASSETS.logoOrangeSvg;

  // Solid, theme-adaptive elevation & border hierarchy (light & dark canvases)
  const isDarkCanvas = getRelativeLuminance(bgHex) < 0.2;
  const shiftTarget = isDarkCanvas ? "#FFFFFF" : textHex;

  const surfaceHex = isDarkCanvas
    ? mixSolidHex(bgHex, "#FFFFFF", 0.08)
    : bgHex.toLowerCase() === "#ffffff"
      ? "#FFFFFF"
      : mixSolidHex(bgHex, "#FFFFFF", 0.55);
  const surfaceSubtleHex = isDarkCanvas
    ? mixSolidHex(bgHex, "#FFFFFF", 0.05)
    : mixSolidHex(bgHex, shiftTarget, 0.035);
  const surfaceHoverHex = isDarkCanvas
    ? mixSolidHex(bgHex, "#FFFFFF", 0.12)
    : mixSolidHex(bgHex, shiftTarget, 0.065);
  const borderHex = mixSolidHex(bgHex, shiftTarget, isDarkCanvas ? 0.16 : 0.12);
  const borderStrongHex = mixSolidHex(
    bgHex,
    shiftTarget,
    isDarkCanvas ? 0.26 : 0.22,
  );
  const textSecondaryHex = mixSolidHex(textHex, bgHex, 0.28);
  const textMutedHex = mixSolidHex(textHex, bgHex, 0.46);

  const checkoutTokens = buildCheckoutThemeTokens({
    primaryColor: primaryHex,
    accentColor: secondaryHex,
    borderRadius: borderRadiusKey,
  });
  const resolvedRadius = checkoutTokens["--co-radius"];

  const cssVars = {
    ...checkoutTokens,
    // Standardized OS 2.0 brand-token contract
    "--brand-bg": bgHex,
    "--brand-surface": surfaceHex,
    "--brand-surface-subtle": surfaceSubtleHex,
    "--brand-surface-hover": surfaceHoverHex,
    "--brand-border": borderHex,
    "--brand-border-strong": borderStrongHex,
    "--brand-text": textHex,
    "--brand-text-secondary": textSecondaryHex,
    "--brand-text-muted": textMutedHex,
    "--brand-primary": primaryHex,
    "--brand-secondary": secondaryHex,
    "--brand-on-primary": checkoutTokens["--co-brand-fg"],
    "--brand-radius": resolvedRadius,
    "--brand-logo": safeLogo ? `url("${safeLogo.replace(/"/g, "%22")}")` : "none",

    // Legacy & utility aliases kept in lockstep so every template inherits cleanly
    "--primary-color": primaryHex,
    "--color-bg-primary": bgHex,
    "--color-bg-secondary": surfaceSubtleHex,
    "--color-text-primary": textHex,
    "--color-text-secondary": textSecondaryHex,
    "--color-text-muted": textMutedHex,
    "--color-border-default": borderHex,
    "--color-brand-primary": primaryHex,
    "--color-brand-secondary": secondaryHex,
    "--color-on-brand": checkoutTokens["--co-brand-fg"],
    "--font-heading": headingFont,
    "--font-body": bodyFont,
    "--radius-storefront": resolvedRadius,
    "--navbar-height": resolvedNavHeight,
    "--os2-container-max": containerWidth,
    "--layout-frame-width": containerWidth,
    "--brand-section-py-mobile": sectionPyMobile,
    "--brand-section-py-desktop": sectionPyDesktop,
  } as React.CSSProperties;

  return {
    cssVars,
    resolved: {
      primaryColor: primaryHex,
      secondaryColor: secondaryHex,
      backgroundColor: bgHex,
      textColor: textHex,
      headingFont,
      bodyFont,
      borderRadiusKey,
      borderRadius: resolvedRadius,
      navbarHeight: resolvedNavHeight,
      containerWidth,
      sectionSpacing,
      logoUrl: safeLogo,
    },
  };
}
