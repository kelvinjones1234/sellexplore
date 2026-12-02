// src/templates/manifests.ts
// Lightweight synchronous template manifest registry.
// Safe to import in server actions, gallery filters, builder panels, and
// portability helpers because manifests never import React components.

import { DEFAULT_TEMPLATE_MANIFEST } from "./default-template/manifest";
import { ATELIER_DAWN_MANIFEST } from "./atelier-dawn/manifest";
// __TEMPLATE_MANIFEST_IMPORTS__
import { DEFAULT_TEMPLATE_ID } from "./constants";
import { isOS2BundleRegistered } from "./os2-registry";
import { isStorefrontBundleRegistered } from "./storefront-registry";
import { isCanvasBundleRegistered } from "./canvas-registry";
import type {
  OS2PageTemplateJson,
  OS2SectionGroupJson,
} from "./os2.types";
import { isOS2Manifest, type TemplateManifest } from "./template.types";

export { DEFAULT_TEMPLATE_ID };

export const TEMPLATE_MANIFESTS: Record<string, TemplateManifest> = {
  [DEFAULT_TEMPLATE_MANIFEST.id]: DEFAULT_TEMPLATE_MANIFEST,
  [ATELIER_DAWN_MANIFEST.id]: ATELIER_DAWN_MANIFEST,
  // __TEMPLATE_MANIFEST_ENTRIES__
};

/**
 * Returns true if a template slug has both a code manifest and its matching
 * runtime loader(s):
 * - OS 2.0 (`engineVersion === 2`): validates `TEMPLATE_MANIFESTS` + `OS2_THEME_LOADERS`
 *   with zero dependency on v1 `STOREFRONT_LOADERS` / `CANVAS_LOADERS`.
 * - Classic v1: validates `TEMPLATE_MANIFESTS` + `STOREFRONT_LOADERS` + `CANVAS_LOADERS`.
 */
export function isRegisteredTemplate(templateId?: string | null): boolean {
  if (!templateId || !(templateId in TEMPLATE_MANIFESTS)) {
    return false;
  }
  const manifest = TEMPLATE_MANIFESTS[templateId];
  if (isOS2Manifest(manifest)) {
    return isOS2BundleRegistered(templateId);
  }
  return (
    isStorefrontBundleRegistered(templateId) &&
    isCanvasBundleRegistered(templateId)
  );
}

/** Resolves a template manifest with fallback to DEFAULT_TEMPLATE_ID. */
export function getTemplateManifest(
  templateId?: string | null,
): TemplateManifest {
  if (templateId && templateId in TEMPLATE_MANIFESTS) {
    return TEMPLATE_MANIFESTS[templateId];
  }
  return TEMPLATE_MANIFESTS[DEFAULT_TEMPLATE_ID];
}

/** Lists all registered template manifests. */
export function getAllTemplateManifests(): TemplateManifest[] {
  return Object.values(TEMPLATE_MANIFESTS);
}

/** Builds a Google Fonts stylesheet URL from a template's googleFonts array. */
export function buildGoogleFontsHref(
  families?: string[],
): string | null {
  if (!families || families.length === 0) return null;
  const cleaned = families
    .map((f) => f.trim())
    .filter(Boolean);
  if (cleaned.length === 0) return null;
  const query = cleaned
    .map((f) => `family=${encodeURIComponent(f).replace(/%3A/g, ":").replace(/%40/g, "@").replace(/%3B/g, ";")}`)
    .join("&");
  return `https://fonts.googleapis.com/css2?${query}&display=swap`;
}

const GOOGLE_FONT_SPECS: Record<string, string> = {
  Inter: "Inter:wght@400;500;600;700",
  "Plus Jakarta Sans": "Plus+Jakarta+Sans:wght@400;500;600;700",
  "Playfair Display": "Playfair+Display:wght@400;500;600;700;800;900",
  "DM Sans": "DM+Sans:wght@400;500;600;700",
  "Space Grotesk": "Space+Grotesk:wght@400;500;600;700",
  Merriweather: "Merriweather:wght@400;700",
};

function resolveGoogleFontSpec(fontValue: unknown): string | null {
  if (typeof fontValue !== "string") return null;
  const families = fontValue
    .split(",")
    .map((part) => part.replace(/['"]/g, "").trim().toLowerCase())
    .filter(Boolean);

  for (const segment of families) {
    for (const [family, spec] of Object.entries(GOOGLE_FONT_SPECS)) {
      if (segment === family.toLowerCase() || segment.includes(family.toLowerCase())) {
        return spec;
      }
    }
  }
  return null;
}

export const OS2_FONT_OPTIONS: { value: string; label: string }[] = [
  { value: "'Playfair Display', serif", label: "Playfair Display" },
  { value: "'Plus Jakarta Sans', Inter, sans-serif", label: "Plus Jakarta Sans" },
  { value: "Inter, sans-serif", label: "Inter" },
  { value: "'DM Sans', Inter, sans-serif", label: "DM Sans" },
  { value: "'Space Grotesk', sans-serif", label: "Space Grotesk" },
  { value: "'Merriweather', serif", label: "Merriweather" },
  { value: "system-ui, -apple-system, sans-serif", label: "System UI" },
];

/**
 * Merges a template's base Google Fonts list with the merchant's selected
 * `headingFont` / `bodyFont` so carried-over typography always loads cleanly.
 */
export function deriveGoogleFontsFromBrand(
  brand: { headingFont?: unknown; bodyFont?: unknown } | null | undefined,
  baseFonts?: string[],
): string[] {
  const result = new Set<string>(baseFonts ?? []);
  if (brand) {
    const headingSpec = resolveGoogleFontSpec(brand.headingFont);
    if (headingSpec) result.add(headingSpec);
    const bodySpec = resolveGoogleFontSpec(brand.bodyFont);
    if (bodySpec) result.add(bodySpec);
  }
  return Array.from(result);
}

/**
 * Collects Google Font specs from brand settings plus any per-block or
 * per-section custom `fontFamily` overrides across OS 2.0 containers.
 */
export function collectOS2GoogleFonts(
  brand: { headingFont?: unknown; bodyFont?: unknown } | null | undefined,
  containers: (OS2PageTemplateJson | OS2SectionGroupJson | null | undefined)[],
  baseFonts?: string[],
): string[] {
  const result = new Set<string>(deriveGoogleFontsFromBrand(brand, baseFonts));

  for (const container of containers) {
    if (!container?.sections) continue;
    for (const sec of Object.values(container.sections)) {
      if (!sec) continue;
      const secFont = resolveGoogleFontSpec(sec.settings?.fontFamily);
      if (secFont) result.add(secFont);

      if (sec.canvas?.fontFamily) {
        for (const fontVal of Object.values(sec.canvas.fontFamily)) {
          const canvasFont = resolveGoogleFontSpec(fontVal);
          if (canvasFont) result.add(canvasFont);
        }
      }

      if (sec.blocks) {
        for (const block of Object.values(sec.blocks)) {
          if (!block) continue;
          const styleFont = resolveGoogleFontSpec(block.style?.fontFamily);
          if (styleFont) result.add(styleFont);
          const settingFont = resolveGoogleFontSpec(block.settings?.fontFamily);
          if (settingFont) result.add(settingFont);
        }
      }
    }
  }

  return Array.from(result);
}
