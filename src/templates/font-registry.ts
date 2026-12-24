// src/templates/font-registry.ts
// Single source of truth for storefront typography across builder, preview,
// and live storefronts. Pure & zero-DOM so server layouts, normalizers,
// manifests, and client pickers stay 100% consistent.

export type StorefrontFontCategory = "sans" | "serif" | "display" | "mono";

export interface StorefrontFontEntry {
  readonly id: string;
  readonly label: string;
  readonly category: StorefrontFontCategory;
  readonly cssFamily: string;
  readonly googleFamilySpec: string;
  readonly fallback: string;
}

export const STOREFRONT_FONT_CATEGORIES: readonly {
  readonly id: StorefrontFontCategory;
  readonly label: string;
}[] = [
  { id: "sans", label: "Sans Serif" },
  { id: "serif", label: "Serif" },
  { id: "display", label: "Display & Editorial" },
  { id: "mono", label: "Monospace" },
] as const;

export const STOREFRONT_FONTS: readonly StorefrontFontEntry[] = [
  // ── Sans ──
  {
    id: "inter",
    label: "Inter",
    category: "sans",
    cssFamily: "'Inter', sans-serif",
    googleFamilySpec: "Inter:wght@400;500;600;700",
    fallback: "sans-serif",
  },
  {
    id: "open-sans",
    label: "Open Sans",
    category: "sans",
    cssFamily: "'Open Sans', sans-serif",
    googleFamilySpec: "Open+Sans:wght@300;400;500;600;700",
    fallback: "sans-serif",
  },
  {
    id: "plus-jakarta-sans",
    label: "Plus Jakarta Sans",
    category: "sans",
    cssFamily: "'Plus Jakarta Sans', sans-serif",
    googleFamilySpec: "Plus+Jakarta+Sans:ital,wght@0,400;0,500;0,600;0,700;1,500;1,700",
    fallback: "sans-serif",
  },
  {
    id: "dm-sans",
    label: "DM Sans",
    category: "sans",
    cssFamily: "'DM Sans', sans-serif",
    googleFamilySpec: "DM+Sans:wght@400;500;600;700",
    fallback: "sans-serif",
  },
  {
    id: "outfit",
    label: "Outfit",
    category: "sans",
    cssFamily: "'Outfit', sans-serif",
    googleFamilySpec: "Outfit:wght@400;500;600;700",
    fallback: "sans-serif",
  },
  {
    id: "manrope",
    label: "Manrope",
    category: "sans",
    cssFamily: "'Manrope', sans-serif",
    googleFamilySpec: "Manrope:wght@400;500;600;700",
    fallback: "sans-serif",
  },
  {
    id: "space-grotesk",
    label: "Space Grotesk",
    category: "sans",
    cssFamily: "'Space Grotesk', sans-serif",
    googleFamilySpec: "Space+Grotesk:wght@400;500;600;700",
    fallback: "sans-serif",
  },
  {
    id: "urbanist",
    label: "Urbanist",
    category: "sans",
    cssFamily: "'Urbanist', sans-serif",
    googleFamilySpec: "Urbanist:wght@400;500;600;700",
    fallback: "sans-serif",
  },
  {
    id: "montserrat",
    label: "Montserrat",
    category: "sans",
    cssFamily: "'Montserrat', sans-serif",
    googleFamilySpec: "Montserrat:wght@400;500;600;700",
    fallback: "sans-serif",
  },
  {
    id: "poppins",
    label: "Poppins",
    category: "sans",
    cssFamily: "'Poppins', sans-serif",
    googleFamilySpec: "Poppins:wght@400;500;600;700",
    fallback: "sans-serif",
  },
  {
    id: "sora",
    label: "Sora",
    category: "sans",
    cssFamily: "'Sora', sans-serif",
    googleFamilySpec: "Sora:wght@400;500;600;700",
    fallback: "sans-serif",
  },
  {
    id: "work-sans",
    label: "Work Sans",
    category: "sans",
    cssFamily: "'Work Sans', sans-serif",
    googleFamilySpec: "Work+Sans:wght@400;500;600;700",
    fallback: "sans-serif",
  },
  {
    id: "figtree",
    label: "Figtree",
    category: "sans",
    cssFamily: "'Figtree', sans-serif",
    googleFamilySpec: "Figtree:wght@400;500;600;700",
    fallback: "sans-serif",
  },

  // ── Serif ──
  {
    id: "playfair-display",
    label: "Playfair Display",
    category: "serif",
    cssFamily: "'Playfair Display', serif",
    googleFamilySpec: "Playfair+Display:wght@400;500;600;700;800;900",
    fallback: "serif",
  },
  {
    id: "cormorant-garamond",
    label: "Cormorant Garamond",
    category: "serif",
    cssFamily: "'Cormorant Garamond', serif",
    googleFamilySpec: "Cormorant+Garamond:wght@400;500;600;700",
    fallback: "serif",
  },
  {
    id: "lora",
    label: "Lora",
    category: "serif",
    cssFamily: "'Lora', serif",
    googleFamilySpec: "Lora:wght@400;500;600;700",
    fallback: "serif",
  },
  {
    id: "fraunces",
    label: "Fraunces",
    category: "serif",
    cssFamily: "'Fraunces', serif",
    googleFamilySpec: "Fraunces:wght@400;500;600;700",
    fallback: "serif",
  },
  {
    id: "libre-baskerville",
    label: "Libre Baskerville",
    category: "serif",
    cssFamily: "'Libre Baskerville', serif",
    googleFamilySpec: "Libre+Baskerville:wght@400;700",
    fallback: "serif",
  },
  {
    id: "merriweather",
    label: "Merriweather",
    category: "serif",
    cssFamily: "'Merriweather', serif",
    googleFamilySpec: "Merriweather:wght@400;700",
    fallback: "serif",
  },
  {
    id: "instrument-serif",
    label: "Instrument Serif",
    category: "serif",
    cssFamily: "'Instrument Serif', serif",
    googleFamilySpec: "Instrument+Serif",
    fallback: "serif",
  },
  {
    id: "bodoni-moda",
    label: "Bodoni Moda",
    category: "serif",
    cssFamily: "'Bodoni Moda', serif",
    googleFamilySpec: "Bodoni+Moda:wght@400;500;600;700",
    fallback: "serif",
  },

  // ── Display / Editorial ──
  {
    id: "syne",
    label: "Syne",
    category: "display",
    cssFamily: "'Syne', sans-serif",
    googleFamilySpec: "Syne:wght@400;500;600;700",
    fallback: "sans-serif",
  },
  {
    id: "bebas-neue",
    label: "Bebas Neue",
    category: "display",
    cssFamily: "'Bebas Neue', sans-serif",
    googleFamilySpec: "Bebas+Neue",
    fallback: "sans-serif",
  },
  {
    id: "bricolage-grotesque",
    label: "Bricolage Grotesque",
    category: "display",
    cssFamily: "'Bricolage Grotesque', sans-serif",
    googleFamilySpec: "Bricolage+Grotesque:wght@400;500;600;700",
    fallback: "sans-serif",
  },
  {
    id: "archivo-black",
    label: "Archivo Black",
    category: "display",
    cssFamily: "'Archivo Black', sans-serif",
    googleFamilySpec: "Archivo+Black",
    fallback: "sans-serif",
  },
  {
    id: "oswald",
    label: "Oswald",
    category: "display",
    cssFamily: "'Oswald', sans-serif",
    googleFamilySpec: "Oswald:wght@400;500;600;700",
    fallback: "sans-serif",
  },
  {
    id: "cinzel",
    label: "Cinzel",
    category: "display",
    cssFamily: "'Cinzel', serif",
    googleFamilySpec: "Cinzel:wght@400;500;600;700",
    fallback: "serif",
  },

  // ── Mono ──
  {
    id: "jetbrains-mono",
    label: "JetBrains Mono",
    category: "mono",
    cssFamily: "'JetBrains Mono', monospace",
    googleFamilySpec: "JetBrains+Mono:wght@400;500;600;700",
    fallback: "monospace",
  },
  {
    id: "space-mono",
    label: "Space Mono",
    category: "mono",
    cssFamily: "'Space Mono', monospace",
    googleFamilySpec: "Space+Mono:wght@400;700",
    fallback: "monospace",
  },
] as const;

export const DEFAULT_STOREFRONT_FONT: StorefrontFontEntry = STOREFRONT_FONTS[0];

const FONT_LOOKUP = new Map<string, StorefrontFontEntry>();

function normalizeFontKey(raw: string): string {
  return raw
    .replace(/['"]/g, "")
    .replace(/\+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

for (const entry of STOREFRONT_FONTS) {
  FONT_LOOKUP.set(entry.id.toLowerCase(), entry);
  FONT_LOOKUP.set(normalizeFontKey(entry.label), entry);
  FONT_LOOKUP.set(normalizeFontKey(entry.cssFamily), entry);
}

/**
 * Resolves a font registry entry by `id`, `label`, raw family name, legacy
 * CSS stack (e.g. `"'Plus Jakarta Sans', Inter, sans-serif"`), or Google
 * Fonts spec (e.g. `"Plus+Jakarta+Sans:wght@400;700"`). Case-insensitive.
 */
export function resolveFontEntry(
  fontValue: string | undefined,
): StorefrontFontEntry | null {
  if (!fontValue) return null;
  const trimmed = fontValue.trim();
  if (!trimmed || trimmed.startsWith("var(")) return null;

  const direct = FONT_LOOKUP.get(normalizeFontKey(trimmed));
  if (direct) return direct;

  // Check each comma-separated family in priority order so a primary font
  // like "'Open Sans', Inter, sans-serif" matches Open Sans before Inter.
  const segments = trimmed.split(",");
  for (const rawSegment of segments) {
    const withoutAxis = rawSegment.split(":")[0] ?? "";
    const key = normalizeFontKey(withoutAxis);
    if (!key) continue;

    const byName = FONT_LOOKUP.get(key);
    if (byName) return byName;

    const bySlug = FONT_LOOKUP.get(key.replace(/\s+/g, "-"));
    if (bySlug) return bySlug;
  }

  return null;
}

/**
 * Resolves a font identifier, label, or legacy CSS stack into a properly quoted
 * CSS `font-family` string. Preserves safe non-registry system stacks
 * (e.g. `system-ui, -apple-system, sans-serif`) for backward compatibility.
 */
export function resolveFontCssFamily(
  fontValue: string | undefined,
  fallback: string = DEFAULT_STOREFRONT_FONT.cssFamily,
): string {
  const entry = resolveFontEntry(fontValue);
  if (entry) return entry.cssFamily;

  if (typeof fontValue === "string") {
    const cleaned = fontValue.replace(/[;{}<>]/g, "").trim().slice(0, 120);
    if (cleaned) return cleaned;
  }

  return fallback;
}

/**
 * Builds a single deduplicated Google Fonts v2 stylesheet URL for the given
 * font values (`id`, `label`, CSS `font-family` stack, or Google spec), or
 * returns `null` when no Google Fonts are required.
 */
export function buildGoogleFontsHref(
  fontValues: Iterable<string>,
): string | null {
  const specs = new Set<string>();

  for (const raw of fontValues) {
    if (typeof raw !== "string") continue;
    const entry = resolveFontEntry(raw);
    if (entry) {
      specs.add(entry.googleFamilySpec);
    }
  }

  if (specs.size === 0) return null;

  const sortedSpecs = Array.from(specs).sort();
  const query = sortedSpecs.map((spec) => `family=${spec}`).join("&");
  return `https://fonts.googleapis.com/css2?${query}&display=swap`;
}

export interface FontScannableBlock {
  style?: { fontFamily?: unknown } | null;
  settings?: Record<string, unknown> | null;
}

export interface FontScannableSection {
  settings?: Record<string, unknown> | null;
  canvas?: { fontFamily?: Record<string, unknown> | null } | null;
  blocks?: Record<string, FontScannableBlock | null | undefined> | null;
}

export interface CollectStorefrontFontValuesInput {
  headingFont?: string | null;
  bodyFont?: string | null;
  sections?:
    | Iterable<FontScannableSection | null | undefined>
    | Record<string, FontScannableSection | null | undefined>
    | null;
  extraFonts?: Iterable<string | null | undefined> | null;
}

const FONT_SETTING_KEY_RE =
  /(?:^font$|fontfamily|headingfont|bodyfont|titlefont|displayfont|_font$|font$)/i;
const NON_FAMILY_FONT_KEY_RE =
  /(?:size|weight|scale|style|color|spacing|height|align|transform|decoration|variant)/i;

function isFontFamilySettingKey(key: string): boolean {
  return FONT_SETTING_KEY_RE.test(key) && !NON_FAMILY_FONT_KEY_RE.test(key);
}

function isIterableSections(
  value: CollectStorefrontFontValuesInput["sections"],
): value is Iterable<FontScannableSection | null | undefined> {
  return (
    value != null &&
    typeof value === "object" &&
    typeof (value as Iterable<unknown>)[Symbol.iterator] === "function"
  );
}

/**
 * Scans global brand font tokens, section-level font settings, block font
 * overrides, and every section's `canvas.fontFamily` map, returning a
 * deduplicated list of non-empty font values ready for `buildGoogleFontsHref`.
 */
export function collectStorefrontFontValues({
  headingFont,
  bodyFont,
  sections,
  extraFonts,
}: CollectStorefrontFontValuesInput): string[] {
  const collected = new Set<string>();

  const pushFont = (val: unknown): void => {
    if (typeof val !== "string") return;
    const trimmed = val.trim();
    if (trimmed) collected.add(trimmed);
  };

  pushFont(headingFont);
  pushFont(bodyFont);

  if (extraFonts) {
    for (const fontVal of extraFonts) {
      pushFont(fontVal);
    }
  }

  const scanSettings = (settings: Record<string, unknown> | null | undefined) => {
    if (!settings) return;
    for (const [key, val] of Object.entries(settings)) {
      if (isFontFamilySettingKey(key)) {
        pushFont(val);
      }
    }
  };

  const sectionList: Iterable<FontScannableSection | null | undefined> =
    sections == null
      ? []
      : isIterableSections(sections)
        ? sections
        : Object.values(sections);

  for (const section of sectionList) {
    if (!section) continue;

    scanSettings(section.settings);

    if (section.canvas?.fontFamily) {
      for (const fontVal of Object.values(section.canvas.fontFamily)) {
        pushFont(fontVal);
      }
    }

    if (section.blocks) {
      for (const block of Object.values(section.blocks)) {
        if (!block) continue;
        pushFont(block.style?.fontFamily);
        scanSettings(block.settings);
      }
    }
  }

  return Array.from(collected);
}
