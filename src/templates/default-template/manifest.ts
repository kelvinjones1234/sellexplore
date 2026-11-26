// src/templates/default-template/manifest.ts
// Pure data + schema manifest for the Default Showcase template.
// IMPORTANT: Never import React components here so server actions, the template
// gallery, and builder metadata panels remain lightweight.

import { DEFAULT_BRAND } from "@/src/storefront-core/design-constants";
import type { TemplateManifest } from "@/src/templates/template.types";
import {
  DEFAULT_HOME_SECTIONS,
  DEFAULT_LAYOUT,
  HOME_SECTIONS,
  TemplateConfig,
} from "./config";
import {
  getMediaSectionIds,
  getPageSectionIds,
  PAGE_STATIC_SECTIONS,
  SECTION_SCHEMAS,
} from "./shared/section-schemas";

export const DEFAULT_TEMPLATE_MANIFEST: TemplateManifest = {
  id: TemplateConfig.id,
  name: TemplateConfig.name,
  description: TemplateConfig.description,
  version: 1,
  previewImage: "/templates/default-template.png",
  accessTier: "free",
  googleFonts: [
    "Playfair Display:wght@400;500;600;700;800;900",
    "Inter:wght@400;500;600;700",
  ],
  brandDefaults: {
    ...DEFAULT_BRAND,
    borderRadius: "soft",
    navbarHeight: "64px",
  },
  defaultSections: {
    home: [...DEFAULT_HOME_SECTIONS],
  },
  defaultLayout: DEFAULT_LAYOUT,
  homeSections: HOME_SECTIONS.map((sec) => ({
    id: sec.id,
    label: sec.label,
    description: sec.description,
    isRemovable: SECTION_SCHEMAS[sec.id]?.removable ?? false,
  })),
  sectionSchemas: SECTION_SCHEMAS,
  pageStaticSections: PAGE_STATIC_SECTIONS,
  getPageSectionIds,
  getMediaSectionIds,
};
