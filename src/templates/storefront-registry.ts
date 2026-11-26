// src/templates/storefrontRegistry.ts
// Async lazy loaders for production storefront template bundles.
// Uses dynamic import() so each storefront request only loads its active theme.

import { DEFAULT_TEMPLATE_ID } from "./manifests";
import type { TemplateStorefrontBundle } from "./template.types";

const STOREFRONT_LOADERS: Record<
  string,
  () => Promise<TemplateStorefrontBundle>
> = {
  "default-template": () =>
    import("./default-template/storefront").then(
      (m) => m.defaultStorefrontBundle,
    ),
};

/** Loads a template's storefront UI bundle dynamically by ID. */
export async function loadStorefrontTemplate(
  templateId?: string | null,
): Promise<TemplateStorefrontBundle> {
  const key =
    templateId && templateId in STOREFRONT_LOADERS
      ? templateId
      : DEFAULT_TEMPLATE_ID;
  return STOREFRONT_LOADERS[key]();
}
