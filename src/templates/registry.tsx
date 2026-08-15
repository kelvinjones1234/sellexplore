// ./templates/registry.tsx
//
// Platform-level template registry. Each template exposes the standardized
// DefaultTemplate shape (config / canvas / storefront) defined in its own
// registry.ts. Thin compatibility accessors (BuilderLayout / StorefrontLayout /
// pages) are kept so routes and the builder keep working while migrating.

import { DefaultTemplate } from "./default-template/registry";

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

export const TemplateRegistry = {
  "default-template": DefaultTemplate,
};