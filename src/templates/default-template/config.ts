// src/templates/default-template/config.ts
//
// Template metadata, the default ordered list of sections per page, and the
// default layout AST payload. Consumers (HomeCanvas, HomeUI) render sections
// in this order (or the seller's saved pageSections order) by looking each id
// up in their section registry.

export const DEFAULT_HOME_SECTIONS: string[] = [
  "hero-1",
  "items-group",
  "featured-1",
  "categories-1",
  "footer-1",
];

export interface SectionDef {
  id: string;
  label: string;
  description: string;
}

/**
 * Registry of the blocks a seller can add, remove, and reorder on the Home
 * page. The ids are the same keys used across sectionProps and the canvas,
 * so a saved pageSections order maps 1:1 to the section canvases and their
 * public UI counterparts.
 */
export const HOME_SECTIONS: SectionDef[] = [
  {
    id: "hero-1",
    label: "Hero Banner",
    description: "Full-width headline hero with background media",
  },
  {
    id: "items-group",
    label: "Item Groups",
    description: "All / Featured / Recent bento cards",
  },
  {
    id: "featured-1",
    label: "Featured Products",
    description: "Curated product grid plus hot deals",
  },
  {
    id: "categories-1",
    label: "Categories",
    description: "Shop by category, plus recently added",
  },
  {
    id: "footer-1",
    label: "Footer",
    description: "Store footer with links and contact info",
  },
];

export const DEFAULT_HOME_ORDER = [...DEFAULT_HOME_SECTIONS];

export const homeSectionLabel = (id: string): string =>
  HOME_SECTIONS.find((section) => section.id === id)?.label ?? id;

/**
 * The default layout AST saved for a fresh store. Each page resolves its own
 * layout from the store's `pages[].layout`; when none exists the storefront
 * falls back to these defaults (empty edits -> render defaults).
 */
export const DEFAULT_LAYOUT = {
  content: {},
  sectionProps: {},
  pageSections: {
    home: DEFAULT_HOME_SECTIONS,
  },
};

export interface TemplateConfigShape {
  id: string;
  name: string;
  description: string;
  defaultSections: Record<string, string[]>;
  defaultLayout: typeof DEFAULT_LAYOUT;
  sectionDefs: SectionDef[];
}

export const TemplateConfig: TemplateConfigShape = {
  id: "default-template",
  name: "Modern Marketplace",
  description:
    "A flexible e-commerce template with hero, item groups, featured products, categories, and a store footer.",
  defaultSections: {
    home: DEFAULT_HOME_SECTIONS,
  },
  defaultLayout: DEFAULT_LAYOUT,
  sectionDefs: HOME_SECTIONS,
};