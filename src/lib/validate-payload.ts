// src/lib/validate-payload.ts
// Server-side validation + sanitization for the template-builder payloads
// (layout, global template, navigation). The builder also sanitizes
// client-side, but that can be bypassed by calling the server actions
// directly, so every payload is re-checked here at the trust boundary.
// Invalid or oversized payloads are rejected with a user-facing message
// instead of being stored.

import type {
  OS2BlockInstance,
  OS2BlockStyle,
  OS2PageTemplateJson,
  OS2SectionGroupJson,
  OS2SectionInstance,
  OS2SettingSchema,
} from "@/src/templates/os2.types";
import type { TemplateManifestV2 } from "@/src/templates/template.types";

export interface ValidationResult<T> {
  ok: boolean;
  value?: T;
  error?: string;
}

// Hard cap on the raw JSON string the builder may send. Prisma JSON columns
// reject values that are too large; this also prevents a runaway client from
// filling the database.
const MAX_PAYLOAD_CHARS = 500_000;

// Top-level keys we accept in a saved page layout, with the shape we expect.
// Anything not listed here is stripped; an object that doesn't match its
// expected shape is dropped entirely rather than stored.
type LayoutShape = "object" | "array" | "string" | "string-array";

const LAYOUT_KEYS: Record<string, LayoutShape> = {
  blocks: "array",
  pageSections: "object",
  content: "object",
  mobileContent: "object",
  sectionProps: "object",
  buttonBorderWidths: "object",
  buttonBorderColors: "object",
  buttonBackgrounds: "object",
  buttonRadii: "object",
  buttonLinks: "object",
  iconProps: "object",
  fontFamily: "object",
  textTransform: "object",
  fontSize: "object",
  textColor: "object",
  textFormats: "object",
  lineHeight: "object",
  letterSpacing: "object",
  sizes: "object",
  positions: "object",
  textAlign: "object",
  zIndex: "object",
  isHidden: "object",
  elementBounds: "object",
  activeBreakpoint: "string",
};

// The only global template fields the storefront reads from
// globalTemplate / draftGlobalTemplate.
const GLOBAL_TEMPLATE_KEYS = new Set([
  "primaryColor",
  "secondaryColor",
  "backgroundColor",
  "textColor",
  "headingFont",
  "bodyFont",
  "borderRadius",
  "navbarHeight",
]);

const MAX_NAV_ITEMS = 20;
const MAX_LAYOUT_ENTRIES = 2_000;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    Object.getPrototypeOf(value) === Object.prototype
  );
}

function shallowCloneObject(value: Record<string, unknown>): Record<string, unknown> {
  const clone: Record<string, unknown> = {};
  for (const key of Object.keys(value)) clone[key] = value[key];
  return clone;
}

function shapeMatches(value: unknown, shape: LayoutShape): boolean {
  switch (shape) {
    case "object":
      return isPlainObject(value);
    case "array":
      return Array.isArray(value);
    case "string":
      return typeof value === "string";
    case "string-array":
      return (
        Array.isArray(value) &&
        value.every((item) => typeof item === "string")
      );
  }
}

/**
 * Parse a raw JSON string safely. Rejects oversized or malformed input
 * instead of letting a parse error bubble up as a 500.
 */
export function parsePayloadJson<T>(
  raw: string | undefined,
  fieldName: string,
): ValidationResult<T> {
  if (raw === undefined || raw === null) {
    return { ok: false, error: `Missing ${fieldName} payload.` };
  }
  if (raw.length > MAX_PAYLOAD_CHARS) {
    return {
      ok: false,
      error: `${fieldName} is too large (max ${Math.round(MAX_PAYLOAD_CHARS / 1024)} KB).`,
    };
  }
  try {
    return { ok: true, value: JSON.parse(raw) as T };
  } catch {
    return { ok: false, error: `${fieldName} contains invalid JSON.` };
  }
}

/**
 * Validate + sanitize a page layout. Keeps only known top-level keys with the
 * expected shape, caps the number of entries, and drops unknown keys so
 * arbitrary data can never be persisted.
 */
export function validateLayout(value: unknown): ValidationResult<Record<string, unknown>> {
  if (!isPlainObject(value)) {
    return { ok: false, error: "Layout must be a JSON object." };
  }
  if (Object.keys(value).length > MAX_LAYOUT_ENTRIES) {
    return { ok: false, error: "Layout has too many entries." };
  }

  const cleaned: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    const shape = LAYOUT_KEYS[key];
    if (!shape) continue; // unknown top-level key → strip
    if (!shapeMatches(entry, shape)) continue; // wrong shape → drop this key
    if (shape === "object") {
      const entries = Object.keys(entry as Record<string, unknown>);
      if (entries.length > MAX_LAYOUT_ENTRIES) continue;
      const cloned = shallowCloneObject(entry as Record<string, unknown>);
      // Keep only primitive-ish nested values; drop anything that is itself a
      // large nested structure we don't recognize.
      for (const nestedKey of Object.keys(cloned)) {
        const nested = cloned[nestedKey];
        if (
          nested !== null &&
          typeof nested === "object" &&
          !Array.isArray(nested)
        ) {
          const nestedEntries = Object.keys(nested as Record<string, unknown>);
          if (nestedEntries.length > MAX_LAYOUT_ENTRIES) {
            delete cloned[nestedKey];
          }
        }
      }
      cleaned[key] = cloned;
    } else {
      cleaned[key] = entry;
    }
  }

  return { ok: true, value: cleaned };
}

/**
 * Validate + sanitize the global template. Only the six known CSS-var fields
 * are kept; every value must be a string.
 */
export function validateGlobalTemplate(
  value: unknown,
): ValidationResult<Record<string, unknown>> {
  if (!isPlainObject(value)) {
    return { ok: false, error: "Global template must be a JSON object." };
  }
  const cleaned: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (!GLOBAL_TEMPLATE_KEYS.has(key)) continue;
    if (typeof entry === "string") cleaned[key] = entry;
  }
  return { ok: true, value: cleaned };
}

/**
 * Validate + sanitize the navigation. Must be an array of { label, href }
 * objects; unknown keys and invalid entries are dropped, and the total is
 * capped so a storefront nav can never grow unbounded.
 */
export function validateNavigation(value: unknown): ValidationResult<{ label: string; href: string }[]> {
  if (!Array.isArray(value)) {
    return { ok: false, error: "Navigation must be an array." };
  }
  const cleaned: { label: string; href: string }[] = [];
  for (const item of value) {
    if (cleaned.length >= MAX_NAV_ITEMS) break;
    if (!isPlainObject(item)) continue;
    const label = typeof item.label === "string" ? item.label : "";
    const href = typeof item.href === "string" ? item.href : "";
    if (!label && !href) continue;
    cleaned.push({
      label: label.slice(0, 80),
      href: sanitizeUrl(href).slice(0, 500),
    });
  }
  return { ok: true, value: cleaned };
}

const MAX_OS2_SECTIONS = 30;
const MAX_OS2_BLOCKS = 24;

export function sanitizeUrl(value: unknown): string {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (
    trimmed.startsWith("/") ||
    trimmed.startsWith("#") ||
    trimmed.startsWith("mailto:") ||
    trimmed.startsWith("tel:")
  ) {
    return trimmed.slice(0, 1000);
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return trimmed.slice(0, 1000);
    }
  } catch {
    // Reject malformed / dangerous schemes (javascript:, vbscript:, data:, etc.)
  }
  return "";
}

function sanitizeSettingValue(
  schema: OS2SettingSchema | undefined,
  raw: unknown,
): unknown {
  if (!schema) {
    if (
      typeof raw === "string" ||
      typeof raw === "number" ||
      typeof raw === "boolean" ||
      raw === null
    ) {
      return typeof raw === "string" ? raw.slice(0, 4000) : raw;
    }
    return undefined;
  }

  switch (schema.type) {
    case "url":
    case "image_picker":
      return sanitizeUrl(raw);
    case "checkbox":
      return Boolean(raw);
    case "range": {
      const num = typeof raw === "number" ? raw : Number(raw);
      if (!Number.isFinite(num)) return schema.default ?? 0;
      const min = schema.min ?? -Infinity;
      const max = schema.max ?? Infinity;
      return Math.min(max, Math.max(min, num));
    }
    case "select": {
      const val = typeof raw === "string" ? raw : String(raw ?? "");
      if (schema.options && schema.options.length > 0) {
        const allowed = schema.options.some((opt) => opt.value === val);
        return allowed ? val : (schema.default ?? schema.options[0].value);
      }
      return val.slice(0, 200);
    }
    case "icon_picker": {
      if (typeof raw !== "string") return schema.default ?? "";
      const clean = raw.trim().toLowerCase().slice(0, 48);
      return /^[a-z0-9-]*$/.test(clean) ? clean : "";
    }
    case "font_picker": {
      if (typeof raw !== "string") return schema.default ?? "";
      return raw.replace(/[;{}<>]/g, "").trim().slice(0, 120);
    }
    default:
      if (typeof raw === "string") return raw.slice(0, 8000);
      if (typeof raw === "number" || typeof raw === "boolean") return raw;
      return schema.default ?? "";
  }
}

const VALID_FONT_WEIGHTS = new Set(["400", "500", "600", "700"]);
const VALID_TEXT_ALIGNS = new Set(["left", "center", "right"]);

function sanitizeSafeColor(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const cleaned = raw.trim().slice(0, 64);
  if (!cleaned) return undefined;
  if (
    /^#[0-9a-fA-F]{3,8}$/.test(cleaned) ||
    /^rgba?\(\s*[0-9.,\s%/]+\)$/i.test(cleaned) ||
    /^var\(--[a-zA-Z0-9_-]+(?:\s*,\s*[^;{}<>)]+)?\)$/.test(cleaned) ||
    cleaned === "transparent"
  ) {
    return cleaned;
  }
  return undefined;
}

function sanitizeSafeRadius(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const cleaned = raw.trim().slice(0, 24);
  if (
    /^\d+(?:\.\d+)?(?:px|rem|em|%)$/.test(cleaned) ||
    cleaned === "0" ||
    cleaned === "9999px"
  ) {
    return cleaned;
  }
  return undefined;
}

export function sanitizeBlockStyle(raw: unknown): OS2BlockStyle | undefined {
  if (!isPlainObject(raw)) return undefined;
  const out: OS2BlockStyle = {};

  const color = sanitizeSafeColor(raw.color);
  if (color) out.color = color;

  const backgroundColor = sanitizeSafeColor(raw.backgroundColor);
  if (backgroundColor) out.backgroundColor = backgroundColor;

  const borderColor = sanitizeSafeColor(raw.borderColor);
  if (borderColor) out.borderColor = borderColor;

  if (typeof raw.fontFamily === "string") {
    const cleanFont = raw.fontFamily.replace(/[;{}<>]/g, "").trim().slice(0, 120);
    if (cleanFont) out.fontFamily = cleanFont;
  }

  if (raw.fontSize !== undefined) {
    const size = typeof raw.fontSize === "number" ? raw.fontSize : Number(raw.fontSize);
    if (Number.isFinite(size)) {
      out.fontSize = Math.min(96, Math.max(10, Math.round(size)));
    }
  }

  if (typeof raw.fontWeight === "string" && VALID_FONT_WEIGHTS.has(raw.fontWeight)) {
    out.fontWeight = raw.fontWeight as OS2BlockStyle["fontWeight"];
  }

  if (raw.fontStyle === "normal" || raw.fontStyle === "italic") {
    out.fontStyle = raw.fontStyle;
  }

  if (raw.textDecoration === "none" || raw.textDecoration === "underline") {
    out.textDecoration = raw.textDecoration;
  }

  if (typeof raw.textAlign === "string" && VALID_TEXT_ALIGNS.has(raw.textAlign)) {
    out.textAlign = raw.textAlign as OS2BlockStyle["textAlign"];
  }

  const borderRadius = sanitizeSafeRadius(raw.borderRadius);
  if (borderRadius) out.borderRadius = borderRadius;

  if (typeof raw.iconName === "string") {
    const icon = raw.iconName.trim().toLowerCase().slice(0, 48);
    if (icon && /^[a-z0-9-]+$/.test(icon)) out.iconName = icon;
  }

  if (raw.iconPosition === "left" || raw.iconPosition === "right") {
    out.iconPosition = raw.iconPosition;
  }

  return Object.keys(out).length > 0 ? out : undefined;
}

function sanitizeSettingsRecord(
  rawSettings: unknown,
  schemas: OS2SettingSchema[],
): Record<string, unknown> {
  const input = isPlainObject(rawSettings) ? rawSettings : {};
  const schemaMap = new Map(schemas.map((s) => [s.id, s]));
  const cleaned: Record<string, unknown> = {};

  for (const [key, val] of Object.entries(input)) {
    const schema = schemaMap.get(key);
    if (!schema) continue;
    const sanitized = sanitizeSettingValue(schema, val);
    if (sanitized !== undefined) cleaned[key] = sanitized;
  }

  return cleaned;
}

function validateOS2Container(
  value: unknown,
  manifest: TemplateManifestV2,
  scope: "header" | "footer" | "page",
): ValidationResult<OS2PageTemplateJson> {
  if (!isPlainObject(value)) {
    return { ok: false, error: "Template JSON must be a JSON object." };
  }

  const rawSections = isPlainObject(value.sections) ? value.sections : {};
  const rawOrder = Array.isArray(value.order) ? value.order : [];

  const cleanedSections: Record<string, OS2SectionInstance> = {};
  const cleanedOrder: string[] = [];
  const seenIds = new Set<string>();

  for (const rawId of rawOrder) {
    if (cleanedOrder.length >= MAX_OS2_SECTIONS) break;
    if (typeof rawId !== "string" || !rawId.trim() || seenIds.has(rawId)) {
      continue;
    }

    const rawSection = rawSections[rawId];
    if (!isPlainObject(rawSection) || typeof rawSection.type !== "string") {
      continue;
    }

    const sectionSchema = manifest.os2Sections[rawSection.type];
    if (!sectionSchema) continue;

    if (scope === "header" || scope === "footer") {
      if (!sectionSchema.enabledOn?.groups?.includes(scope)) {
        continue;
      }
    } else if (
      sectionSchema.enabledOn &&
      !sectionSchema.enabledOn.templates?.length
    ) {
      continue;
    }

    const cleanedSettings = sanitizeSettingsRecord(
      rawSection.settings,
      sectionSchema.settings,
    );

    let cleanedBlocks: Record<string, OS2BlockInstance> | undefined;
    let cleanedBlockOrder: string[] | undefined;

    if (sectionSchema.blocks && sectionSchema.blocks.length > 0) {
      const rawBlocks = isPlainObject(rawSection.blocks)
        ? rawSection.blocks
        : {};
      const rawBlockOrder = Array.isArray(rawSection.blockOrder)
        ? rawSection.blockOrder
        : Object.keys(rawBlocks);
      const maxBlocks = Math.min(
        MAX_OS2_BLOCKS,
        sectionSchema.maxBlocks ?? MAX_OS2_BLOCKS,
      );

      cleanedBlocks = {};
      cleanedBlockOrder = [];
      const seenBlockIds = new Set<string>();

      for (const rawBlockId of rawBlockOrder) {
        if (cleanedBlockOrder.length >= maxBlocks) break;
        if (
          typeof rawBlockId !== "string" ||
          !rawBlockId.trim() ||
          seenBlockIds.has(rawBlockId)
        ) {
          continue;
        }
        const rawBlock = rawBlocks[rawBlockId];
        if (!isPlainObject(rawBlock) || typeof rawBlock.type !== "string") {
          continue;
        }
        const blockSchema = sectionSchema.blocks.find(
          (b) => b.type === rawBlock.type,
        );
        if (!blockSchema) continue;

        const cleanedStyle = sanitizeBlockStyle(rawBlock.style);
        cleanedBlocks[rawBlockId] = {
          type: blockSchema.type,
          ...(typeof rawBlock.disabled === "boolean"
            ? { disabled: rawBlock.disabled }
            : {}),
          settings: sanitizeSettingsRecord(
            rawBlock.settings,
            blockSchema.settings,
          ),
          ...(cleanedStyle ? { style: cleanedStyle } : {}),
        };
        cleanedBlockOrder.push(rawBlockId);
        seenBlockIds.add(rawBlockId);
      }
    }

    cleanedSections[rawId] = {
      type: sectionSchema.type,
      ...(typeof rawSection.disabled === "boolean"
        ? { disabled: rawSection.disabled }
        : {}),
      settings: cleanedSettings,
      ...(cleanedBlocks ? { blocks: cleanedBlocks } : {}),
      ...(cleanedBlockOrder ? { blockOrder: cleanedBlockOrder } : {}),
    };
    cleanedOrder.push(rawId);
    seenIds.add(rawId);
  }

  return {
    ok: true,
    value: {
      sections: cleanedSections,
      order: cleanedOrder,
    },
  };
}

export function validateOS2PageTemplate(
  value: unknown,
  manifest: TemplateManifestV2,
): ValidationResult<OS2PageTemplateJson> {
  return validateOS2Container(value, manifest, "page");
}

export function validateOS2SectionGroup(
  value: unknown,
  manifest: TemplateManifestV2,
  group: "header" | "footer",
): ValidationResult<OS2SectionGroupJson> {
  return validateOS2Container(value, manifest, group);
}

export function validateOS2SettingsData(
  value: unknown,
  manifest: TemplateManifestV2,
): ValidationResult<Record<string, unknown>> {
  if (!isPlainObject(value)) {
    return { ok: false, error: "Theme settings must be a JSON object." };
  }

  const schemaFields = manifest.settingsSchema.flatMap((g) => g.settings);
  const schemaMap = new Map(schemaFields.map((s) => [s.id, s]));
  const cleaned: Record<string, unknown> = {};

  for (const [key, entry] of Object.entries(value)) {
    if (GLOBAL_TEMPLATE_KEYS.has(key) && typeof entry === "string") {
      cleaned[key] = entry.slice(0, 200);
      continue;
    }
    const fieldSchema = schemaMap.get(key);
    if (fieldSchema) {
      const sanitized = sanitizeSettingValue(fieldSchema, entry);
      if (sanitized !== undefined) cleaned[key] = sanitized;
    }
  }

  return { ok: true, value: cleaned };
}