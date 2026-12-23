"use client";

import { createOS2ThemeBundle } from "@/src/templates/os2.types";
import type { GentsSectionType } from "./manifest";
import {
  AnnouncementBarSection,
  HeaderNavbarSection,
} from "./sections/header-sections";
import {
  EditorialCategoryListSection,
  HeroBannerSection,
  ProductRailSection,
  TabbedCollectionsSection,
  ValuesTickerSection,
} from "./sections/merchandising-sections";
import {
  BrandManifestoSection,
  DualLookbookSection,
  EditorialSpotlightSection,
  FaqAccordionSection,
  FooterColumnsSection,
  RichTextSection,
  SocialStripSection,
} from "./sections/editorial-sections";
import {
  MainAboutSection,
  MainCategoriesIndexSection,
  MainCategorySection,
  MainProductSection,
} from "./sections/page-core-sections";

const GentsBundle = createOS2ThemeBundle<GentsSectionType>("gents", {
  "announcement-bar": AnnouncementBarSection,
  "header-navbar": HeaderNavbarSection,
  "footer-columns": FooterColumnsSection,
  "hero-banner": HeroBannerSection,
  "values-ticker": ValuesTickerSection,
  "editorial-category-list": EditorialCategoryListSection,
  "product-rail": ProductRailSection,
  "editorial-spotlight": EditorialSpotlightSection,
  "tabbed-collections": TabbedCollectionsSection,
  "brand-manifesto": BrandManifestoSection,
  "dual-lookbook": DualLookbookSection,
  "social-strip": SocialStripSection,
  "rich-text": RichTextSection,
  "faq-accordion": FaqAccordionSection,
  "main-about": MainAboutSection,
  "main-categories-index": MainCategoriesIndexSection,
  "main-category": MainCategorySection,
  "main-product": MainProductSection,
});

export default GentsBundle;
