"use client";

import { createOS2ThemeBundle } from "@/src/templates/os2.types";
import type { AtelierDawnSectionType } from "./manifest";
import {
  AnnouncementBarSection,
  HeaderNavbarSection,
} from "./sections/header-sections";
import {
  CategoryGridSection,
  FeaturedCollectionSection,
  HeroBannerSection,
} from "./sections/merchandising-sections";
import {
  FaqAccordionSection,
  FooterColumnsSection,
  ImageWithTextSection,
  RichTextSection,
  TrustStripSection,
} from "./sections/story-footer-sections";
import {
  MainAboutSection,
  MainCategoriesIndexSection,
  MainCategorySection,
  MainProductSection,
} from "./sections/page-core-sections";

const AtelierDawnBundle = createOS2ThemeBundle<AtelierDawnSectionType>(
  "atelier-dawn",
  {
    "announcement-bar": AnnouncementBarSection,
    "header-navbar": HeaderNavbarSection,
    "hero-banner": HeroBannerSection,
    "featured-collection": FeaturedCollectionSection,
    "category-grid": CategoryGridSection,
    "image-with-text": ImageWithTextSection,
    "rich-text": RichTextSection,
    "faq-accordion": FaqAccordionSection,
    "trust-strip": TrustStripSection,
    "footer-columns": FooterColumnsSection,
    "main-product": MainProductSection,
    "main-category": MainCategorySection,
    "main-categories-index": MainCategoriesIndexSection,
    "main-about": MainAboutSection,
  },
);

export default AtelierDawnBundle;
