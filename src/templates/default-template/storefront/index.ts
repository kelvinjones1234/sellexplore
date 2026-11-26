// src/templates/default-template/storefront/index.ts
//
// Barrel for the public (Storefront) environment. Strictly contains the
// layout-AST renderers that use resolveContent / resolveElementStyles from
// shared/layoutUtils.ts — never the builder's Zustand components.

import type { TemplateStorefrontBundle } from "@/src/templates/types";
import StorefrontLayoutComponent from "./layout/StorefrontLayout";

import HomeUI from "./pages/HomeUI";
import AboutUI from "./pages/AboutUI";
import CategoriesIndexUI from "./pages/CategoriesIndexUI";
import CategoryDetailUI from "./pages/CategoryDetailUI";
import ProductDetailUI from "./pages/ProductDetailUI";

import HeroUI from "./sections/HeroUI";
import ItemsGroupUI from "./sections/ItemsGroupUI";
import FeaturedUI from "./sections/FeaturedUI";
import CategoriesUI from "./sections/CategoriesUI";
import FooterUI from "./sections/FooterUI";
import ProductCardUI from "./sections/ProductCardUI";
import ProductGridUI from "./sections/ProductGridUI";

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