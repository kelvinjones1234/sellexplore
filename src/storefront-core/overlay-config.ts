import type { OS2SettingSchema } from "@/src/templates/os2.types";

export type CanonicalOverlayType =
  | "gradient"
  | "scrim"
  | "solid"
  | "vignette"
  | "frosted-glass"
  | "duotone"
  | "spotlight"
  | "none";

export type LegacyOverlayType =
  | "classic-noir"
  | "warm-cinematic"
  | "accent-glow"
  | "subtle";

export type OverlayType = CanonicalOverlayType | LegacyOverlayType;

export type OverlayDirection =
  | "to-t"
  | "to-b"
  | "to-r"
  | "to-l"
  | "to-tr"
  | "to-br";

export type OverlayBlendMode = "normal" | "multiply" | "overlay" | "soft-light";

export type OverlayHoverEffect = "none" | "lighten" | "darken" | "reveal";

export interface OverlayConfig {
  style?: OverlayType | string;
  opacity?: number;
  color?: string;
  secondaryColor?: string;
  direction?: OverlayDirection | string;
  blur?: number;
  blendMode?: OverlayBlendMode | string;
  hoverEffect?: OverlayHoverEffect | string;
}

export interface OverlayDefaults {
  defaultStyle?: OverlayType;
  defaultOpacity?: number;
  defaultColor?: string;
  defaultSecondaryColor?: string;
  defaultDirection?: OverlayDirection;
  defaultBlur?: number;
  defaultBlendMode?: OverlayBlendMode;
  defaultHoverEffect?: OverlayHoverEffect;
  brandColor?: string;
}

export interface ResolvedOverlayConfig {
  style: CanonicalOverlayType;
  opacity: number;
  color: string;
  secondaryColor: string;
  direction: OverlayDirection;
  blur: number;
  blendMode: OverlayBlendMode;
  hoverEffect: OverlayHoverEffect;
}

export interface OverlayTypeMeta {
  value: CanonicalOverlayType;
  label: string;
  shortLabel: string;
  desc: string;
  supportsDirection: boolean;
  supportsSecondaryColor: boolean;
}

export interface OverlayMoodPreset {
  id: string;
  label: string;
  patch: {
    overlayStyle: CanonicalOverlayType;
    overlayOpacity: number;
    overlayColor: string;
    overlaySecondaryColor: string;
    overlayDirection: OverlayDirection;
    overlayBlur: number;
    overlayBlendMode: OverlayBlendMode;
  };
}

export const OVERLAY_SETTING_KEYS = [
  "overlayStyle",
  "overlayOpacity",
  "overlayColor",
  "overlaySecondaryColor",
  "overlayDirection",
  "overlayBlur",
  "overlayBlendMode",
  "overlayHoverEffect",
] as const;

export const OVERLAY_TYPE_OPTIONS: OverlayTypeMeta[] = [
  {
    value: "gradient",
    label: "Directional Fade",
    shortLabel: "Fade",
    desc: "Smooth directional fade keeping focal photography crisp",
    supportsDirection: true,
    supportsSecondaryColor: false,
  },
  {
    value: "scrim",
    label: "Editorial Scrim",
    shortLabel: "Scrim",
    desc: "Multi-stop contrast veil engineered for readable titles",
    supportsDirection: true,
    supportsSecondaryColor: false,
  },
  {
    value: "solid",
    label: "Solid Tint",
    shortLabel: "Solid",
    desc: "Uniform edge-to-edge wash over the entire surface",
    supportsDirection: false,
    supportsSecondaryColor: false,
  },
  {
    value: "vignette",
    label: "Radial Vignette",
    shortLabel: "Vignette",
    desc: "Edge framing gradient drawing focus toward the center",
    supportsDirection: false,
    supportsSecondaryColor: false,
  },
  {
    value: "frosted-glass",
    label: "Frosted Glass",
    shortLabel: "Frosted",
    desc: "Backdrop blur combined with a soft translucent veil",
    supportsDirection: true,
    supportsSecondaryColor: false,
  },
  {
    value: "duotone",
    label: "Duotone Blend",
    shortLabel: "Duotone",
    desc: "Dual-color editorial wash across two tonal stops",
    supportsDirection: true,
    supportsSecondaryColor: true,
  },
  {
    value: "spotlight",
    label: "Soft Spotlight",
    shortLabel: "Spotlight",
    desc: "Radial accent glow layered over a stabilizing scrim",
    supportsDirection: true,
    supportsSecondaryColor: true,
  },
  {
    value: "none",
    label: "None",
    shortLabel: "Off",
    desc: "Pure image with no overlay layer",
    supportsDirection: false,
    supportsSecondaryColor: false,
  },
];

export const OVERLAY_LEGACY_OPTIONS: {
  value: LegacyOverlayType;
  label: string;
  desc: string;
}[] = [
  {
    value: "classic-noir",
    label: "Classic Noir",
    desc: "High contrast dark scrim",
  },
  {
    value: "warm-cinematic",
    label: "Warm Cinematic",
    desc: "Warm lifestyle duotone wash",
  },
  {
    value: "accent-glow",
    label: "Accent Glow",
    desc: "Brand color spotlight glow",
  },
  {
    value: "subtle",
    label: "Subtle",
    desc: "Light directional fade",
  },
];

export const OVERLAY_DIRECTION_OPTIONS: {
  value: OverlayDirection;
  label: string;
  symbol: string;
}[] = [
  { value: "to-t", label: "Bottom to top", symbol: "↑" },
  { value: "to-b", label: "Top to bottom", symbol: "↓" },
  { value: "to-r", label: "Left to right", symbol: "→" },
  { value: "to-l", label: "Right to left", symbol: "←" },
  { value: "to-tr", label: "Bottom-left to top-right", symbol: "↗" },
  { value: "to-br", label: "Top-left to bottom-right", symbol: "↘" },
];

export const OVERLAY_BLEND_OPTIONS: {
  value: OverlayBlendMode;
  label: string;
}[] = [
  { value: "normal", label: "Normal" },
  { value: "multiply", label: "Multiply" },
  { value: "overlay", label: "Overlay" },
  { value: "soft-light", label: "Soft" },
];

export const OVERLAY_HOVER_OPTIONS: {
  value: OverlayHoverEffect;
  label: string;
}[] = [
  { value: "none", label: "Static" },
  { value: "lighten", label: "Lighten" },
  { value: "darken", label: "Darken" },
  { value: "reveal", label: "Reveal" },
];

export const OVERLAY_QUICK_COLORS: { label: string; value: string }[] = [
  { label: "Black", value: "#000000" },
  { label: "Ink", value: "#0F0E0D" },
  { label: "Brand", value: "var(--color-brand-primary, #BC5633)" },
  { label: "Espresso", value: "#3B1F11" },
  { label: "Slate", value: "#1E293B" },
  { label: "White", value: "#FFFFFF" },
];

export const OVERLAY_MOOD_PRESETS: OverlayMoodPreset[] = [
  {
    id: "clean-fade",
    label: "Clean Fade",
    patch: {
      overlayStyle: "gradient",
      overlayOpacity: 60,
      overlayColor: "#000000",
      overlaySecondaryColor: "var(--color-brand-primary, #BC5633)",
      overlayDirection: "to-t",
      overlayBlur: 0,
      overlayBlendMode: "normal",
    },
  },
  {
    id: "noir-scrim",
    label: "Noir Scrim",
    patch: {
      overlayStyle: "scrim",
      overlayOpacity: 80,
      overlayColor: "#000000",
      overlaySecondaryColor: "var(--color-brand-primary, #BC5633)",
      overlayDirection: "to-t",
      overlayBlur: 0,
      overlayBlendMode: "normal",
    },
  },
  {
    id: "frosted",
    label: "Frosted",
    patch: {
      overlayStyle: "frosted-glass",
      overlayOpacity: 55,
      overlayColor: "#0F0E0D",
      overlaySecondaryColor: "#FFFFFF",
      overlayDirection: "to-t",
      overlayBlur: 8,
      overlayBlendMode: "normal",
    },
  },
  {
    id: "warm-cinema",
    label: "Warm Cinema",
    patch: {
      overlayStyle: "duotone",
      overlayOpacity: 70,
      overlayColor: "#3B1F11",
      overlaySecondaryColor: "#0F0E0D",
      overlayDirection: "to-t",
      overlayBlur: 0,
      overlayBlendMode: "multiply",
    },
  },
  {
    id: "brand-glow",
    label: "Brand Glow",
    patch: {
      overlayStyle: "spotlight",
      overlayOpacity: 65,
      overlayColor: "#0F0E0D",
      overlaySecondaryColor: "var(--color-brand-primary, #BC5633)",
      overlayDirection: "to-t",
      overlayBlur: 0,
      overlayBlendMode: "normal",
    },
  },
  {
    id: "light-frost",
    label: "Light Frost",
    patch: {
      overlayStyle: "frosted-glass",
      overlayOpacity: 45,
      overlayColor: "#FFFFFF",
      overlaySecondaryColor: "#FFFFFF",
      overlayDirection: "to-t",
      overlayBlur: 6,
      overlayBlendMode: "normal",
    },
  },
];

export const VALID_OVERLAY_STYLES = new Set<string>([
  ...OVERLAY_TYPE_OPTIONS.map((o) => o.value),
  ...OVERLAY_LEGACY_OPTIONS.map((o) => o.value),
]);

export const VALID_OVERLAY_DIRECTIONS = new Set<string>(
  OVERLAY_DIRECTION_OPTIONS.map((o) => o.value),
);

export const VALID_OVERLAY_BLENDS = new Set<string>(
  OVERLAY_BLEND_OPTIONS.map((o) => o.value),
);

export const VALID_OVERLAY_HOVERS = new Set<string>(
  OVERLAY_HOVER_OPTIONS.map((o) => o.value),
);

const LEGACY_STYLE_DEFAULTS: Record<
  LegacyOverlayType,
  Partial<ResolvedOverlayConfig>
> = {
  "classic-noir": {
    style: "scrim",
    opacity: 75,
    color: "#000000",
    direction: "to-t",
    blur: 0,
    blendMode: "normal",
  },
  "warm-cinematic": {
    style: "duotone",
    opacity: 70,
    color: "#3B1F11",
    secondaryColor: "#0F0E0D",
    direction: "to-t",
    blur: 0,
    blendMode: "multiply",
  },
  "accent-glow": {
    style: "spotlight",
    opacity: 65,
    color: "#0F0E0D",
    secondaryColor: "var(--color-brand-primary, #BC5633)",
    direction: "to-t",
    blur: 0,
    blendMode: "normal",
  },
  subtle: {
    style: "gradient",
    opacity: 40,
    color: "#000000",
    direction: "to-t",
    blur: 0,
    blendMode: "normal",
  },
};

function clampNumber(val: unknown, min: number, max: number, fallback: number): number {
  const num = typeof val === "number" ? val : Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.round(Math.min(max, Math.max(min, num)));
}

function asNonEmptyColor(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

/**
 * Applies a normalized 0..1 opacity factor to a hex color, CSS variable,
 * or rgba string without relying on Tailwind arbitrary color classes.
 */
export function applyColorAlpha(color: string, alpha01: number): string {
  const safeAlpha = Math.max(0, Math.min(1, Number.isFinite(alpha01) ? alpha01 : 0));
  const roundedAlpha = Math.round(safeAlpha * 1000) / 1000;
  const trimmed = color.trim() || "#000000";

  if (trimmed === "transparent" || roundedAlpha <= 0) {
    return "rgba(0, 0, 0, 0)";
  }

  const hex3 = /^#([0-9a-f]{3})$/i.exec(trimmed);
  if (hex3) {
    const [r, g, b] = hex3[1].split("").map((ch) => parseInt(ch + ch, 16));
    return `rgba(${r}, ${g}, ${b}, ${roundedAlpha})`;
  }

  const hex6 = /^#([0-9a-f]{6})(?:[0-9a-f]{2})?$/i.exec(trimmed);
  if (hex6) {
    const raw = hex6[1];
    const r = parseInt(raw.slice(0, 2), 16);
    const g = parseInt(raw.slice(2, 4), 16);
    const b = parseInt(raw.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${roundedAlpha})`;
  }

  const rgbMatch = /^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/i.exec(trimmed);
  if (rgbMatch) {
    return `rgba(${rgbMatch[1]}, ${rgbMatch[2]}, ${rgbMatch[3]}, ${roundedAlpha})`;
  }

  const rgbaMatch =
    /^rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([0-9.]+)\s*\)$/i.exec(trimmed);
  if (rgbaMatch) {
    const mergedAlpha = Math.round(
      Math.max(0, Math.min(1, Number(rgbaMatch[4]) * roundedAlpha)) * 1000,
    ) / 1000;
    return `rgba(${rgbaMatch[1]}, ${rgbaMatch[2]}, ${rgbaMatch[3]}, ${mergedAlpha})`;
  }

  const pct = Math.round(safeAlpha * 1000) / 10;
  return `color-mix(in srgb, ${trimmed} ${pct}%, transparent)`;
}

function mapRawStyle(
  rawStyle: unknown,
  defaults?: OverlayDefaults,
): {
  style: CanonicalOverlayType;
  legacyDefaults?: Partial<ResolvedOverlayConfig>;
} {
  const candidate =
    typeof rawStyle === "string" && VALID_OVERLAY_STYLES.has(rawStyle.trim())
      ? rawStyle.trim()
      : (defaults?.defaultStyle ?? "frosted-glass");

  if (candidate in LEGACY_STYLE_DEFAULTS) {
    const legacyKey = candidate as LegacyOverlayType;
    const base = LEGACY_STYLE_DEFAULTS[legacyKey];
    if (legacyKey === "accent-glow" && defaults?.brandColor) {
      return {
        style: base.style ?? "spotlight",
        legacyDefaults: { ...base, secondaryColor: defaults.brandColor },
      };
    }
    return {
      style: base.style ?? "scrim",
      legacyDefaults: base,
    };
  }

  if (VALID_OVERLAY_STYLES.has(candidate)) {
    return { style: candidate as CanonicalOverlayType };
  }

  return { style: "frosted-glass" };
}

/**
 * Resolves partial / legacy overlay settings into a normalized canonical config
 * shared by builder previews, section renderers, and live storefronts.
 */
export function resolveOverlayConfig(
  input?: OverlayConfig | null,
  defaults?: OverlayDefaults,
): ResolvedOverlayConfig {
  const mapped = mapRawStyle(input?.style, defaults);
  const legacy = mapped.legacyDefaults;

  const fallbackOpacity =
    legacy?.opacity ??
    defaults?.defaultOpacity ??
    (mapped.style === "frosted-glass" ? 55 : 65);
  const opacity = clampNumber(
    input?.opacity,
    0,
    100,
    fallbackOpacity,
  );

  const color =
    asNonEmptyColor(input?.color) ??
    legacy?.color ??
    asNonEmptyColor(defaults?.defaultColor) ??
    "#000000";

  const secondaryColor =
    asNonEmptyColor(input?.secondaryColor) ??
    legacy?.secondaryColor ??
    asNonEmptyColor(defaults?.defaultSecondaryColor) ??
    defaults?.brandColor ??
    "var(--color-brand-primary, #BC5633)";

  const rawDir = typeof input?.direction === "string" ? input.direction.trim() : "";
  const direction: OverlayDirection = VALID_OVERLAY_DIRECTIONS.has(rawDir)
    ? (rawDir as OverlayDirection)
    : (legacy?.direction ?? defaults?.defaultDirection ?? "to-t");

  const styleMatchesDefault =
    defaults?.defaultStyle !== undefined && mapped.style === defaults.defaultStyle;
  const defaultBlurForStyle =
    legacy?.blur ??
    (styleMatchesDefault ? defaults?.defaultBlur : undefined) ??
    (mapped.style === "frosted-glass" ? 8 : 0);
  const blur = clampNumber(input?.blur, 0, 24, defaultBlurForStyle);

  const rawBlend = typeof input?.blendMode === "string" ? input.blendMode.trim() : "";
  const blendMode: OverlayBlendMode = VALID_OVERLAY_BLENDS.has(rawBlend)
    ? (rawBlend as OverlayBlendMode)
    : (legacy?.blendMode ?? defaults?.defaultBlendMode ?? "normal");

  const rawHover =
    typeof input?.hoverEffect === "string" ? input.hoverEffect.trim() : "";
  const hoverEffect: OverlayHoverEffect = VALID_OVERLAY_HOVERS.has(rawHover)
    ? (rawHover as OverlayHoverEffect)
    : (defaults?.defaultHoverEffect ?? "none");

  return {
    style: mapped.style,
    opacity,
    color,
    secondaryColor,
    direction,
    blur,
    blendMode,
    hoverEffect,
  };
}

/** Extracts and resolves overlay settings from a section/sub-section prop record. */
export function extractOverlayProps(
  record: Record<string, unknown> | undefined | null,
  defaults?: OverlayDefaults,
): ResolvedOverlayConfig {
  const src = record ?? {};
  return resolveOverlayConfig(
    {
      style: typeof src.overlayStyle === "string" ? src.overlayStyle : undefined,
      opacity:
        typeof src.overlayOpacity === "number" ? src.overlayOpacity : undefined,
      color: typeof src.overlayColor === "string" ? src.overlayColor : undefined,
      secondaryColor:
        typeof src.overlaySecondaryColor === "string"
          ? src.overlaySecondaryColor
          : undefined,
      direction:
        typeof src.overlayDirection === "string"
          ? src.overlayDirection
          : undefined,
      blur: typeof src.overlayBlur === "number" ? src.overlayBlur : undefined,
      blendMode:
        typeof src.overlayBlendMode === "string"
          ? src.overlayBlendMode
          : undefined,
      hoverEffect:
        typeof src.overlayHoverEffect === "string"
          ? src.overlayHoverEffect
          : undefined,
    },
    defaults,
  );
}

const CSS_DIRECTION_MAP: Record<OverlayDirection, string> = {
  "to-t": "to top",
  "to-b": "to bottom",
  "to-r": "to right",
  "to-l": "to left",
  "to-tr": "to top right",
  "to-br": "to bottom right",
};

const SPOTLIGHT_ANCHOR_MAP: Record<OverlayDirection, string> = {
  "to-t": "50% 85%",
  "to-b": "50% 15%",
  "to-r": "15% 50%",
  "to-l": "85% 50%",
  "to-tr": "20% 80%",
  "to-br": "20% 20%",
};

const HOVER_EFFECT_CLASS_MAP: Record<OverlayHoverEffect, string> = {
  none: "opacity-100",
  lighten: "opacity-100 transition-opacity duration-300 group-hover:opacity-55",
  darken: "opacity-75 transition-opacity duration-300 group-hover:opacity-100",
  reveal: "opacity-0 transition-opacity duration-300 group-hover:opacity-100",
};

export interface BuiltOverlayLayerStyles {
  background?: string;
  backdropFilter?: string;
  WebkitBackdropFilter?: string;
  mixBlendMode?: OverlayBlendMode;
  hoverClass: string;
}

/**
 * Generates pure CSS properties and hover transition class names for an overlay layer.
 * Returns `null` when style is `"none"`.
 */
export function buildOverlayLayerStyles(
  config: ResolvedOverlayConfig,
): BuiltOverlayLayerStyles | null {
  if (config.style === "none") return null;

  const alpha = Math.max(0, Math.min(1, config.opacity / 100));
  const dirCss = CSS_DIRECTION_MAP[config.direction] ?? "to top";
  const spotPos = SPOTLIGHT_ANCHOR_MAP[config.direction] ?? "50% 85%";
  const { color, secondaryColor, blur, blendMode, hoverEffect } = config;

  let background: string | undefined;

  switch (config.style) {
    case "gradient":
      background = `linear-gradient(${dirCss}, ${applyColorAlpha(color, alpha)} 0%, ${applyColorAlpha(color, alpha * 0.45)} 48%, ${applyColorAlpha(color, 0)} 100%)`;
      break;
    case "scrim":
      background = `linear-gradient(${dirCss}, ${applyColorAlpha(color, Math.min(1, alpha * 1.05))} 0%, ${applyColorAlpha(color, alpha * 0.72)} 34%, ${applyColorAlpha(color, alpha * 0.28)} 68%, ${applyColorAlpha(color, alpha * 0.08)} 100%)`;
      break;
    case "solid":
      background = applyColorAlpha(color, alpha);
      break;
    case "vignette":
      background = `radial-gradient(ellipse at center, ${applyColorAlpha(color, 0)} 28%, ${applyColorAlpha(color, alpha * 0.55)} 68%, ${applyColorAlpha(color, alpha)} 100%)`;
      break;
    case "frosted-glass":
      background = `linear-gradient(${dirCss}, ${applyColorAlpha(color, alpha * 0.68)} 0%, ${applyColorAlpha(color, alpha * 0.3)} 52%, ${applyColorAlpha(color, alpha * 0.16)} 100%)`;
      break;
    case "duotone":
      background = `linear-gradient(${dirCss}, ${applyColorAlpha(color, alpha)} 0%, ${applyColorAlpha(secondaryColor, alpha * 0.68)} 100%)`;
      break;
    case "spotlight":
      background = `radial-gradient(circle at ${spotPos}, ${applyColorAlpha(secondaryColor, alpha * 0.55)} 0%, rgba(0, 0, 0, 0) 62%), linear-gradient(${dirCss}, ${applyColorAlpha(color, alpha * 0.92)} 0%, ${applyColorAlpha(color, alpha * 0.32)} 55%, ${applyColorAlpha(color, alpha * 0.14)} 100%)`;
      break;
  }

  const hoverClass = HOVER_EFFECT_CLASS_MAP[hoverEffect] ?? "opacity-100";

  return {
    background,
    ...(blur > 0
      ? {
          backdropFilter: `blur(${blur}px)`,
          WebkitBackdropFilter: `blur(${blur}px)`,
        }
      : {}),
    ...(blendMode !== "normal" ? { mixBlendMode: blendMode } : {}),
    hoverClass,
  };
}

/** Builds the 8 OS 2.0 schema settings for overlay validation & inspector bindings. */
export function buildOverlayOS2Settings(
  defaults?: OverlayDefaults & { label?: string },
): OS2SettingSchema[] {
  const styleOptions = [
    ...OVERLAY_TYPE_OPTIONS.map((o) => ({ value: o.value, label: o.label })),
    ...OVERLAY_LEGACY_OPTIONS.map((o) => ({ value: o.value, label: o.label })),
  ];

  const defaultStyle = defaults?.defaultStyle ?? "frosted-glass";
  const defaultBlur =
    defaults?.defaultBlur ?? (defaultStyle === "frosted-glass" ? 8 : 0);

  return [
    {
      id: "overlayStyle",
      type: "select",
      label: defaults?.label ?? "Overlay Style",
      default: defaultStyle,
      options: styleOptions,
    },
    {
      id: "overlayOpacity",
      type: "range",
      label: "Overlay Strength",
      default: defaults?.defaultOpacity ?? 55,
      min: 0,
      max: 100,
      step: 5,
      unit: "%",
    },
    {
      id: "overlayColor",
      type: "color",
      label: "Overlay Color",
      default: defaults?.defaultColor ?? "#000000",
    },
    {
      id: "overlaySecondaryColor",
      type: "color",
      label: "Secondary Overlay Color",
      default:
        defaults?.defaultSecondaryColor ??
        "var(--color-brand-primary, #BC5633)",
    },
    {
      id: "overlayDirection",
      type: "select",
      label: "Gradient Direction",
      default: defaults?.defaultDirection ?? "to-t",
      options: OVERLAY_DIRECTION_OPTIONS.map((o) => ({
        value: o.value,
        label: o.label,
      })),
    },
    {
      id: "overlayBlur",
      type: "range",
      label: "Backdrop Blur",
      default: defaultBlur,
      min: 0,
      max: 24,
      step: 2,
      unit: "px",
    },
    {
      id: "overlayBlendMode",
      type: "select",
      label: "Blend Mode",
      default: defaults?.defaultBlendMode ?? "normal",
      options: OVERLAY_BLEND_OPTIONS.map((o) => ({
        value: o.value,
        label: o.label,
      })),
    },
    {
      id: "overlayHoverEffect",
      type: "select",
      label: "Card Hover Behavior",
      default: defaults?.defaultHoverEffect ?? "none",
      options: OVERLAY_HOVER_OPTIONS.map((o) => ({
        value: o.value,
        label: o.label,
      })),
    },
  ];
}
