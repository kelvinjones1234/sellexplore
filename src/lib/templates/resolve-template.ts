// src/lib/templates/resolve-template.ts
// Pure, client-safe helpers for resolving database-defined theme presets
// onto a registered layout engine (`TemplateManifest`) without pulling React or
// Prisma into client bundles.

import {
  DEFAULT_TEMPLATE_ID,
  getTemplateManifest,
} from "@/src/templates/manifests";
import type {
  GlobalBrandDefaults,
  TemplateManifest,
} from "@/src/templates/template.types";

export interface TemplatePresetInput {
  id?: string;
  slug: string;
  name: string;
  description?: string | null;
  thumbnail?: string | null;
  baseTemplateSlug?: string | null;
  isPro?: boolean;
  isNew?: boolean;
  brandDefaults?: Partial<GlobalBrandDefaults> | null;
  defaultSections?: Record<string, string[]> | null;
}

export interface BuilderTemplateOption {
  id: string;
  slug: string;
  name: string;
  description: string;
  baseTemplateSlug: string;
  thumbnail: string;
  isPro: boolean;
  isNew: boolean;
  locked: boolean;
  brandDefaults: GlobalBrandDefaults;
  defaultSections: Record<string, string[]>;
  googleFonts: string[];
}

export const GOOGLE_FONT_SPECS: ReadonlyArray<{
  match: string;
  spec: string;
}> = [
  {
    match: "plus jakarta sans",
    spec: "Plus Jakarta Sans:wght@400;500;600;700;800",
  },
  {
    match: "playfair display",
    spec: "Playfair Display:wght@400;500;600;700;800;900",
  },
  {
    match: "dm sans",
    spec: "DM Sans:wght@400;500;600;700",
  },
  {
    match: "space grotesk",
    spec: "Space Grotesk:wght@400;500;600;700",
  },
  {
    match: "merriweather",
    spec: "Merriweather:wght@400;700;900",
  },
  {
    match: "inter",
    spec: "Inter:wght@400;500;600;700",
  },
];

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const NAVBAR_HEIGHT_RE = /^(4[89]|[5-8][0-9]|9[0-6])px$/;

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function pickHexColor(value: unknown, fallback: string): string {
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (HEX_COLOR_RE.test(trimmed)) return trimmed.toUpperCase();
  }
  return fallback;
}

function pickFontString(value: unknown, fallback: string): string {
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed.length > 0 && trimmed.length <= 120) return trimmed;
  }
  return fallback;
}

function pickBorderRadius(
  value: unknown,
  fallback?: GlobalBrandDefaults["borderRadius"],
): GlobalBrandDefaults["borderRadius"] {
  if (value === "sharp" || value === "soft" || value === "pill") {
    return value;
  }
  return fallback ?? "soft";
}

function pickNavbarHeight(value: unknown, fallback?: string): string {
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (NAVBAR_HEIGHT_RE.test(trimmed)) return trimmed;
  }
  return fallback ?? "64px";
}

/**
 * Extracts Google Fonts CSS2 family specs from a brand preset's heading and
 * body fonts, merging with any baseline specs declared by the base manifest.
 */
export function deriveGoogleFontsFromBrand(
  brand?: { headingFont?: string; bodyFont?: string } | null,
  baseFonts: string[] = [],
): string[] {
  const result = new Set<string>(baseFonts.filter(Boolean));
  const candidates = [brand?.headingFont, brand?.bodyFont];

  for (const fontValue of candidates) {
    if (typeof fontValue !== "string") continue;
    const lower = fontValue.toLowerCase();
    for (const entry of GOOGLE_FONT_SPECS) {
      if (lower.includes(entry.match)) {
        result.add(entry.spec);
      }
    }
  }

  return Array.from(result);
}

/**
 * Normalizes an arbitrary JSON brand preset into a complete `GlobalBrandDefaults`
 * object using the base template's defaults for any missing/invalid fields.
 */
export function normalizeBrandDefaults(
  raw: unknown,
  fallback: GlobalBrandDefaults,
): GlobalBrandDefaults {
  const record = isPlainRecord(raw) ? raw : {};

  return {
    primaryColor: pickHexColor(record.primaryColor, fallback.primaryColor),
    secondaryColor: pickHexColor(
      record.secondaryColor,
      fallback.secondaryColor,
    ),
    backgroundColor: pickHexColor(
      record.backgroundColor,
      fallback.backgroundColor,
    ),
    textColor: pickHexColor(record.textColor, fallback.textColor),
    headingFont: pickFontString(record.headingFont, fallback.headingFont),
    bodyFont: pickFontString(record.bodyFont, fallback.bodyFont),
    borderRadius: pickBorderRadius(record.borderRadius, fallback.borderRadius),
    navbarHeight: pickNavbarHeight(record.navbarHeight, fallback.navbarHeight),
  };
}

/**
 * Normalizes `defaultSections` JSON for a theme preset. Ensures `home` always
 * resolves to a non-empty deduplicated array of valid section IDs.
 */
export function normalizeDefaultSections(
  raw: unknown,
  fallback: Record<string, string[]>,
  allowedHomeIds?: string[],
): Record<string, string[]> {
  const allowedSet =
    allowedHomeIds && allowedHomeIds.length > 0 ? new Set(allowedHomeIds) : null;
  const fallbackHome = Array.isArray(fallback.home) ? [...fallback.home] : [];

  const record = isPlainRecord(raw) ? raw : {};
  const rawHome = Array.isArray(record.home) ? record.home : null;

  let home = fallbackHome;
  if (rawHome) {
    const deduped: string[] = [];
    const seen = new Set<string>();
    for (const item of rawHome) {
      if (typeof item !== "string") continue;
      const id = item.trim();
      if (!id || seen.has(id)) continue;
      if (allowedSet && !allowedSet.has(id)) continue;
      seen.add(id);
      deduped.push(id);
    }
    if (deduped.length > 0) {
      home = deduped;
    }
  }

  const normalized: Record<string, string[]> = {};
  for (const [pageKey, list] of Object.entries(fallback)) {
    if (Array.isArray(list)) {
      normalized[pageKey] = [...list];
    }
  }
  normalized.home = home;
  return normalized;
}

/**
 * Merges a DB template theme preset onto its registered base layout manifest.
 */
export function mergeTemplateManifest(
  input: TemplatePresetInput,
): TemplateManifest {
  const baseSlug = input.baseTemplateSlug || DEFAULT_TEMPLATE_ID;
  const base = getTemplateManifest(baseSlug);
  const allowedHomeIds = base.homeSections.map((sec) => sec.id);

  const brandDefaults = normalizeBrandDefaults(
    input.brandDefaults,
    base.brandDefaults,
  );
  const defaultSections = normalizeDefaultSections(
    input.defaultSections,
    base.defaultSections,
    allowedHomeIds,
  );
  const googleFonts = deriveGoogleFontsFromBrand(
    brandDefaults,
    base.googleFonts ?? [],
  );

  return {
    ...base,
    id: input.slug || base.id,
    name: input.name?.trim() || base.name,
    description: input.description?.trim() || base.description,
    previewImage: input.thumbnail?.trim() || base.previewImage,
    accessTier: input.isPro ? "pro" : "free",
    brandDefaults,
    defaultSections,
    defaultLayout: {
      ...base.defaultLayout,
      pageSections: defaultSections,
    },
    googleFonts,
  };
}

/**
 * Converts a platform template preset into a plain JSON-serializable option
 * safe to pass from Server Components into the client Studio Builder.
 */
export function toBuilderTemplateOption(
  input: TemplatePresetInput & { id: string },
  locked: boolean,
): BuilderTemplateOption {
  const merged = mergeTemplateManifest(input);
  return {
    id: input.id,
    slug: input.slug,
    name: merged.name,
    description: merged.description,
    baseTemplateSlug: input.baseTemplateSlug || DEFAULT_TEMPLATE_ID,
    thumbnail: input.thumbnail?.trim() || merged.previewImage || "",
    isPro: Boolean(input.isPro),
    isNew: Boolean(input.isNew),
    locked,
    brandDefaults: merged.brandDefaults,
    defaultSections: merged.defaultSections,
    googleFonts: merged.googleFonts ?? [],
  };
}
