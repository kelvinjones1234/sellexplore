import { DEFAULT_BRAND } from "@/src/storefront-core/design-constants";
import { buildOverlayOS2Settings } from "@/src/storefront-core/overlay-config";
import { buildSocialLinkOS2Settings } from "@/src/storefront-core/os2/social-links-config";
import { buildStorefrontSurfaceSettingsGroups } from "@/src/templates/storefront-surface-settings";
import type {
  OS2PageTemplateJson,
  OS2SectionGroupJson,
  OS2SectionSchema,
} from "@/src/templates/os2.types";
import type {
  SectionControlDef,
  SectionSchema,
  TemplateManifestV2,
} from "@/src/templates/template.types";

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

const ANIMATION_OPTIONS = [
  { value: "crossfade", label: "Fade" },
  { value: "ken-burns", label: "Zoom" },
  { value: "none", label: "None" },
];

const DEFAULT_HERO_BG =
  "https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&q=80&w=1600";

const HERO_LEGACY_CONTROLS: SectionControlDef[] = [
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
  {
    type: "overlay",
    label: "Atmospheric Overlay",
    allowOpacity: true,
    defaultStyle: "frosted-glass",
    defaultOpacity: 55,
  },
];

const ITEMS_GROUP_LEGACY_CONTROLS: SectionControlDef[] = [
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
    defaultValue: "",
  },
];

const FEATURED_LEGACY_CONTROLS: SectionControlDef[] = [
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
    defaultValue: "",
  },
];

const CATEGORIES_RAIL_LEGACY_CONTROLS: SectionControlDef[] = [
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
    defaultValue: "",
  },
  {
    type: "overlay",
    label: "Category Card Overlay",
    allowOpacity: true,
    defaultStyle: "none",
    defaultOpacity: 40,
    defaultHoverEffect: "reveal",
    showHoverEffect: true,
  },
];

const FOOTER_LEGACY_CONTROLS: SectionControlDef[] = [
  {
    type: "color",
    propKey: "backgroundColor",
    label: "Footer Background",
    defaultValue: "",
  },
  {
    type: "color",
    propKey: "borderColor",
    label: "Top Border Color",
    defaultValue: "",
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
];

const ABOUT_HERO_LEGACY_CONTROLS: SectionControlDef[] = [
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
  {
    type: "overlay",
    label: "Hero Overlay",
    allowOpacity: true,
    defaultStyle: "frosted-glass",
    defaultOpacity: 55,
  },
];

const ABOUT_GALLERY_LEGACY_CONTROLS: SectionControlDef[] = [
  {
    type: "columns",
    propKey: "columns",
    label: "Gallery Columns",
    defaultValue: 4,
    options: [2, 3, 4],
  },
];

const ABOUT_OFFER_LEGACY_CONTROLS: SectionControlDef[] = [
  {
    type: "select",
    propKey: "paddingY",
    label: "Section Spacing",
    defaultValue: "normal",
    options: PADDING_Y_OPTIONS,
  },
];

const CATEGORIES_PAGE_LEGACY_CONTROLS: SectionControlDef[] = [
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
  {
    type: "overlay",
    label: "Banner Overlay",
    allowOpacity: true,
    defaultStyle: "scrim",
    defaultOpacity: 75,
  },
];

const MAIN_CATEGORY_LEGACY_CONTROLS: SectionControlDef[] = [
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
  {
    type: "overlay",
    label: "Banner Overlay",
    allowOpacity: true,
    defaultStyle: "scrim",
    defaultOpacity: 75,
  },
];

const MAIN_PRODUCT_LEGACY_CONTROLS: SectionControlDef[] = [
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
    defaultValue: "",
  },
];

const RICH_TEXT_LEGACY_CONTROLS: SectionControlDef[] = [
  {
    type: "select",
    propKey: "paddingY",
    label: "Section Spacing",
    defaultValue: "normal",
    options: PADDING_Y_OPTIONS,
  },
  {
    type: "toggle",
    propKey: "showCta",
    label: "Show Call-to-Action Button",
    defaultValue: true,
  },
  {
    type: "color",
    propKey: "backgroundColor",
    label: "Section Background",
    defaultValue: "",
  },
];

const OS2_SECTIONS = {
  "announcement-bar": {
    type: "announcement-bar",
    name: "Announcement Bar",
    category: "Layout",
    description: "Optional store-wide announcement strip above the navigation bar.",
    limit: 2,
    enabledOn: { groups: ["header"] },
    settings: [
      {
        id: "text",
        type: "text",
        label: "Announcement 1",
        default: "Free shipping on qualifying orders this week",
      },
      {
        id: "text2",
        type: "text",
        label: "Announcement 2 (optional)",
        placeholder: "Second rotating message",
        default: "",
      },
      {
        id: "text3",
        type: "text",
        label: "Announcement 3 (optional)",
        placeholder: "Third rotating message",
        default: "",
      },
      {
        id: "linkHref",
        type: "url",
        label: "Link destination",
        placeholder: "/categories",
        default: "/categories",
      },
      {
        id: "icon",
        type: "icon_picker",
        label: "Leading icon",
        default: "none",
      },
      {
        id: "paddingY",
        type: "select",
        label: "Bar padding",
        default: "compact",
        options: PADDING_Y_OPTIONS,
      },
      {
        id: "backgroundColor",
        type: "color",
        label: "Background color",
        default: "",
      },
      {
        id: "textColor",
        type: "color",
        label: "Text color",
        default: "",
      },
    ],
    editableNodes: [
      { id: "$section-text", label: "Announcement", kind: "text" },
    ],
    presets: [{ name: "Announcement Bar" }],
  },

  "header-navbar": {
    type: "header-navbar",
    name: "Navigation Bar",
    category: "Layout",
    description:
      "Storefront header layout, colors, links, brand display, and action buttons",
    limit: 1,
    floatingOverlay: true,
    enabledOn: { groups: ["header"] },
    settings: [
      {
        id: "barStyle",
        type: "select",
        label: "Navbar Style",
        default: "floating",
        options: [
          { value: "floating", label: "Floating Pill" },
          { value: "full", label: "Full-Width Bar" },
        ],
      },
      {
        id: "backgroundColor",
        type: "color",
        label: "Navbar Background",
        default: "",
      },
      {
        id: "textColor",
        type: "color",
        label: "Text & Icons Color",
        default: "",
      },
      {
        id: "borderColor",
        type: "color",
        label: "Border Color",
        default: "#e5e7eb",
      },
      {
        id: "borderWidth",
        type: "select",
        label: "Border Width",
        default: "1px",
        options: [
          { value: "0px", label: "None (0px)" },
          { value: "1px", label: "Thin (1px)" },
          { value: "2px", label: "Medium (2px)" },
        ],
      },
      {
        id: "borderRadius",
        type: "select",
        label: "Corner Roundness",
        default: "9999px",
        options: [
          { value: "0px", label: "Square (0px)" },
          { value: "8px", label: "Sharp (8px)" },
          { value: "16px", label: "Soft (16px)" },
          { value: "24px", label: "Rounded (24px)" },
          { value: "9999px", label: "Pill" },
        ],
      },
      {
        id: "navAlignment",
        type: "select",
        label: "Links Alignment",
        default: "center",
        options: [
          { value: "left", label: "Left" },
          { value: "center", label: "Center" },
          { value: "right", label: "Right" },
        ],
      },
      {
        id: "brandDisplay",
        type: "select",
        label: "Brand Display",
        default: "auto",
        options: [
          { value: "auto", label: "Logo or Name" },
          { value: "logo-and-text", label: "Logo & Name" },
          { value: "text-only", label: "Name Only" },
        ],
      },
      {
        id: "logoUrl",
        type: "image_picker",
        label: "Custom logo image",
        placeholder: "Leave blank to use your store logo",
        default: "",
      },
      {
        id: "showSearch",
        type: "checkbox",
        label: "Show Search Button",
        default: true,
      },
      {
        id: "showCart",
        type: "checkbox",
        label: "Show Cart Button",
        default: true,
      },
      {
        id: "showCta",
        type: "checkbox",
        label: "Show Action Button",
        default: false,
      },
      {
        id: "sticky",
        type: "checkbox",
        label: "Fixed header on scroll",
        default: true,
      },
      {
        id: "logoHeight",
        type: "range",
        label: "Logo height",
        default: 40,
        min: 24,
        max: 56,
        step: 2,
        unit: "px",
      },
      {
        id: "navGap",
        type: "select",
        label: "Links spacing",
        default: "normal",
        options: PADDING_Y_OPTIONS,
      },
      {
        id: "searchPlaceholder",
        type: "text",
        label: "Search placeholder",
        default: "Search products...",
      },
      {
        id: "mobileMenuTitle",
        type: "text",
        label: "Mobile menu heading",
        default: "Navigation",
      },
    ],
    editableNodes: [
      { id: "navbar-1-brand", label: "Brand Name", kind: "heading" },
      {
        id: "navbar-1-search-icon",
        label: "Search Icon",
        kind: "icon",
        defaultIconName: "search",
      },
      {
        id: "navbar-1-cart-icon",
        label: "Cart Icon",
        kind: "icon",
        defaultIconName: "shopping-cart",
      },
      { id: "navbar-1-cta", label: "Action Button", kind: "button" },
    ],
    legacyControls: [],
    presets: [
      {
        name: "Navigation Bar",
        settings: {
          barStyle: "floating",
          backgroundColor: "",
          textColor: "",
          borderColor: "#e5e7eb",
          borderWidth: "1px",
          borderRadius: "9999px",
          navAlignment: "center",
          brandDisplay: "auto",
          showSearch: true,
          showCart: true,
          showCta: false,
        },
      },
    ],
  },

  "hero-banner": {
    type: "hero-banner",
    name: "Hero Banner",
    category: "Hero",
    description: "Full-width headline hero with background media and CTAs",
    settings: [
      {
        id: "position",
        type: "alignment",
        label: "Content Alignment",
        default: "start",
      },
      {
        id: "height",
        type: "select",
        label: "Banner Height",
        default: "h-[85vh] min-h-[500px]",
        options: HEIGHT_OPTIONS,
      },
      {
        id: "paddingY",
        type: "select",
        label: "Vertical Padding",
        default: "normal",
        options: PADDING_Y_OPTIONS,
      },
      {
        id: "backgroundImages",
        type: "image_list",
        label: "Background Media",
        default: [DEFAULT_HERO_BG],
      },
      {
        id: "backgroundImage",
        type: "image_picker",
        label: "Primary Background Image",
        default: DEFAULT_HERO_BG,
      },
      {
        id: "backgroundAnimation",
        type: "select",
        label: "Motion Effect",
        default: "crossfade",
        options: ANIMATION_OPTIONS,
      },
      ...buildOverlayOS2Settings({
        defaultStyle: "frosted-glass",
        defaultOpacity: 55,
        defaultBlur: 8,
        label: "Atmospheric Overlay",
      }),
      {
        id: "backgroundColor",
        type: "color",
        label: "Fallback Background",
        default: "",
      },
      {
        id: "headline",
        type: "text",
        label: "Headline",
        default: "Elevate Your Lifestyle",
      },
      {
        id: "subheading",
        type: "textarea",
        label: "Subheading",
        default: "Experience the perfect blend of style and quality with our curated essentials.",
      },
      {
        id: "primaryCtaLabel",
        type: "text",
        label: "Primary button label",
        default: "Shop Collection",
      },
      {
        id: "primaryCtaHref",
        type: "url",
        label: "Primary button link",
        default: "/categories",
      },
      {
        id: "showSecondaryCta",
        type: "checkbox",
        label: "Show secondary button",
        default: true,
      },
      {
        id: "secondaryCtaLabel",
        type: "text",
        label: "Secondary button label",
        default: "Learn More",
      },
      {
        id: "secondaryCtaHref",
        type: "url",
        label: "Secondary button link",
        default: "/about",
      },
    ],
    editableNodes: [
      { id: "hero-1-headline", label: "Headline", kind: "heading" },
      { id: "hero-1-subheading", label: "Subheading", kind: "text" },
      { id: "hero-1-button-1", label: "Primary Button", kind: "button" },
      { id: "hero-1-button-2", label: "Secondary Button", kind: "button" },
    ],
    legacyControls: HERO_LEGACY_CONTROLS,
    presets: [
      {
        name: "Hero Banner",
        settings: {
          position: "start",
          height: "h-[85vh] min-h-[500px]",
          paddingY: "normal",
          overlayStyle: "frosted-glass",
          backgroundImage: DEFAULT_HERO_BG,
        },
      },
    ],
  },

  "items-group": {
    type: "items-group",
    name: "Item Groups Bento",
    category: "Merchandising",
    description: "All, Featured, and Recent spotlight cards",
    subSections: [
      { id: "items-group-all", shortLabel: "All Items" },
      { id: "items-group-featured", shortLabel: "Featured" },
      { id: "items-group-recent", shortLabel: "Recent" },
    ],
    settings: [
      {
        id: "paddingY",
        type: "select",
        label: "Section Spacing",
        default: "normal",
        options: PADDING_Y_OPTIONS,
      },
      {
        id: "backgroundColor",
        type: "color",
        label: "Section Background",
        default: "",
      },
      {
        id: "height",
        type: "select",
        label: "Grid height (Desktop)",
        default: "standard",
        options: [
          { value: "compact", label: "Compact (480px)" },
          { value: "standard", label: "Standard (600px)" },
          { value: "tall", label: "Tall (720px)" },
        ],
      },
      {
        id: "countSuffix",
        type: "text",
        label: "Count suffix label",
        default: "Items Available",
      },
      {
        id: "showAllCard",
        type: "checkbox",
        label: "Show All Items card",
        default: true,
      },
      {
        id: "showFeaturedCard",
        type: "checkbox",
        label: "Show Featured card",
        default: true,
      },
      {
        id: "showRecentCard",
        type: "checkbox",
        label: "Show Recent card",
        default: true,
      },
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
    legacyControls: ITEMS_GROUP_LEGACY_CONTROLS,
    presets: [
      {
        name: "Item Groups Bento",
        settings: { paddingY: "normal", backgroundColor: "" },
      },
    ],
  },

  "featured-products": {
    type: "featured-products",
    name: "Featured & Hot Deals",
    category: "Merchandising",
    description: "Curated product grid with category filter and hot deals",
    settings: [
      {
        id: "columns",
        type: "range",
        label: "Grid Columns (Desktop)",
        default: 5,
        min: 2,
        max: 5,
        step: 1,
      },
      {
        id: "paddingY",
        type: "select",
        label: "Section Spacing",
        default: "normal",
        options: PADDING_Y_OPTIONS,
      },
      {
        id: "showCategoryFilter",
        type: "checkbox",
        label: "Show Category Filter",
        default: true,
      },
      {
        id: "showHotDeals",
        type: "checkbox",
        label: "Show Hot Deals Strip",
        default: true,
      },
      {
        id: "backgroundColor",
        type: "color",
        label: "Section Background",
        default: "",
      },
      {
        id: "collectionSource",
        type: "collection_source",
        label: "Primary product source",
        default: "featured",
      },
      {
        id: "limit",
        type: "range",
        label: "Max primary products (0 = all)",
        default: 0,
        min: 0,
        max: 24,
        step: 1,
      },
      {
        id: "showFeaturedGrid",
        type: "checkbox",
        label: "Show primary product grid",
        default: true,
      },
      {
        id: "filterPlaceholder",
        type: "text",
        label: "Category filter placeholder",
        default: "Filter by category",
      },
      {
        id: "emptyTitle",
        type: "text",
        label: "Empty catalog heading",
        default: "New products coming soon",
      },
      {
        id: "emptyBody",
        type: "text",
        label: "Empty catalog message",
        default: "Check back shortly — this store is stocking its catalog.",
      },
      {
        id: "emptyFilterResetLabel",
        type: "text",
        label: "Reset filter button label",
        default: "Show all",
      },
      {
        id: "hotDealsEmptyText",
        type: "text",
        label: "Empty hot deals message",
        default: "No hot deals available right now.",
      },
      {
        id: "showDiscountBadge",
        type: "checkbox",
        label: "Show discount badge",
        default: true,
      },
      {
        id: "showCategoryLabel",
        type: "checkbox",
        label: "Show category label on cards",
        default: true,
      },
      {
        id: "showQuickAdd",
        type: "checkbox",
        label: "Show quick-add button",
        default: true,
      },
      {
        id: "addLabel",
        type: "text",
        label: "Card add button label",
        default: "Add",
      },
      {
        id: "selectLabel",
        type: "text",
        label: "Card select options label",
        default: "Select",
      },
      {
        id: "soldOutLabel",
        type: "text",
        label: "Card sold out label",
        default: "Sold out",
      },
      {
        id: "cardImageAspect",
        type: "select",
        label: "Card image ratio",
        default: "default",
        options: [
          { value: "default", label: "Compact" },
          { value: "square", label: "Square (1:1)" },
          { value: "portrait", label: "Portrait (4:5)" },
        ],
      },
    ],
    editableNodes: [
      { id: "featured-1-title", label: "Featured Heading", kind: "heading" },
      {
        id: "featured-1-hot-deals-title",
        label: "Hot Deals Heading",
        kind: "heading",
      },
    ],
    legacyControls: FEATURED_LEGACY_CONTROLS,
    presets: [
      {
        name: "Featured & Hot Deals",
        settings: {
          columns: 5,
          paddingY: "normal",
          showCategoryFilter: true,
          showHotDeals: true,
          backgroundColor: "",
        },
      },
    ],
  },

  "categories-rail": {
    type: "categories-rail",
    name: "Categories & Recent",
    category: "Merchandising",
    description: "Horizontal category rail plus recently added products",
    settings: [
      {
        id: "columns",
        type: "range",
        label: "Recent Grid Columns",
        default: 5,
        min: 2,
        max: 5,
        step: 1,
      },
      {
        id: "paddingY",
        type: "select",
        label: "Section Spacing",
        default: "normal",
        options: PADDING_Y_OPTIONS,
      },
      {
        id: "showRecentlyAdded",
        type: "checkbox",
        label: "Show Recently Added",
        default: true,
      },
      {
        id: "backgroundColor",
        type: "color",
        label: "Section Background",
        default: "",
      },
      ...buildOverlayOS2Settings({
        defaultStyle: "none",
        defaultOpacity: 40,
        defaultHoverEffect: "reveal",
        label: "Category Card Overlay",
      }),
      {
        id: "showCategoriesRail",
        type: "checkbox",
        label: "Show categories rail",
        default: true,
      },
      {
        id: "showScrollArrows",
        type: "checkbox",
        label: "Show scroll arrows",
        default: true,
      },
      {
        id: "maxCategories",
        type: "range",
        label: "Max categories shown",
        default: 12,
        min: 2,
        max: 20,
        step: 1,
      },
      {
        id: "recentLimit",
        type: "range",
        label: "Recent products limit",
        default: 5,
        min: 2,
        max: 12,
        step: 1,
      },
      {
        id: "cardLinkLabel",
        type: "text",
        label: "Category card link label",
        default: "Explore",
      },
      {
        id: "cardLinkIcon",
        type: "icon_picker",
        label: "Category card arrow icon",
        default: "arrow-right",
      },
      {
        id: "cardImageAspect",
        type: "select",
        label: "Category image ratio",
        default: "default",
        options: [
          { value: "default", label: "Compact" },
          { value: "square", label: "Square (1:1)" },
          { value: "wide", label: "Wide (16:10)" },
        ],
      },
    ],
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
    legacyControls: CATEGORIES_RAIL_LEGACY_CONTROLS,
    presets: [
      {
        name: "Categories & Recent",
        settings: {
          columns: 5,
          paddingY: "normal",
          showRecentlyAdded: true,
          backgroundColor: "",
        },
      },
    ],
  },

  footer: {
    type: "footer",
    name: "Store Footer",
    category: "Layout",
    description: "Brand summary, navigation links, contact info & socials",
    limit: 1,
    enabledOn: { groups: ["footer"] },
    settings: [
      {
        id: "backgroundColor",
        type: "color",
        label: "Footer Background",
        default: "",
      },
      {
        id: "borderColor",
        type: "color",
        label: "Top Border Color",
        default: "#e5e7eb",
      },
      {
        id: "textColor",
        type: "color",
        label: "Text Color",
        default: "",
      },
      {
        id: "paddingY",
        type: "select",
        label: "Footer Spacing",
        default: "normal",
        options: PADDING_Y_OPTIONS,
      },
      {
        id: "showLogo",
        type: "checkbox",
        label: "Show logo above brand name",
        default: false,
      },
      {
        id: "logoUrl",
        type: "image_picker",
        label: "Footer logo override",
        placeholder: "Leave blank to use store logo",
        default: "",
      },
      {
        id: "logoHeight",
        type: "range",
        label: "Footer logo height",
        default: 36,
        min: 24,
        max: 56,
        step: 2,
        unit: "px",
      },
      {
        id: "navHeading",
        type: "text",
        label: "Navigation column heading",
        default: "Navigation",
      },
      {
        id: "contactHeading",
        type: "text",
        label: "Contact column heading",
        default: "Contact",
      },
      {
        id: "showContact",
        type: "checkbox",
        label: "Show Contact Column",
        default: true,
      },
      ...buildSocialLinkOS2Settings(),
      {
        id: "copyrightText",
        type: "text",
        label: "Custom Copyright Note",
        default: "",
      },
    ],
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
    legacyControls: FOOTER_LEGACY_CONTROLS,
    presets: [
      {
        name: "Store Footer",
        settings: {
          backgroundColor: "",
          borderColor: "#e5e7eb",
          showContact: true,
          showSocials: true,
          copyrightText: "",
        },
      },
    ],
  },

  "about-hero": {
    type: "about-hero",
    name: "About Hero & Story",
    category: "Page Core",
    description: "About page hero banner and editorial intro",
    limit: 1,
    enabledOn: { templates: ["about"] },
    settings: [
      {
        id: "height",
        type: "select",
        label: "Hero Height",
        default: "h-[35vh] min-h-[300px] @lg:h-[45vh]",
        options: [
          { value: "h-[28vh] min-h-[240px] @lg:h-[34vh]", label: "Compact" },
          { value: "h-[35vh] min-h-[300px] @lg:h-[45vh]", label: "Standard" },
          { value: "h-[48vh] min-h-[360px] @lg:h-[58vh]", label: "Tall" },
        ],
      },
      {
        id: "backgroundImages",
        type: "image_list",
        label: "Hero Background",
        default: [],
      },
      {
        id: "backgroundImage",
        type: "image_picker",
        label: "Hero Image URL",
        default: "",
      },
      {
        id: "backgroundAnimation",
        type: "select",
        label: "Motion Effect",
        default: "crossfade",
        options: ANIMATION_OPTIONS,
      },
      ...buildOverlayOS2Settings({
        defaultStyle: "frosted-glass",
        defaultOpacity: 55,
        defaultBlur: 8,
        label: "Hero Overlay",
      }),
      {
        id: "backgroundColor",
        type: "color",
        label: "Page Background",
        default: "",
      },
      {
        id: "paddingY",
        type: "select",
        label: "Intro Spacing",
        default: "normal",
        options: PADDING_Y_OPTIONS,
      },
      {
        id: "showIntro",
        type: "checkbox",
        label: "Show intro statement",
        default: true,
      },
    ],
    editableNodes: [
      { id: "about-1-title", label: "Hero Title", kind: "heading" },
      { id: "about-1-intro", label: "Intro Statement", kind: "heading" },
    ],
    legacyControls: ABOUT_HERO_LEGACY_CONTROLS,
    presets: [{ name: "About Hero & Story" }],
  },

  "about-gallery": {
    type: "about-gallery",
    name: "Masonry Gallery",
    category: "Story",
    description: "Editorial photo grid showcasing your brand",
    limit: 1,
    enabledOn: { templates: ["about"] },
    subSections: [
      { id: "about-gallery-0", shortLabel: "Image 1" },
      { id: "about-gallery-1", shortLabel: "Image 2" },
      { id: "about-gallery-2", shortLabel: "Image 3" },
      { id: "about-gallery-3", shortLabel: "Image 4" },
      { id: "about-gallery-4", shortLabel: "Image 5" },
      { id: "about-gallery-5", shortLabel: "Image 6" },
    ],
    settings: [
      {
        id: "columns",
        type: "range",
        label: "Gallery Columns",
        default: 4,
        min: 2,
        max: 4,
        step: 1,
      },
      {
        id: "paddingY",
        type: "select",
        label: "Section Spacing",
        default: "normal",
        options: PADDING_Y_OPTIONS,
      },
      {
        id: "backgroundColor",
        type: "color",
        label: "Section Background",
        default: "",
      },
    ],
    maxBlocks: 12,
    blocks: [
      {
        type: "image",
        name: "Gallery Image",
        settings: [
          {
            id: "imageUrl",
            type: "image_picker",
            label: "Image",
            default: "",
          },
          {
            id: "alt",
            type: "text",
            label: "Alt text / caption",
            default: "Brand gallery image",
          },
          {
            id: "aspect",
            type: "select",
            label: "Aspect ratio",
            default: "aspect-[4/5]",
            options: [
              { value: "aspect-[4/5]", label: "Portrait (4:5)" },
              { value: "aspect-[4/3]", label: "Landscape (4:3)" },
              { value: "aspect-square", label: "Square (1:1)" },
              { value: "aspect-[3/4]", label: "Tall (3:4)" },
            ],
          },
        ],
      },
    ],
    editableNodes: [],
    legacyControls: ABOUT_GALLERY_LEGACY_CONTROLS,
    presets: [{ name: "Masonry Gallery", settings: { columns: 4 } }],
  },

  "about-offer": {
    type: "about-offer",
    name: "What We Offer",
    category: "Story",
    description: "Brand promise and story columns",
    limit: 1,
    enabledOn: { templates: ["about"] },
    settings: [
      {
        id: "paddingY",
        type: "select",
        label: "Section Spacing",
        default: "normal",
        options: PADDING_Y_OPTIONS,
      },
      {
        id: "backgroundColor",
        type: "color",
        label: "Section Background",
        default: "",
      },
      {
        id: "showTopBorder",
        type: "checkbox",
        label: "Show top divider border",
        default: true,
      },
      {
        id: "showEyebrow",
        type: "checkbox",
        label: "Show eyebrow label",
        default: true,
      },
    ],
    editableNodes: [
      { id: "about-1-challenge-label", label: "Eyebrow Label", kind: "text" },
      { id: "about-1-offer-title", label: "Offer Heading", kind: "heading" },
      { id: "about-1-offer-desc", label: "Offer Summary", kind: "text" },
      { id: "about-1-offer-story", label: "Story Body", kind: "text" },
    ],
    legacyControls: ABOUT_OFFER_LEGACY_CONTROLS,
    presets: [{ name: "What We Offer", settings: { paddingY: "normal" } }],
  },

  "categories-page": {
    type: "categories-page",
    name: "Categories Banner & Grid",
    category: "Page Core",
    description: "Category index hero banner, filter bar, and catalog grid",
    limit: 1,
    enabledOn: { templates: ["categories-index"] },
    settings: [
      {
        id: "position",
        type: "alignment",
        label: "Banner Alignment",
        default: "left",
      },
      {
        id: "height",
        type: "select",
        label: "Banner Height",
        default: "min-h-[240px] @md:min-h-[320px] lg:min-h-[35vh]",
        options: BANNER_HEIGHT_OPTIONS,
      },
      {
        id: "columns",
        type: "range",
        label: "Product Columns",
        default: 5,
        min: 2,
        max: 5,
        step: 1,
      },
      {
        id: "showSearchBar",
        type: "checkbox",
        label: "Show Search & Filter Bar",
        default: true,
      },
      {
        id: "backgroundImages",
        type: "image_list",
        label: "Banner Media",
        default: [],
      },
      {
        id: "backgroundImage",
        type: "image_picker",
        label: "Banner Image URL",
        default: "",
      },
      {
        id: "backgroundAnimation",
        type: "select",
        label: "Motion Effect",
        default: "crossfade",
        options: ANIMATION_OPTIONS,
      },
      ...buildOverlayOS2Settings({
        defaultStyle: "scrim",
        defaultOpacity: 75,
        label: "Banner Overlay",
      }),
      {
        id: "backgroundColor",
        type: "color",
        label: "Page Background",
        default: "",
      },
      {
        id: "paddingY",
        type: "select",
        label: "Grid Spacing",
        default: "normal",
        options: PADDING_Y_OPTIONS,
      },
      {
        id: "showBreadcrumb",
        type: "checkbox",
        label: "Show breadcrumb",
        default: true,
      },
      {
        id: "showSubtitle",
        type: "checkbox",
        label: "Show subtitle",
        default: true,
      },
      {
        id: "showResultsCount",
        type: "checkbox",
        label: "Show results count",
        default: true,
      },
      {
        id: "searchPlaceholder",
        type: "text",
        label: "Search placeholder",
        default: "Search products...",
      },
      {
        id: "filterPlaceholder",
        type: "text",
        label: "Category filter placeholder",
        default: "Filter by category",
      },
      {
        id: "allCategoriesLabel",
        type: "text",
        label: "All categories label",
        default: "All Categories",
      },
      {
        id: "clearFiltersLabel",
        type: "text",
        label: "Clear filters button label",
        default: "Clear all filters",
      },
      {
        id: "emptyCatalogTitle",
        type: "text",
        label: "Empty catalog heading",
        default: "Catalog is being stocked",
      },
      {
        id: "emptyCatalogBody",
        type: "text",
        label: "Empty catalog message",
        default: "This store hasn't added products yet. Check back soon.",
      },
      {
        id: "itemsPerPage",
        type: "range",
        label: "Items per page (0 = all)",
        default: 0,
        min: 0,
        max: 48,
        step: 4,
      },
      {
        id: "showDiscountBadge",
        type: "checkbox",
        label: "Show discount badge",
        default: true,
      },
      {
        id: "showCategoryLabel",
        type: "checkbox",
        label: "Show category label on cards",
        default: true,
      },
      {
        id: "showQuickAdd",
        type: "checkbox",
        label: "Show quick-add button",
        default: true,
      },
      {
        id: "addLabel",
        type: "text",
        label: "Card add button label",
        default: "Add",
      },
      {
        id: "selectLabel",
        type: "text",
        label: "Card select options label",
        default: "Select",
      },
      {
        id: "soldOutLabel",
        type: "text",
        label: "Card sold out label",
        default: "Sold out",
      },
      {
        id: "cardImageAspect",
        type: "select",
        label: "Card image ratio",
        default: "default",
        options: [
          { value: "default", label: "Compact" },
          { value: "square", label: "Square (1:1)" },
          { value: "portrait", label: "Portrait (4:5)" },
        ],
      },
    ],
    editableNodes: [
      {
        id: "categories-page-1-breadcrumb",
        label: "Breadcrumb",
        kind: "text",
        readOnly: true,
      },
      { id: "categories-page-1-title", label: "Banner Title", kind: "heading" },
      {
        id: "categories-page-1-subtitle",
        label: "Banner Subtitle",
        kind: "text",
      },
      {
        id: "categories-page-1-active-category",
        label: "Collection Heading",
        kind: "heading",
        readOnly: true,
      },
      {
        id: "categories-page-1-results-count",
        label: "Results Count",
        kind: "text",
        readOnly: true,
      },
      {
        id: "categories-page-1-empty",
        label: "Empty Filter Message",
        kind: "text",
      },
    ],
    legacyControls: CATEGORIES_PAGE_LEGACY_CONTROLS,
    presets: [{ name: "Categories Banner & Grid" }],
  },

  "main-category": {
    type: "main-category",
    name: "Category Header & Grid",
    category: "Page Core",
    description: "Category collection hero and product grid",
    limit: 1,
    enabledOn: { templates: ["category-detail"] },
    settings: [
      {
        id: "columns",
        type: "range",
        label: "Product Columns",
        default: 5,
        min: 2,
        max: 5,
        step: 1,
      },
      {
        id: "showBreadcrumb",
        type: "checkbox",
        label: "Show Breadcrumb",
        default: true,
      },
      {
        id: "showItemCount",
        type: "checkbox",
        label: "Show Item Count",
        default: true,
      },
      {
        id: "backgroundImages",
        type: "image_list",
        label: "Fallback Banner Media",
        default: [],
      },
      {
        id: "backgroundImage",
        type: "image_picker",
        label: "Fallback Banner URL",
        default: "",
      },
      ...buildOverlayOS2Settings({
        defaultStyle: "scrim",
        defaultOpacity: 75,
        label: "Banner Overlay",
      }),
      {
        id: "backgroundColor",
        type: "color",
        label: "Page Background",
        default: "",
      },
      {
        id: "paddingY",
        type: "select",
        label: "Grid Spacing",
        default: "normal",
        options: PADDING_Y_OPTIONS,
      },
      {
        id: "bannerHeight",
        type: "select",
        label: "Banner height",
        default: "standard",
        options: [
          { value: "compact", label: "Compact" },
          { value: "standard", label: "Standard" },
          { value: "tall", label: "Tall" },
        ],
      },
      {
        id: "showDescription",
        type: "checkbox",
        label: "Show category description",
        default: true,
      },
      {
        id: "showSearchBar",
        type: "checkbox",
        label: "Show search bar",
        default: false,
      },
      {
        id: "searchPlaceholder",
        type: "text",
        label: "Search placeholder",
        default: "Search category...",
      },
      {
        id: "emptyMessage",
        type: "text",
        label: "Empty category message",
        default: "No items in this category yet.",
      },
      {
        id: "emptyBackLabel",
        type: "text",
        label: "Empty back link label",
        default: "Back to home",
      },
      {
        id: "emptyBackHref",
        type: "url",
        label: "Empty back link destination",
        default: "/",
      },
    ],
    editableNodes: [
      {
        id: "category-detail-1-breadcrumb",
        label: "Breadcrumb",
        kind: "text",
        readOnly: true,
      },
      {
        id: "category-detail-1-title",
        label: "Category Title",
        kind: "heading",
        readOnly: true,
      },
      {
        id: "category-detail-1-description",
        label: "Category Description",
        kind: "text",
        readOnly: true,
      },
      {
        id: "category-detail-1-item-count",
        label: "Item Count",
        kind: "text",
        readOnly: true,
      },
    ],
    legacyControls: MAIN_CATEGORY_LEGACY_CONTROLS,
    presets: [{ name: "Category Header & Grid" }],
  },

  "main-product": {
    type: "main-product",
    name: "Product Showcase",
    category: "Page Core",
    description: "Product gallery, variant picker, CTA, and recommendations",
    limit: 1,
    enabledOn: { templates: ["product-detail"] },
    settings: [
      {
        id: "galleryLayout",
        type: "select",
        label: "Gallery Split",
        default: "split-50",
        options: [
          { value: "split-50", label: "Balanced (50 / 50)" },
          { value: "wide-60", label: "Wide Gallery (60 / 40)" },
        ],
      },
      {
        id: "recommendedColumns",
        type: "range",
        label: "Recommended Columns",
        default: 4,
        min: 2,
        max: 4,
        step: 1,
      },
      {
        id: "paddingY",
        type: "select",
        label: "Section Spacing",
        default: "normal",
        options: PADDING_Y_OPTIONS,
      },
      {
        id: "showStockBadge",
        type: "checkbox",
        label: "Show Stock Badge",
        default: true,
      },
      {
        id: "showCategoryBadge",
        type: "checkbox",
        label: "Show Category Badge",
        default: true,
      },
      {
        id: "showDescription",
        type: "checkbox",
        label: "Show Description",
        default: true,
      },
      {
        id: "showRecommended",
        type: "checkbox",
        label: "Show Recommended Items",
        default: true,
      },
      {
        id: "backgroundColor",
        type: "color",
        label: "Page Background",
        default: "",
      },
      {
        id: "showBreadcrumb",
        type: "checkbox",
        label: "Show breadcrumb bar",
        default: false,
      },
      {
        id: "showOptions",
        type: "checkbox",
        label: "Show options selector",
        default: true,
      },
      {
        id: "showBuyNow",
        type: "checkbox",
        label: "Show Buy Now button",
        default: true,
      },
      {
        id: "buyNowLabel",
        type: "text",
        label: "Buy Now button label",
        default: "Buy Now",
      },
      {
        id: "showShareButtons",
        type: "checkbox",
        label: "Show share buttons",
        default: true,
      },
      {
        id: "showDiscountBadge",
        type: "checkbox",
        label: "Show discount badge",
        default: true,
      },
      {
        id: "galleryAspect",
        type: "select",
        label: "Gallery image height",
        default: "default",
        options: [
          { value: "default", label: "Standard" },
          { value: "square", label: "Square (1:1)" },
          { value: "portrait", label: "Portrait (4:5)" },
        ],
      },
      {
        id: "stockBadgeSuffix",
        type: "text",
        label: "Stock badge label",
        default: "IN STOCK",
      },
      {
        id: "soldOutLabel",
        type: "text",
        label: "Sold out button label",
        default: "Sold Out",
      },
      {
        id: "optionsButtonLabel",
        type: "text",
        label: "Options button label",
        default: "Select Variant",
      },
      {
        id: "copyLinkLabel",
        type: "text",
        label: "Copy link button label",
        default: "Copy link",
      },
      {
        id: "whatsappShareLabel",
        type: "text",
        label: "WhatsApp share label",
        default: "Share on WhatsApp",
      },
      {
        id: "recommendedLimit",
        type: "range",
        label: "Max recommended products",
        default: 4,
        min: 2,
        max: 8,
        step: 1,
      },
    ],
    editableNodes: [
      {
        id: "product-detail-1-product-title",
        label: "Product Title",
        kind: "heading",
        readOnly: true,
      },
      {
        id: "product-detail-1-product-price",
        label: "Product Price",
        kind: "text",
        readOnly: true,
      },
      {
        id: "product-detail-1-product-description",
        label: "Product Description",
        kind: "text",
        readOnly: true,
      },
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
        id: "product-detail-1-buy-now",
        label: "Buy Now Button",
        kind: "button",
      },
      {
        id: "product-detail-1-recommended-heading",
        label: "Recommended Heading",
        kind: "heading",
      },
    ],
    legacyControls: MAIN_PRODUCT_LEGACY_CONTROLS,
    presets: [{ name: "Product Showcase" }],
  },

  "rich-text": {
    type: "rich-text",
    name: "Editorial Text",
    category: "Story",
    description: "Clean heading, narrative copy, and call-to-action button",
    settings: [
      {
        id: "paddingY",
        type: "select",
        label: "Section Spacing",
        default: "normal",
        options: PADDING_Y_OPTIONS,
      },
      {
        id: "showCta",
        type: "checkbox",
        label: "Show Call-to-Action Button",
        default: true,
      },
      {
        id: "backgroundColor",
        type: "color",
        label: "Section Background",
        default: "",
      },
      {
        id: "alignment",
        type: "select",
        label: "Text alignment",
        default: "left",
        options: [
          { value: "left", label: "Left" },
          { value: "center", label: "Center" },
          { value: "right", label: "Right" },
        ],
      },
      {
        id: "maxWidth",
        type: "select",
        label: "Content width",
        default: "standard",
        options: [
          { value: "narrow", label: "Narrow (680px)" },
          { value: "standard", label: "Standard (900px)" },
          { value: "wide", label: "Wide (1200px)" },
        ],
      },
    ],
    editableNodes: [
      { id: "rich-text-heading", label: "Heading", kind: "heading" },
      { id: "rich-text-body", label: "Narrative Copy", kind: "text" },
      { id: "rich-text-cta", label: "CTA Button", kind: "button" },
    ],
    legacyControls: RICH_TEXT_LEGACY_CONTROLS,
    presets: [{ name: "Editorial Text", settings: { paddingY: "normal", showCta: true } }],
  },
} satisfies Record<string, OS2SectionSchema>;

export type DefaultTemplateSectionType = keyof typeof OS2_SECTIONS;

const DEFAULT_HEADER_GROUP: OS2SectionGroupJson = {
  order: ["navbar-1"],
  sections: {
    "navbar-1": {
      type: "header-navbar",
      settings: {
        barStyle: "floating",
        backgroundColor: "",
        textColor: "",
        borderColor: "#e5e7eb",
        borderWidth: "1px",
        borderRadius: "9999px",
        navAlignment: "center",
        brandDisplay: "auto",
        showSearch: true,
        showCart: true,
        showCta: false,
      },
    },
  },
};

const DEFAULT_FOOTER_GROUP: OS2SectionGroupJson = {
  order: ["footer-1"],
  sections: {
    "footer-1": {
      type: "footer",
      settings: {
        backgroundColor: "",
        borderColor: "#e5e7eb",
        showContact: true,
        showSocials: true,
        copyrightText: "",
      },
    },
  },
};

const DEFAULT_HOME_TEMPLATE: OS2PageTemplateJson = {
  order: ["hero-1", "items-group", "featured-1", "categories-1"],
  sections: {
    "hero-1": {
      type: "hero-banner",
      settings: {
        overlayStyle: "frosted-glass",
        position: "start",
        backgroundImage: DEFAULT_HERO_BG,
        backgroundImages: [DEFAULT_HERO_BG],
        backgroundAnimation: "crossfade",
      },
    },
    "items-group": {
      type: "items-group",
      settings: {
        paddingY: "normal",
        backgroundColor: "",
      },
    },
    "featured-1": {
      type: "featured-products",
      settings: {
        columns: 5,
        paddingY: "normal",
        showCategoryFilter: true,
        showHotDeals: true,
        backgroundColor: "",
      },
    },
    "categories-1": {
      type: "categories-rail",
      settings: {
        columns: 5,
        paddingY: "normal",
        showRecentlyAdded: true,
        backgroundColor: "",
      },
    },
  },
};

const DEFAULT_ABOUT_TEMPLATE: OS2PageTemplateJson = {
  order: ["about-1", "about-gallery", "about-offer"],
  sections: {
    "about-1": {
      type: "about-hero",
      settings: {
        height: "h-[35vh] min-h-[300px] @lg:h-[45vh]",
        overlayStyle: "frosted-glass",
        backgroundAnimation: "crossfade",
      },
    },
    "about-gallery": {
      type: "about-gallery",
      settings: {
        columns: 4,
      },
    },
    "about-offer": {
      type: "about-offer",
      settings: {
        paddingY: "normal",
      },
    },
  },
};

const DEFAULT_CATEGORIES_INDEX_TEMPLATE: OS2PageTemplateJson = {
  order: ["categories-page-1"],
  sections: {
    "categories-page-1": {
      type: "categories-page",
      settings: {
        columns: 5,
        showSearchBar: true,
        overlayStyle: "scrim",
        overlayOpacity: 75,
      },
    },
  },
};

const DEFAULT_CATEGORY_DETAIL_TEMPLATE: OS2PageTemplateJson = {
  order: ["category-detail-1"],
  sections: {
    "category-detail-1": {
      type: "main-category",
      settings: {
        columns: 5,
        showBreadcrumb: true,
        showItemCount: true,
        overlayStyle: "scrim",
        overlayOpacity: 75,
      },
    },
  },
};

const DEFAULT_PRODUCT_DETAIL_TEMPLATE: OS2PageTemplateJson = {
  order: ["product-detail-1"],
  sections: {
    "product-detail-1": {
      type: "main-product",
      settings: {
        galleryLayout: "split-50",
        recommendedColumns: 4,
        paddingY: "normal",
        showStockBadge: true,
        showCategoryBadge: true,
        showDescription: true,
        showRecommended: true,
        backgroundColor: "",
      },
    },
  },
};

const DEFAULT_CUSTOM_PAGE_TEMPLATE: OS2PageTemplateJson = {
  order: ["custom-hero", "custom-richtext"],
  sections: {
    "custom-hero": {
      type: "hero-banner",
      settings: {
        height: "h-[60vh] min-h-[380px]",
        paddingY: "compact",
        position: "center",
        overlayStyle: "frosted-glass",
        backgroundImage: DEFAULT_HERO_BG,
        backgroundImages: [DEFAULT_HERO_BG],
        backgroundAnimation: "crossfade",
      },
    },
    "custom-richtext": {
      type: "rich-text",
      settings: {
        paddingY: "normal",
        showCta: true,
        backgroundColor: "",
      },
    },
  },
};

// Mirror 87c143b flat sectionSchemas (including sub-sections items-group-* and
// about-gallery-0..5) so SectionInspector, ElementsPanel, TextPanel, and
// MediaPanel resolve exact 87c143b schemas seamlessly.
const LEGACY_SECTION_SCHEMAS: Record<string, SectionSchema> = {
  "navbar-1": {
    id: "navbar-1",
    label: OS2_SECTIONS["header-navbar"].name,
    description: OS2_SECTIONS["header-navbar"].description ?? "",
    pageId: "home",
    editableNodes: OS2_SECTIONS["header-navbar"].editableNodes ?? [],
    controls: OS2_SECTIONS["header-navbar"].legacyControls ?? [],
  },
  "hero-1": {
    id: "hero-1",
    label: OS2_SECTIONS["hero-banner"].name,
    description: OS2_SECTIONS["hero-banner"].description ?? "",
    pageId: "home",
    removable: true,
    reorderable: true,
    editableNodes: OS2_SECTIONS["hero-banner"].editableNodes ?? [],
    controls: OS2_SECTIONS["hero-banner"].legacyControls ?? [],
  },
  "items-group": {
    id: "items-group",
    label: OS2_SECTIONS["items-group"].name,
    description: OS2_SECTIONS["items-group"].description ?? "",
    pageId: "home",
    removable: true,
    reorderable: true,
    subSections: OS2_SECTIONS["items-group"].subSections,
    editableNodes: OS2_SECTIONS["items-group"].editableNodes ?? [],
    controls: OS2_SECTIONS["items-group"].legacyControls ?? [],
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
        label: "Icon",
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
      {
        type: "overlay",
        label: "Card Overlay",
        allowOpacity: true,
        defaultStyle: "scrim",
        defaultOpacity: 85,
        defaultHoverEffect: "lighten",
        showHoverEffect: true,
      },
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
        label: "Icon",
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
      {
        type: "overlay",
        label: "Card Overlay",
        allowOpacity: true,
        defaultStyle: "scrim",
        defaultOpacity: 85,
        defaultHoverEffect: "lighten",
        showHoverEffect: true,
      },
      {
        type: "link",
        propKey: "href",
        label: "Destination Link",
        placeholder: "/categories/featured",
        defaultValue: "/categories/featured",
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
        label: "Icon",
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
      {
        type: "overlay",
        label: "Card Overlay",
        allowOpacity: true,
        defaultStyle: "scrim",
        defaultOpacity: 85,
        defaultHoverEffect: "lighten",
        showHoverEffect: true,
      },
      {
        type: "link",
        propKey: "href",
        label: "Destination Link",
        placeholder: "/categories/new-arrivals",
        defaultValue: "/categories/new-arrivals",
      },
    ],
  },
  "featured-1": {
    id: "featured-1",
    label: OS2_SECTIONS["featured-products"].name,
    description: OS2_SECTIONS["featured-products"].description ?? "",
    pageId: "home",
    removable: true,
    reorderable: true,
    editableNodes: OS2_SECTIONS["featured-products"].editableNodes ?? [],
    controls: OS2_SECTIONS["featured-products"].legacyControls ?? [],
  },
  "categories-1": {
    id: "categories-1",
    label: OS2_SECTIONS["categories-rail"].name,
    description: OS2_SECTIONS["categories-rail"].description ?? "",
    pageId: "home",
    removable: true,
    reorderable: true,
    editableNodes: OS2_SECTIONS["categories-rail"].editableNodes ?? [],
    controls: OS2_SECTIONS["categories-rail"].legacyControls ?? [],
  },
  "footer-1": {
    id: "footer-1",
    label: OS2_SECTIONS.footer.name,
    description: OS2_SECTIONS.footer.description ?? "",
    pageId: "home",
    removable: false,
    reorderable: false,
    editableNodes: OS2_SECTIONS.footer.editableNodes ?? [],
    controls: OS2_SECTIONS.footer.legacyControls ?? [],
  },
  "about-1": {
    id: "about-1",
    label: OS2_SECTIONS["about-hero"].name,
    description: OS2_SECTIONS["about-hero"].description ?? "",
    pageId: "about",
    editableNodes: OS2_SECTIONS["about-hero"].editableNodes ?? [],
    controls: OS2_SECTIONS["about-hero"].legacyControls ?? [],
  },
  "about-gallery": {
    id: "about-gallery",
    label: OS2_SECTIONS["about-gallery"].name,
    description: OS2_SECTIONS["about-gallery"].description ?? "",
    pageId: "about",
    subSections: OS2_SECTIONS["about-gallery"].subSections,
    editableNodes: [],
    controls: ABOUT_GALLERY_LEGACY_CONTROLS,
  },
  "about-offer": {
    id: "about-offer",
    label: OS2_SECTIONS["about-offer"].name,
    description: OS2_SECTIONS["about-offer"].description ?? "",
    pageId: "about",
    editableNodes: OS2_SECTIONS["about-offer"].editableNodes ?? [],
    controls: ABOUT_OFFER_LEGACY_CONTROLS,
  },
  "categories-page-1": {
    id: "categories-page-1",
    label: OS2_SECTIONS["categories-page"].name,
    description: OS2_SECTIONS["categories-page"].description ?? "",
    pageId: "categories-index",
    editableNodes: OS2_SECTIONS["categories-page"].editableNodes ?? [],
    controls: CATEGORIES_PAGE_LEGACY_CONTROLS,
  },
  "category-detail-1": {
    id: "category-detail-1",
    label: OS2_SECTIONS["main-category"].name,
    description: OS2_SECTIONS["main-category"].description ?? "",
    pageId: "category-detail",
    editableNodes: OS2_SECTIONS["main-category"].editableNodes ?? [],
    controls: MAIN_CATEGORY_LEGACY_CONTROLS,
  },
  "product-detail-1": {
    id: "product-detail-1",
    label: OS2_SECTIONS["main-product"].name,
    description: OS2_SECTIONS["main-product"].description ?? "",
    pageId: "product-detail",
    editableNodes: OS2_SECTIONS["main-product"].editableNodes ?? [],
    controls: MAIN_PRODUCT_LEGACY_CONTROLS,
  },
};

for (let i = 0; i < 6; i++) {
  LEGACY_SECTION_SCHEMAS[`about-gallery-${i}`] = {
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
      {
        type: "overlay",
        label: "Card Overlay",
        allowOpacity: true,
        defaultStyle: "none",
        defaultOpacity: 50,
        showHoverEffect: true,
      },
    ],
  };
}

const DEFAULT_HOME_SECTION_IDS = ["hero-1", "items-group", "featured-1", "categories-1"];

const PAGE_STATIC_SECTIONS: Record<string, string[]> = {
  about: ["about-1", "about-gallery", "about-offer"],
  "categories-index": ["categories-page-1"],
  "category-detail": ["category-detail-1"],
  "product-detail": ["product-detail-1"],
};

export const DEFAULT_TEMPLATE_MANIFEST: TemplateManifestV2 = {
  id: "default-template",
  name: "Modern Marketplace",
  description:
    "A flexible e-commerce template with hero, item groups, featured products, categories, and a store footer.",
  version: 1,
  engineVersion: 2,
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
  colorSchemes: {
    "scheme-1": {
      id: "scheme-1",
      label: "Canvas Default",
      background: "#ffffff",
      surface: "#f8fbfd",
      text: "#1f2937",
      accent: "#f97316",
    },
    "scheme-2": {
      id: "scheme-2",
      label: "Warm Stone",
      background: "#FAF8F5",
      surface: "#F1ECE4",
      text: "#1C1917",
      accent: "#BC5633",
    },
    "scheme-3": {
      id: "scheme-3",
      label: "Deep Ink",
      background: "#0F0E0D",
      surface: "#1C1917",
      text: "#FFFFFF",
      accent: "#F59E0B",
    },
  },
  presets: [
    {
      id: "modern-marketplace",
      name: "Modern Marketplace",
      description:
        "Signature crisp white canvas paired with vibrant orange accents and Playfair titles",
      settingsData: {
        primaryColor: "#f97316",
        secondaryColor: "#3b82f6",
        backgroundColor: "#ffffff",
        textColor: "#1f2937",
        headingFont: "'Playfair Display', serif",
        bodyFont: "Inter, sans-serif",
        borderRadius: "soft",
        navbarHeight: "64px",
      },
    },
    {
      id: "warm-editorial",
      name: "Warm Editorial",
      description:
        "Soft parchment canvas paired with warm terracotta accents",
      settingsData: {
        primaryColor: "#BC5633",
        secondaryColor: "#787574",
        backgroundColor: "#FAF8F5",
        textColor: "#1C1917",
        headingFont: "'Playfair Display', serif",
        bodyFont: "'DM Sans', Inter, sans-serif",
        borderRadius: "pill",
        navbarHeight: "64px",
      },
    },
  ],
  settingsSchema: [
    {
      name: "Brand Colors",
      settings: [
        {
          id: "primaryColor",
          type: "color",
          label: "Primary Accent",
          default: "#f97316",
        },
        {
          id: "secondaryColor",
          type: "color",
          label: "Secondary Accent",
          default: "#3b82f6",
        },
        {
          id: "backgroundColor",
          type: "color",
          label: "Page Background",
          default: "#ffffff",
        },
        {
          id: "textColor",
          type: "color",
          label: "Body Text",
          default: "#1f2937",
        },
      ],
    },
    {
      name: "Typography & Shape",
      settings: [
        {
          id: "headingFont",
          type: "select",
          label: "Heading font",
          default: "'Playfair Display', serif",
          options: [
            { value: "'Playfair Display', serif", label: "Playfair Display" },
            { value: "Inter, sans-serif", label: "Inter" },
            { value: "'Plus Jakarta Sans', Inter, sans-serif", label: "Plus Jakarta Sans" },
            { value: "'DM Sans', Inter, sans-serif", label: "DM Sans" },
            { value: "'Space Grotesk', sans-serif", label: "Space Grotesk" },
            { value: "'Merriweather', serif", label: "Merriweather" },
          ],
        },
        {
          id: "bodyFont",
          type: "select",
          label: "Body font",
          default: "Inter, sans-serif",
          options: [
            { value: "Inter, sans-serif", label: "Inter" },
            { value: "'Plus Jakarta Sans', Inter, sans-serif", label: "Plus Jakarta Sans" },
            { value: "'DM Sans', Inter, sans-serif", label: "DM Sans" },
            { value: "system-ui, -apple-system, sans-serif", label: "System UI" },
          ],
        },
        {
          id: "borderRadius",
          type: "select",
          label: "Corner style",
          default: "soft",
          options: [
            { value: "sharp", label: "Sharp (4px)" },
            { value: "soft", label: "Soft (12px)" },
            { value: "pill", label: "Rounded (24px)" },
          ],
        },
        {
          id: "containerWidth",
          type: "select",
          label: "Content max width",
          default: "1200px",
          options: [
            { value: "1080px", label: "Compact (1080px)" },
            { value: "1200px", label: "Standard (1200px)" },
            { value: "1320px", label: "Wide (1320px)" },
          ],
        },
        {
          id: "sectionSpacing",
          type: "select",
          label: "Section vertical spacing",
          default: "normal",
          options: PADDING_Y_OPTIONS,
        },
      ],
    },
    ...buildStorefrontSurfaceSettingsGroups(),
  ],
  os2Sections: OS2_SECTIONS,
  defaultHeaderGroup: DEFAULT_HEADER_GROUP,
  defaultFooterGroup: DEFAULT_FOOTER_GROUP,
  defaultPageTemplates: {
    home: DEFAULT_HOME_TEMPLATE,
    about: DEFAULT_ABOUT_TEMPLATE,
    "categories-index": DEFAULT_CATEGORIES_INDEX_TEMPLATE,
    "category-detail": DEFAULT_CATEGORY_DETAIL_TEMPLATE,
    "product-detail": DEFAULT_PRODUCT_DETAIL_TEMPLATE,
  },
  defaultCustomPageTemplate: DEFAULT_CUSTOM_PAGE_TEMPLATE,

  // Metadata & legacy builder compatibility fields
  defaultSections: {
    home: [...DEFAULT_HOME_SECTION_IDS],
  },
  defaultLayout: {
    content: {},
    sectionProps: {},
    pageSections: { home: [...DEFAULT_HOME_SECTION_IDS] },
  },
  homeSections: [
    {
      id: "hero-1",
      label: "Hero Banner",
      description: "Full-width headline hero with background media and CTAs",
      isRemovable: true,
    },
    {
      id: "items-group",
      label: "Item Groups Bento",
      description: "All, Featured, and Recent spotlight cards",
      isRemovable: true,
    },
    {
      id: "featured-1",
      label: "Featured & Hot Deals",
      description: "Curated product grid with category filter and hot deals",
      isRemovable: true,
    },
    {
      id: "categories-1",
      label: "Categories & Recent",
      description: "Horizontal category rail plus recently added products",
      isRemovable: true,
    },
  ],
  sectionSchemas: LEGACY_SECTION_SCHEMAS,
  pageStaticSections: PAGE_STATIC_SECTIONS,
  getPageSectionIds(pageId, pageSections) {
    if (pageId === "home") {
      const saved = pageSections.home;
      return Array.isArray(saved) && saved.length > 0
        ? saved
        : DEFAULT_HOME_SECTION_IDS;
    }
    return PAGE_STATIC_SECTIONS[pageId] ?? [];
  },
  getMediaSectionIds(pageId, pageSections) {
    const active =
      pageId === "home"
        ? Array.isArray(pageSections.home) && pageSections.home.length > 0
          ? pageSections.home
          : DEFAULT_HOME_SECTION_IDS
        : PAGE_STATIC_SECTIONS[pageId] ?? [];
    const expanded: string[] = [];

    for (const id of active) {
      const schema = LEGACY_SECTION_SCHEMAS[id];
      if (schema?.subSections?.length) {
        for (const sub of schema.subSections) {
          expanded.push(sub.id);
        }
      } else {
        expanded.push(id);
      }
    }

    return expanded.filter((id) =>
      LEGACY_SECTION_SCHEMAS[id]?.controls.some(
        (c) => c.type === "backgroundMedia",
      ),
    );
  },
};
