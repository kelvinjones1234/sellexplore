// src/templates/default-template/canvas/index.ts
//
// Barrel for the builder (Canvas) environment. Strictly contains Zustand /
// EditableText-driven components — never the public layout AST renderers.

import type { TemplateCanvasBundle } from "@/src/templates/template.types";
import CanvasLayoutComponent from "./layout/canvas-layout";

import HomeCanvas from "./pages/home-canvas";
import AboutCanvas from "./pages/about-canvas";
import CategoriesIndexCanvas from "./pages/categories-index-canvas";
import CategoryDetailCanvas from "./pages/category-detail-canvas";
import ProductDetailCanvas from "./pages/product-detail-canvas";

import HeroCanvas from "./sections/hero-canvas";
import ItemsGroupCanvas from "./sections/items-group-canvas";
import FeaturedCanvas from "./sections/featured-canvas";
import CategoriesCanvas from "./sections/categories-canvas";
import FooterCanvas from "./sections/footer-canvas";
import ProductCardCanvas from "./sections/product-card-canvas";

export const CanvasLayout = CanvasLayoutComponent;

export const CanvasPages = {
  HomeCanvas,
  AboutCanvas,
  CategoriesIndexCanvas,
  CategoryDetailCanvas,
  ProductDetailCanvas,
};

export const CanvasSections = {
  HeroCanvas,
  ItemsGroupCanvas,
  FeaturedCanvas,
  CategoriesCanvas,
  FooterCanvas,
  ProductCardCanvas,
};

export const defaultCanvasBundle: TemplateCanvasBundle = {
  id: "default-template",
  layout: CanvasLayoutComponent,
  pages: {
    home: HomeCanvas,
    about: AboutCanvas,
    "categories-index": CategoriesIndexCanvas,
    "category-detail": CategoryDetailCanvas,
    "product-detail": ProductDetailCanvas,
  },
  sections: {
    "hero-1": HeroCanvas,
    "items-group": ItemsGroupCanvas,
    "featured-1": FeaturedCanvas,
    "categories-1": CategoriesCanvas,
    "footer-1": FooterCanvas,
    "product-card": ProductCardCanvas,
  },
};