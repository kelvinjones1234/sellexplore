// src/templates/registry.ts
// Lightweight compatibility barrel re-exporting manifest helpers and OS 2.0 loaders.

export {
  DEFAULT_TEMPLATE_ID,
  TEMPLATE_MANIFESTS,
  OS2_FONT_OPTIONS,
  isRegisteredTemplate,
  getTemplateManifest,
  getAllTemplateManifests,
  deriveGoogleFontsFromBrand,
  collectOS2GoogleFonts,
  buildGoogleFontsHref,
} from "./manifests";

export {
  STOREFRONT_FONTS,
  STOREFRONT_FONT_CATEGORIES,
  DEFAULT_STOREFRONT_FONT,
  resolveFontEntry,
  resolveFontCssFamily,
  collectStorefrontFontValues,
  type StorefrontFontCategory,
  type StorefrontFontEntry,
  type FontScannableSection,
  type CollectStorefrontFontValuesInput,
} from "./font-registry";

export { isOS2Manifest } from "./template.types";
export { loadOS2ThemeBundle, isOS2BundleRegistered } from "./os2-registry";
export { buildStorefrontThemeTokens } from "./brand-tokens";
export { sanitizeStorefrontUrl } from "./os2-normalizer";
export { createOS2ThemeBundle } from "./os2.types";
