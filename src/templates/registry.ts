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

export { isOS2Manifest } from "./template.types";
export { loadOS2ThemeBundle, isOS2BundleRegistered } from "./os2-registry";
