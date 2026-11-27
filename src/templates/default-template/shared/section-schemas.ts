import type {
  SectionControlDef,
  SectionNodeDef,
  SectionSubSectionDef,
  SectionSchema,
} from "@/src/templates/template.types";
import { DEFAULT_HOME_SECTIONS } from "../config";

export type {
  SectionControlDef,
  SectionNodeDef,
  SectionSubSectionDef,
  SectionSchema,
};

const HEIGHT_OPTIONS = [
  { value: "h-[60vh] min-h-[380px]", label: "Compact (60vh)" },
  { value: "h-[75vh] min-h-[440px]", label: "Balanced (75vh)" },
  { value: "h-[85vh] min-h-[500px]", label: "Standard (85vh)" },
  { value: "h-[95vh] min-h-[580px]", label: "Full Screen (95vh)" },
];

const BANNER_HEIGHT_OPTIONS = [
  { value: "min-h-[200px] @md:min-h-[240px]", label: "Compact" },
  { value: "min-h-[240px] @md:min-h-[320px] lg:min-h-[35vh]", label: "Standard" },
  { value: "min-h-[320px] @md:min-h-[420px] lg:min-h-[45vh]", label: "Tall" },
];

const PADDING_Y_OPTIONS = [
  { value: "compact", label: "Compact" },
  { value: "normal", label: "Standard" },
  { value: "spacious", label: "Spacious" },
];

export const SECTION_SCHEMAS: Record<string, SectionSchema> = {
  "navbar-1": {
    id: "navbar-1",
    label: "Navigation Bar",
    description: "Storefront header height and navigation links",
    pageId: "home",
    editableNodes: [],
    controls: [],
  },

  "hero-1": {
    id: "hero-1",
    label: "Hero Banner",
    description: "Full-width headline hero with background media and CTAs",
    pageId: "home",
    removable: true,
    reorderable: true,
    editableNodes: [
      { id: "hero-1-headline", label: "Headline", kind: "heading" },
      { id: "hero-1-subheading", label: "Subheading", kind: "text" },
      { id: "hero-1-button-1", label: "Primary Button", kind: "button" },
      { id: "hero-1-button-2", label: "Secondary Button", kind: "button" },
    ],
    controls: [
      { type: "alignment", propKey: "position", label: "Content Alignment" },
      {
        type: "select",
        propKey: "height",
        label: "Banner Height",
        defaultValue: "h-[85vh] min-h-[500px]",
        options: HEIGHT_OPTIONS,
      },
      {
        type: "select",
        propKey: "paddingY",
        label: "Vertical Padding",
        defaultValue: "normal",
        options: PADDING_Y_OPTIONS,
      },
      {
        type: "backgroundMedia",
        label: "Background Media",
        maxImages: 3,
        allowAnimation: true,
      },
      { type: "overlay", label: "Atmospheric Overlay", allowOpacity: true },
    ],
  },

  "items-group": {
    id: "items-group",
    label: "Item Groups Bento",
    description: "All, Featured, and Recent spotlight cards",
    pageId: "home",
    removable: true,
    reorderable: true,
    subSections: [
      { id: "items-group-all", shortLabel: "All Items" },
      { id: "items-group-featured", shortLabel: "Featured" },
      { id: "items-group-recent", shortLabel: "Recent" },
    ],
    editableNodes: [
      { id: "items-group-all-title", label: "All Card Title", kind: "heading" },
      { id: "items-group-all-count", label: "All Card Count", kind: "text" },
      {
        id: "items-group-all-icon",
        label: "All Card Icon",
        kind: "icon",
        defaultIconName: "arrow-up-right",
      },
      {
        id: "items-group-featured-title",
        label: "Featured Card Title",
        kind: "heading",
      },
      {
        id: "items-group-featured-count",
        label: "Featured Card Count",
        kind: "text",
      },
      {
        id: "items-group-featured-icon",
        label: "Featured Card Icon",
        kind: "icon",
        defaultIconName: "arrow-up-right",
      },
      {
        id: "items-group-recent-title",
        label: "Recent Card Title",
        kind: "heading",
      },
      {
        id: "items-group-recent-count",
        label: "Recent Card Count",
        kind: "text",
      },
      {
        id: "items-group-recent-icon",
        label: "Recent Card Icon",
        kind: "icon",
        defaultIconName: "arrow-up-right",
      },
    ],
    controls: [
      {
        type: "select",
        propKey: "paddingY",
        label: "Section Spacing",
        defaultValue: "normal",
        options: PADDING_Y_OPTIONS,
      },
      {
        type: "color",
        propKey: "backgroundColor",
        label: "Section Background",
        defaultValue: "#ffffff",
      },
    ],
  },

  "items-group-all": {
    id: "items-group-all",
    label: "All Items Card",
    description: "Primary left bento card",
    pageId: "home",
    editableNodes: [
      { id: "items-group-all-title", label: "Title", kind: "heading" },
      { id: "items-group-all-count", label: "Count Label", kind: "text" },
      {
        id: "items-group-all-icon",
        label: "Card Icon",
        kind: "icon",
        defaultIconName: "arrow-up-right",
      },
    ],
    controls: [
      {
        type: "backgroundMedia",
        label: "Card Media",
        maxImages: 3,
        allowAnimation: true,
      },
      { type: "overlay", label: "Card Overlay", allowOpacity: true },
      {
        type: "link",
        propKey: "href",
        label: "Destination Link",
        placeholder: "/categories",
        defaultValue: "/categories",
      },
    ],
  },

  "items-group-featured": {
    id: "items-group-featured",
    label: "Featured Card",
    description: "Top-right bento card",
    pageId: "home",
    editableNodes: [
      { id: "items-group-featured-title", label: "Title", kind: "heading" },
      { id: "items-group-featured-count", label: "Count Label", kind: "text" },
      {
        id: "items-group-featured-icon",
        label: "Card Icon",
        kind: "icon",
        defaultIconName: "arrow-up-right",
      },
    ],
    controls: [
      {
        type: "backgroundMedia",
        label: "Card Media",
        maxImages: 3,
        allowAnimation: true,
      },
      { type: "overlay", label: "Card Overlay", allowOpacity: true },
      {
        type: "link",
        propKey: "href",
        label: "Destination Link",
        placeholder: "/categories",
        defaultValue: "/categories",
      },
    ],
  },

  "items-group-recent": {
    id: "items-group-recent",
    label: "Recent Card",
    description: "Bottom-right bento card",
    pageId: "home",
    editableNodes: [
      { id: "items-group-recent-title", label: "Title", kind: "heading" },
      { id: "items-group-recent-count", label: "Count Label", kind: "text" },
      {
        id: "items-group-recent-icon",
        label: "Card Icon",
        kind: "icon",
        defaultIconName: "arrow-up-right",
      },
    ],
    controls: [
      {
        type: "backgroundMedia",
        label: "Card Media",
        maxImages: 3,
        allowAnimation: true,
      },
      { type: "overlay", label: "Card Overlay", allowOpacity: true },
      {
        type: "link",
        propKey: "href",
        label: "Destination Link",
        placeholder: "/categories",
        defaultValue: "/categories",
      },
    ],
  },

  "featured-1": {
    id: "featured-1",
    label: "Featured & Hot Deals",
    description: "Curated product grid with category filter and hot deals",
    pageId: "home",
    removable: true,
    reorderable: true,
    editableNodes: [
      { id: "featured-1-title", label: "Featured Heading", kind: "heading" },
      {
        id: "featured-1-hot-deals-title",
        label: "Hot Deals Heading",
        kind: "heading",
      },
    ],
    controls: [
      {
        type: "columns",
        propKey: "columns",
        label: "Grid Columns (Desktop)",
        defaultValue: 5,
        options: [2, 3, 4, 5],
      },
      {
        type: "select",
        propKey: "paddingY",
        label: "Section Spacing",
        defaultValue: "normal",
        options: PADDING_Y_OPTIONS,
      },
      {
        type: "toggle",
        propKey: "showCategoryFilter",
        label: "Show Category Filter",
        defaultValue: true,
      },
      {
        type: "toggle",
        propKey: "showHotDeals",
        label: "Show Hot Deals Strip",
        defaultValue: true,
      },
      {
        type: "color",
        propKey: "backgroundColor",
        label: "Section Background",
        defaultValue: "#ffffff",
      },
    ],
  },

  "categories-1": {
    id: "categories-1",
    label: "Categories & Recent",
    description: "Horizontal category rail plus recently added products",
    pageId: "home",
    removable: true,
    reorderable: true,
    editableNodes: [
      {
        id: "categories-1-title",
        label: "Categories Heading",
        kind: "heading",
      },
      {
        id: "categories-1-recent-title",
        label: "Recently Added Heading",
        kind: "heading",
      },
    ],
    controls: [
      {
        type: "columns",
        propKey: "columns",
        label: "Recent Grid Columns",
        defaultValue: 5,
        options: [2, 3, 4, 5],
      },
      {
        type: "select",
        propKey: "paddingY",
        label: "Section Spacing",
        defaultValue: "normal",
        options: PADDING_Y_OPTIONS,
      },
      {
        type: "toggle",
        propKey: "showRecentlyAdded",
        label: "Show Recently Added",
        defaultValue: true,
      },
      {
        type: "color",
        propKey: "backgroundColor",
        label: "Section Background",
        defaultValue: "#ffffff",
      },
    ],
  },

  "footer-1": {
    id: "footer-1",
    label: "Store Footer",
    description: "Brand summary, navigation links, contact info & socials",
    pageId: "home",
    removable: true,
    reorderable: true,
    editableNodes: [
      { id: "footer-1-brand", label: "Brand Name", kind: "heading" },
      { id: "footer-1-desc", label: "Brand Description", kind: "text" },
      { id: "footer-1-nav-heading", label: "Navigation Heading", kind: "heading" },
      { id: "footer-1-contact-heading", label: "Contact Heading", kind: "heading" },
      { id: "footer-1-email", label: "Email", kind: "text" },
      { id: "footer-1-phone", label: "Phone", kind: "text" },
      { id: "footer-1-address", label: "Address", kind: "text" },
      { id: "footer-1-copyright", label: "Copyright Text", kind: "text" },
      {
        id: "footer-1-email-icon",
        label: "Email Icon",
        kind: "icon",
        defaultIconName: "mail",
      },
      {
        id: "footer-1-phone-icon",
        label: "Phone Icon",
        kind: "icon",
        defaultIconName: "phone",
      },
      {
        id: "footer-1-address-icon",
        label: "Location Icon",
        kind: "icon",
        defaultIconName: "map-pin",
      },
    ],
    controls: [
      {
        type: "color",
        propKey: "backgroundColor",
        label: "Footer Background",
        defaultValue: "#ffffff",
      },
      {
        type: "color",
        propKey: "borderColor",
        label: "Top Border Color",
        defaultValue: "#e5e7eb",
      },
      {
        type: "toggle",
        propKey: "showContact",
        label: "Show Contact Column",
        defaultValue: true,
      },
      {
        type: "toggle",
        propKey: "showSocials",
        label: "Show Social Links",
        defaultValue: true,
      },
      {
        type: "text",
        propKey: "copyrightText",
        label: "Custom Copyright Note",
        placeholder: "All rights reserved.",
      },
    ],
  },

  "about-1": {
    id: "about-1",
    label: "About Hero & Story",
    description: "About page hero banner and editorial intro",
    pageId: "about",
    editableNodes: [
      { id: "about-1-title", label: "Hero Title", kind: "heading" },
      { id: "about-1-intro", label: "Intro Statement", kind: "heading" },
    ],
    controls: [
      {
        type: "select",
        propKey: "height",
        label: "Hero Height",
        defaultValue: "h-[35vh] min-h-[300px] @lg:h-[45vh]",
        options: [
          { value: "h-[28vh] min-h-[240px] @lg:h-[34vh]", label: "Compact" },
          { value: "h-[35vh] min-h-[300px] @lg:h-[45vh]", label: "Standard" },
          { value: "h-[48vh] min-h-[360px] @lg:h-[58vh]", label: "Tall" },
        ],
      },
      {
        type: "backgroundMedia",
        label: "Hero Background",
        maxImages: 3,
        allowAnimation: true,
      },
      { type: "overlay", label: "Hero Overlay", allowOpacity: true },
    ],
  },

  "about-gallery": {
    id: "about-gallery",
    label: "Masonry Gallery",
    description: "Editorial photo grid showcasing your brand",
    pageId: "about",
    editableNodes: [],
    controls: [
      {
        type: "toggle",
        propKey: "hidden",
        label: "Hide Gallery Section",
        defaultValue: false,
      },
      {
        type: "columns",
        propKey: "columns",
        label: "Gallery Columns",
        defaultValue: 4,
        options: [2, 3, 4],
      },
    ],
  },

  "about-offer": {
    id: "about-offer",
    label: "What We Offer",
    description: "Brand promise and story columns",
    pageId: "about",
    editableNodes: [
      { id: "about-1-challenge-label", label: "Eyebrow Label", kind: "text" },
      { id: "about-1-offer-title", label: "Offer Heading", kind: "heading" },
      { id: "about-1-offer-desc", label: "Offer Summary", kind: "text" },
      { id: "about-1-offer-story", label: "Story Body", kind: "text" },
    ],
    controls: [
      {
        type: "toggle",
        propKey: "hidden",
        label: "Hide Offer Section",
        defaultValue: false,
      },
      {
        type: "select",
        propKey: "paddingY",
        label: "Section Spacing",
        defaultValue: "normal",
        options: PADDING_Y_OPTIONS,
      },
    ],
  },

  "categories-page-1": {
    id: "categories-page-1",
    label: "Categories Banner & Grid",
    description: "Category index hero banner, filter bar, and catalog grid",
    pageId: "categories-index",
    editableNodes: [
      { id: "categories-page-1-title", label: "Banner Title", kind: "heading" },
      {
        id: "categories-page-1-subtitle",
        label: "Banner Subtitle",
        kind: "text",
      },
      {
        id: "categories-page-1-empty",
        label: "Empty Filter Message",
        kind: "text",
      },
    ],
    controls: [
      { type: "alignment", propKey: "position", label: "Banner Alignment" },
      {
        type: "select",
        propKey: "height",
        label: "Banner Height",
        defaultValue: "min-h-[240px] @md:min-h-[320px] lg:min-h-[35vh]",
        options: BANNER_HEIGHT_OPTIONS,
      },
      {
        type: "columns",
        propKey: "columns",
        label: "Product Columns",
        defaultValue: 5,
        options: [2, 3, 4, 5],
      },
      {
        type: "toggle",
        propKey: "showSearchBar",
        label: "Show Search & Filter Bar",
        defaultValue: true,
      },
      {
        type: "backgroundMedia",
        label: "Banner Media",
        maxImages: 3,
        allowAnimation: true,
      },
      { type: "overlay", label: "Banner Overlay", allowOpacity: true },
    ],
  },

  "category-detail-1": {
    id: "category-detail-1",
    label: "Category Header & Grid",
    description: "Category collection hero and product grid",
    pageId: "category-detail",
    editableNodes: [
      { id: "category-detail-1-title", label: "Fallback Title", kind: "heading" },
      {
        id: "category-detail-1-description",
        label: "Fallback Description",
        kind: "text",
      },
    ],
    controls: [
      {
        type: "columns",
        propKey: "columns",
        label: "Product Columns",
        defaultValue: 5,
        options: [2, 3, 4, 5],
      },
      {
        type: "toggle",
        propKey: "showBreadcrumb",
        label: "Show Breadcrumb",
        defaultValue: true,
      },
      {
        type: "toggle",
        propKey: "showItemCount",
        label: "Show Item Count",
        defaultValue: true,
      },
      {
        type: "backgroundMedia",
        label: "Fallback Banner Media",
        maxImages: 1,
        allowAnimation: false,
      },
      { type: "overlay", label: "Banner Overlay", allowOpacity: true },
    ],
  },

  "product-detail-1": {
    id: "product-detail-1",
    label: "Product Showcase",
    description: "Product gallery, variant picker, CTA, and recommendations",
    pageId: "product-detail",
    editableNodes: [
      {
        id: "product-detail-1-desc-heading",
        label: "Description Heading",
        kind: "heading",
      },
      {
        id: "product-detail-1-options-heading",
        label: "Options Heading",
        kind: "heading",
      },
      {
        id: "product-detail-1-cta",
        label: "Add to Cart Button",
        kind: "button",
      },
      {
        id: "product-detail-1-recommended-heading",
        label: "Recommended Heading",
        kind: "heading",
      },
    ],
    controls: [
      {
        type: "select",
        propKey: "galleryLayout",
        label: "Gallery Split",
        defaultValue: "split-50",
        options: [
          { value: "split-50", label: "Balanced (50 / 50)" },
          { value: "wide-60", label: "Wide Gallery (60 / 40)" },
        ],
      },
      {
        type: "columns",
        propKey: "recommendedColumns",
        label: "Recommended Columns",
        defaultValue: 4,
        options: [2, 3, 4],
      },
      {
        type: "select",
        propKey: "paddingY",
        label: "Section Spacing",
        defaultValue: "normal",
        options: PADDING_Y_OPTIONS,
      },
      {
        type: "toggle",
        propKey: "showStockBadge",
        label: "Show Stock Badge",
        defaultValue: true,
      },
      {
        type: "toggle",
        propKey: "showCategoryBadge",
        label: "Show Category Badge",
        defaultValue: true,
      },
      {
        type: "toggle",
        propKey: "showDescription",
        label: "Show Description",
        defaultValue: true,
      },
      {
        type: "toggle",
        propKey: "showRecommended",
        label: "Show Recommended Items",
        defaultValue: true,
      },
      {
        type: "color",
        propKey: "backgroundColor",
        label: "Page Background",
        defaultValue: "#ffffff",
      },
    ],
  },
};

// About gallery card schemas (0..5) generated uniformly so every masonry tile
// can be selected & configured in the Inspector.
for (let i = 0; i < 6; i++) {
  SECTION_SCHEMAS[`about-gallery-${i}`] = {
    id: `about-gallery-${i}`,
    label: `Gallery Image ${i + 1}`,
    description: "Masonry gallery card media and overlay",
    pageId: "about",
    editableNodes: [],
    controls: [
      {
        type: "backgroundMedia",
        label: "Gallery Media",
        maxImages: 3,
        allowAnimation: true,
      },
      { type: "overlay", label: "Card Overlay", allowOpacity: true },
    ],
  };
}

export const PAGE_STATIC_SECTIONS: Record<string, string[]> = {
  about: ["about-1", "about-gallery", "about-offer"],
  "categories-index": ["categories-page-1"],
  "category-detail": ["category-detail-1"],
  "product-detail": ["product-detail-1"],
};

export function getPageSectionIds(
  pageId: string,
  pageSections: Record<string, string[]>,
): string[] {
  if (pageId === "home") {
    const saved = pageSections.home;
    return Array.isArray(saved) && saved.length > 0
      ? saved
      : DEFAULT_HOME_SECTIONS;
  }
  return PAGE_STATIC_SECTIONS[pageId] ?? [];
}

/** Returns ordered section IDs eligible for media editing on a page. */
export function getMediaSectionIds(
  pageId: string,
  pageSections: Record<string, string[]>,
): string[] {
  const active = getPageSectionIds(pageId, pageSections);
  const expanded: string[] = [];

  for (const id of active) {
    const schema = SECTION_SCHEMAS[id];
    if (schema?.subSections?.length) {
      for (const sub of schema.subSections) {
        expanded.push(sub.id);
      }
    } else if (id === "about-gallery") {
      for (let i = 0; i < 6; i++) {
        expanded.push(`about-gallery-${i}`);
      }
    } else {
      expanded.push(id);
    }
  }

  return expanded.filter((id) =>
    SECTION_SCHEMAS[id]?.controls.some((c) => c.type === "backgroundMedia"),
  );
}
