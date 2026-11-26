// src/templates/registry.tsx
// Lightweight compatibility barrel re-exporting manifest helpers and async loaders.
// Legacy eager template maps have been removed; use loadStorefrontTemplate()
// and loadCanvasTemplate() / useCanvasTemplate() instead.

export {
  DEFAULT_TEMPLATE_ID,
  TEMPLATE_MANIFESTS,
  isRegisteredTemplate,
  getTemplateManifest,
  getAllTemplateManifests,
  buildGoogleFontsHref,
} from "./manifests";

export { loadStorefrontTemplate } from "./storefront-registry";
