// src/templates/registry.tsx
// Lightweight compatibility barrel re-exporting manifest helpers and async loaders.
// Legacy eager template maps have been removed; use loadStorefrontTemplate()
// and loadCanvasTemplate() / useCanvasTemplate() instead.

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

export { isOS2Manifest } from "./template.types";
export {
  loadStorefrontTemplate,
  isStorefrontBundleRegistered,
} from "./storefront-registry";
export { isCanvasBundleRegistered } from "./canvas-registry";
export { loadOS2ThemeBundle, isOS2BundleRegistered } from "./os2-registry";
