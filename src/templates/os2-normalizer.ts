// src/templates/os2-normalizer.ts
// Runtime-resilient normalization and safe URL sanitization for OS 2.0
// storefront rendering. Ensures corrupted JSON, missing optional props, old
// config shapes, and dangerous URL schemes (`javascript:`, `data:`, etc.)
// never throw or execute on live storefronts or inside the builder canvas.

import { z } from "zod";
import type {
  OS2BaseSlot,
  OS2BlockInstance,
  OS2CanvasLayoutOverlay,
  OS2SectionInstance,
  OS2SectionSchema,
  OS2SettingSchema,
} from "@/src/templates/os2.types";
import type { TemplateManifestV2 } from "@/src/templates/template.types";
import { resolveFontCssFamily } from "./font-registry";

const MAX_RENDER_SECTIONS = 40;
const MAX_RENDER_BLOCKS = 32;

const FONT_SETTING_IDS = new Set(["headingFont", "bodyFont", "fontFamily"]);

function isFontSettingField(field: OS2SettingSchema): boolean {
  return field.type === "font_picker" || FONT_SETTING_IDS.has(field.id);
}

function sanitizeOptionalFontValue(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  return resolveFontCssFamily(trimmed, "");
}

const NavItemSchema = z.object({
  label: z.string(),
  href: z.string(),
});

const SAFE_COLOR_PATTERN =
  /^(?:#[0-9a-fA-F]{3,8}|rgba?\(\s*[0-9.,\s%/]+\)|var\(--[a-zA-Z0-9_-]+(?:\s*,\s*[^;{}<>)]+)?\)|transparent)$/i;

const URL_LIKE_KEY_PATTERN = /(?:href|url|link)$/i;

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

/**
 * Strictly allows `https://`, `http://`, root-relative `/` (rejecting `//`),
 * fragment `#`, `mailto:`, and `tel:` URLs. Blocks `javascript:`, `vbscript:`,
 * `data:`, and control characters.
 */
export function sanitizeStorefrontUrl(raw: unknown, fallback = ""): string {
  if (typeof raw !== "string") return fallback;
  // Strip ASCII control characters that can smuggle schemes across browsers
  const trimmed = raw.replace(/[\u0000-\u001F\u007F]/g, "").trim();
  if (!trimmed) return fallback;

  if (trimmed.startsWith("/")) {
    if (trimmed.startsWith("//") || trimmed.startsWith("/\\")) return fallback;
    return trimmed.slice(0, 1000);
  }
  const lower = trimmed.toLowerCase();
  if (
    trimmed.startsWith("#") ||
    lower.startsWith("mailto:") ||
    lower.startsWith("tel:")
  ) {
    return trimmed.slice(0, 1000);
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return trimmed.slice(0, 1000);
    }
  } catch {
    // Reject malformed URLs or unknown schemes
  }
  return fallback;
}

function sanitizeSafeColorValue(raw: unknown, fallback: string): string {
  if (typeof raw !== "string") return fallback;
  const trimmed = raw.trim().slice(0, 64);
  if (!trimmed) return "";
  return SAFE_COLOR_PATTERN.test(trimmed) ? trimmed : fallback;
}

function normalizeSettingField(
  field: OS2SettingSchema,
  rawValue: unknown,
  fallbackValue: unknown,
): unknown {
  const effectiveFallback =
    fallbackValue !== undefined ? fallbackValue : field.default;

  if (rawValue === undefined || rawValue === null) {
    if (field.type === "url" || field.type === "image_picker") {
      return sanitizeStorefrontUrl(effectiveFallback, "");
    }
    if (field.type === "image_list") {
      return Array.isArray(effectiveFallback)
        ? effectiveFallback
            .map((entry) => sanitizeStorefrontUrl(entry, ""))
            .filter(Boolean)
        : [];
    }
    return effectiveFallback;
  }

  if (isFontSettingField(field)) {
    const fallbackStr =
      typeof effectiveFallback === "string"
        ? resolveFontCssFamily(effectiveFallback, "")
        : "";
    if (typeof rawValue === "string") {
      const trimmed = rawValue.trim();
      if (!trimmed) return "";
      return resolveFontCssFamily(trimmed, fallbackStr);
    }
    return fallbackStr;
  }

  switch (field.type) {
    case "url":
    case "image_picker": {
      const safeFallback = sanitizeStorefrontUrl(effectiveFallback, "");
      if (typeof rawValue === "string" && rawValue.trim() === "") {
        return "";
      }
      return sanitizeStorefrontUrl(rawValue, safeFallback);
    }
    case "image_list": {
      if (!Array.isArray(rawValue)) {
        return Array.isArray(effectiveFallback)
          ? effectiveFallback
              .map((entry) => sanitizeStorefrontUrl(entry, ""))
              .filter(Boolean)
          : [];
      }
      return rawValue
        .map((entry) => sanitizeStorefrontUrl(entry, ""))
        .filter(Boolean)
        .slice(0, 8);
    }
    case "checkbox": {
      if (typeof rawValue === "boolean") return rawValue;
      if (rawValue === "true") return true;
      if (rawValue === "false") return false;
      return typeof effectiveFallback === "boolean" ? effectiveFallback : false;
    }
    case "range": {
      const parsed =
        typeof rawValue === "number" ? rawValue : Number(rawValue);
      if (!Number.isFinite(parsed)) {
        return typeof effectiveFallback === "number" ? effectiveFallback : 0;
      }
      const min = field.min ?? -Infinity;
      const max = field.max ?? Infinity;
      return Math.min(max, Math.max(min, parsed));
    }
    case "select":
    case "color_scheme": {
      const strVal =
        typeof rawValue === "string"
          ? rawValue
          : typeof rawValue === "number"
            ? String(rawValue)
            : "";
      if (field.options && field.options.length > 0) {
        if (field.options.some((opt) => opt.value === strVal)) {
          return strVal;
        }
        return typeof effectiveFallback === "string"
          ? effectiveFallback
          : field.options[0].value;
      }
      return strVal || (typeof effectiveFallback === "string" ? effectiveFallback : "");
    }
    case "color": {
      const fallbackStr =
        typeof effectiveFallback === "string" ? effectiveFallback : "";
      return sanitizeSafeColorValue(rawValue, fallbackStr);
    }
    case "alignment": {
      if (typeof rawValue === "string" && rawValue.trim().length > 0) {
        return rawValue.trim();
      }
      if (isPlainRecord(rawValue)) {
        return rawValue;
      }
      return effectiveFallback ?? "start";
    }
    case "text":
    case "textarea":
    case "richtext":
    case "icon_picker":
    case "font_picker":
    case "category_picker":
    case "product_picker":
    case "collection_source": {
      if (typeof rawValue === "string") return rawValue;
      if (typeof rawValue === "number") return String(rawValue);
      return typeof effectiveFallback === "string" ? effectiveFallback : "";
    }
    default:
      return rawValue;
  }
}

function normalizeSettingsMap(
  rawSettings: unknown,
  fieldSchemas: OS2SettingSchema[],
  presetSettings?: Record<string, unknown>,
): Record<string, unknown> {
  const input = isPlainRecord(rawSettings) ? rawSettings : {};
  const result: Record<string, unknown> = {};
  const schemaById = new Map<string, OS2SettingSchema>();

  for (const field of fieldSchemas) {
    schemaById.set(field.id, field);
    const presetVal = presetSettings?.[field.id];
    const fallback = presetVal !== undefined ? presetVal : field.default;
    const normalized = normalizeSettingField(field, input[field.id], fallback);
    if (normalized !== undefined) {
      result[field.id] = normalized;
    }
  }

  // Preserve safe extra keys (e.g., carried-over or legacy sectionProps) while
  // sanitizing any URL-like properties so `javascript:` payloads cannot pass.
  for (const [key, val] of Object.entries(input)) {
    if (schemaById.has(key) || val === undefined || val === null) continue;
    if (URL_LIKE_KEY_PATTERN.test(key)) {
      result[key] = sanitizeStorefrontUrl(val, "");
    } else if (
      typeof val === "string" ||
      typeof val === "number" ||
      typeof val === "boolean" ||
      Array.isArray(val) ||
      isPlainRecord(val)
    ) {
      result[key] = val;
    }
  }

  return result;
}

function sanitizeCanvasOverlay(
  rawCanvas: unknown,
): OS2CanvasLayoutOverlay | undefined {
  if (!isPlainRecord(rawCanvas)) return undefined;
  const canvas = { ...(rawCanvas as OS2CanvasLayoutOverlay) };

  if ("fontFamily" in canvas) {
    if (isPlainRecord(canvas.fontFamily)) {
      const cleanFonts: Record<string, string> = {};
      for (const [nodeId, rawFont] of Object.entries(canvas.fontFamily)) {
        const clean = sanitizeOptionalFontValue(rawFont);
        if (clean) cleanFonts[nodeId] = clean;
      }
      if (Object.keys(cleanFonts).length > 0) {
        canvas.fontFamily = cleanFonts;
      } else {
        delete canvas.fontFamily;
      }
    } else {
      delete canvas.fontFamily;
    }
  }

  if (isPlainRecord(canvas.buttonLinks)) {
    const cleanLinks: Record<string, string> = {};
    for (const [nodeId, rawHref] of Object.entries(canvas.buttonLinks)) {
      const safe = sanitizeStorefrontUrl(rawHref, "");
      if (safe) cleanLinks[nodeId] = safe;
    }
    canvas.buttonLinks = cleanLinks;
  }

  if (isPlainRecord(canvas.subSections)) {
    const cleanSubs: Record<string, Record<string, unknown>> = {};
    for (const [subId, rawSub] of Object.entries(canvas.subSections)) {
      if (!isPlainRecord(rawSub)) continue;
      const nextSub = { ...rawSub };
      if ("href" in nextSub) {
        nextSub.href = sanitizeStorefrontUrl(nextSub.href, "");
      }
      if ("backgroundImage" in nextSub) {
        nextSub.backgroundImage = sanitizeStorefrontUrl(
          nextSub.backgroundImage,
          "",
        );
      }
      if (Array.isArray(nextSub.backgroundImages)) {
        nextSub.backgroundImages = nextSub.backgroundImages
          .map((img) => sanitizeStorefrontUrl(img, ""))
          .filter(Boolean);
      }
      cleanSubs[subId] = nextSub;
    }
    canvas.subSections = cleanSubs;
  }

  if (isPlainRecord(canvas.textAlign)) {
    const allowedAlign = new Set(["left", "center", "right", "justify"]);
    const cleanAlign: Record<string, { desktop?: "left" | "center" | "right" | "justify"; mobile?: "left" | "center" | "right" | "justify" }> = {};
    for (const [nodeId, rawAlign] of Object.entries(canvas.textAlign)) {
      if (!isPlainRecord(rawAlign)) continue;
      const next: { desktop?: "left" | "center" | "right" | "justify"; mobile?: "left" | "center" | "right" | "justify" } = {};
      if (typeof rawAlign.desktop === "string" && allowedAlign.has(rawAlign.desktop)) {
        next.desktop = rawAlign.desktop as "left" | "center" | "right" | "justify";
      }
      if (typeof rawAlign.mobile === "string" && allowedAlign.has(rawAlign.mobile)) {
        next.mobile = rawAlign.mobile as "left" | "center" | "right" | "justify";
      }
      if (next.desktop || next.mobile) cleanAlign[nodeId] = next;
    }
    canvas.textAlign = cleanAlign;
  }

  if (isPlainRecord(canvas.textTransform)) {
    const allowedTransform = new Set(["none", "uppercase", "lowercase", "capitalize"]);
    const cleanTransform: Record<string, { desktop?: "none" | "uppercase" | "lowercase" | "capitalize"; mobile?: "none" | "uppercase" | "lowercase" | "capitalize" }> = {};
    for (const [nodeId, rawTf] of Object.entries(canvas.textTransform)) {
      if (!isPlainRecord(rawTf)) continue;
      const next: { desktop?: "none" | "uppercase" | "lowercase" | "capitalize"; mobile?: "none" | "uppercase" | "lowercase" | "capitalize" } = {};
      if (typeof rawTf.desktop === "string" && allowedTransform.has(rawTf.desktop)) {
        next.desktop = rawTf.desktop as "none" | "uppercase" | "lowercase" | "capitalize";
      }
      if (typeof rawTf.mobile === "string" && allowedTransform.has(rawTf.mobile)) {
        next.mobile = rawTf.mobile as "none" | "uppercase" | "lowercase" | "capitalize";
      }
      if (next.desktop || next.mobile) cleanTransform[nodeId] = next;
    }
    canvas.textTransform = cleanTransform;
  }

  if ("baseSlots" in canvas) {
    if (isPlainRecord(canvas.baseSlots)) {
      const cleanBaseSlots: Record<
        string,
        { desktop?: OS2BaseSlot; mobile?: OS2BaseSlot }
      > = {};
      const sanitizeSlotDim = (rawSlot: unknown): OS2BaseSlot | undefined => {
        if (!isPlainRecord(rawSlot)) return undefined;
        const w = rawSlot.width;
        const h = rawSlot.height;
        if (
          typeof w !== "number" ||
          !Number.isFinite(w) ||
          w <= 0 ||
          typeof h !== "number" ||
          !Number.isFinite(h) ||
          h <= 0
        ) {
          return undefined;
        }
        return {
          width: Math.round(w * 100) / 100,
          height: Math.round(h * 100) / 100,
        };
      };
      for (const [nodeId, rawEntry] of Object.entries(canvas.baseSlots)) {
        if (!isPlainRecord(rawEntry)) continue;
        const desktopSlot = sanitizeSlotDim(rawEntry.desktop);
        const mobileSlot = sanitizeSlotDim(rawEntry.mobile);
        if (desktopSlot || mobileSlot) {
          cleanBaseSlots[nodeId] = {
            ...(desktopSlot ? { desktop: desktopSlot } : {}),
            ...(mobileSlot ? { mobile: mobileSlot } : {}),
          };
        }
      }
      if (Object.keys(cleanBaseSlots).length > 0) {
        canvas.baseSlots = cleanBaseSlots;
      } else {
        delete canvas.baseSlots;
      }
    } else {
      delete canvas.baseSlots;
    }
  }

  return canvas;
}

/**
 * Safely normalizes an arbitrary section group or page template JSON payload.
 */
export function normalizeOS2Container(raw: unknown): {
  sections: Record<string, OS2SectionInstance>;
  order: string[];
} {
  if (!isPlainRecord(raw)) {
    return { sections: {}, order: [] };
  }

  const rawSections = isPlainRecord(raw.sections) ? raw.sections : {};
  const rawOrder = Array.isArray(raw.order)
    ? raw.order
    : Object.keys(rawSections);

  const sections: Record<string, OS2SectionInstance> = {};
  const order: string[] = [];
  const seen = new Set<string>();

  for (const id of rawOrder) {
    if (order.length >= MAX_RENDER_SECTIONS) break;
    if (typeof id !== "string" || !id || seen.has(id)) continue;
    if (!Object.prototype.hasOwnProperty.call(rawSections, id)) continue;
    const candidate = rawSections[id];
    if (!isPlainRecord(candidate) || typeof candidate.type !== "string") {
      continue;
    }
    sections[id] = candidate as unknown as OS2SectionInstance;
    order.push(id);
    seen.add(id);
  }

  return { sections, order };
}

/**
 * Deep-merges a saved section instance with its manifest schema defaults and
 * sanitizes all URL/image/color/range/block settings so missing keys, null
 * fields, or legacy config shapes never crash renderers.
 */
export function normalizeOS2SectionInstance(
  instance: OS2SectionInstance,
  schema: OS2SectionSchema | undefined,
): {
  settings: Record<string, unknown>;
  blocks: Record<string, OS2BlockInstance>;
  blockOrder: string[];
  canvas?: OS2CanvasLayoutOverlay;
} {
  const defaultPreset = schema?.presets?.[0];
  const settings = normalizeSettingsMap(
    instance.settings,
    schema?.settings ?? [],
    defaultPreset?.settings,
  );

  const rawBlocks = isPlainRecord(instance.blocks) ? instance.blocks : {};
  const rawBlockOrder = Array.isArray(instance.blockOrder)
    ? instance.blockOrder
    : Object.keys(rawBlocks);

  const blockSchemaByType = new Map(
    (schema?.blocks ?? []).map((b) => [b.type, b]),
  );

  const blocks: Record<string, OS2BlockInstance> = {};
  const blockOrder: string[] = [];
  const seenBlocks = new Set<string>();

  for (const blockId of rawBlockOrder) {
    if (blockOrder.length >= MAX_RENDER_BLOCKS) break;
    if (typeof blockId !== "string" || !blockId || seenBlocks.has(blockId)) {
      continue;
    }
    if (!Object.prototype.hasOwnProperty.call(rawBlocks, blockId)) continue;
    const rawBlock = rawBlocks[blockId];
    if (!isPlainRecord(rawBlock) || typeof rawBlock.type !== "string") {
      continue;
    }
    const blockSchema = blockSchemaByType.get(rawBlock.type);
    const sanitizedBlockStyle = isPlainRecord(rawBlock.style)
      ? (() => {
          const styleCopy = { ...(rawBlock.style as OS2BlockInstance["style"]) };
          if (typeof styleCopy.fontFamily === "string") {
            const cleanFont = sanitizeOptionalFontValue(styleCopy.fontFamily);
            if (cleanFont) styleCopy.fontFamily = cleanFont;
            else delete styleCopy.fontFamily;
          }
          return styleCopy;
        })()
      : undefined;

    blocks[blockId] = {
      type: rawBlock.type,
      disabled: Boolean(rawBlock.disabled),
      settings: normalizeSettingsMap(
        rawBlock.settings,
        blockSchema?.settings ?? [],
      ),
      ...(sanitizedBlockStyle ? { style: sanitizedBlockStyle } : {}),
    };
    blockOrder.push(blockId);
    seenBlocks.add(blockId);
  }

  const canvas = sanitizeCanvasOverlay(instance.canvas);

  return { settings, blocks, blockOrder, canvas };
}

/**
 * Safely merges global `settingsData` over manifest defaults while tolerating
 * null, non-object, or corrupted JSON inputs.
 */
export function normalizeOS2SettingsData(
  rawSettings: unknown,
  manifest: TemplateManifestV2,
): Record<string, unknown> {
  const result: Record<string, unknown> = {
    ...manifest.brandDefaults,
  };

  for (const group of manifest.settingsSchema ?? []) {
    for (const field of group.settings) {
      if (field.default !== undefined && result[field.id] === undefined) {
        result[field.id] = field.default;
      }
    }
  }

  if (!isPlainRecord(rawSettings)) {
    return result;
  }

  const schemaFields = (manifest.settingsSchema ?? []).flatMap(
    (g) => g.settings,
  );
  const schemaById = new Map(schemaFields.map((s) => [s.id, s]));

  for (const [key, val] of Object.entries(rawSettings)) {
    if (val === undefined || val === null) continue;
    const field = schemaById.get(key);
    if (field) {
      const normalized = normalizeSettingField(field, val, result[key]);
      if (normalized !== undefined) {
        result[key] = normalized;
      }
    } else if (
      typeof val === "string" ||
      typeof val === "number" ||
      typeof val === "boolean"
    ) {
      result[key] = URL_LIKE_KEY_PATTERN.test(key)
        ? sanitizeStorefrontUrl(val, "")
        : val;
    }
  }

  return result;
}

/**
 * Safely normalizes storefront navigation arrays and sanitizes every link href.
 */
export function normalizeOS2Navigation(
  rawNavigation: unknown,
): { label: string; href: string }[] {
  if (!Array.isArray(rawNavigation)) return [];
  const cleaned: { label: string; href: string }[] = [];

  for (const entry of rawNavigation) {
    const parsed = NavItemSchema.safeParse(entry);
    if (!parsed.success) continue;
    const label = parsed.data.label.trim().slice(0, 80);
    const href = sanitizeStorefrontUrl(parsed.data.href, "/");
    if (!label && !href) continue;
    cleaned.push({ label: label || "Link", href: href || "/" });
  }

  return cleaned;
}
