import { buildOverlayOS2Settings } from "@/src/storefront-core/overlay-config";
import { buildSocialLinkOS2Settings } from "@/src/storefront-core/os2/social-links-config";
import { buildStorefrontSurfaceSettingsGroups } from "@/src/templates/storefront-surface-settings";
import type {
  OS2PageTemplateJson,
  OS2SectionGroupJson,
  OS2SectionSchema,
} from "@/src/templates/os2.types";
import type { TemplateManifestV2 } from "@/src/templates/template.types";

const CARD_OPTION_SETTINGS: OS2SectionSchema["settings"] = [
  {
    id: "showQuickAdd",
    type: "checkbox",
    label: "Show quick add button",
    default: true,
  },
  {
    id: "showDiscount",
    type: "checkbox",
    label: "Show discount badge & strikethrough",
    default: true,
  },
  {
    id: "cardImageAspect",
    type: "select",
    label: "Card image ratio",
    default: "portrait",
    options: [
      { value: "portrait", label: "Portrait (4:5)" },
      { value: "square", label: "Square (1:1)" },
      { value: "landscape", label: "Landscape (4:3)" },
    ],
  },
  {
    id: "cardAddLabel",
    type: "text",
    label: "Add button label",
    default: "Add",
  },
  {
    id: "cardSelectLabel",
    type: "text",
    label: "Select options label",
    default: "Select",
  },
  {
    id: "cardSoldOutLabel",
    type: "text",
    label: "Sold out label",
    default: "Sold out",
  },
];

const PADDING_Y_SETTING: OS2SectionSchema["settings"][number] = {
  id: "paddingY",
  type: "select",
  label: "Vertical spacing",
  default: "normal",
  options: [
    { value: "compact", label: "Compact" },
    { value: "normal", label: "Standard" },
    { value: "spacious", label: "Spacious" },
  ],
};

const COLOR_SCHEME_SETTING: OS2SectionSchema["settings"][number] = {
  id: "colorScheme",
  type: "color_scheme",
  label: "Color surface",
  default: "scheme-1",
  options: [
    { value: "scheme-1", label: "Canvas Default" },
    { value: "scheme-2", label: "Warm Stone" },
    { value: "scheme-3", label: "Deep Ink" },
  ],
};

const OS2_SECTIONS = {
  "announcement-bar": {
    type: "announcement-bar",
    name: "Announcement Bar",
    category: "Layout",
    description: "Compact store-wide announcement strip above the header.",
    limit: 2,
    enabledOn: { groups: ["header"] },
    settings: [
      {
        id: "text",
        type: "text",
        label: "Announcement copy",
        default: "Complimentary delivery on curated orders this week",
      },
      {
        id: "text2",
        type: "text",
        label: "Message 2 (optional rotation)",
        placeholder: "Second announcement message",
        default: "",
      },
      {
        id: "text3",
        type: "text",
        label: "Message 3 (optional rotation)",
        placeholder: "Third announcement message",
        default: "",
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
        label: "Bar thickness",
        default: "normal",
        options: [
          { value: "compact", label: "Compact" },
          { value: "normal", label: "Standard" },
          { value: "spacious", label: "Tall" },
        ],
      },
      {
        id: "linkHref",
        type: "url",
        label: "Link destination",
        placeholder: "/categories",
        default: "/categories",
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
    name: "Header Navigation",
    category: "Layout",
    description:
      "Sticky store header with logo, brand label, navigation links, action button, and cart icon.",
    limit: 1,
    enabledOn: { groups: ["header"] },
    settings: [
      {
        id: "sticky",
        type: "checkbox",
        label: "Sticky header on scroll",
        default: true,
      },
      {
        id: "showLogo",
        type: "checkbox",
        label: "Show store logo image",
        default: true,
      },
      {
        id: "logoUrl",
        type: "image_picker",
        label: "Custom logo image",
        placeholder: "Leave blank to use your store logo",
        default: "",
      },
      {
        id: "logoHeight",
        type: "range",
        label: "Logo height (px)",
        min: 20,
        max: 56,
        step: 2,
        default: 32,
      },
      {
        id: "borderWidth",
        type: "select",
        label: "Bottom border thickness",
        default: "1px",
        options: [
          { value: "0px", label: "None" },
          { value: "1px", label: "Thin (1px)" },
          { value: "2px", label: "Bold (2px)" },
        ],
      },
      {
        id: "showSearch",
        type: "checkbox",
        label: "Show search button",
        default: true,
      },
      {
        id: "searchPlaceholder",
        type: "text",
        label: "Search placeholder",
        default: "Search products...",
      },
      {
        id: "showBrandText",
        type: "checkbox",
        label: "Show brand name",
        default: false,
      },
      {
        id: "brandText",
        type: "text",
        label: "Brand name override",
        placeholder: "Leave blank to use store name",
        default: "",
      },
      {
        id: "navAlignment",
        type: "select",
        label: "Links alignment",
        default: "center",
        options: [
          { value: "left", label: "Left" },
          { value: "center", label: "Center" },
          { value: "right", label: "Right" },
        ],
      },
      {
        id: "backgroundColor",
        type: "color",
        label: "Navbar background",
        default: "",
      },
      {
        id: "textColor",
        type: "color",
        label: "Text & icon color",
        default: "",
      },
      {
        id: "borderColor",
        type: "color",
        label: "Border color",
        default: "",
      },
      {
        id: "showCartButton",
        type: "checkbox",
        label: "Show cart button",
        default: true,
      },
      {
        id: "cartIcon",
        type: "icon_picker",
        label: "Cart button icon",
        default: "shopping-cart",
      },
      {
        id: "cartButtonRadius",
        type: "select",
        label: "Cart button roundness",
        default: "",
        options: [
          { value: "", label: "Theme Default" },
          { value: "0px", label: "Square (0px)" },
          { value: "6px", label: "Sharp (6px)" },
          { value: "12px", label: "Soft (12px)" },
          { value: "9999px", label: "Pill" },
        ],
      },
      {
        id: "cartButtonBgColor",
        type: "color",
        label: "Cart button background",
        default: "",
      },
      {
        id: "cartButtonTextColor",
        type: "color",
        label: "Cart button text color",
        default: "",
      },
      {
        id: "showCta",
        type: "checkbox",
        label: "Show action button",
        default: true,
      },
      {
        id: "ctaLabel",
        type: "text",
        label: "Action button label",
        placeholder: "Optional header CTA",
        default: "",
      },
      {
        id: "ctaHref",
        type: "url",
        label: "Action button link",
        default: "/categories",
      },
      {
        id: "ctaIcon",
        type: "icon_picker",
        label: "Action button icon",
        default: "none",
      },
    ],
    editableNodes: [
      { id: "$section-brand", label: "Brand Name", kind: "heading" },
      { id: "$section-cta", label: "Action Button", kind: "button" },
    ],
    presets: [{ name: "Header Navigation" }],
  },

  "hero-banner": {
    type: "hero-banner",
    name: "Hero Banner",
    category: "Hero",
    description: "Editorial hero banner with composable blocks and media backdrop.",
    maxBlocks: 6,
    settings: [
      {
        id: "backgroundImage",
        type: "image_picker",
        label: "Background image",
        placeholder: "https://images.unsplash.com/...",
        default: "",
      },
      ...buildOverlayOS2Settings({
        defaultStyle: "solid",
        defaultOpacity: 35,
        defaultColor: "#000000",
        label: "Hero Overlay",
      }),
      {
        id: "alignment",
        type: "select",
        label: "Content alignment",
        default: "left",
        options: [
          { value: "left", label: "Left aligned" },
          { value: "center", label: "Centered" },
        ],
      },
      {
        id: "height",
        type: "select",
        label: "Banner height",
        default: "medium",
        options: [
          { value: "compact", label: "Compact" },
          { value: "medium", label: "Balanced" },
          { value: "tall", label: "Editorial Tall" },
        ],
      },
      {
        id: "fullWidth",
        type: "checkbox",
        label: "Full-bleed banner width",
        default: false,
      },
      {
        id: "showBorder",
        type: "checkbox",
        label: "Show banner border",
        default: true,
      },
      {
        id: "textColor",
        type: "color",
        label: "Custom text color",
        default: "",
      },
      PADDING_Y_SETTING,
      {
        id: "colorScheme",
        type: "color_scheme",
        label: "Color surface",
        default: "scheme-1",
        options: [
          { value: "scheme-1", label: "Canvas Default" },
          { value: "scheme-2", label: "Warm Stone" },
          { value: "scheme-3", label: "Deep Ink" },
        ],
      },
    ],
    blocks: [
      {
        type: "eyebrow",
        name: "Eyebrow Label",
        limit: 1,
        settings: [
          {
            id: "text",
            type: "text",
            label: "Label",
            default: "New Collection",
          },
        ],
      },
      {
        type: "heading",
        name: "Display Heading",
        limit: 1,
        settings: [
          {
            id: "text",
            type: "text",
            label: "Heading",
            default: "Designed for {{ store.name }}",
          },
        ],
      },
      {
        type: "text",
        name: "Supporting Copy",
        limit: 1,
        settings: [
          {
            id: "text",
            type: "textarea",
            label: "Description",
            default:
              "Explore curated products crafted with care and delivered directly to your door.",
          },
        ],
      },
      {
        type: "buttons",
        name: "Action Buttons",
        limit: 1,
        settings: [
          {
            id: "primaryLabel",
            type: "text",
            label: "Primary button label",
            default: "Shop Collection",
          },
          {
            id: "primaryHref",
            type: "url",
            label: "Primary button link",
            default: "/categories",
          },
          {
            id: "secondaryLabel",
            type: "text",
            label: "Secondary button label",
            default: "Our Story",
          },
          {
            id: "secondaryHref",
            type: "url",
            label: "Secondary button link",
            default: "/about",
          },
        ],
      },
    ],
    presets: [
      {
        name: "Hero Banner",
        blocks: [
          { type: "eyebrow", settings: { text: "Curated Storefront" } },
          {
            type: "heading",
            settings: { text: "Elevated essentials from {{ store.name }}" },
          },
          {
            type: "text",
            settings: {
              text: "Discover small-batch staples and everyday objects built to last.",
            },
          },
          {
            type: "buttons",
            settings: {
              primaryLabel: "Shop Catalog",
              primaryHref: "/categories",
              secondaryLabel: "About Us",
              secondaryHref: "/about",
            },
          },
        ],
      },
    ],
    legacyControls: [
      {
        type: "overlay",
        label: "Hero Overlay",
        allowOpacity: true,
        defaultStyle: "solid",
        defaultOpacity: 35,
      },
    ],
  },

  "featured-collection": {
    type: "featured-collection",
    name: "Featured Collection",
    category: "Merchandising",
    description: "Product grid bound to any store collection or category.",
    settings: [
      {
        id: "heading",
        type: "text",
        label: "Section heading",
        default: "Featured Collection",
      },
      {
        id: "subtitle",
        type: "text",
        label: "Subtitle",
        default: "Hand-picked favorites from our live catalog",
      },
      {
        id: "collectionSource",
        type: "collection_source",
        label: "Product source",
        default: "all",
      },
      {
        id: "columns",
        type: "select",
        label: "Desktop columns",
        default: "4",
        options: [
          { value: "2", label: "2 Columns" },
          { value: "3", label: "3 Columns" },
          { value: "4", label: "4 Columns" },
        ],
      },
      {
        id: "limit",
        type: "range",
        label: "Maximum products",
        min: 2,
        max: 12,
        step: 2,
        default: 8,
      },
      {
        id: "showViewAll",
        type: "checkbox",
        label: "Show 'View all' link",
        default: true,
      },
      {
        id: "viewAllLabel",
        type: "text",
        label: "View all label",
        default: "View all",
      },
      {
        id: "viewAllHref",
        type: "url",
        label: "View all destination",
        default: "/categories",
      },
      {
        id: "emptyTitle",
        type: "text",
        label: "Empty state heading",
        default: "New arrivals coming soon",
      },
      {
        id: "emptyBody",
        type: "text",
        label: "Empty state description",
        default: "Browse all categories or check back soon for new additions.",
      },
      {
        id: "backgroundColor",
        type: "color",
        label: "Background color",
        default: "",
      },
      COLOR_SCHEME_SETTING,
      PADDING_Y_SETTING,
      ...CARD_OPTION_SETTINGS,
    ],
    editableNodes: [
      { id: "$section-heading", label: "Section Heading", kind: "heading" },
      { id: "$section-subtitle", label: "Subtitle", kind: "text" },
      { id: "$section-cta", label: "View All Link", kind: "button" },
    ],
    presets: [{ name: "Featured Collection" }],
  },

  "category-grid": {
    type: "category-grid",
    name: "Category Showcase",
    category: "Merchandising",
    description: "Visual grid of store product categories.",
    settings: [
      {
        id: "heading",
        type: "text",
        label: "Section heading",
        default: "Shop by Category",
      },
      {
        id: "subtitle",
        type: "text",
        label: "Subtitle",
        default: "",
      },
      {
        id: "cardAspect",
        type: "select",
        label: "Card aspect ratio",
        default: "landscape",
        options: [
          { value: "landscape", label: "Landscape (16:10)" },
          { value: "wide", label: "Wide (4:3)" },
          { value: "square", label: "Square (1:1)" },
          { value: "portrait", label: "Portrait (4:5)" },
        ],
      },
      {
        id: "showCardArrow",
        type: "checkbox",
        label: "Show arrow indicator",
        default: true,
      },
      {
        id: "backgroundColor",
        type: "color",
        label: "Background color",
        default: "",
      },
      COLOR_SCHEME_SETTING,
      PADDING_Y_SETTING,
      {
        id: "columns",
        type: "select",
        label: "Desktop columns",
        default: "3",
        options: [
          { value: "2", label: "2 Columns" },
          { value: "3", label: "3 Columns" },
          { value: "4", label: "4 Columns" },
        ],
      },
      {
        id: "limit",
        type: "range",
        label: "Maximum categories",
        min: 2,
        max: 12,
        step: 1,
        default: 6,
      },
      ...buildOverlayOS2Settings({
        defaultStyle: "gradient",
        defaultOpacity: 65,
        defaultDirection: "to-t",
        defaultColor: "#000000",
        defaultHoverEffect: "lighten",
        label: "Card Overlay",
      }),
    ],
    legacyControls: [
      {
        type: "overlay",
        label: "Card Overlay",
        allowOpacity: true,
        defaultStyle: "gradient",
        defaultOpacity: 65,
        defaultHoverEffect: "lighten",
        showHoverEffect: true,
      },
    ],
    editableNodes: [
      { id: "$section-heading", label: "Section Heading", kind: "heading" },
    ],
    presets: [{ name: "Category Showcase" }],
  },

  "image-with-text": {
    type: "image-with-text",
    name: "Image with Text",
    category: "Story",
    description: "Asymmetric editorial media and narrative callout.",
    settings: [
      {
        id: "imageUrl",
        type: "image_picker",
        label: "Feature image",
        default:
          "https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1200&q=80",
      },
      {
        id: "imagePosition",
        type: "select",
        label: "Image placement",
        default: "left",
        options: [
          { value: "left", label: "Image on left" },
          { value: "right", label: "Image on right" },
        ],
      },
      {
        id: "imageAspect",
        type: "select",
        label: "Image aspect ratio",
        default: "4/3",
        options: [
          { value: "4/3", label: "Landscape (4:3)" },
          { value: "square", label: "Square (1:1)" },
          { value: "portrait", label: "Portrait (4:5)" },
        ],
      },
      {
        id: "showCta",
        type: "checkbox",
        label: "Show action button",
        default: true,
      },
      {
        id: "backgroundColor",
        type: "color",
        label: "Section background",
        default: "",
      },
      COLOR_SCHEME_SETTING,
      PADDING_Y_SETTING,
      {
        id: "eyebrow",
        type: "text",
        label: "Eyebrow",
        default: "Craftsmanship",
      },
      {
        id: "heading",
        type: "text",
        label: "Heading",
        default: "Thoughtfully sourced for everyday rituals",
      },
      {
        id: "body",
        type: "textarea",
        label: "Body copy",
        default:
          "Every piece in our collection is vetted for materials, comfort, and longevity.",
      },
      {
        id: "ctaLabel",
        type: "text",
        label: "Button label",
        default: "Read our story",
      },
      {
        id: "ctaHref",
        type: "url",
        label: "Button link",
        default: "/about",
      },
    ],
    editableNodes: [
      { id: "$section-eyebrow", label: "Eyebrow", kind: "text" },
      { id: "$section-heading", label: "Heading", kind: "heading" },
      { id: "$section-body", label: "Body Copy", kind: "text" },
      { id: "$section-cta", label: "Action Button", kind: "button" },
    ],
    presets: [{ name: "Image with Text" }],
  },

  "rich-text": {
    type: "rich-text",
    name: "Editorial Statement",
    category: "Story",
    description: "Focused typography section for brand ethos or policies.",
    settings: [
      {
        id: "alignment",
        type: "select",
        label: "Alignment",
        default: "center",
        options: [
          { value: "left", label: "Left" },
          { value: "center", label: "Centered" },
          { value: "right", label: "Right" },
        ],
      },
      {
        id: "showCta",
        type: "checkbox",
        label: "Show action button",
        default: true,
      },
      {
        id: "backgroundColor",
        type: "color",
        label: "Background color",
        default: "",
      },
      COLOR_SCHEME_SETTING,
      PADDING_Y_SETTING,
      {
        id: "heading",
        type: "text",
        label: "Heading",
        default: "Why shoppers trust {{ store.name }}",
      },
      {
        id: "body",
        type: "richtext",
        label: "Statement copy",
        default:
          "Direct checkout, transparent pricing, and dedicated customer support on every order.",
      },
      {
        id: "ctaLabel",
        type: "text",
        label: "Optional CTA label",
        default: "",
      },
      {
        id: "ctaHref",
        type: "url",
        label: "Optional CTA link",
        default: "/categories",
      },
    ],
    editableNodes: [
      { id: "$section-heading", label: "Heading", kind: "heading" },
      { id: "$section-body", label: "Body Copy", kind: "text" },
      { id: "$section-cta", label: "Action Button", kind: "button" },
    ],
    presets: [{ name: "Editorial Statement" }],
  },

  "faq-accordion": {
    type: "faq-accordion",
    name: "FAQ Accordion",
    category: "Trust",
    description: "Expandable frequently asked questions using stacked blocks.",
    maxBlocks: 12,
    settings: [
      {
        id: "heading",
        type: "text",
        label: "Heading",
        default: "Frequently Asked Questions",
      },
      {
        id: "subtitle",
        type: "text",
        label: "Subtitle",
        default: "Quick answers on delivery, sizing, and returns",
      },
      {
        id: "defaultOpenFirst",
        type: "checkbox",
        label: "Open first question by default",
        default: true,
      },
      {
        id: "backgroundColor",
        type: "color",
        label: "Background color",
        default: "",
      },
      COLOR_SCHEME_SETTING,
      PADDING_Y_SETTING,
    ],
    editableNodes: [
      { id: "$section-heading", label: "Section Heading", kind: "heading" },
      { id: "$section-subtitle", label: "Subtitle", kind: "text" },
    ],
    blocks: [
      {
        type: "question",
        name: "Question Item",
        settings: [
          {
            id: "question",
            type: "text",
            label: "Question",
            default: "How quickly do you dispatch orders?",
          },
          {
            id: "answer",
            type: "textarea",
            label: "Answer",
            default:
              "Orders confirmed before 2 PM are dispatched the same business day with live tracking updates.",
          },
        ],
      },
    ],
    presets: [
      {
        name: "FAQ Accordion",
        blocks: [
          {
            type: "question",
            settings: {
              question: "How fast is delivery?",
              answer:
                "Standard orders arrive within 1–3 business days depending on your selected delivery area at checkout.",
            },
          },
          {
            type: "question",
            settings: {
              question: "Can I choose variants or custom options?",
              answer:
                "Yes — select your preferred option on the product page before adding items to your cart.",
            },
          },
        ],
      },
    ],
  },

  "trust-strip": {
    type: "trust-strip",
    name: "Value Pillars",
    category: "Trust",
    description: "Multi-column trust highlights above the footer.",
    maxBlocks: 4,
    enabledOn: { templates: ["*"], groups: ["footer"] },
    settings: [
      {
        id: "heading",
        type: "text",
        label: "Optional section heading",
        default: "",
      },
      {
        id: "columns",
        type: "select",
        label: "Desktop columns",
        default: "3",
        options: [
          { value: "2", label: "2 Columns" },
          { value: "3", label: "3 Columns" },
          { value: "4", label: "4 Columns" },
        ],
      },
      {
        id: "backgroundColor",
        type: "color",
        label: "Background color",
        default: "",
      },
      COLOR_SCHEME_SETTING,
      PADDING_Y_SETTING,
    ],
    editableNodes: [
      { id: "$section-heading", label: "Section Heading", kind: "heading" },
    ],
    blocks: [
      {
        type: "pillar",
        name: "Value Pillar",
        settings: [
          {
            id: "icon",
            type: "icon_picker",
            label: "Icon",
            default: "none",
          },
          {
            id: "title",
            type: "text",
            label: "Title",
            default: "Verified Checkout",
          },
          {
            id: "caption",
            type: "text",
            label: "Caption",
            default: "Fast, protected payments on every order",
          },
        ],
      },
    ],
    presets: [
      {
        name: "Value Pillars",
        blocks: [
          {
            type: "pillar",
            settings: {
              title: "Curated Quality",
              caption: "Carefully inspected before dispatch",
            },
          },
          {
            type: "pillar",
            settings: {
              title: "Direct Delivery",
              caption: "Transparent local & nationwide shipping rates",
            },
          },
          {
            type: "pillar",
            settings: {
              title: "Responsive Support",
              caption: "Order updates and quick assistance",
            },
          },
        ],
      },
    ],
  },

  "footer-columns": {
    type: "footer-columns",
    name: "Store Footer",
    category: "Layout",
    description: "Brand summary, navigation links, and store contact details.",
    limit: 1,
    enabledOn: { groups: ["footer"] },
    settings: [
      {
        id: "showLogo",
        type: "checkbox",
        label: "Show footer logo",
        default: false,
      },
      {
        id: "logoUrl",
        type: "image_picker",
        label: "Custom footer logo",
        default: "",
      },
      {
        id: "tagline",
        type: "textarea",
        label: "Brand tagline override",
        default: "",
      },
      {
        id: "navHeading",
        type: "text",
        label: "Navigation heading",
        default: "Explore",
      },
      {
        id: "showContact",
        type: "checkbox",
        label: "Show email, phone & address",
        default: true,
      },
      {
        id: "contactHeading",
        type: "text",
        label: "Contact heading",
        default: "Contact",
      },
      {
        id: "emailOverride",
        type: "text",
        label: "Contact email override",
        placeholder: "Leave blank to use Store Settings email",
        default: "",
      },
      {
        id: "phoneOverride",
        type: "text",
        label: "Contact phone override",
        placeholder: "Leave blank to use Store Settings phone",
        default: "",
      },
      {
        id: "addressOverride",
        type: "text",
        label: "Store address override",
        placeholder: "Leave blank to use Store Settings address",
        default: "",
      },
      {
        id: "copyrightText",
        type: "text",
        label: "Copyright text override",
        placeholder: "© 2026 Store Name. All rights reserved.",
        default: "",
      },
      {
        id: "showPoweredBy",
        type: "checkbox",
        label: "Show Powered by badge",
        default: true,
      },
      {
        id: "poweredByText",
        type: "text",
        label: "Powered by text",
        default: "Powered by Riff",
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
      {
        id: "borderColor",
        type: "color",
        label: "Border color",
        default: "",
      },
      COLOR_SCHEME_SETTING,
      PADDING_Y_SETTING,
      ...buildSocialLinkOS2Settings(),
    ],
    editableNodes: [
      { id: "$section-brand", label: "Brand Name", kind: "heading" },
      { id: "$section-tagline", label: "Brand Tagline", kind: "text" },
      { id: "$section-nav-heading", label: "Navigation Heading", kind: "text" },
      { id: "$section-contact-heading", label: "Contact Heading", kind: "text" },
      { id: "$section-copyright", label: "Copyright Line", kind: "text" },
    ],
    presets: [{ name: "Store Footer" }],
  },

  "main-product": {
    type: "main-product",
    name: "Main Product",
    category: "Page Core",
    description: "Primary product gallery and composable purchase blocks.",
    limit: 1,
    enabledOn: { templates: ["product-detail"] },
    maxBlocks: 8,
    settings: [
      {
        id: "galleryAspect",
        type: "select",
        label: "Image aspect ratio",
        default: "square",
        options: [
          { value: "square", label: "Square (1:1)" },
          { value: "portrait", label: "Portrait (4:5)" },
        ],
      },
      {
        id: "showRecommended",
        type: "checkbox",
        label: "Show related products below",
        default: true,
      },
      {
        id: "recommendedHeading",
        type: "text",
        label: "Recommended heading",
        default: "You may also like",
      },
      {
        id: "recommendedColumns",
        type: "select",
        label: "Recommended columns",
        default: "4",
        options: [
          { value: "2", label: "2 Columns" },
          { value: "3", label: "3 Columns" },
          { value: "4", label: "4 Columns" },
        ],
      },
      {
        id: "recommendedLimit",
        type: "range",
        label: "Recommended product limit",
        min: 2,
        max: 8,
        step: 1,
        default: 4,
      },
      {
        id: "showBreadcrumb",
        type: "checkbox",
        label: "Show breadcrumb navigation",
        default: false,
      },
      {
        id: "showCategoryLabel",
        type: "checkbox",
        label: "Show category label above title",
        default: true,
      },
      {
        id: "backgroundColor",
        type: "color",
        label: "Background color",
        default: "",
      },
      PADDING_Y_SETTING,
    ],
    editableNodes: [
      { id: "$section-recommended-heading", label: "Recommended Heading", kind: "heading" },
    ],
    blocks: [
      {
        type: "title",
        name: "Product Title",
        limit: 1,
        settings: [],
      },
      {
        type: "price",
        name: "Price & Discount Badge",
        limit: 1,
        settings: [],
      },
      {
        type: "variant_picker",
        name: "Variant Selector",
        limit: 1,
        settings: [
          {
            id: "label",
            type: "text",
            label: "Selector label",
            default: "Select option",
          },
        ],
      },
      {
        type: "buy_buttons",
        name: "Add to Cart & Quantity",
        limit: 1,
        settings: [
          {
            id: "ctaLabel",
            type: "text",
            label: "Add button text",
            default: "Add to Cart",
          },
          {
            id: "addedLabel",
            type: "text",
            label: "Added confirmation text",
            default: "Added to Bag",
          },
          {
            id: "soldOutLabel",
            type: "text",
            label: "Sold out button text",
            default: "Sold Out",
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
            label: "Buy Now button text",
            default: "Buy Now",
          },
          {
            id: "showQuantity",
            type: "checkbox",
            label: "Show quantity selector",
            default: true,
          },
        ],
      },
      {
        type: "description",
        name: "Product Description",
        limit: 1,
        settings: [],
      },
      {
        type: "share",
        name: "Share & WhatsApp Link",
        limit: 1,
        settings: [
          {
            id: "label",
            type: "text",
            label: "Copy link label",
            default: "Share product link",
          },
          {
            id: "copiedLabel",
            type: "text",
            label: "Copied confirmation label",
            default: "Link copied",
          },
          {
            id: "showWhatsApp",
            type: "checkbox",
            label: "Show WhatsApp share link",
            default: true,
          },
          {
            id: "whatsappLabel",
            type: "text",
            label: "WhatsApp share label",
            default: "Share on WhatsApp",
          },
        ],
      },
    ],
    presets: [
      {
        name: "Main Product",
        blocks: [
          { type: "title" },
          { type: "price" },
          { type: "variant_picker", settings: { label: "Select option" } },
          { type: "buy_buttons", settings: { ctaLabel: "Add to Cart" } },
          { type: "description" },
          { type: "share" },
        ],
      },
    ],
  },

  "main-category": {
    type: "main-category",
    name: "Category Header & Grid",
    category: "Page Core",
    description: "Category banner and filtered live collection grid.",
    limit: 1,
    enabledOn: { templates: ["category-detail"] },
    settings: [
      {
        id: "columns",
        type: "select",
        label: "Desktop columns",
        default: "4",
        options: [
          { value: "2", label: "2 Columns" },
          { value: "3", label: "3 Columns" },
          { value: "4", label: "4 Columns" },
        ],
      },
      {
        id: "showItemCount",
        type: "checkbox",
        label: "Show product count",
        default: true,
      },
      {
        id: "showDescription",
        type: "checkbox",
        label: "Show category description",
        default: true,
      },
      {
        id: "showBreadcrumb",
        type: "checkbox",
        label: "Show breadcrumb navigation",
        default: true,
      },
      {
        id: "showCoverBanner",
        type: "checkbox",
        label: "Show category cover banner",
        default: false,
      },
      {
        id: "fallbackBannerImage",
        type: "image_picker",
        label: "Fallback banner image",
        default: "",
      },
      {
        id: "showSearchBar",
        type: "checkbox",
        label: "Show search input",
        default: false,
      },
      {
        id: "searchPlaceholder",
        type: "text",
        label: "Search placeholder",
        default: "Filter products in this category...",
      },
      {
        id: "emptyTitle",
        type: "text",
        label: "Empty state heading",
        default: "No products in this category yet",
      },
      {
        id: "emptyBody",
        type: "text",
        label: "Empty state message",
        default: "Check back soon for new items in this category.",
      },
      {
        id: "backgroundColor",
        type: "color",
        label: "Background color",
        default: "",
      },
      PADDING_Y_SETTING,
      ...CARD_OPTION_SETTINGS,
    ],
    editableNodes: [
      { id: "$section-title", label: "Category Title", kind: "heading", readOnly: true },
      { id: "$section-description", label: "Category Description", kind: "text" },
    ],
    presets: [{ name: "Category Header & Grid" }],
  },

  "main-categories-index": {
    type: "main-categories-index",
    name: "Catalog Browser",
    category: "Page Core",
    description: "Searchable full catalog with category filter chips.",
    limit: 1,
    enabledOn: { templates: ["categories-index"] },
    settings: [
      {
        id: "heading",
        type: "text",
        label: "Page heading",
        default: "Browse Catalog",
      },
      {
        id: "subtitle",
        type: "text",
        label: "Page subtitle",
        default: "Filter by category or search products across our store",
      },
      {
        id: "columns",
        type: "select",
        label: "Desktop columns",
        default: "4",
        options: [
          { value: "2", label: "2 Columns" },
          { value: "3", label: "3 Columns" },
          { value: "4", label: "4 Columns" },
        ],
      },
      {
        id: "showSearchBar",
        type: "checkbox",
        label: "Show search bar",
        default: true,
      },
      {
        id: "searchPlaceholder",
        type: "text",
        label: "Search placeholder",
        default: "Search catalog...",
      },
      {
        id: "showCategoryFilters",
        type: "checkbox",
        label: "Show category filter chips",
        default: true,
      },
      {
        id: "allFilterLabel",
        type: "text",
        label: "'All' filter chip label",
        default: "All",
      },
      {
        id: "itemsPerPage",
        type: "range",
        label: "Items per page (0 = all)",
        min: 0,
        max: 48,
        step: 4,
        default: 0,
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
        default: "This store hasn't published products yet. Check back soon.",
      },
      {
        id: "emptyFilterText",
        type: "text",
        label: "No matches message",
        default: "No matching products found.",
      },
      {
        id: "clearFiltersLabel",
        type: "text",
        label: "Clear filters button label",
        default: "Clear filters",
      },
      {
        id: "backgroundColor",
        type: "color",
        label: "Background color",
        default: "",
      },
      PADDING_Y_SETTING,
      ...CARD_OPTION_SETTINGS,
    ],
    editableNodes: [
      { id: "$section-heading", label: "Page Heading", kind: "heading" },
      { id: "$section-subtitle", label: "Page Subtitle", kind: "text" },
    ],
    presets: [{ name: "Catalog Browser" }],
  },

  "main-about": {
    type: "main-about",
    name: "Brand Story",
    category: "Page Core",
    description: "Store narrative and contact card rendered on the About page.",
    limit: 1,
    enabledOn: { templates: ["about"] },
    settings: [
      {
        id: "heading",
        type: "text",
        label: "Page heading",
        default: "About {{ store.name }}",
      },
      {
        id: "story",
        type: "textarea",
        label: "Brand story",
        default: "",
      },
      {
        id: "coverImage",
        type: "image_picker",
        label: "Editorial cover image",
        default:
          "https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1400&q=80",
      },
      {
        id: "showCoverImage",
        type: "checkbox",
        label: "Show cover image",
        default: true,
      },
      {
        id: "coverAspect",
        type: "select",
        label: "Cover aspect ratio",
        default: "21/9",
        options: [
          { value: "21/9", label: "Ultra-wide (21:9)" },
          { value: "16/9", label: "Widescreen (16:9)" },
          { value: "4/3", label: "Classic (4:3)" },
        ],
      },
      {
        id: "eyebrow",
        type: "text",
        label: "Eyebrow label",
        default: "",
      },
      {
        id: "alignment",
        type: "select",
        label: "Text alignment",
        default: "left",
        options: [
          { value: "left", label: "Left" },
          { value: "center", label: "Centered" },
        ],
      },
      {
        id: "ctaLabel",
        type: "text",
        label: "Optional button label",
        default: "",
      },
      {
        id: "ctaHref",
        type: "url",
        label: "Optional button link",
        default: "/categories",
      },
      {
        id: "showContactCard",
        type: "checkbox",
        label: "Show store contact card",
        default: true,
      },
      {
        id: "contactCardHeading",
        type: "text",
        label: "Contact card heading",
        default: "Get in touch",
      },
      {
        id: "backgroundColor",
        type: "color",
        label: "Background color",
        default: "",
      },
      COLOR_SCHEME_SETTING,
      PADDING_Y_SETTING,
    ],
    editableNodes: [
      { id: "$section-eyebrow", label: "Eyebrow Label", kind: "text" },
      { id: "$section-heading", label: "Page Heading", kind: "heading" },
      { id: "$section-story", label: "Brand Story", kind: "text" },
      { id: "$section-cta", label: "Action Button", kind: "button" },
      { id: "$section-contact-heading", label: "Contact Heading", kind: "heading" },
    ],
    presets: [{ name: "Brand Story" }],
  },
} satisfies Record<string, OS2SectionSchema>;

export type AtelierDawnSectionType = keyof typeof OS2_SECTIONS;

const DEFAULT_HEADER_GROUP: OS2SectionGroupJson = {
  sections: {
    "announcement-1": {
      type: "announcement-bar",
      settings: {
        text: "Complimentary delivery on curated orders this week",
        linkHref: "/categories",
        backgroundColor: "",
        textColor: "",
      },
    },
    "header-1": {
      type: "header-navbar",
      settings: {
        sticky: true,
        showLogo: true,
        showBrandText: false,
        brandText: "",
        navAlignment: "center",
        showCartButton: true,
        cartIcon: "shopping-cart",
        cartButtonRadius: "",
        ctaLabel: "",
        ctaHref: "/categories",
        ctaIcon: "none",
      },
    },
  },
  order: ["announcement-1", "header-1"],
};

const DEFAULT_FOOTER_GROUP: OS2SectionGroupJson = {
  sections: {
    "trust-1": {
      type: "trust-strip",
      settings: {},
      blocks: {
        "pillar-1": {
          type: "pillar",
          settings: {
            title: "Curated Quality",
            caption: "Carefully inspected before dispatch",
          },
        },
        "pillar-2": {
          type: "pillar",
          settings: {
            title: "Direct Delivery",
            caption: "Transparent rates at checkout",
          },
        },
        "pillar-3": {
          type: "pillar",
          settings: {
            title: "Dedicated Support",
            caption: "Quick assistance on every order",
          },
        },
      },
      blockOrder: ["pillar-1", "pillar-2", "pillar-3"],
    },
    "footer-1": {
      type: "footer-columns",
      settings: {
        tagline: "",
        showContact: true,
      },
    },
  },
  order: ["trust-1", "footer-1"],
};

const DEFAULT_HOME_TEMPLATE: OS2PageTemplateJson = {
  sections: {
    "hero-main": {
      type: "hero-banner",
      settings: {
        backgroundImage: "",
        overlayOpacity: 30,
        alignment: "left",
        height: "medium",
        colorScheme: "scheme-2",
      },
      blocks: {
        "hero-eyebrow": {
          type: "eyebrow",
          settings: { text: "Editorial Storefront" },
        },
        "hero-heading": {
          type: "heading",
          settings: { text: "Curated essentials from {{ store.name }}" },
        },
        "hero-text": {
          type: "text",
          settings: {
            text: "Discover thoughtful products crafted for daily living and delivered straight to your doorstep.",
          },
        },
        "hero-buttons": {
          type: "buttons",
          settings: {
            primaryLabel: "Shop Collection",
            primaryHref: "/categories",
            secondaryLabel: "Our Story",
            secondaryHref: "/about",
          },
        },
      },
      blockOrder: ["hero-eyebrow", "hero-heading", "hero-text", "hero-buttons"],
    },
    "featured-main": {
      type: "featured-collection",
      settings: {
        heading: "Featured Collection",
        subtitle: "Popular items available right now",
        collectionSource: "all",
        columns: "4",
        limit: 8,
        showViewAll: true,
        viewAllHref: "/categories",
      },
    },
    "categories-main": {
      type: "category-grid",
      settings: {
        heading: "Shop by Category",
        columns: "3",
        limit: 6,
      },
    },
    "story-main": {
      type: "image-with-text",
      settings: {
        imageUrl:
          "https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1200&q=80",
        imagePosition: "left",
        eyebrow: "About Our Craft",
        heading: "Made to elevate everyday moments",
        body: "We focus on reliable craftsmanship, transparent pricing, and seamless fulfillment from cart to doorstep.",
        ctaLabel: "Learn more",
        ctaHref: "/about",
      },
    },
  },
  order: ["hero-main", "featured-main", "categories-main", "story-main"],
};

const DEFAULT_ABOUT_TEMPLATE: OS2PageTemplateJson = {
  sections: {
    "about-core": {
      type: "main-about",
      settings: {
        heading: "About {{ store.name }}",
        story: "",
        coverImage:
          "https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1400&q=80",
      },
    },
    "about-faq": {
      type: "faq-accordion",
      settings: {
        heading: "Common Questions",
        subtitle: "Shipping, quality, and support policies",
      },
      blocks: {
        "q-1": {
          type: "question",
          settings: {
            question: "How long does delivery take?",
            answer:
              "Orders ship quickly once confirmed. You can review delivery options directly at checkout.",
          },
        },
      },
      blockOrder: ["q-1"],
    },
  },
  order: ["about-core", "about-faq"],
};

const DEFAULT_CATEGORIES_INDEX_TEMPLATE: OS2PageTemplateJson = {
  sections: {
    "catalog-core": {
      type: "main-categories-index",
      settings: {
        heading: "All Products",
        subtitle: "Explore every category and collection in our catalog",
        columns: "4",
      },
    },
  },
  order: ["catalog-core"],
};

const DEFAULT_CATEGORY_DETAIL_TEMPLATE: OS2PageTemplateJson = {
  sections: {
    "category-core": {
      type: "main-category",
      settings: {
        columns: "4",
        showItemCount: true,
      },
    },
  },
  order: ["category-core"],
};

const DEFAULT_PRODUCT_DETAIL_TEMPLATE: OS2PageTemplateJson = {
  sections: {
    "product-core": {
      type: "main-product",
      settings: {
        galleryAspect: "square",
        showRecommended: true,
      },
      blocks: {
        "p-title": { type: "title", settings: {} },
        "p-price": { type: "price", settings: {} },
        "p-variants": {
          type: "variant_picker",
          settings: { label: "Select option" },
        },
        "p-buy": {
          type: "buy_buttons",
          settings: { ctaLabel: "Add to Cart" },
        },
        "p-desc": { type: "description", settings: {} },
        "p-share": { type: "share", settings: {} },
      },
      blockOrder: [
        "p-title",
        "p-price",
        "p-variants",
        "p-buy",
        "p-desc",
        "p-share",
      ],
    },
    "product-faq": {
      type: "faq-accordion",
      settings: {
        heading: "Shipping & Care",
        subtitle: "Everything you need to know before ordering",
      },
      blocks: {
        "pq-1": {
          type: "question",
          settings: {
            question: "What happens after I place an order?",
            answer:
              "You receive an instant order status link and invoice with live fulfillment progress.",
          },
        },
      },
      blockOrder: ["pq-1"],
    },
  },
  order: ["product-core", "product-faq"],
};

const DEFAULT_CUSTOM_PAGE_TEMPLATE: OS2PageTemplateJson = {
  sections: {
    "custom-rich-text": {
      type: "rich-text",
      settings: {
        alignment: "center",
        heading: "Custom Page",
        body: "Use the Sections panel to add Hero Banners, Featured Collections, Image with Text, or FAQs anywhere on this page.",
        ctaLabel: "Browse Store",
        ctaHref: "/categories",
      },
    },
  },
  order: ["custom-rich-text"],
};

export const ATELIER_DAWN_MANIFEST: TemplateManifestV2 = {
  id: "atelier-dawn",
  name: "Atelier Dawn",
  description:
    "Shopify OS 2.0 modular theme with composable sections everywhere, reorderable blocks, style presets, and unified storefront rendering.",
  version: 1,
  engineVersion: 2,
  previewImage: "/templates/default-template.png",
  accessTier: "free",
  googleFonts: [
    "Plus Jakarta Sans:wght@500;600;700",
    "Inter:wght@400;500;600",
  ],
  brandDefaults: {
    primaryColor: "#BC5633",
    secondaryColor: "#787574",
    backgroundColor: "#FFFFFF",
    textColor: "#0F0E0D",
    headingFont: "'Plus Jakarta Sans', Inter, sans-serif",
    bodyFont: "Inter, sans-serif",
    borderRadius: "soft",
    navbarHeight: "64px",
  },
  colorSchemes: {
    "scheme-1": {
      id: "scheme-1",
      label: "Canvas Default",
      background: "#FFFFFF",
      surface: "#F2F4F5",
      text: "#0F0E0D",
      accent: "#BC5633",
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
      id: "editorial-light",
      name: "Editorial Light",
      description: "Crisp white marble canvas with Riff Orange",
      settingsData: {
        primaryColor: "#BC5633",
        secondaryColor: "#787574",
        backgroundColor: "#FFFFFF",
        textColor: "#0F0E0D",
        headingFont: "'Plus Jakarta Sans', Inter, sans-serif",
        bodyFont: "Inter, sans-serif",
        borderRadius: "soft",
      },
    },
    {
      id: "warm-stone",
      name: "Warm Stone",
      description: "Soft parchment surface paired with editorial serif titles",
      settingsData: {
        primaryColor: "#9A3412",
        secondaryColor: "#78716C",
        backgroundColor: "#FAF8F5",
        textColor: "#1C1917",
        headingFont: "'Playfair Display', serif",
        bodyFont: "Inter, sans-serif",
        borderRadius: "soft",
      },
    },
    {
      id: "obsidian-ink",
      name: "Obsidian Ink",
      description: "High-contrast dark studio palette with crisp sharp corners",
      settingsData: {
        primaryColor: "#D97706",
        secondaryColor: "#9CA3AF",
        backgroundColor: "#0F0E0D",
        textColor: "#F9FAFB",
        headingFont: "'Space Grotesk', sans-serif",
        bodyFont: "'DM Sans', Inter, sans-serif",
        borderRadius: "sharp",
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
          default: "#BC5633",
        },
        {
          id: "secondaryColor",
          type: "color",
          label: "Secondary Accent",
          default: "#787574",
        },
        {
          id: "backgroundColor",
          type: "color",
          label: "Page Background",
          default: "#FFFFFF",
        },
        {
          id: "textColor",
          type: "color",
          label: "Body Text",
          default: "#0F0E0D",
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
          default: "'Plus Jakarta Sans', Inter, sans-serif",
          options: [
            { value: "'Plus Jakarta Sans', Inter, sans-serif", label: "Plus Jakarta Sans" },
            { value: "Inter, sans-serif", label: "Inter" },
            { value: "'Playfair Display', serif", label: "Playfair Display" },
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
          label: "Section rhythm",
          default: "normal",
          options: [
            { value: "compact", label: "Compact" },
            { value: "normal", label: "Standard" },
            { value: "spacious", label: "Spacious" },
          ],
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

  // Lightweight v1 compatibility metadata fields
  defaultSections: {
    home: [...DEFAULT_HOME_TEMPLATE.order],
  },
  defaultLayout: {
    content: {},
    sectionProps: {},
    pageSections: { home: [...DEFAULT_HOME_TEMPLATE.order] },
  },
  homeSections: DEFAULT_HOME_TEMPLATE.order.map((id) => {
    const inst = DEFAULT_HOME_TEMPLATE.sections[id];
    const sectionMap: Record<string, OS2SectionSchema> = OS2_SECTIONS;
    const schema = sectionMap[inst.type];
    return {
      id,
      label: schema?.name ?? id,
      description: schema?.description ?? "",
      isRemovable: true,
    };
  }),
  sectionSchemas: {},
  pageStaticSections: {},
  getPageSectionIds(pageId, pageSections) {
    return pageSections[pageId] ?? [];
  },
  getMediaSectionIds(pageId, pageSections) {
    return pageSections[pageId] ?? [];
  },
};
