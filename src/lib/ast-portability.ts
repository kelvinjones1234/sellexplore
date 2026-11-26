// src/lib/ast-portability.ts
import type { TemplateDefinition, GlobalBrandDefaults } from "@/src/templates/types";

export interface PortLayoutOptions {
  currentLayout: Record<string, any> | null | undefined;
  currentBrand?: Record<string, any> | null;
  targetTemplate: TemplateDefinition;
}

export interface PortedLayoutResult {
  portedLayout: Record<string, any>;
  portedBrand: GlobalBrandDefaults;
}

/**
 * Option A AST Portability Engine.
 *
 * When a merchant switches between templates:
 * 1. Preserves all customized authored copy (content), typography, colors,
 *    button styling, and section properties.
 * 2. Resets spatial translation coordinates (positions, sizes, elementBounds)
 *    to {} so all nodes mount cleanly in the new template's natural layout flow.
 * 3. Adopts the target template's default section order for each supported page.
 */
export function portLayoutToTargetTheme({
  currentLayout,
  currentBrand,
  targetTemplate,
}: PortLayoutOptions): PortedLayoutResult {
  const source = currentLayout || {};

  const portedLayout: Record<string, any> = {
    // 1. Preserve authored text content and custom typography / colors
    content: { ...(source.content || {}) },
    mobileContent: { ...(source.mobileContent || {}) },
    textColor: { ...(source.textColor || {}) },
    fontFamily: { ...(source.fontFamily || {}) },
    fontSize: { ...(source.fontSize || {}) },
    textAlign: { ...(source.textAlign || {}) },
    textTransform: { ...(source.textTransform || {}) },
    textFormats: { ...(source.textFormats || {}) },
    lineHeight: { ...(source.lineHeight || {}) },
    letterSpacing: { ...(source.letterSpacing || {}) },

    // 2. Preserve button & icon customizations
    buttonBackgrounds: { ...(source.buttonBackgrounds || {}) },
    buttonBorderColors: { ...(source.buttonBorderColors || {}) },
    buttonBorderWidths: { ...(source.buttonBorderWidths || {}) },
    buttonRadii: { ...(source.buttonRadii || {}) },
    buttonLinks: { ...(source.buttonLinks || {}) },
    iconProps: { ...(source.iconProps || {}) },

    // 3. Preserve section properties (background images, overlays, etc.)
    sectionProps: { ...(source.sectionProps || {}) },

    // 4. Option A: Reset spatial coordinates & bounds to prevent layout collisions
    positions: {},
    sizes: {},
    elementBounds: {},

    // 5. Adopt the target template's default section layout
    pageSections: {
      ...(targetTemplate.config.defaultSections || {}),
    },

    // 6. Reset layer overrides that might conflict with the new DOM tree
    zIndex: {},
    isHidden: {},
  };

  const defaultBrand: GlobalBrandDefaults = targetTemplate.config.brandDefaults || {
    primaryColor: "#111827",
    secondaryColor: "#4b5563",
    backgroundColor: "#ffffff",
    textColor: "#111827",
    headingFont: "inherit",
    bodyFont: "inherit",
  };

  const portedBrand: GlobalBrandDefaults = {
    primaryColor: currentBrand?.primaryColor || defaultBrand.primaryColor,
    secondaryColor: currentBrand?.secondaryColor || defaultBrand.secondaryColor,
    backgroundColor: currentBrand?.backgroundColor || defaultBrand.backgroundColor,
    textColor: currentBrand?.textColor || defaultBrand.textColor,
    headingFont: currentBrand?.headingFont || defaultBrand.headingFont,
    bodyFont: currentBrand?.bodyFont || defaultBrand.bodyFont,
    ...(currentBrand?.borderRadius || defaultBrand.borderRadius
      ? {
          borderRadius:
            currentBrand?.borderRadius || defaultBrand.borderRadius,
        }
      : {}),
    ...(currentBrand?.navbarHeight || defaultBrand.navbarHeight
      ? {
          navbarHeight:
            currentBrand?.navbarHeight || defaultBrand.navbarHeight,
        }
      : {}),
  };

  return {
    portedLayout,
    portedBrand,
  };
}
