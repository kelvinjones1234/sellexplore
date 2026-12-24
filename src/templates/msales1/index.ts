"use client";

import { createOS2ThemeBundle } from "@/src/templates/os2.types";
import type { MSales1SectionType } from "./manifest";
import {
  AnnouncementBarSection,
  HeaderNavbarSection,
} from "./sections/header-sections";
import {
  HeroBannerSection,
  PeekCarouselSection,
  ShowcaseGridSection,
} from "./sections/merchandising-sections";
import {
  EditorialDuoSection,
  FieldsShowcaseSection,
  FooterColumnsSection,
  RichTextSection,
  UtilityStripSection,
} from "./sections/editorial-sections";
import {
  MainAboutSection,
  MainCategoriesIndexSection,
  MainCategorySection,
  MainProductSection,
} from "./sections/page-core-sections";

const MSales1Bundle = createOS2ThemeBundle<MSales1SectionType>("msales1", {
  "announcement-bar": AnnouncementBarSection,
  "header-navbar": HeaderNavbarSection,
  "footer-columns": FooterColumnsSection,
  "hero-banner": HeroBannerSection,
  "showcase-grid": ShowcaseGridSection,
  "peek-carousel": PeekCarouselSection,
  "editorial-duo": EditorialDuoSection,
  "fields-showcase": FieldsShowcaseSection,
  "utility-strip": UtilityStripSection,
  "rich-text": RichTextSection,
  "main-about": MainAboutSection,
  "main-categories-index": MainCategoriesIndexSection,
  "main-category": MainCategorySection,
  "main-product": MainProductSection,
});

export default MSales1Bundle;
