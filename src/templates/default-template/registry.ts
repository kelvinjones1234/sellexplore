// src/templates/default-template/registry.ts
//
// The single entry point for the default template. Strictly separates the
// Canvas (builder) registries from the Storefront (public) registries and
// maps the 5 standard page keys:
//
//   home             /           (Root landing page)
//   about            /about      (About us page)
//   categories-index /categories (Lists all categories)
//   category-detail  /category/[slug] (Products for a specific category)
//   product-detail   /product/[slug] (Single product)
//
// Canvas components read from useBuilderStore and render EditableText /
// EditableButton. Storefront components accept `layout` and use
// resolveContent / resolveElementStyles from shared/layoutUtils.ts.

import { defaultCanvasBundle } from "./canvas";
import { defaultStorefrontBundle } from "./storefront";
import { TemplateConfig } from "./config";
import type { TemplateDefinition } from "../types";

export const DefaultTemplate: TemplateDefinition = {
  id: "default-template",
  name: "Modern Marketplace",
  description:
    "A flexible e-commerce template with hero, item groups, featured products, categories, and a store footer.",
  previewImage: "/templates/default-template.png",
  config: TemplateConfig,
  canvas: {
    layout: defaultCanvasBundle.layout,
    pages: defaultCanvasBundle.pages,
    sections: defaultCanvasBundle.sections,
  },
  storefront: defaultStorefrontBundle,
};

export type DefaultTemplateShape = typeof DefaultTemplate;
export default DefaultTemplate;