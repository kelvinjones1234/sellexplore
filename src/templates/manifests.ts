// src/templates/manifests.ts
// Lightweight synchronous template manifest registry.
// Safe to import in server actions, gallery filters, builder panels, and
// portability helpers because manifests never import React components.

import { DEFAULT_TEMPLATE_MANIFEST } from "./default-template/manifest";
import type { TemplateManifest } from "./template.types";

export const DEFAULT_TEMPLATE_ID = "default-template";

export const TEMPLATE_MANIFESTS: Record<string, TemplateManifest> = {
  [DEFAULT_TEMPLATE_MANIFEST.id]: DEFAULT_TEMPLATE_MANIFEST,
};

/** Returns true if a template slug is registered in code. */
export function isRegisteredTemplate(templateId?: string | null): boolean {
  return Boolean(templateId && templateId in TEMPLATE_MANIFESTS);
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
