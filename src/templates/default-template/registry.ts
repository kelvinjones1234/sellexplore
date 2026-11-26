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

import {
  CanvasLayout,
  CanvasPages,
  CanvasSections,
} from "./canvas";
import {
  StorefrontLayout,
  StorefrontPages,
  StorefrontSections,
} from "./storefront";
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
    layout: CanvasLayout,
    pages: {
      home: CanvasPages.HomeCanvas,
      about: CanvasPages.AboutCanvas,
      "categories-index": CanvasPages.CategoriesIndexCanvas,
      "category-detail": CanvasPages.CategoryDetailCanvas,
      "product-detail": CanvasPages.ProductDetailCanvas,
    },
    sections: {
      "hero-1": CanvasSections.HeroCanvas,
      "items-group": CanvasSections.ItemsGroupCanvas,
      "featured-1": CanvasSections.FeaturedCanvas,
      "categories-1": CanvasSections.CategoriesCanvas,
      "footer-1": CanvasSections.FooterCanvas,
      "product-card": CanvasSections.ProductCardCanvas,
    },
  },
  storefront: {
    layout: StorefrontLayout,
    pages: {
      home: StorefrontPages.HomeUI,
      about: StorefrontPages.AboutUI,
      "categories-index": StorefrontPages.CategoriesIndexUI,
      "category-detail": StorefrontPages.CategoryDetailUI,
      "product-detail": StorefrontPages.ProductDetailUI,
    },
    sections: {
      "hero-1": StorefrontSections.HeroUI,
      "items-group": StorefrontSections.ItemsGroupUI,
      "featured-1": StorefrontSections.FeaturedUI,
      "categories-1": StorefrontSections.CategoriesUI,
      "footer-1": StorefrontSections.FooterUI,
      "product-card": StorefrontSections.ProductCardUI,
      "product-grid": StorefrontSections.ProductGridUI,
    },
  },
};

export type DefaultTemplateShape = typeof DefaultTemplate;
export default DefaultTemplate;