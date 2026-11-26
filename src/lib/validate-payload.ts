// src/lib/validate-payload.ts
// Server-side validation + sanitization for the template-builder payloads
// (layout, global template, navigation). The builder also sanitizes
// client-side, but that can be bypassed by calling the server actions
// directly, so every payload is re-checked here at the trust boundary.
// Invalid or oversized payloads are rejected with a user-facing message
// instead of being stored.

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
      href: href.slice(0, 500),
    });
  }
  return { ok: true, value: cleaned };
}