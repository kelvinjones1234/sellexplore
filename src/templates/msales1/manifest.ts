import { buildOverlayOS2Settings } from "@/src/storefront-core/overlay-config";
import { buildSocialLinkOS2Settings } from "@/src/storefront-core/os2/social-links-config";
import { buildStorefrontSurfaceSettingsGroups } from "@/src/templates/storefront-surface-settings";
import type {
  OS2PageTemplateJson,
  OS2SectionGroupJson,
  OS2SectionSchema,
} from "@/src/templates/os2.types";
import type { TemplateManifestV2 } from "@/src/templates/template.types";

const MSALES1_PADDING_Y_SETTING: OS2SectionSchema["settings"][number] = {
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

const MSALES1_COLOR_SCHEME_SETTING: OS2SectionSchema["settings"][number] = {
  id: "colorScheme",
  type: "color_scheme",
  label: "Color scheme",
  default: "scheme-1",
  options: [
    { value: "scheme-1", label: "Studio Paper" },
    { value: "scheme-2", label: "Studio Fog" },
    { value: "scheme-3", label: "Studio Onyx" },
  ],
};

const OS2_SECTIONS = {
  "announcement-bar": {
    type: "announcement-bar",
    name: "Announcement Bar",
    category: "Layout",
    description: "Compact store-wide announcement strip above the navigation bar.",
    limit: 2,
    enabledOn: { groups: ["header"] },
    settings: [
      {
        id: "text",
        type: "text",
        label: "Announcement text",
        default: "Complimentary delivery on curated orders this week",
      },
      {
        id: "text2",
        type: "text",
        label: "Second announcement (optional)",
        placeholder: "Add a second rotating message",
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
      "Transparent-to-solid studio navbar with categories dropdown, live search modal, and pill cart trigger.",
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
        id: "transparentOverHero",
        type: "checkbox",
        label: "Transparent over home hero",
        default: true,
      },
      {
        id: "showLogo",
        type: "checkbox",
        label: "Show store logo",
        default: true,
      },
      {
        id: "logoUrl",
        type: "image_picker",
        label: "Custom logo override",
        default: "",
      },
      {
        id: "logoHeight",
        type: "range",
        label: "Logo height",
        min: 20,
        max: 56,
        step: 2,
        unit: "px",
        default: 28,
      },
      {
        id: "showBrandText",
        type: "checkbox",
        label: "Show store name beside logo",
        default: false,
      },
      {
        id: "brandText",
        type: "text",
        label: "Brand name override",
        placeholder: "Uses store name if blank",
        default: "",
      },
      {
        id: "showCategoriesDropdown",
        type: "checkbox",
        label: "Show categories dropdown",
        default: true,
      },
      {
        id: "categoriesLabel",
        type: "text",
        label: "Categories menu label",
        default: "Categories",
      },
      {
        id: "allProductsLabel",
        type: "text",
        label: "Dropdown all-products link",
        default: "All Products",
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
        default: "Search products, categories...",
      },
      {
        id: "searchEmptyText",
        type: "text",
        label: "Empty search message",
        default: "No matching products found.",
      },
      {
        id: "showCartButton",
        type: "checkbox",
        label: "Show buy / bag pill button",
        default: true,
      },
      {
        id: "buyLabel",
        type: "text",
        label: "Buy button label",
        default: "Buy",
      },
      {
        id: "mobileBagLabel",
        type: "text",
        label: "Mobile drawer bag button",
        default: "Open Bag",
      },
      {
        id: "backgroundColor",
        type: "color",
        label: "Header background color",
        default: "",
      },
      {
        id: "textColor",
        type: "color",
        label: "Header text color",
        default: "",
      },
      {
        id: "borderColor",
        type: "color",
        label: "Header bottom border color",
        default: "",
      },
    ],
    editableNodes: [
      { id: "$section-brand", label: "Brand Name", kind: "heading" },
    ],
    presets: [{ name: "Header Navigation" }],
  },

  "footer-columns": {
    type: "footer-columns",
    name: "Store Footer",
    category: "Layout",
    description:
      "Dark carbon 4-column studio footer with editable headings, live categories, custom links, contact details, and social links.",
    limit: 1,
    maxBlocks: 12,
    enabledOn: { groups: ["footer"] },
    settings: [
      {
        id: "brandName",
        type: "text",
        label: "Brand name override",
        placeholder: "Uses store name if blank",
        default: "",
      },
      {
        id: "tagline",
        type: "textarea",
        label: "Brand tagline override",
        default: "",
      },
      {
        id: "categoriesHeading",
        type: "text",
        label: "Column 1 heading",
        default: "Categories",
      },
      {
        id: "viewAllLabel",
        type: "text",
        label: "View all link label",
        default: "View All Products",
      },
      {
        id: "viewAllHref",
        type: "url",
        label: "View all link URL",
        default: "/categories",
      },
      {
        id: "exploreHeading",
        type: "text",
        label: "Column 2 heading",
        default: "Explore",
      },
      {
        id: "showCompareLink",
        type: "checkbox",
        label: "Show compare products link",
        default: true,
      },
      {
        id: "compareLinkLabel",
        type: "text",
        label: "Compare link label",
        default: "Compare Products",
      },
      {
        id: "supportHeading",
        type: "text",
        label: "Column 3 heading",
        default: "Support",
      },
      {
        id: "bagLinkLabel",
        type: "text",
        label: "Shopping bag link label",
        default: "Shopping Bag",
      },
      {
        id: "aboutLinkLabel",
        type: "text",
        label: "About link label",
        default: "About {{ store.name }}",
      },
      {
        id: "aboutLinkHref",
        type: "url",
        label: "About link URL",
        default: "/about",
      },
      {
        id: "showContact",
        type: "checkbox",
        label: "Show contact details",
        default: true,
      },
      {
        id: "contactEmail",
        type: "text",
        label: "Contact email override",
        placeholder: "Uses store email if blank",
        default: "",
      },
      {
        id: "contactPhone",
        type: "text",
        label: "Contact phone override",
        placeholder: "Uses store phone if blank",
        default: "",
      },
      {
        id: "contactAddress",
        type: "text",
        label: "Contact address override",
        placeholder: "Uses store address if blank",
        default: "",
      },
      {
        id: "whatsappLabel",
        type: "text",
        label: "WhatsApp link label (optional)",
        placeholder: "Chat on WhatsApp",
        default: "",
      },
      {
        id: "whatsappHref",
        type: "url",
        label: "WhatsApp link URL",
        placeholder: "https://wa.me/234...",
        default: "",
      },
      {
        id: "copyrightText",
        type: "text",
        label: "Copyright override",
        placeholder: "Copyright © 2026 Store Name. All Rights Reserved.",
        default: "",
      },
      {
        id: "showScrollTop",
        type: "checkbox",
        label: "Show scroll-to-top button",
        default: true,
      },
      {
        id: "backgroundColor",
        type: "color",
        label: "Footer background color",
        default: "#272727",
      },
      {
        id: "textColor",
        type: "color",
        label: "Footer text color",
        default: "#FFFFFF",
      },
      ...buildSocialLinkOS2Settings(),
    ],
    blocks: [
      {
        type: "link",
        name: "Footer Link",
        limit: 12,
        settings: [
          {
            id: "column",
            type: "select",
            label: "Placement",
            default: "explore",
            options: [
              { value: "explore", label: "Explore column" },
              { value: "support", label: "Support column" },
              { value: "legal", label: "Bottom legal bar" },
            ],
          },
          {
            id: "label",
            type: "text",
            label: "Link label",
            default: "Shipping Policy",
          },
          {
            id: "href",
            type: "url",
            label: "Link destination",
            default: "/about",
          },
        ],
      },
    ],
    editableNodes: [
      { id: "$section-brand", label: "Brand Name", kind: "heading" },
      { id: "$section-tagline", label: "Brand Tagline", kind: "text" },
    ],
    presets: [{ name: "Store Footer" }],
  },

  "hero-banner": {
    type: "hero-banner",
    name: "Hero Studio Stage",
    category: "Hero",
    description:
      "Full-bleed dark studio hero stage with rotating slides, split-weight headlines, ghost pill CTAs, and vertical slide selector.",
    maxBlocks: 6,
    settings: [
      {
        id: "height",
        type: "select",
        label: "Stage height",
        default: "tall",
        options: [
          { value: "compact", label: "Compact" },
          { value: "medium", label: "Balanced" },
          { value: "tall", label: "Studio Tall" },
        ],
      },
      {
        id: "autoRotate",
        type: "checkbox",
        label: "Auto-rotate slides",
        default: true,
      },
      {
        id: "intervalSeconds",
        type: "range",
        label: "Slide interval",
        min: 4,
        max: 12,
        step: 1,
        unit: "s",
        default: 6,
      },
      {
        id: "showArrows",
        type: "checkbox",
        label: "Show navigation arrows",
        default: true,
      },
      {
        id: "showSelector",
        type: "checkbox",
        label: "Show vertical slide selector",
        default: true,
      },
      ...buildOverlayOS2Settings({
        defaultStyle: "solid",
        defaultOpacity: 35,
        defaultColor: "#000000",
      }),
    ],
    blocks: [
      {
        type: "slide",
        name: "Hero Slide",
        limit: 6,
        settings: [
          {
            id: "eyebrow",
            type: "text",
            label: "Eyebrow label",
            default: "Featured Collection",
          },
          {
            id: "titleStrong",
            type: "text",
            label: "Heading (bold part)",
            default: "{{ store.name }}",
          },
          {
            id: "titleLight",
            type: "text",
            label: "Heading (light part)",
            default: " STUDIO",
          },
          {
            id: "subtitle",
            type: "text",
            label: "Subtitle",
            default: "Curated essentials designed for everyday clarity.",
          },
          {
            id: "selectorLabel",
            type: "text",
            label: "Slide selector label",
            default: "Signature Release",
          },
          {
            id: "primaryLabel",
            type: "text",
            label: "Primary button label",
            default: "Learn More",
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
            default: "Buy Now",
          },
          {
            id: "secondaryHref",
            type: "url",
            label: "Secondary button link",
            default: "/categories",
          },
          {
            id: "imageUrl",
            type: "image_picker",
            label: "Slide image",
            default: "/image1.jpg",
          },
          {
            id: "productId",
            type: "product_picker",
            label: "Link to product (optional)",
            default: "",
          },
        ],
      },
    ],
    presets: [
      {
        name: "Hero Studio Stage",
        blocks: [
          {
            type: "slide",
            settings: {
              eyebrow: "New Arrival",
              titleStrong: "SIGNATURE",
              titleLight: " SERIES",
              subtitle: "Built to perform with clean studio precision.",
              selectorLabel: "Signature Series",
              primaryLabel: "Learn More",
              primaryHref: "/categories",
              secondaryLabel: "Buy Now",
              secondaryHref: "/categories",
              imageUrl: "/image1.jpg",
            },
          },
          {
            type: "slide",
            settings: {
              eyebrow: "Featured Highlight",
              titleStrong: "{{ store.name }}",
              titleLight: " PRO",
              subtitle: "Refined materials, effortless daily utility.",
              selectorLabel: "Featured Highlight",
              primaryLabel: "Learn More",
              primaryHref: "/categories",
              secondaryLabel: "Buy Now",
              secondaryHref: "/categories",
              imageUrl: "/image3.jpg",
            },
          },
          {
            type: "slide",
            settings: {
              eyebrow: "Curated Edition",
              titleStrong: "ESSENTIAL",
              titleLight: " LINE",
              subtitle: "Discover timeless pieces ready for immediate dispatch.",
              selectorLabel: "Essential Line",
              primaryLabel: "Learn More",
              primaryHref: "/categories",
              secondaryLabel: "Buy Now",
              secondaryHref: "/categories",
              imageUrl: "/image4.jpg",
            },
          },
        ],
      },
    ],
  },

  "showcase-grid": {
    type: "showcase-grid",
    name: "Showcase Grid",
    category: "Merchandising",
    description:
      "2-column studio product grid on a soft fog canvas with optional Compare Products card.",
    settings: [
      {
        id: "collectionSource",
        type: "collection_source",
        label: "Product source",
        default: "all",
      },
      {
        id: "limit",
        type: "range",
        label: "Maximum products",
        min: 2,
        max: 8,
        step: 1,
        default: 5,
      },
      {
        id: "showCompareCard",
        type: "checkbox",
        label: "Include Compare Products card",
        default: true,
      },
      {
        id: "compareEyebrow",
        type: "text",
        label: "Compare card eyebrow",
        default: "Product Guide",
      },
      {
        id: "compareTitle",
        type: "text",
        label: "Compare card title",
        default: "Compare Products",
      },
      {
        id: "compareSubtitle",
        type: "text",
        label: "Compare card subtitle",
        default: "See prices, availability, and options side by side",
      },
      {
        id: "compareCtaLabel",
        type: "text",
        label: "Compare card CTA label",
        default: "Compare Now",
      },
      {
        id: "compareImageUrl",
        type: "image_picker",
        label: "Compare card image",
        default: "/image6.jpg",
      },
      {
        id: "primaryActionLabel",
        type: "text",
        label: "Learn more label",
        default: "Learn More",
      },
      {
        id: "secondaryActionLabel",
        type: "text",
        label: "Buy now label",
        default: "Buy Now",
      },
      {
        id: "soldOutLabel",
        type: "text",
        label: "Sold out label",
        default: "Sold Out",
      },
      {
        id: "fallbackCategoryLabel",
        type: "text",
        label: "Fallback category label",
        default: "Featured",
      },
      {
        ...MSALES1_COLOR_SCHEME_SETTING,
        default: "scheme-2",
      },
      MSALES1_PADDING_Y_SETTING,
    ],
    presets: [{ name: "Showcase Grid" }],
  },

  "peek-carousel": {
    type: "peek-carousel",
    name: "Peek Carousel",
    category: "Merchandising",
    description:
      "Centered peek-edge horizontal showcase carousel powered by custom slides or live catalog products.",
    maxBlocks: 8,
    settings: [
      {
        id: "useLiveCatalog",
        type: "checkbox",
        label: "Use live catalog products instead of custom slides",
        default: false,
      },
      {
        id: "collectionSource",
        type: "collection_source",
        label: "Live product source",
        default: "featured",
      },
      {
        id: "limit",
        type: "range",
        label: "Maximum live slides",
        min: 3,
        max: 6,
        step: 1,
        default: 4,
      },
      {
        id: "livePrimaryLabel",
        type: "text",
        label: "Live catalog link label",
        default: "Learn More",
      },
      {
        id: "fallbackCategoryLabel",
        type: "text",
        label: "Fallback category label",
        default: "Featured",
      },
      {
        id: "showArrows",
        type: "checkbox",
        label: "Show navigation arrows",
        default: true,
      },
      {
        id: "showIndicators",
        type: "checkbox",
        label: "Show dash indicators",
        default: true,
      },
      MSALES1_COLOR_SCHEME_SETTING,
      MSALES1_PADDING_Y_SETTING,
    ],
    blocks: [
      {
        type: "slide",
        name: "Showcase Slide",
        limit: 8,
        settings: [
          {
            id: "labelTop",
            type: "text",
            label: "Top label",
            default: "Featured Look",
          },
          {
            id: "title",
            type: "text",
            label: "Slide title",
            default: "Everyday Excellence",
          },
          {
            id: "primaryLabel",
            type: "text",
            label: "Primary link label",
            default: "Learn More",
          },
          {
            id: "primaryHref",
            type: "url",
            label: "Primary link URL",
            default: "/categories",
          },
          {
            id: "secondaryLabel",
            type: "text",
            label: "Secondary link label",
            default: "Buy Now",
          },
          {
            id: "secondaryHref",
            type: "url",
            label: "Secondary link URL",
            default: "/categories",
          },
          {
            id: "imageUrl",
            type: "image_picker",
            label: "Slide image",
            default: "/images/lpimg1.webp",
          },
        ],
      },
    ],
    presets: [
      {
        name: "Peek Carousel",
        blocks: [
          {
            type: "slide",
            settings: {
              labelTop: "Studio Showcase",
              title: "Signature Selection",
              primaryLabel: "Learn More",
              primaryHref: "/categories",
              secondaryLabel: "Buy Now",
              secondaryHref: "/categories",
              imageUrl: "/images/lpimg1.webp",
            },
          },
          {
            type: "slide",
            settings: {
              labelTop: "Built for Clarity",
              title: "Modern Essentials",
              primaryLabel: "Learn More",
              primaryHref: "/categories",
              secondaryLabel: "Buy Now",
              secondaryHref: "/categories",
              imageUrl: "/images/lpimg2.webp",
            },
          },
          {
            type: "slide",
            settings: {
              labelTop: "New Season",
              title: "Curated Favorites",
              primaryLabel: "Learn More",
              primaryHref: "/categories",
              secondaryLabel: "Buy Now",
              secondaryHref: "/categories",
              imageUrl: "/images/lpimg3.webp",
            },
          },
          {
            type: "slide",
            settings: {
              labelTop: "Limited Drop",
              title: "Refined Craft",
              primaryLabel: "Learn More",
              primaryHref: "/categories",
              secondaryLabel: "Buy Now",
              secondaryHref: "/categories",
              imageUrl: "/images/lpimg4.webp",
            },
          },
        ],
      },
    ],
  },

  "editorial-duo": {
    type: "editorial-duo",
    name: "Editorial Duo",
    category: "Story",
    description:
      "Centered heading above two tall studio spotlight cards with editable imagery and links.",
    settings: [
      {
        id: "heading",
        type: "text",
        label: "Section heading",
        default: "Crafted at the Forefront of Design",
      },
      {
        id: "subtitle",
        type: "textarea",
        label: "Section subtitle",
        default:
          "Thoughtfully selected pieces built to elevate everyday living with lasting quality.",
      },
      {
        id: "card1Eyebrow",
        type: "text",
        label: "Left card eyebrow",
        default: "Curated Insight",
      },
      {
        id: "card1Title",
        type: "text",
        label: "Left card title",
        default: "Built Around Real Utility",
      },
      {
        id: "card1CtaLabel",
        type: "text",
        label: "Left card button label",
        default: "Learn More",
      },
      {
        id: "card1CtaHref",
        type: "url",
        label: "Left card link",
        default: "/about",
      },
      {
        id: "card1ImageUrl",
        type: "image_picker",
        label: "Left card image",
        default: "/images/lpimg2.webp",
      },
      {
        id: "card1BgColor",
        type: "color",
        label: "Left card background",
        default: "#DBE6F0",
      },
      {
        id: "card2Eyebrow",
        type: "text",
        label: "Right card eyebrow",
        default: "Design & Craft",
      },
      {
        id: "card2Title",
        type: "text",
        label: "Right card title",
        default: "Precision in Every Detail",
      },
      {
        id: "card2CtaLabel",
        type: "text",
        label: "Right card button label",
        default: "Learn More",
      },
      {
        id: "card2CtaHref",
        type: "url",
        label: "Right card link",
        default: "/categories",
      },
      {
        id: "card2ImageUrl",
        type: "image_picker",
        label: "Right card image",
        default: "/images/lpimg3.webp",
      },
      {
        id: "card2BgColor",
        type: "color",
        label: "Right card background",
        default: "#D8E4EE",
      },
      MSALES1_COLOR_SCHEME_SETTING,
      MSALES1_PADDING_Y_SETTING,
    ],
    editableNodes: [
      { id: "$section-heading", label: "Heading", kind: "heading" },
      { id: "$section-subtitle", label: "Subtitle", kind: "text" },
    ],
    presets: [{ name: "Editorial Duo" }],
  },

  "fields-showcase": {
    type: "fields-showcase",
    name: "Collections Showcase",
    category: "Merchandising",
    description:
      "3-column tall portrait cards powered by live store categories or custom collection blocks.",
    maxBlocks: 6,
    settings: [
      {
        id: "heading",
        type: "text",
        label: "Section heading",
        default: "Explore {{ store.name }} Collections",
      },
      {
        id: "useLiveCategories",
        type: "checkbox",
        label: "Use live store categories when available",
        default: true,
      },
      {
        id: "limit",
        type: "range",
        label: "Maximum cards",
        min: 3,
        max: 6,
        step: 1,
        default: 3,
      },
      {
        id: "ctaLabel",
        type: "text",
        label: "Card link label",
        default: "Learn More",
      },
      MSALES1_COLOR_SCHEME_SETTING,
      MSALES1_PADDING_Y_SETTING,
    ],
    blocks: [
      {
        type: "card",
        name: "Collection Card",
        limit: 6,
        settings: [
          {
            id: "title",
            type: "text",
            label: "Card title",
            default: "Core Collection",
          },
          {
            id: "description",
            type: "text",
            label: "Short description",
            default: "Thoughtfully curated pieces for every occasion.",
          },
          {
            id: "ctaLabel",
            type: "text",
            label: "Link label",
            default: "Learn More",
          },
          {
            id: "href",
            type: "url",
            label: "Destination link",
            default: "/categories",
          },
          {
            id: "imageUrl",
            type: "image_picker",
            label: "Card image",
            default: "/image6.jpg",
          },
        ],
      },
    ],
    editableNodes: [
      { id: "$section-heading", label: "Heading", kind: "heading" },
    ],
    presets: [
      {
        name: "Collections Showcase",
        blocks: [
          {
            type: "card",
            settings: {
              title: "Everyday Carry",
              description: "Dependable essentials made for daily movement.",
              ctaLabel: "Learn More",
              href: "/categories",
              imageUrl: "/image6.jpg",
            },
          },
          {
            type: "card",
            settings: {
              title: "Studio Editions",
              description: "Elevated finishes crafted for standout presence.",
              ctaLabel: "Learn More",
              href: "/categories",
              imageUrl: "/images/lpimg1.webp",
            },
          },
          {
            type: "card",
            settings: {
              title: "New Releases",
              description: "Fresh arrivals updated straight from our catalog.",
              ctaLabel: "Learn More",
              href: "/categories",
              imageUrl: "/images/lpimg4.webp",
            },
          },
        ],
      },
    ],
  },

  "utility-strip": {
    type: "utility-strip",
    name: "Service Utility Strip",
    category: "Trust",
    description:
      "Clean bordered strip highlighting shopping destinations, support, or store guarantees.",
    maxBlocks: 4,
    settings: [
      MSALES1_COLOR_SCHEME_SETTING,
      {
        id: "backgroundColor",
        type: "color",
        label: "Background color",
        default: "#F7F8F9",
      },
      MSALES1_PADDING_Y_SETTING,
    ],
    blocks: [
      {
        type: "item",
        name: "Utility Item",
        limit: 4,
        settings: [
          {
            id: "iconName",
            type: "icon_picker",
            label: "Icon",
            default: "shopping-bag",
          },
          {
            id: "title",
            type: "text",
            label: "Title",
            default: "Where to Buy",
          },
          {
            id: "description",
            type: "text",
            label: "Description (optional)",
            default: "",
          },
          {
            id: "ctaLabel",
            type: "text",
            label: "Link label",
            default: "Learn More",
          },
          {
            id: "ctaHref",
            type: "url",
            label: "Link URL",
            default: "/categories",
          },
        ],
      },
    ],
    presets: [
      {
        name: "Service Utility Strip",
        blocks: [
          {
            type: "item",
            settings: {
              iconName: "shopping-bag",
              title: "Where to Buy",
              description: "Browse live inventory with fast, direct checkout.",
              ctaLabel: "Learn More",
              ctaHref: "/categories",
            },
          },
          {
            type: "item",
            settings: {
              iconName: "shield-check",
              title: "Customer Support",
              description: "Dedicated care and clear guidance on every order.",
              ctaLabel: "Learn More",
              ctaHref: "/about",
            },
          },
        ],
      },
    ],
  },

  "rich-text": {
    type: "rich-text",
    name: "Editorial Statement",
    category: "Story",
    description:
      "Focused studio typography block for store announcements, ethos, or custom pages.",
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
        id: "heading",
        type: "text",
        label: "Heading",
        default: "Crafted for {{ store.name }}",
      },
      {
        id: "body",
        type: "richtext",
        label: "Body copy",
        default:
          "Direct checkout, transparent pricing, and reliable support on every order.",
      },
      {
        id: "ctaLabel",
        type: "text",
        label: "Optional button label",
        default: "Browse Catalog",
      },
      {
        id: "ctaHref",
        type: "url",
        label: "Optional button link",
        default: "/categories",
      },
      MSALES1_COLOR_SCHEME_SETTING,
      MSALES1_PADDING_Y_SETTING,
    ],
    editableNodes: [
      { id: "$section-heading", label: "Heading", kind: "heading" },
      { id: "$section-body", label: "Body Copy", kind: "text" },
      { id: "$section-cta", label: "Action Button", kind: "button" },
    ],
    presets: [{ name: "Editorial Statement" }],
  },

  "main-about": {
    type: "main-about",
    name: "About Studio Story",
    category: "Page Core",
    description:
      "5-band studio About page with hero stage, brand story & stats, values grid, milestones, and closing CTA.",
    limit: 1,
    enabledOn: { templates: ["about"] },
    maxBlocks: 12,
    settings: [
      { id: "showHero", type: "checkbox", label: "Show hero stage", default: true },
      { id: "heroEyebrow", type: "text", label: "Hero eyebrow", default: "About {{ store.name }}" },
      {
        id: "heroHeading",
        type: "text",
        label: "Hero heading",
        default: "We curate products built for everyday clarity.",
      },
      {
        id: "heroBody",
        type: "textarea",
        label: "Hero description",
        default:
          "Every piece in our catalog is selected for dependable performance, clean aesthetics, and lasting value.",
      },
      { id: "heroPrimaryLabel", type: "text", label: "Hero primary button", default: "Our Story" },
      { id: "heroPrimaryHref", type: "url", label: "Hero primary link", default: "#our-story" },
      { id: "heroSecondaryLabel", type: "text", label: "Hero secondary button", default: "Explore Products" },
      { id: "heroSecondaryHref", type: "url", label: "Hero secondary link", default: "/categories" },
      { id: "heroImage", type: "image_picker", label: "Hero background image", default: "/image4.jpg" },
      { id: "showStory", type: "checkbox", label: "Show story band", default: true },
      { id: "storyEyebrow", type: "text", label: "Story eyebrow", default: "Our Story" },
      { id: "storyHeading", type: "text", label: "Story heading", default: "Built With Purpose" },
      {
        id: "storyBody1",
        type: "textarea",
        label: "Story paragraph 1",
        default:
          "{{ store.name }} began with a simple standard: offer thoughtfully made goods without unnecessary clutter or inflated markups.",
      },
      {
        id: "storyBody2",
        type: "textarea",
        label: "Story paragraph 2",
        default:
          "From product selection to packaging and post-order care, we keep every step straightforward so you can shop with confidence.",
      },
      { id: "storyCtaLabel", type: "text", label: "Story link label", default: "Browse Collection" },
      { id: "storyCtaHref", type: "url", label: "Story link URL", default: "/categories" },
      { id: "storyImage", type: "image_picker", label: "Story visual", default: "/images/lpimg2.webp" },
      { id: "showValues", type: "checkbox", label: "Show values grid", default: true },
      { id: "valuesEyebrow", type: "text", label: "Values eyebrow", default: "What Drives Us" },
      { id: "valuesHeading", type: "text", label: "Values heading", default: "Our Values" },
      {
        id: "valuesSubtitle",
        type: "text",
        label: "Values subtitle",
        default: "The principles behind every product we carry and every order we fulfill.",
      },
      { id: "showMilestones", type: "checkbox", label: "Show milestones grid", default: true },
      { id: "milestonesEyebrow", type: "text", label: "Milestones eyebrow", default: "Our Journey" },
      { id: "milestonesHeading", type: "text", label: "Milestones heading", default: "Milestones" },
      { id: "showCtaBand", type: "checkbox", label: "Show closing CTA band", default: true },
      { id: "ctaHeading", type: "text", label: "Closing CTA heading", default: "Explore the {{ store.name }} catalog" },
      {
        id: "ctaBody",
        type: "textarea",
        label: "Closing CTA body",
        default: "Find the right pieces for your routine with direct, transparent checkout.",
      },
      { id: "ctaLabel", type: "text", label: "Closing CTA button", default: "View Products" },
      { id: "ctaHref", type: "url", label: "Closing CTA link", default: "/categories" },
      MSALES1_PADDING_Y_SETTING,
    ],
    blocks: [
      {
        type: "stat",
        name: "Stat Card",
        limit: 4,
        settings: [
          { id: "value", type: "text", label: "Metric value", default: "100%" },
          { id: "label", type: "text", label: "Metric label", default: "Quality checked" },
        ],
      },
      {
        type: "value",
        name: "Value Card",
        limit: 6,
        settings: [
          { id: "title", type: "text", label: "Title", default: "Quality First" },
          {
            id: "description",
            type: "textarea",
            label: "Description",
            default: "Every item is reviewed for finish, durability, and real-world comfort.",
          },
        ],
      },
      {
        type: "milestone",
        name: "Milestone Card",
        limit: 6,
        settings: [
          { id: "year", type: "text", label: "Year / Stage", default: "2024" },
          { id: "title", type: "text", label: "Milestone title", default: "Launch" },
          {
            id: "description",
            type: "textarea",
            label: "Description",
            default: "Opened our online storefront with a focused core lineup.",
          },
        ],
      },
    ],
    presets: [
      {
        name: "About Studio Story",
        blocks: [
          { type: "stat", settings: { value: "24h", label: "Order processing target" } },
          { type: "stat", settings: { value: "100%", label: "Curated inventory" } },
          { type: "stat", settings: { value: "4.9", label: "Customer satisfaction" } },
          { type: "stat", settings: { value: "30-Day", label: "Care support window" } },
          {
            type: "value",
            settings: {
              title: "Quality First",
              description: "We prioritize reliable craftsmanship and honest materials across every release.",
            },
          },
          {
            type: "value",
            settings: {
              title: "Built for Daily Use",
              description: "Every product is selected to perform smoothly without unnecessary complexity.",
            },
          },
          {
            type: "value",
            settings: {
              title: "Direct Support",
              description: "Responsive guidance before and after checkout from people who know our catalog.",
            },
          },
          {
            type: "milestone",
            settings: {
              year: "01",
              title: "The Beginning",
              description: "Started with a focused belief in clean design and transparent pricing.",
            },
          },
          {
            type: "milestone",
            settings: {
              year: "02",
              title: "Growing Collection",
              description: "Expanded into complementary essentials shaped by customer feedback.",
            },
          },
          {
            type: "milestone",
            settings: {
              year: "03",
              title: "Nationwide Reach",
              description: "Streamlined fulfillment for reliable delivery across our customer base.",
            },
          },
          {
            type: "milestone",
            settings: {
              year: "Today",
              title: "Continuous Refinement",
              description: "Refreshing our studio lineup with dependable, well-crafted products.",
            },
          },
        ],
      },
    ],
  },

  "main-categories-index": {
    type: "main-categories-index",
    name: "Catalog Browser",
    category: "Page Core",
    description:
      "Searchable studio catalog with category filter pills, sorting, and comparison trigger.",
    limit: 1,
    enabledOn: { templates: ["categories-index"] },
    settings: [
      {
        id: "heading",
        type: "text",
        label: "Page heading",
        default: "All Products",
      },
      {
        id: "subtitle",
        type: "text",
        label: "Page subtitle",
        default: "Explore the full {{ store.name }} catalog",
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
      { id: "showSearch", type: "checkbox", label: "Show search bar", default: true },
      { id: "searchPlaceholder", type: "text", label: "Search placeholder", default: "Search catalog..." },
      { id: "showCategoryPills", type: "checkbox", label: "Show category filter pills", default: true },
      { id: "allCategoryLabel", type: "text", label: "All category pill label", default: "All" },
      { id: "showSort", type: "checkbox", label: "Show sort selector", default: true },
      { id: "sortDefaultLabel", type: "text", label: "Sort: Featured label", default: "Featured order" },
      { id: "sortPriceAscLabel", type: "text", label: "Sort: Price low-high", default: "Price: Low to High" },
      { id: "sortPriceDescLabel", type: "text", label: "Sort: Price high-low", default: "Price: High to Low" },
      { id: "sortNameLabel", type: "text", label: "Sort: Name A-Z", default: "Name: A to Z" },
      { id: "showCompareButton", type: "checkbox", label: "Show compare button", default: true },
      { id: "compareButtonLabel", type: "text", label: "Compare button label", default: "Compare" },
      { id: "primaryActionLabel", type: "text", label: "Card buy button label", default: "Buy Now" },
      { id: "secondaryActionLabel", type: "text", label: "Card learn more label", default: "Learn More" },
      { id: "soldOutLabel", type: "text", label: "Sold out button label", default: "Sold Out" },
      { id: "selectOptionsLabel", type: "text", label: "Select options label", default: "Select Options" },
      { id: "outOfStockBadge", type: "text", label: "Out of stock badge", default: "Out of stock" },
      { id: "saleBadge", type: "text", label: "Sale badge", default: "Sale" },
      { id: "emptyHeading", type: "text", label: "Empty state heading", default: "No products found" },
      { id: "emptyBody", type: "text", label: "Empty state message", default: "Try clearing your search or selecting another category." },
      { id: "resetFiltersLabel", type: "text", label: "Reset filters button", default: "Reset filters" },
      { id: "prevLabel", type: "text", label: "Previous page label", default: "Prev" },
      { id: "nextLabel", type: "text", label: "Next page label", default: "Next" },
      MSALES1_PADDING_Y_SETTING,
    ],
    editableNodes: [
      { id: "$section-heading", label: "Page Heading", kind: "heading" },
    ],
    presets: [{ name: "Catalog Browser" }],
  },

  "main-category": {
    type: "main-category",
    name: "Category Studio Showcase",
    category: "Page Core",
    description:
      "Category header band, featured dark hero stage, alternating studio 2-up grid, quick comparison strip, and popular picks.",
    limit: 1,
    enabledOn: { templates: ["category-detail"] },
    settings: [
      { id: "showHeroStage", type: "checkbox", label: "Show featured hero stage", default: true },
      { id: "showCompareStrip", type: "checkbox", label: "Show quick comparison strip", default: true },
      { id: "compareButtonLabel", type: "text", label: "Compare button label", default: "Compare Products" },
      { id: "showMorePopular", type: "checkbox", label: "Show more popular products", default: true },
      { id: "morePopularHeading", type: "text", label: "Popular section heading", default: "More Popular Products" },
      { id: "primaryActionLabel", type: "text", label: "Primary CTA label", default: "Buy Now" },
      { id: "secondaryActionLabel", type: "text", label: "Secondary CTA label", default: "Learn More" },
      { id: "soldOutLabel", type: "text", label: "Sold out label", default: "Sold Out" },
      { id: "selectOptionsLabel", type: "text", label: "Select options label", default: "Select Options" },
      { id: "outOfStockBadge", type: "text", label: "Out of stock badge", default: "Out of stock" },
      { id: "saleBadge", type: "text", label: "Sale badge", default: "Sale" },
      { id: "pricePrefix", type: "text", label: "Comparison price prefix", default: "From " },
      { id: "compareLabel1", type: "text", label: "Comparison tier 1 label", default: "Flagship" },
      { id: "compareLabel2", type: "text", label: "Comparison tier 2 label", default: "Popular" },
      { id: "compareLabel3", type: "text", label: "Comparison tier 3 label", default: "Essential" },
      MSALES1_PADDING_Y_SETTING,
    ],
    editableNodes: [
      { id: "$section-title", label: "Category Title", kind: "heading", readOnly: true },
    ],
    presets: [{ name: "Category Studio Showcase" }],
  },

  "main-product": {
    type: "main-product",
    name: "Main Product",
    category: "Page Core",
    description:
      "Elevated 2-column studio product detail card with snap-scroll gallery, overview specs, selectable option cards, and recommendations.",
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
      { id: "showBreadcrumb", type: "checkbox", label: "Show breadcrumb bar", default: true },
      { id: "showSpecsPanel", type: "checkbox", label: "Show quick overview specs", default: true },
      { id: "defaultOptionLabel", type: "text", label: "Default option text", default: "Standard" },
      { id: "showDeliveryTab", type: "checkbox", label: "Show delivery & guarantee tab", default: true },
      { id: "configureTabLabel", type: "text", label: "Configure tab label", default: "Configure & Buy" },
      { id: "deliveryTitle", type: "text", label: "Delivery tab label", default: "Delivery & Returns" },
      {
        id: "deliveryCopy",
        type: "textarea",
        label: "Delivery details",
        default:
          "Fast order dispatch with tracking updates. Returns and exchanges are available on eligible items in original condition.",
      },
      { id: "warrantyTitle", type: "text", label: "Guarantee heading", default: "Quality Guarantee" },
      {
        id: "warrantyCopy",
        type: "textarea",
        label: "Guarantee details",
        default:
          "Every item is inspected before dispatch and backed by responsive store support.",
      },
      { id: "quantityLabel", type: "text", label: "Quantity label", default: "Quantity" },
      { id: "totalLabel", type: "text", label: "Total label", default: "Total" },
      { id: "addedLabel", type: "text", label: "Added confirmation label", default: "Added to Bag" },
      { id: "copyLinkLabel", type: "text", label: "Copy link button", default: "Copy Link" },
      { id: "copiedLabel", type: "text", label: "Link copied label", default: "Link Copied" },
      { id: "whatsappShareLabel", type: "text", label: "WhatsApp share button", default: "Share on WhatsApp" },
      { id: "showRecommended", type: "checkbox", label: "Show recommended products", default: true },
      { id: "recommendedHeading", type: "text", label: "Recommended heading", default: "More From {{ store.name }}" },
      { id: "primaryActionLabel", type: "text", label: "Card buy button label", default: "Buy Now" },
      { id: "secondaryActionLabel", type: "text", label: "Card learn more label", default: "Learn More" },
      {
        id: "recommendedLimit",
        type: "range",
        label: "Recommended count",
        min: 2,
        max: 8,
        step: 2,
        default: 4,
      },
      { id: "showStickyMobileBar", type: "checkbox", label: "Show sticky mobile bar", default: true },
      MSALES1_PADDING_Y_SETTING,
    ],
    blocks: [
      { type: "title", name: "Product Title", limit: 1, settings: [] },
      { type: "price", name: "Price", limit: 1, settings: [] },
      {
        type: "variant_picker",
        name: "Configuration Selector",
        limit: 1,
        settings: [
          {
            id: "label",
            type: "text",
            label: "Selector label",
            default: "Select Configuration",
          },
        ],
      },
      {
        type: "buy_buttons",
        name: "Purchase Buttons",
        limit: 1,
        settings: [
          { id: "ctaLabel", type: "text", label: "Add button text", default: "Add to Bag" },
          { id: "showBuyNow", type: "checkbox", label: "Show Buy It Now button", default: true },
          { id: "buyNowLabel", type: "text", label: "Buy now text", default: "Buy It Now" },
          { id: "soldOutLabel", type: "text", label: "Sold out text", default: "Out of Stock" },
        ],
      },
      { type: "description", name: "Description", limit: 1, settings: [] },
      { type: "share", name: "Share Actions", limit: 1, settings: [] },
    ],
    presets: [
      {
        name: "Main Product",
        blocks: [
          { type: "title" },
          { type: "price" },
          { type: "variant_picker", settings: { label: "Select Configuration" } },
          {
            type: "buy_buttons",
            settings: {
              ctaLabel: "Add to Bag",
              showBuyNow: true,
              buyNowLabel: "Buy It Now",
              soldOutLabel: "Out of Stock",
            },
          },
          { type: "description" },
          { type: "share" },
        ],
      },
    ],
  },
} satisfies Record<string, OS2SectionSchema>;

export type MSales1SectionType = keyof typeof OS2_SECTIONS;

const DEFAULT_HEADER_GROUP: OS2SectionGroupJson = {
  sections: {
    "header-1": {
      type: "header-navbar",
      settings: {
        sticky: true,
        transparentOverHero: true,
        showLogo: true,
        logoUrl: "",
        logoHeight: 28,
        showBrandText: false,
        brandText: "",
        showCategoriesDropdown: true,
        categoriesLabel: "Categories",
        showSearch: true,
        searchPlaceholder: "Search products, categories...",
        showCartButton: true,
        buyLabel: "Buy",
      },
    },
  },
  order: ["header-1"],
};

const DEFAULT_FOOTER_GROUP: OS2SectionGroupJson = {
  sections: {
    "footer-1": {
      type: "footer-columns",
      settings: {
        brandName: "",
        tagline: "",
        categoriesHeading: "Categories",
        viewAllLabel: "View All Products",
        viewAllHref: "/categories",
        exploreHeading: "Explore",
        showCompareLink: true,
        compareLinkLabel: "Compare Products",
        supportHeading: "Support",
        bagLinkLabel: "Shopping Bag",
        aboutLinkLabel: "About {{ store.name }}",
        aboutLinkHref: "/about",
        showContact: true,
        contactEmail: "",
        contactPhone: "",
        contactAddress: "",
        whatsappLabel: "",
        whatsappHref: "",
        copyrightText: "",
        showScrollTop: true,
        backgroundColor: "#272727",
        textColor: "#FFFFFF",
        showSocials: true,
      },
      blocks: {},
      blockOrder: [],
    },
  },
  order: ["footer-1"],
};

const DEFAULT_HOME_TEMPLATE: OS2PageTemplateJson = {
  sections: {
    "hero-main": {
      type: "hero-banner",
      settings: {
        height: "tall",
        autoRotate: true,
        intervalSeconds: 6,
        showArrows: true,
        showSelector: true,
        overlayStyle: "solid",
        overlayOpacity: 35,
        overlayColor: "#000000",
      },
      blocks: {
        "slide-1": {
          type: "slide",
          settings: {
            eyebrow: "New Arrival",
            titleStrong: "SIGNATURE",
            titleLight: " SERIES",
            subtitle: "Built to perform with clean studio precision.",
            selectorLabel: "Signature Series",
            primaryLabel: "Learn More",
            primaryHref: "/categories",
            secondaryLabel: "Buy Now",
            secondaryHref: "/categories",
            imageUrl: "/image1.jpg",
            productId: "",
          },
        },
        "slide-2": {
          type: "slide",
          settings: {
            eyebrow: "Featured Highlight",
            titleStrong: "{{ store.name }}",
            titleLight: " PRO",
            subtitle: "Refined materials, effortless daily utility.",
            selectorLabel: "Featured Highlight",
            primaryLabel: "Learn More",
            primaryHref: "/categories",
            secondaryLabel: "Buy Now",
            secondaryHref: "/categories",
            imageUrl: "/image3.jpg",
            productId: "",
          },
        },
        "slide-3": {
          type: "slide",
          settings: {
            eyebrow: "Curated Edition",
            titleStrong: "ESSENTIAL",
            titleLight: " LINE",
            subtitle: "Discover timeless pieces ready for immediate dispatch.",
            selectorLabel: "Essential Line",
            primaryLabel: "Learn More",
            primaryHref: "/categories",
            secondaryLabel: "Buy Now",
            secondaryHref: "/categories",
            imageUrl: "/image4.jpg",
            productId: "",
          },
        },
      },
      blockOrder: ["slide-1", "slide-2", "slide-3"],
    },
    "showcase-main": {
      type: "showcase-grid",
      settings: {
        collectionSource: "all",
        limit: 5,
        showCompareCard: true,
        compareEyebrow: "Product Guide",
        compareTitle: "Compare Products",
        compareSubtitle: "See prices, availability, and options side by side",
        compareCtaLabel: "Compare Now",
        compareImageUrl: "/image6.jpg",
        primaryActionLabel: "Learn More",
        secondaryActionLabel: "Buy Now",
        colorScheme: "scheme-2",
        paddingY: "normal",
      },
    },
    "peek-main": {
      type: "peek-carousel",
      settings: {
        useLiveCatalog: false,
        collectionSource: "featured",
        limit: 4,
        showArrows: true,
        showIndicators: true,
        colorScheme: "scheme-1",
        paddingY: "normal",
      },
      blocks: {
        "peek-1": {
          type: "slide",
          settings: {
            labelTop: "Studio Showcase",
            title: "Signature Selection",
            primaryLabel: "Learn More",
            primaryHref: "/categories",
            secondaryLabel: "Buy Now",
            secondaryHref: "/categories",
            imageUrl: "/images/lpimg1.webp",
          },
        },
        "peek-2": {
          type: "slide",
          settings: {
            labelTop: "Built for Clarity",
            title: "Modern Essentials",
            primaryLabel: "Learn More",
            primaryHref: "/categories",
            secondaryLabel: "Buy Now",
            secondaryHref: "/categories",
            imageUrl: "/images/lpimg2.webp",
          },
        },
        "peek-3": {
          type: "slide",
          settings: {
            labelTop: "New Season",
            title: "Curated Favorites",
            primaryLabel: "Learn More",
            primaryHref: "/categories",
            secondaryLabel: "Buy Now",
            secondaryHref: "/categories",
            imageUrl: "/images/lpimg3.webp",
          },
        },
        "peek-4": {
          type: "slide",
          settings: {
            labelTop: "Limited Drop",
            title: "Refined Craft",
            primaryLabel: "Learn More",
            primaryHref: "/categories",
            secondaryLabel: "Buy Now",
            secondaryHref: "/categories",
            imageUrl: "/images/lpimg4.webp",
          },
        },
      },
      blockOrder: ["peek-1", "peek-2", "peek-3", "peek-4"],
    },
    "editorial-main": {
      type: "editorial-duo",
      settings: {
        heading: "Crafted at the Forefront of Design",
        subtitle:
          "Thoughtfully selected pieces built to elevate everyday living with lasting quality.",
        card1Eyebrow: "Curated Insight",
        card1Title: "Built Around Real Utility",
        card1CtaLabel: "Learn More",
        card1CtaHref: "/about",
        card1ImageUrl: "/images/lpimg2.webp",
        card1BgColor: "#DBE6F0",
        card2Eyebrow: "Design & Craft",
        card2Title: "Precision in Every Detail",
        card2CtaLabel: "Learn More",
        card2CtaHref: "/categories",
        card2ImageUrl: "/images/lpimg3.webp",
        card2BgColor: "#D8E4EE",
        colorScheme: "scheme-1",
        paddingY: "normal",
      },
    },
    "fields-main": {
      type: "fields-showcase",
      settings: {
        heading: "Explore {{ store.name }} Collections",
        useLiveCategories: true,
        limit: 3,
        ctaLabel: "Learn More",
        colorScheme: "scheme-1",
        paddingY: "normal",
      },
      blocks: {
        "field-1": {
          type: "card",
          settings: {
            title: "Everyday Carry",
            description: "Dependable essentials made for daily movement.",
            ctaLabel: "Learn More",
            href: "/categories",
            imageUrl: "/image6.jpg",
          },
        },
        "field-2": {
          type: "card",
          settings: {
            title: "Studio Editions",
            description: "Elevated finishes crafted for standout presence.",
            ctaLabel: "Learn More",
            href: "/categories",
            imageUrl: "/images/lpimg1.webp",
          },
        },
        "field-3": {
          type: "card",
          settings: {
            title: "New Releases",
            description: "Fresh arrivals updated straight from our catalog.",
            ctaLabel: "Learn More",
            href: "/categories",
            imageUrl: "/images/lpimg4.webp",
          },
        },
      },
      blockOrder: ["field-1", "field-2", "field-3"],
    },
    "utility-main": {
      type: "utility-strip",
      settings: {
        colorScheme: "scheme-1",
        backgroundColor: "#F7F8F9",
        paddingY: "normal",
      },
      blocks: {
        "util-1": {
          type: "item",
          settings: {
            iconName: "shopping-bag",
            title: "Where to Buy",
            description: "Browse live inventory with fast, direct checkout.",
            ctaLabel: "Learn More",
            ctaHref: "/categories",
          },
        },
        "util-2": {
          type: "item",
          settings: {
            iconName: "shield-check",
            title: "Customer Support",
            description: "Dedicated care and clear guidance on every order.",
            ctaLabel: "Learn More",
            ctaHref: "/about",
          },
        },
      },
      blockOrder: ["util-1", "util-2"],
    },
  },
  order: [
    "hero-main",
    "showcase-main",
    "peek-main",
    "editorial-main",
    "fields-main",
    "utility-main",
  ],
};

const DEFAULT_ABOUT_TEMPLATE: OS2PageTemplateJson = {
  sections: {
    "about-core": {
      type: "main-about",
      settings: {
        showHero: true,
        heroEyebrow: "About {{ store.name }}",
        heroHeading: "We curate products built for everyday clarity.",
        heroBody:
          "Every piece in our catalog is selected for dependable performance, clean aesthetics, and lasting value.",
        heroPrimaryLabel: "Our Story",
        heroPrimaryHref: "#our-story",
        heroSecondaryLabel: "Explore Products",
        heroSecondaryHref: "/categories",
        heroImage: "/image4.jpg",
        showStory: true,
        storyEyebrow: "Our Story",
        storyHeading: "Built With Purpose",
        storyBody1:
          "{{ store.name }} began with a simple standard: offer thoughtfully made goods without unnecessary clutter or inflated markups.",
        storyBody2:
          "From product selection to packaging and post-order care, we keep every step straightforward so you can shop with confidence.",
        storyCtaLabel: "Browse Collection",
        storyCtaHref: "/categories",
        storyImage: "/images/lpimg2.webp",
        showValues: true,
        valuesEyebrow: "What Drives Us",
        valuesHeading: "Our Values",
        valuesSubtitle:
          "The principles behind every product we carry and every order we fulfill.",
        showMilestones: true,
        milestonesEyebrow: "Our Journey",
        milestonesHeading: "Milestones",
        showCtaBand: true,
        ctaHeading: "Explore the {{ store.name }} catalog",
        ctaBody:
          "Find the right pieces for your routine with direct, transparent checkout.",
        ctaLabel: "View Products",
        ctaHref: "/categories",
        paddingY: "normal",
      },
      blocks: {
        "stat-1": { type: "stat", settings: { value: "24h", label: "Order processing target" } },
        "stat-2": { type: "stat", settings: { value: "100%", label: "Curated inventory" } },
        "stat-3": { type: "stat", settings: { value: "4.9", label: "Customer satisfaction" } },
        "stat-4": { type: "stat", settings: { value: "30-Day", label: "Care support window" } },
        "val-1": {
          type: "value",
          settings: {
            title: "Quality First",
            description:
              "We prioritize reliable craftsmanship and honest materials across every release.",
          },
        },
        "val-2": {
          type: "value",
          settings: {
            title: "Built for Daily Use",
            description:
              "Every product is selected to perform smoothly without unnecessary complexity.",
          },
        },
        "val-3": {
          type: "value",
          settings: {
            title: "Direct Support",
            description:
              "Responsive guidance before and after checkout from people who know our catalog.",
          },
        },
        "ms-1": {
          type: "milestone",
          settings: {
            year: "01",
            title: "The Beginning",
            description:
              "Started with a focused belief in clean design and transparent pricing.",
          },
        },
        "ms-2": {
          type: "milestone",
          settings: {
            year: "02",
            title: "Growing Collection",
            description:
              "Expanded into complementary essentials shaped by customer feedback.",
          },
        },
        "ms-3": {
          type: "milestone",
          settings: {
            year: "03",
            title: "Nationwide Reach",
            description:
              "Streamlined fulfillment for reliable delivery across our customer base.",
          },
        },
        "ms-4": {
          type: "milestone",
          settings: {
            year: "Today",
            title: "Continuous Refinement",
            description:
              "Refreshing our studio lineup with dependable, well-crafted products.",
          },
        },
      },
      blockOrder: [
        "stat-1",
        "stat-2",
        "stat-3",
        "stat-4",
        "val-1",
        "val-2",
        "val-3",
        "ms-1",
        "ms-2",
        "ms-3",
        "ms-4",
      ],
    },
  },
  order: ["about-core"],
};

const DEFAULT_CATEGORIES_INDEX_TEMPLATE: OS2PageTemplateJson = {
  sections: {
    "catalog-core": {
      type: "main-categories-index",
      settings: {
        heading: "All Products",
        subtitle: "Explore the full {{ store.name }} catalog",
        columns: "3",
        showSearch: true,
        showCategoryPills: true,
        showSort: true,
        showCompareButton: true,
        paddingY: "normal",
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
        showHeroStage: true,
        showCompareStrip: true,
        compareButtonLabel: "Compare Products",
        showMorePopular: true,
        morePopularHeading: "More Popular Products",
        primaryActionLabel: "Buy Now",
        secondaryActionLabel: "Learn More",
        paddingY: "normal",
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
        showBreadcrumb: true,
        showSpecsPanel: true,
        showDeliveryTab: true,
        deliveryTitle: "Delivery & Returns",
        deliveryCopy:
          "Fast order dispatch with tracking updates. Returns and exchanges are available on eligible items in original condition.",
        warrantyTitle: "Quality Guarantee",
        warrantyCopy:
          "Every item is inspected before dispatch and backed by responsive store support.",
        showRecommended: true,
        recommendedHeading: "More From {{ store.name }}",
        recommendedLimit: 4,
        showStickyMobileBar: true,
        paddingY: "normal",
      },
      blocks: {
        "p-title": { type: "title", settings: {} },
        "p-price": { type: "price", settings: {} },
        "p-variants": {
          type: "variant_picker",
          settings: { label: "Select Configuration" },
        },
        "p-buy": {
          type: "buy_buttons",
          settings: {
            ctaLabel: "Add to Bag",
            showBuyNow: true,
            buyNowLabel: "Buy It Now",
            soldOutLabel: "Out of Stock",
          },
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
  },
  order: ["product-core"],
};

const DEFAULT_CUSTOM_PAGE_TEMPLATE: OS2PageTemplateJson = {
  sections: {
    "custom-rich-text": {
      type: "rich-text",
      settings: {
        alignment: "center",
        heading: "Crafted for {{ store.name }}",
        body: "Use the Sections tree to add Hero Stages, Showcase Grids, Peek Carousels, or Editorial Duos.",
        ctaLabel: "Browse Catalog",
        ctaHref: "/categories",
        colorScheme: "scheme-1",
        paddingY: "normal",
      },
    },
  },
  order: ["custom-rich-text"],
};

export const MSALES1_MANIFEST: TemplateManifestV2 = {
  id: "msales1",
  name: "MSales1",
  description:
    "High-contrast studio commerce storefront with a full-bleed dark hero stage, 2-column showcase grid, peek-edge carousel, side-by-side product comparison, and transparent-to-solid navigation.",
  version: 1,
  engineVersion: 2,
  previewImage: "/templates/msales1.png",
  accessTier: "free",
  googleFonts: [
    "Open Sans:wght@300;400;500;600;700",
    "Inter:wght@400;500;600",
  ],
  brandDefaults: {
    primaryColor: "#0070D5",
    secondaryColor: "#3B63A9",
    backgroundColor: "#FFFFFF",
    textColor: "#000000",
    headingFont: "'Open Sans', Inter, sans-serif",
    bodyFont: "'Open Sans', Inter, sans-serif",
    borderRadius: "sharp",
    navbarHeight: "64px",
  },
  colorSchemes: {
    "scheme-1": {
      id: "scheme-1",
      label: "Studio Paper",
      background: "#FFFFFF",
      surface: "#F7F8F9",
      text: "#000000",
      accent: "#0070D5",
    },
    "scheme-2": {
      id: "scheme-2",
      label: "Studio Fog",
      background: "#EDEDED",
      surface: "#FFFFFF",
      text: "#303233",
      accent: "#0070D5",
    },
    "scheme-3": {
      id: "scheme-3",
      label: "Studio Onyx",
      background: "#000000",
      surface: "#272727",
      text: "#FFFFFF",
      accent: "#0070D5",
    },
  },
  presets: [
    {
      id: "signal-studio",
      name: "Signal Studio",
      description: "Crisp white and fog studio surfaces with Signal Blue pill CTAs",
      settingsData: {
        primaryColor: "#0070D5",
        secondaryColor: "#3B63A9",
        backgroundColor: "#FFFFFF",
        textColor: "#000000",
        headingFont: "'Open Sans', Inter, sans-serif",
        bodyFont: "'Open Sans', Inter, sans-serif",
        borderRadius: "sharp",
      },
    },
    {
      id: "riff-signature",
      name: "Riff Signature",
      description: "Studio grid geometry paired with warm Riff Orange accents",
      settingsData: {
        primaryColor: "#BC5633",
        secondaryColor: "#787574",
        backgroundColor: "#FFFFFF",
        textColor: "#0F0E0D",
        headingFont: "'Plus Jakarta Sans', Inter, sans-serif",
        bodyFont: "Inter, sans-serif",
        borderRadius: "sharp",
      },
    },
    {
      id: "obsidian-stage",
      name: "Obsidian Stage",
      description: "Deep studio canvas with electric blue highlights",
      settingsData: {
        primaryColor: "#0070D5",
        secondaryColor: "#6C7073",
        backgroundColor: "#0E1116",
        textColor: "#FFFFFF",
        headingFont: "'Space Grotesk', sans-serif",
        bodyFont: "'Open Sans', Inter, sans-serif",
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
          default: "#0070D5",
        },
        {
          id: "secondaryColor",
          type: "color",
          label: "Secondary Accent",
          default: "#3B63A9",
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
          default: "#000000",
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
          default: "'Open Sans', Inter, sans-serif",
          options: [
            { value: "'Open Sans', Inter, sans-serif", label: "Open Sans" },
            { value: "'Plus Jakarta Sans', Inter, sans-serif", label: "Plus Jakarta Sans" },
            { value: "Inter, sans-serif", label: "Inter" },
            { value: "'Space Grotesk', sans-serif", label: "Space Grotesk" },
            { value: "'DM Sans', Inter, sans-serif", label: "DM Sans" },
            { value: "'Playfair Display', serif", label: "Playfair Display" },
          ],
        },
        {
          id: "bodyFont",
          type: "select",
          label: "Body font",
          default: "'Open Sans', Inter, sans-serif",
          options: [
            { value: "'Open Sans', Inter, sans-serif", label: "Open Sans" },
            { value: "Inter, sans-serif", label: "Inter" },
            { value: "'DM Sans', Inter, sans-serif", label: "DM Sans" },
            { value: "'Plus Jakarta Sans', Inter, sans-serif", label: "Plus Jakarta Sans" },
            { value: "system-ui, -apple-system, sans-serif", label: "System UI" },
          ],
        },
        {
          id: "borderRadius",
          type: "select",
          label: "Corner style",
          default: "sharp",
          options: [
            { value: "sharp", label: "Studio Crisp (4px)" },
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
            { value: "1360px", label: "Wide (1360px)" },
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

  // Lightweight compatibility metadata fields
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
