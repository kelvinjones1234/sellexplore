"use client";

import type { TemplateOS2Bundle } from "@/src/templates/os2.types";
import {
  AnnouncementBarSection,
  FooterColumnsSection,
  HeaderNavbarSection,
} from "./sections/header-footer-sections";
import {
  BentoShowcaseSection,
  CategoriesCarouselSection,
  FeaturedProductsSection,
  HeroBannerSection,
  ProductShelfSection,
  RichTextSection,
} from "./sections/home-sections";
import {
  MainAboutSection,
  MainCategoriesIndexSection,
  MainCategorySection,
  MainProductSection,
} from "./sections/page-sections";

const DefaultTemplateOS2Bundle: TemplateOS2Bundle = {
  id: "default-template",
  sections: {
    "announcement-bar": AnnouncementBarSection,
    "header-navbar": HeaderNavbarSection,
    "hero-banner": HeroBannerSection,
    "bento-showcase": BentoShowcaseSection,
    "featured-products": FeaturedProductsSection,
    "categories-carousel": CategoriesCarouselSection,
    "product-shelf": ProductShelfSection,
    "rich-text": RichTextSection,
    "footer-columns": FooterColumnsSection,
    "main-about": MainAboutSection,
    "main-categories-index": MainCategoriesIndexSection,
    "main-category": MainCategorySection,
    "main-product": MainProductSection,
  },
};

export default DefaultTemplateOS2Bundle;
