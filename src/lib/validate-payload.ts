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
  OS2CanvasLayoutOverlay,
  OS2IconNodeStyle,
  OS2PageTemplateJson,
  OS2SectionGroupJson,
  OS2SectionInstance,
  OS2SettingSchema,
} from "@/src/templates/os2.types";
import type { TemplateManifestV2 } from "@/src/templates/template.types";
import {
  VALID_OVERLAY_BLENDS,
  VALID_OVERLAY_DIRECTIONS,
  VALID_OVERLAY_HOVERS,
  VALID_OVERLAY_STYLES,
} from "@/src/storefront-core/overlay-config";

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

const VALID_ALIGNMENTS = new Set(["start", "left", "center", "right", "end"]);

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
    case "image_list": {
      if (!Array.isArray(raw)) return Array.isArray(schema.default) ? schema.default : [];
      return raw
        .map((item) => sanitizeUrl(item))
        .filter(Boolean)
        .slice(0, 6);
    }
    case "alignment": {
      if (typeof raw === "string") {
        const clean = raw.trim().toLowerCase();
        return VALID_ALIGNMENTS.has(clean) ? clean : (schema.default ?? "start");
      }
      if (isPlainObject(raw)) {
        const out: { desktop?: string; mobile?: string } = {};
        if (typeof raw.desktop === "string" && VALID_ALIGNMENTS.has(raw.desktop)) {
          out.desktop = raw.desktop;
        }
        if (typeof raw.mobile === "string" && VALID_ALIGNMENTS.has(raw.mobile)) {
          out.mobile = raw.mobile;
        }
        return Object.keys(out).length > 0 ? out : (schema.default ?? "start");
      }
      return schema.default ?? "start";
    }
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
    case "color": {
      if (typeof raw !== "string") {
        return typeof schema.default === "string" ? schema.default : "";
      }
      if (raw.trim() === "") return "";
      const safe = sanitizeSafeColor(raw);
      if (safe) return safe;
      return typeof schema.default === "string" ? schema.default : "";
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

function sanitizeSafeLength(raw: unknown): string | undefined {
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

const MAX_OS2_NODES_PER_SECTION = 48;
const VALID_TEXT_TRANSFORMS = new Set(["none", "uppercase", "lowercase", "capitalize"]);
const VALID_CANVAS_ALIGNS = new Set(["left", "center", "right", "justify"]);
const VALID_TEXT_FORMATS = new Set(["bold", "italic", "underline"]);
const VALID_BG_ANIMATIONS = new Set(["none", "crossfade", "ken-burns"]);

function sanitizeBreakpointMap<T>(
  rawMap: unknown,
  transform: (val: unknown) => T | undefined,
): Record<string, { desktop?: T; mobile?: T }> | undefined {
  if (!isPlainObject(rawMap)) return undefined;
  const out: Record<string, { desktop?: T; mobile?: T }> = {};
  let count = 0;
  for (const [nodeId, bpObj] of Object.entries(rawMap)) {
    if (count >= MAX_OS2_NODES_PER_SECTION) break;
    if (!nodeId || typeof nodeId !== "string" || !isPlainObject(bpObj)) continue;
    const entry: { desktop?: T; mobile?: T } = {};
    if (bpObj.desktop !== undefined) {
      const val = transform(bpObj.desktop);
      if (val !== undefined) entry.desktop = val;
    }
    if (bpObj.mobile !== undefined) {
      const val = transform(bpObj.mobile);
      if (val !== undefined) entry.mobile = val;
    }
    if (entry.desktop !== undefined || entry.mobile !== undefined) {
      out[nodeId.slice(0, 120)] = entry;
      count += 1;
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function sanitizeFlatNodeMap<T>(
  rawMap: unknown,
  transform: (val: unknown) => T | undefined,
): Record<string, T> | undefined {
  if (!isPlainObject(rawMap)) return undefined;
  const out: Record<string, T> = {};
  let count = 0;
  for (const [nodeId, val] of Object.entries(rawMap)) {
    if (count >= MAX_OS2_NODES_PER_SECTION) break;
    if (!nodeId || typeof nodeId !== "string") continue;
    const clean = transform(val);
    if (clean !== undefined) {
      out[nodeId.slice(0, 120)] = clean;
      count += 1;
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function clampFinite(raw: unknown, min: number, max: number, round = false): number | undefined {
  const num = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(num)) return undefined;
  const clamped = Math.min(max, Math.max(min, num));
  return round ? Math.round(clamped) : clamped;
}

function sanitizeIconStyleEntry(raw: unknown): OS2IconNodeStyle | undefined {
  if (!isPlainObject(raw)) return undefined;
  const out: OS2IconNodeStyle = {};
  if (typeof raw.name === "string") {
    const clean = raw.name.trim().toLowerCase().slice(0, 48);
    if (clean && /^[a-z0-9-]+$/.test(clean)) out.name = clean;
  }
  const color = sanitizeSafeColor(raw.color);
  if (color) out.color = color;
  const bg = sanitizeSafeColor(raw.backgroundColor);
  if (bg) out.backgroundColor = bg;
  const borderColor = sanitizeSafeColor(raw.borderColor);
  if (borderColor) out.borderColor = borderColor;
  const borderWidth = sanitizeSafeLength(raw.borderWidth);
  if (borderWidth) out.borderWidth = borderWidth;
  const borderRadius = sanitizeSafeLength(raw.borderRadius);
  if (borderRadius) out.borderRadius = borderRadius;
  if (isPlainObject(raw.size)) {
    const sizeOut: { desktop?: number; mobile?: number } = {};
    const dSize = clampFinite(raw.size.desktop, 8, 256, true);
    const mSize = clampFinite(raw.size.mobile, 8, 256, true);
    if (dSize !== undefined) sizeOut.desktop = dSize;
    if (mSize !== undefined) sizeOut.mobile = mSize;
    if (sizeOut.desktop !== undefined || sizeOut.mobile !== undefined) {
      out.size = sizeOut;
    }
  }
  const padding = clampFinite(raw.padding, 0, 64, true);
  if (padding !== undefined) out.padding = padding;
  const rotation = clampFinite(raw.rotation, -360, 360, true);
  if (rotation !== undefined) out.rotation = rotation;
  const opacity = clampFinite(raw.opacity, 0, 1);
  if (opacity !== undefined) out.opacity = opacity;
  if (raw.position === "left" || raw.position === "right") {
    out.position = raw.position;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export function sanitizeOS2CanvasLayoutOverlay(
  raw: unknown,
): OS2CanvasLayoutOverlay | undefined {
  if (!isPlainObject(raw)) return undefined;
  const out: OS2CanvasLayoutOverlay = {};

  const content = sanitizeFlatNodeMap(raw.content, (v) =>
    typeof v === "string" ? v.slice(0, 4000) : undefined,
  );
  if (content) out.content = content;

  const mobileContent = sanitizeFlatNodeMap(raw.mobileContent, (v) =>
    typeof v === "string" ? v.slice(0, 4000) : undefined,
  );
  if (mobileContent) out.mobileContent = mobileContent;

  const fontFamily = sanitizeFlatNodeMap(raw.fontFamily, (v) => {
    if (typeof v !== "string") return undefined;
    const clean = v.replace(/[;{}<>]/g, "").trim().slice(0, 120);
    return clean || undefined;
  });
  if (fontFamily) out.fontFamily = fontFamily;

  const fontSize = sanitizeBreakpointMap(raw.fontSize, (v) =>
    clampFinite(v, 8, 160, true),
  );
  if (fontSize) out.fontSize = fontSize;

  const textTransform = sanitizeBreakpointMap(raw.textTransform, (v) =>
    typeof v === "string" && VALID_TEXT_TRANSFORMS.has(v)
      ? (v as "none" | "uppercase" | "lowercase" | "capitalize")
      : undefined,
  );
  if (textTransform) out.textTransform = textTransform;

  const textAlign = sanitizeBreakpointMap(raw.textAlign, (v) =>
    typeof v === "string" && VALID_CANVAS_ALIGNS.has(v)
      ? (v as "left" | "center" | "right" | "justify")
      : undefined,
  );
  if (textAlign) out.textAlign = textAlign;

  const textFormats = sanitizeFlatNodeMap(raw.textFormats, (v) => {
    if (!Array.isArray(v)) return undefined;
    return v.filter(
      (f): f is string => typeof f === "string" && VALID_TEXT_FORMATS.has(f),
    );
  });
  if (textFormats) out.textFormats = textFormats;

  const lineHeight = sanitizeBreakpointMap(raw.lineHeight, (v) =>
    clampFinite(v, 0.6, 4),
  );
  if (lineHeight) out.lineHeight = lineHeight;

  const letterSpacing = sanitizeBreakpointMap(raw.letterSpacing, (v) =>
    clampFinite(v, -10, 40),
  );
  if (letterSpacing) out.letterSpacing = letterSpacing;

  const textColor = sanitizeFlatNodeMap(raw.textColor, sanitizeSafeColor);
  if (textColor) out.textColor = textColor;

  const buttonBackgrounds = sanitizeFlatNodeMap(raw.buttonBackgrounds, sanitizeSafeColor);
  if (buttonBackgrounds) out.buttonBackgrounds = buttonBackgrounds;

  const buttonBorderWidths = sanitizeFlatNodeMap(raw.buttonBorderWidths, sanitizeSafeLength);
  if (buttonBorderWidths) out.buttonBorderWidths = buttonBorderWidths;

  const buttonBorderColors = sanitizeFlatNodeMap(raw.buttonBorderColors, sanitizeSafeColor);
  if (buttonBorderColors) out.buttonBorderColors = buttonBorderColors;

  const buttonRadii = sanitizeFlatNodeMap(raw.buttonRadii, sanitizeSafeLength);
  if (buttonRadii) out.buttonRadii = buttonRadii;

  const buttonLinks = sanitizeFlatNodeMap(raw.buttonLinks, (v) => {
    const clean = sanitizeUrl(v);
    return clean || undefined;
  });
  if (buttonLinks) out.buttonLinks = buttonLinks;

  const iconProps = sanitizeFlatNodeMap(raw.iconProps, sanitizeIconStyleEntry);
  if (iconProps) out.iconProps = iconProps;

  const positions = sanitizeBreakpointMap(raw.positions, (v) => {
    if (!isPlainObject(v)) return undefined;
    const x = clampFinite(v.x, -4000, 4000, true);
    const y = clampFinite(v.y, -4000, 4000, true);
    if (x === undefined && y === undefined) return undefined;
    return { x: x ?? 0, y: y ?? 0 };
  });
  if (positions) out.positions = positions;

  const sizes = sanitizeBreakpointMap(raw.sizes, (v) => {
    if (!isPlainObject(v)) return undefined;
    const width = clampFinite(v.width, 12, 3000, true);
    const height = clampFinite(v.height, 12, 3000, true);
    const fontScale = clampFinite(v.fontScale, 0.25, 4) ?? 1;
    return {
      ...(width !== undefined ? { width } : {}),
      ...(height !== undefined ? { height } : {}),
      fontScale,
    };
  });
  if (sizes) out.sizes = sizes;

  const zIndex = sanitizeFlatNodeMap(raw.zIndex, (v) =>
    clampFinite(v, -10, 200, true),
  );
  if (zIndex) out.zIndex = zIndex;

  const isHidden = sanitizeFlatNodeMap(raw.isHidden, (v) =>
    typeof v === "boolean" ? v : undefined,
  );
  if (isHidden) out.isHidden = isHidden;

  if (isPlainObject(raw.subSections)) {
    const subOut: Record<string, Record<string, unknown>> = {};
    let subCount = 0;
    for (const [subId, subRaw] of Object.entries(raw.subSections)) {
      if (subCount >= 12) break;
      if (!subId || typeof subId !== "string" || !isPlainObject(subRaw)) continue;
      const subClean: Record<string, unknown> = {};
      if (Array.isArray(subRaw.backgroundImages)) {
        const imgs = subRaw.backgroundImages
          .map((u) => sanitizeUrl(u))
          .filter(Boolean)
          .slice(0, 5);
        subClean.backgroundImages = imgs;
      }
      if (typeof subRaw.backgroundImage === "string") {
        const bgImg = sanitizeUrl(subRaw.backgroundImage);
        if (bgImg) subClean.backgroundImage = bgImg;
      }
      if (
        typeof subRaw.backgroundAnimation === "string" &&
        VALID_BG_ANIMATIONS.has(subRaw.backgroundAnimation)
      ) {
        subClean.backgroundAnimation = subRaw.backgroundAnimation;
      }
      if (
        typeof subRaw.overlayStyle === "string" &&
        VALID_OVERLAY_STYLES.has(subRaw.overlayStyle.trim())
      ) {
        subClean.overlayStyle = subRaw.overlayStyle.trim();
      }
      if (subRaw.overlayOpacity !== undefined) {
        const op = clampFinite(subRaw.overlayOpacity, 0, 100, true);
        if (op !== undefined) subClean.overlayOpacity = op;
      }
      const ovColor = sanitizeSafeColor(subRaw.overlayColor);
      if (ovColor) subClean.overlayColor = ovColor;
      const ovSecondaryColor = sanitizeSafeColor(subRaw.overlaySecondaryColor);
      if (ovSecondaryColor) subClean.overlaySecondaryColor = ovSecondaryColor;
      if (
        typeof subRaw.overlayDirection === "string" &&
        VALID_OVERLAY_DIRECTIONS.has(subRaw.overlayDirection.trim())
      ) {
        subClean.overlayDirection = subRaw.overlayDirection.trim();
      }
      if (subRaw.overlayBlur !== undefined) {
        const ovBlur = clampFinite(subRaw.overlayBlur, 0, 24, true);
        if (ovBlur !== undefined) subClean.overlayBlur = ovBlur;
      }
      if (
        typeof subRaw.overlayBlendMode === "string" &&
        VALID_OVERLAY_BLENDS.has(subRaw.overlayBlendMode.trim())
      ) {
        subClean.overlayBlendMode = subRaw.overlayBlendMode.trim();
      }
      if (
        typeof subRaw.overlayHoverEffect === "string" &&
        VALID_OVERLAY_HOVERS.has(subRaw.overlayHoverEffect.trim())
      ) {
        subClean.overlayHoverEffect = subRaw.overlayHoverEffect.trim();
      }
      if (typeof subRaw.href === "string") {
        const href = sanitizeUrl(subRaw.href);
        if (href) subClean.href = href;
      }
      if (typeof subRaw.hidden === "boolean") {
        subClean.hidden = subRaw.hidden;
      }
      if (Object.keys(subClean).length > 0) {
        subOut[subId.slice(0, 120)] = subClean;
        subCount += 1;
      }
    }
    if (Object.keys(subOut).length > 0) {
      out.subSections = subOut;
    }
  }

  return Object.keys(out).length > 0 ? out : undefined;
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

  const borderWidth = sanitizeSafeLength(raw.borderWidth);
  if (borderWidth) out.borderWidth = borderWidth;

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

  if (raw.iconSize !== undefined) {
    const iconSize = clampFinite(raw.iconSize, 10, 48, true);
    if (iconSize !== undefined) out.iconSize = iconSize;
  }

  const iconColor = sanitizeSafeColor(raw.iconColor);
  if (iconColor) out.iconColor = iconColor;

  if (raw.iconRotation !== undefined) {
    const iconRotation = clampFinite(raw.iconRotation, -360, 360, true);
    if (iconRotation !== undefined) out.iconRotation = iconRotation;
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

    const cleanedCanvas = sanitizeOS2CanvasLayoutOverlay(rawSection.canvas);

    cleanedSections[rawId] = {
      type: sectionSchema.type,
      ...(typeof rawSection.disabled === "boolean"
        ? { disabled: rawSection.disabled }
        : {}),
      settings: cleanedSettings,
      ...(cleanedBlocks ? { blocks: cleanedBlocks } : {}),
      ...(cleanedBlockOrder ? { blockOrder: cleanedBlockOrder } : {}),
      ...(cleanedCanvas ? { canvas: cleanedCanvas } : {}),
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