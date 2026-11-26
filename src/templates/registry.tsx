// src/templates/registry.tsx
//
// Platform-level template registry hub. Each template exposes the standardized
// TemplateDefinition contract (config / canvas / storefront) defined in its own
// registry.ts.

import { DefaultTemplate } from "./default-template/registry";
import type { TemplateDefinition } from "./types";

export const DEFAULT_TEMPLATE_ID = "default-template";

export const TEMPLATE_REGISTRY: Record<string, TemplateDefinition> = {
  [DefaultTemplate.id]: DefaultTemplate,
};

/**
 * Type-safe template resolver with guaranteed fallback to the default template.
 */
export function getTemplate(templateId?: string | null): TemplateDefinition {
  if (templateId && TEMPLATE_REGISTRY[templateId]) {
    return TEMPLATE_REGISTRY[templateId];
  }
  return TEMPLATE_REGISTRY[DEFAULT_TEMPLATE_ID];
}

/**
 * Returns all officially registered templates.
 */
export function getAllTemplates(): TemplateDefinition[] {
  return Object.values(TEMPLATE_REGISTRY);
}

// ── Backwards-compatibility accessors ──
export const BuilderRegistry = {
  "default-template": {
    BuilderLayout: DefaultTemplate.canvas.layout,
    pages: DefaultTemplate.canvas.pages,
  },
};

export const PublicRegistry = {
  "default-template": {
    StorefrontLayout: DefaultTemplate.storefront.layout,
    pages: DefaultTemplate.storefront.pages,
  },
};

export const TemplateRegistry = TEMPLATE_REGISTRY;