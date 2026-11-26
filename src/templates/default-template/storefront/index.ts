// src/templates/default-template/storefront/index.ts
//
// Barrel for the public (Storefront) environment. Strictly contains the
// layout-AST renderers that use resolveContent / resolveElementStyles from
// shared/layoutUtils.ts — never the builder's Zustand components.

import type { TemplateStorefrontBundle } from "@/src/templates/template.types";
import StorefrontLayoutComponent from "./layout/storefront-layout";

import HomeUI from "./pages/home-ui";
import AboutUI from "./pages/about-ui";
import CategoriesIndexUI from "./pages/categories-index-ui";
import CategoryDetailUI from "./pages/category-detail-ui";
import ProductDetailUI from "./pages/product-detail-ui";

import HeroUI from "./sections/hero-ui";
import ItemsGroupUI from "./sections/items-group-ui";
import FeaturedUI from "./sections/featured-ui";
import CategoriesUI from "./sections/categories-ui";
import FooterUI from "./sections/footer-ui";
import ProductCardUI from "./sections/product-card-ui";
import ProductGridUI from "./sections/product-grid-ui";

export const StorefrontLayout = StorefrontLayoutComponent;

export const StorefrontPages = {
  HomeUI,
  AboutUI,
  CategoriesIndexUI,
  CategoryDetailUI,
  ProductDetailUI,
};

export const StorefrontSections = {
  HeroUI,
  ItemsGroupUI,
  FeaturedUI,
  CategoriesUI,
  FooterUI,
  ProductCardUI,
  ProductGridUI,
};

export const defaultStorefrontBundle: TemplateStorefrontBundle = {
  id: "default-template",
  layout: StorefrontLayoutComponent,
  pages: {
    home: HomeUI,
    about: AboutUI,
    "categories-index": CategoriesIndexUI,
    "category-detail": CategoryDetailUI,
    "product-detail": ProductDetailUI,
  },
  sections: {
    "hero-1": HeroUI,
    "items-group": ItemsGroupUI,
    "featured-1": FeaturedUI,
    "categories-1": CategoriesUI,
    "footer-1": FooterUI,
    "product-card": ProductCardUI,
    "product-grid": ProductGridUI,
  },
};