// src/lib/ast-portability.ts
import type {
  GlobalBrandDefaults,
  TemplateManifest,
} from "@/src/templates/template.types";

export interface PortLayoutOptions {
  currentLayout: unknown;
  currentBrand?: unknown;
  targetTemplate: TemplateManifest;
  adoptTargetBrand?: boolean;
}

export interface PortedLayoutResult {
  portedLayout: Record<string, unknown>;
  portedBrand: GlobalBrandDefaults;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

/**
 * Option A AST Portability Engine.
 *
 * When a merchant switches between templates:
 * 1. Preserves all customized authored copy (content, mobileContent),
 *    typography, colors, button styling, icon customizations (`iconProps`),
 *    and section properties.
 * 2. Resets spatial translation coordinates (`positions`, `sizes`,
 *    `elementBounds`) to `{}` so all nodes mount cleanly in the new template's
 *    natural layout flow.
 * 3. Adopts the target template manifest's default section order.
 */
export function portLayoutToTargetTheme({
  currentLayout,
  currentBrand,
  targetTemplate,
  adoptTargetBrand = false,
}: PortLayoutOptions): PortedLayoutResult {
  const source = asRecord(currentLayout);
  const brandSource = asRecord(currentBrand);

  const portedLayout: Record<string, unknown> = {
    // 1. Preserve authored text content and custom typography / colors
    content: { ...asRecord(source.content) },
    mobileContent: { ...asRecord(source.mobileContent) },
    textColor: { ...asRecord(source.textColor) },
    fontFamily: { ...asRecord(source.fontFamily) },
    fontSize: { ...asRecord(source.fontSize) },
    textAlign: { ...asRecord(source.textAlign) },
    textTransform: { ...asRecord(source.textTransform) },
    textFormats: { ...asRecord(source.textFormats) },
    lineHeight: { ...asRecord(source.lineHeight) },
    letterSpacing: { ...asRecord(source.letterSpacing) },

    // 2. Preserve button & icon customizations
    buttonBackgrounds: { ...asRecord(source.buttonBackgrounds) },
    buttonBorderColors: { ...asRecord(source.buttonBorderColors) },
    buttonBorderWidths: { ...asRecord(source.buttonBorderWidths) },
    buttonRadii: { ...asRecord(source.buttonRadii) },
    buttonLinks: { ...asRecord(source.buttonLinks) },
    iconProps: { ...asRecord(source.iconProps) },

    // 3. Preserve section properties (background images, overlays, etc.)
    sectionProps: { ...asRecord(source.sectionProps) },

    // 4. Option A: Reset spatial coordinates & bounds to prevent layout collisions
    positions: {},
    sizes: {},
    elementBounds: {},

    // 5. Adopt the target template's default section layout
    pageSections: {
      ...targetTemplate.defaultSections,
    },

    // 6. Reset layer overrides that might conflict with the new DOM tree
    zIndex: {},
    isHidden: {},
  };

  const defaultBrand = targetTemplate.brandDefaults;
  if (adoptTargetBrand) {
    return {
      portedLayout,
      portedBrand: { ...defaultBrand },
    };
  }

  const borderRadius =
    (asString(brandSource.borderRadius) as GlobalBrandDefaults["borderRadius"]) ??
    defaultBrand.borderRadius;
  const navbarHeight =
    asString(brandSource.navbarHeight) ?? defaultBrand.navbarHeight;

  const portedBrand: GlobalBrandDefaults = {
    primaryColor: asString(brandSource.primaryColor) ?? defaultBrand.primaryColor,
    secondaryColor:
      asString(brandSource.secondaryColor) ?? defaultBrand.secondaryColor,
    backgroundColor:
      asString(brandSource.backgroundColor) ?? defaultBrand.backgroundColor,
    textColor: asString(brandSource.textColor) ?? defaultBrand.textColor,
    headingFont: asString(brandSource.headingFont) ?? defaultBrand.headingFont,
    bodyFont: asString(brandSource.bodyFont) ?? defaultBrand.bodyFont,
    ...(borderRadius ? { borderRadius } : {}),
    ...(navbarHeight ? { navbarHeight } : {}),
  };

  return {
    portedLayout,
    portedBrand,
  };
}
