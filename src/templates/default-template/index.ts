"use client";

import { createOS2ThemeBundle } from "@/src/templates/os2.types";
import type { DefaultTemplateSectionType } from "./manifest";
import {
  AnnouncementBarSection,
  HeaderNavbarSection,
} from "./sections/navbar-section";
import { HeroBannerSection } from "./sections/hero-section";
import { ItemsGroupSection } from "./sections/items-group-section";
import { FeaturedProductsSection } from "./sections/featured-section";
import { CategoriesRailSection } from "./sections/categories-section";
import { FooterSection } from "./sections/footer-section";
import {
  AboutGallerySection,
  AboutHeroSection,
  AboutOfferSection,
} from "./sections/about-sections";
import {
  CategoriesPageSection,
  MainCategorySection,
  MainProductSection,
  RichTextSection,
} from "./sections/catalog-page-sections";

const DEFAULT_TEMPLATE_OS2_BUNDLE =
  createOS2ThemeBundle<DefaultTemplateSectionType>("default-template", {
    "announcement-bar": AnnouncementBarSection,
    "header-navbar": HeaderNavbarSection,
    "hero-banner": HeroBannerSection,
    "items-group": ItemsGroupSection,
    "featured-products": FeaturedProductsSection,
    "categories-rail": CategoriesRailSection,
    footer: FooterSection,
    "about-hero": AboutHeroSection,
    "about-gallery": AboutGallerySection,
    "about-offer": AboutOfferSection,
    "categories-page": CategoriesPageSection,
    "main-category": MainCategorySection,
    "main-product": MainProductSection,
    "rich-text": RichTextSection,
  });

export default DEFAULT_TEMPLATE_OS2_BUNDLE;
