// src/templates/default-template/canvas/index.ts
//
// Barrel for the builder (Canvas) environment. Strictly contains Zustand /
// EditableText-driven components — never the public layout AST renderers.

import CanvasLayoutComponent from "./layout/CanvasLayout";

import HomeCanvas from "./pages/HomeCanvas";
import AboutCanvas from "./pages/AboutCanvas";
import CategoriesIndexCanvas from "./pages/CategoriesIndexCanvas";
import CategoryDetailCanvas from "./pages/CategoryDetailCanvas";
import ProductDetailCanvas from "./pages/ProductDetailCanvas";

import HeroCanvas from "./sections/HeroCanvas";
import ItemsGroupCanvas from "./sections/ItemsGroupCanvas";
import FeaturedCanvas from "./sections/FeaturedCanvas";
import CategoriesCanvas from "./sections/CategoriesCanvas";
import FooterCanvas from "./sections/FooterCanvas";
import ProductCardCanvas from "./sections/ProductCardCanvas";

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