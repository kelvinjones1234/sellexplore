// src/templates/storefront-registry.ts
// Async lazy loaders for production v1 storefront template bundles.
// Uses dynamic import() so each storefront request only loads its active theme.

import { DEFAULT_TEMPLATE_ID } from "./constants";
import type { TemplateStorefrontBundle } from "./template.types";

const STOREFRONT_LOADERS: Record<
  string,
  () => Promise<TemplateStorefrontBundle>
> = {
  // __STOREFRONT_LOADERS__
};

/** Returns true if a v1 storefront bundle loader is registered for `templateId`. */
export function isStorefrontBundleRegistered(
  templateId?: string | null,
): boolean {
  return Boolean(templateId && templateId in STOREFRONT_LOADERS);
}

/** Loads a v1 template's storefront UI bundle dynamically by ID. */
export async function loadStorefrontTemplate(
  templateId?: string | null,
): Promise<TemplateStorefrontBundle | null> {
  const key =
    templateId && templateId in STOREFRONT_LOADERS
      ? templateId
      : DEFAULT_TEMPLATE_ID;
  const loader = STOREFRONT_LOADERS[key];
  return loader ? loader() : null;
}
