// src/templates/manifests.ts
// Lightweight synchronous template manifest registry.
// Safe to import in server actions, gallery filters, builder panels, and
// portability helpers because manifests never import React components.

import { DEFAULT_TEMPLATE_MANIFEST } from "./default-template/manifest";
import { ATELIER_DAWN_MANIFEST } from "./atelier-dawn/manifest";
import { GENTS_MANIFEST } from "./gents/manifest";
import { MSALES1_MANIFEST } from "./msales1/manifest";
// __TEMPLATE_MANIFEST_IMPORTS__
import { DEFAULT_TEMPLATE_ID } from "./constants";
import { isOS2BundleRegistered } from "./os2-registry";
import {
  STOREFRONT_FONTS,
  buildGoogleFontsHref as buildRegistryGoogleFontsHref,
  collectStorefrontFontValues,
  resolveFontEntry,
  type FontScannableSection,
} from "./font-registry";
import type {
  OS2PageTemplateJson,
  OS2SectionGroupJson,
} from "./os2.types";
import { isOS2Manifest, type TemplateManifest } from "./template.types";

export { DEFAULT_TEMPLATE_ID };

export const TEMPLATE_MANIFESTS: Record<string, TemplateManifest> = {
  [DEFAULT_TEMPLATE_MANIFEST.id]: DEFAULT_TEMPLATE_MANIFEST,
  [ATELIER_DAWN_MANIFEST.id]: ATELIER_DAWN_MANIFEST,
  [GENTS_MANIFEST.id]: GENTS_MANIFEST,
  [MSALES1_MANIFEST.id]: MSALES1_MANIFEST,
  // __TEMPLATE_MANIFEST_ENTRIES__
};

/**
 * Returns true if a template slug has both a code OS 2.0 manifest and a
 * registered `OS2_THEME_LOADERS` entry.
 */
export function isRegisteredTemplate(templateId?: string | null): boolean {
  if (
    !templateId ||
    !Object.prototype.hasOwnProperty.call(TEMPLATE_MANIFESTS, templateId)
  ) {
    return false;
  }
  const manifest = TEMPLATE_MANIFESTS[templateId];
  return isOS2Manifest(manifest) && isOS2BundleRegistered(templateId);
}

/** Resolves a template manifest with fallback to DEFAULT_TEMPLATE_ID. */
export function getTemplateManifest(
  templateId?: string | null,
): TemplateManifest {
  if (
    templateId &&
    Object.prototype.hasOwnProperty.call(TEMPLATE_MANIFESTS, templateId)
  ) {
    return TEMPLATE_MANIFESTS[templateId];
  }
  return TEMPLATE_MANIFESTS[DEFAULT_TEMPLATE_ID];
}

/** Lists all registered template manifests. */
export function getAllTemplateManifests(): TemplateManifest[] {
  return Object.values(TEMPLATE_MANIFESTS);
}

/** Builds a deduplicated Google Fonts v2 stylesheet URL from font values or specs. */
export function buildGoogleFontsHref(
  families?: Iterable<string> | null,
): string | null {
  if (!families) return null;
  return buildRegistryGoogleFontsHref(families);
}

export const OS2_FONT_OPTIONS: { value: string; label: string }[] =
  STOREFRONT_FONTS.map((font) => ({
    value: font.cssFamily,
    label: font.label,
  }));

/**
 * Merges a template's base Google Fonts list with the merchant's selected
 * `headingFont` / `bodyFont` so carried-over typography always loads cleanly.
 */
export function deriveGoogleFontsFromBrand(
  brand: { headingFont?: unknown; bodyFont?: unknown } | null | undefined,
  baseFonts?: string[],
): string[] {
  const result = new Set<string>();
  const addFontSpec = (raw: unknown): void => {
    if (typeof raw !== "string") return;
    const entry = resolveFontEntry(raw);
    if (entry) result.add(entry.googleFamilySpec);
  };

  if (baseFonts) {
    for (const font of baseFonts) addFontSpec(font);
  }
  if (brand) {
    addFontSpec(brand.headingFont);
    addFontSpec(brand.bodyFont);
  }
  return Array.from(result);
}

/**
 * Collects canonical Google Font specs from brand settings plus any per-block,
 * per-section, or `canvas.fontFamily` overrides across OS 2.0 containers.
 */
export function collectOS2GoogleFonts(
  brand: { headingFont?: unknown; bodyFont?: unknown } | null | undefined,
  containers: (OS2PageTemplateJson | OS2SectionGroupJson | null | undefined)[],
  baseFonts?: string[],
): string[] {
  const sections: FontScannableSection[] = [];
  for (const container of containers) {
    if (!container?.sections) continue;
    for (const sec of Object.values(container.sections)) {
      if (sec) sections.push(sec);
    }
  }

  const values = collectStorefrontFontValues({
    headingFont: typeof brand?.headingFont === "string" ? brand.headingFont : null,
    bodyFont: typeof brand?.bodyFont === "string" ? brand.bodyFont : null,
    sections,
    extraFonts: baseFonts,
  });

  const specs = new Set<string>();
  for (const val of values) {
    const entry = resolveFontEntry(val);
    if (entry) specs.add(entry.googleFamilySpec);
  }
  return Array.from(specs);
}
