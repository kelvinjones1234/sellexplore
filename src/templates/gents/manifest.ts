import { buildOverlayOS2Settings } from "@/src/storefront-core/overlay-config";
import { buildSocialLinkOS2Settings } from "@/src/storefront-core/os2/social-links-config";
import { buildStorefrontSurfaceSettingsGroups } from "@/src/templates/storefront-surface-settings";
import type {
  OS2PageTemplateJson,
  OS2SectionGroupJson,
  OS2SectionSchema,
} from "@/src/templates/os2.types";
import type { TemplateManifestV2 } from "@/src/templates/template.types";

const GENTS_PADDING_Y_SETTING: OS2SectionSchema["settings"][number] = {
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

const GENTS_COLOR_SCHEME_SETTING: OS2SectionSchema["settings"][number] = {
  id: "colorScheme",
  type: "color_scheme",
  label: "Color scheme",
  default: "scheme-1",
  options: [
    { value: "scheme-1", label: "Gallery Off-White" },
    { value: "scheme-2", label: "Warm Linen" },
    { value: "scheme-3", label: "Charcoal Reserve" },
  ],
};

const GENTS_CARD_OPTION_SETTINGS: OS2SectionSchema["settings"] = [
  {
    id: "showQuickAdd",
    type: "checkbox",
    label: "Show quick add button",
    default: true,
  },
  {
    id: "showBadges",
    type: "checkbox",
    label: "Show status & promo badges",
    default: true,
  },
  {
    id: "cardImageAspect",
    type: "select",
    label: "Card image ratio",
    default: "editorial",
    options: [
      { value: "editorial", label: "Editorial (3:4 / 4:5)" },
      { value: "portrait", label: "Portrait (4:5)" },
      { value: "square", label: "Square (1:1)" },
    ],
  },
  {
    id: "quickAddLabel",
    type: "text",
    label: "Quick add label",
    default: "Quick Add",
  },
  {
    id: "selectOptionsLabel",
    type: "text",
    label: "Select options label",
    default: "Select Options",
  },
  {
    id: "soldOutLabel",
    type: "text",
    label: "Sold out label",
    default: "Sold Out",
  },
];

const OS2_SECTIONS = {
  "announcement-bar": {
    type: "announcement-bar",
    name: "Announcement Bar",
    category: "Layout",
    description: "Rotating editorial announcement strip above the header.",
    limit: 2,
    enabledOn: { groups: ["header"] },
    settings: [
      {
        id: "text",
        type: "text",
        label: "Announcement 1",
        default: "Complimentary delivery on orders over ₦100,000",
      },
      {
        id: "text2",
        type: "text",
        label: "Announcement 2 (optional)",
        placeholder: "Second rotating message",
        default: "2-Year durability guarantee on all essentials",
      },
      {
        id: "text3",
        type: "text",
        label: "Announcement 3 (optional)",
        placeholder: "Third rotating message",
        default: "New season pieces now available",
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
      {
        id: "showArrows",
        type: "checkbox",
        label: "Show carousel arrows",
        default: true,
      },
      {
        id: "autoRotate",
        type: "checkbox",
        label: "Auto-rotate messages",
        default: false,
      },
      GENTS_PADDING_Y_SETTING,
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
      "Sticky 3-column editorial header with navigation links, centered wordmark or logo, live search panel, and bag counter.",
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
        default: 36,
      },
      {
        id: "navAlignment",
        type: "select",
        label: "Desktop link alignment",
        default: "left",
        options: [
          { value: "left", label: "Left" },
          { value: "center", label: "Center" },
        ],
      },
      {
        id: "showBrandText",
        type: "checkbox",
        label: "Show brand wordmark",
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
        id: "showSearch",
        type: "checkbox",
        label: "Show search button",
        default: true,
      },
      {
        id: "showCartButton",
        type: "checkbox",
        label: "Show bag button",
        default: true,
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
        id: "searchLabel",
        type: "text",
        label: "Search button label",
        default: "Search",
      },
      {
        id: "bagLabel",
        type: "text",
        label: "Bag button label",
        default: "Bag",
      },
      {
        id: "mobileMenuTitle",
        type: "text",
        label: "Mobile menu title",
        default: "Menu",
      },
      {
        id: "showCurrencyBadge",
        type: "checkbox",
        label: "Show currency badge in menu",
        default: true,
      },
      {
        id: "currencyLabel",
        type: "text",
        label: "Currency label",
        default: "NGN",
      },
      {
        id: "searchPlaceholder",
        type: "text",
        label: "Search placeholder",
        default: "SEARCH PRODUCTS, CATEGORIES...",
      },
      {
        id: "searchEmptyText",
        type: "text",
        label: "Empty search message",
        default: "No products found",
      },
      {
        id: "searchMinCharsText",
        type: "text",
        label: "Search prompt text",
        default: "Type at least 2 characters to search",
      },
      {
        id: "searchViewAllLabel",
        type: "text",
        label: "Search view all label",
        default: "View All",
      },
      {
        id: "showCta",
        type: "checkbox",
        label: "Show action link",
        default: false,
      },
      {
        id: "ctaLabel",
        type: "text",
        label: "Action link label",
        default: "",
      },
      {
        id: "ctaHref",
        type: "url",
        label: "Action link URL",
        default: "/categories",
      },
    ],
    editableNodes: [
      { id: "$section-brand", label: "Brand Name", kind: "heading" },
    ],
    presets: [{ name: "Header Navigation" }],
  },

  "footer-columns": {
    type: "footer-columns",
    name: "Editorial Footer",
    category: "Layout",
    description:
      "Structured editorial footer with store navigation, social links, and contact details.",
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
        placeholder: "Leave blank to use store description",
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
        label: "Show contact details",
        default: true,
      },
      {
        id: "contactHeading",
        type: "text",
        label: "Contact heading",
        default: "Concierge",
      },
      {
        id: "showAddress",
        type: "checkbox",
        label: "Show store address",
        default: true,
      },
      {
        id: "copyrightText",
        type: "text",
        label: "Copyright override",
        default: "",
      },
      {
        id: "showCurrency",
        type: "checkbox",
        label: "Show currency label",
        default: true,
      },
      {
        id: "currencyLabel",
        type: "text",
        label: "Currency label",
        default: "NGN",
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
      GENTS_COLOR_SCHEME_SETTING,
      GENTS_PADDING_Y_SETTING,
      ...buildSocialLinkOS2Settings(),
    ],
    editableNodes: [
      { id: "$section-brand", label: "Brand Name", kind: "heading" },
      { id: "$section-tagline", label: "Brand Tagline", kind: "text" },
      { id: "$section-nav-heading", label: "Navigation Heading", kind: "text" },
      { id: "$section-contact-heading", label: "Contact Heading", kind: "text" },
      { id: "$section-copyright", label: "Copyright Line", kind: "text" },
    ],
    presets: [{ name: "Editorial Footer" }],
  },

  "hero-banner": {
    type: "hero-banner",
    name: "Editorial Hero",
    category: "Hero",
    description:
      "Full-bleed charcoal editorial hero with monumental italic uppercase typography and composable blocks.",
    maxBlocks: 6,
    settings: [
      {
        id: "backgroundImage",
        type: "image_picker",
        label: "Background image",
        placeholder: "/templates/gents/hero.jpg",
        default: "/templates/gents/hero.jpg",
      },
      {
        id: "imageOpacity",
        type: "range",
        label: "Image opacity (%)",
        min: 10,
        max: 100,
        step: 5,
        default: 45,
      },
      {
        id: "backgroundColor",
        type: "color",
        label: "Fallback background color",
        default: "",
      },
      ...buildOverlayOS2Settings({
        defaultStyle: "solid",
        defaultOpacity: 40,
        defaultColor: "#1A1C1C",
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
        default: "tall",
        options: [
          { value: "compact", label: "Compact" },
          { value: "medium", label: "Balanced" },
          { value: "tall", label: "Editorial Tall" },
        ],
      },
      GENTS_PADDING_Y_SETTING,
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
            label: "Eyebrow",
            default: "New Season",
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
            type: "textarea",
            label: "Heading",
            default: "{{ store.name }}\nCollections\nBuilt for Men",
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
            label: "Copy",
            default: "",
          },
        ],
      },
      {
        type: "buttons",
        name: "Action Link",
        limit: 1,
        settings: [
          {
            id: "primaryLabel",
            type: "text",
            label: "Button label",
            default: "Explore Now",
          },
          {
            id: "primaryHref",
            type: "url",
            label: "Button link",
            default: "/categories",
          },
          {
            id: "secondaryLabel",
            type: "text",
            label: "Secondary button label",
            default: "",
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
        name: "Editorial Hero",
        settings: {
          backgroundImage: "/templates/gents/hero.jpg",
          alignment: "left",
          height: "tall",
        },
        blocks: [
          {
            type: "heading",
            settings: { text: "{{ store.name }}\nCollections\nBuilt for Men" },
          },
          {
            type: "buttons",
            settings: {
              primaryLabel: "Explore Now",
              primaryHref: "/categories",
            },
          },
        ],
      },
    ],
  },

  "values-ticker": {
    type: "values-ticker",
    name: "Core Values Strip",
    category: "Trust",
    description:
      "Three-column brand pillars strip on desktop that rotates smoothly as a ticker on mobile.",
    maxBlocks: 6,
    settings: [
      {
        id: "autoRotateMobile",
        type: "checkbox",
        label: "Auto-rotate on mobile",
        default: true,
      },
      {
        id: "backgroundColor",
        type: "color",
        label: "Background color",
        default: "",
      },
      GENTS_COLOR_SCHEME_SETTING,
      GENTS_PADDING_Y_SETTING,
    ],
    blocks: [
      {
        type: "value",
        name: "Value Pillar",
        settings: [
          {
            id: "icon",
            type: "icon_picker",
            label: "Icon",
            default: "shield-check",
          },
          {
            id: "title",
            type: "text",
            label: "Title",
            default: "Quality Assured",
          },
          {
            id: "description",
            type: "textarea",
            label: "Description",
            default: "Crafted for lasting durability and everyday confidence.",
          },
        ],
      },
    ],
    presets: [
      {
        name: "Core Values Strip",
        blocks: [
          {
            type: "value",
            settings: {
              icon: "sparkles",
              title: "Eco-Friendly",
              description:
                "Thoughtfully sourced materials designed with sustainability in mind.",
            },
          },
          {
            type: "value",
            settings: {
              icon: "truck",
              title: "Free Shipping",
              description:
                "Complimentary delivery on all qualifying orders nationwide.",
            },
          },
          {
            type: "value",
            settings: {
              icon: "shield-check",
              title: "2-Year Warranty",
              description:
                "We stand behind our durability. Repair or replace guaranteed.",
            },
          },
        ],
      },
    ],
  },

  "editorial-category-list": {
    type: "editorial-category-list",
    name: "Typographic Category List",
    category: "Merchandising",
    description:
      "Staggered two-column oversized uppercase category index with live product counts.",
    settings: [
      {
        id: "description",
        type: "textarea",
        label: "Bottom description",
        default:
          "A hand-selected selection of the best selling products in our online store. Discover the favorite pieces of our community.",
      },
      {
        id: "ctaLabel",
        type: "text",
        label: "CTA label",
        default: "View All Products",
      },
      {
        id: "ctaHref",
        type: "url",
        label: "CTA link",
        default: "/categories",
      },
      {
        id: "maxCategories",
        type: "range",
        label: "Maximum categories",
        min: 2,
        max: 8,
        step: 1,
        default: 6,
      },
      {
        id: "showCounts",
        type: "checkbox",
        label: "Show product counts",
        default: true,
      },
      {
        id: "showCta",
        type: "checkbox",
        label: "Show view all button",
        default: true,
      },
      {
        id: "emptyText",
        type: "text",
        label: "Empty state text",
        default: "Add product categories in your dashboard to showcase them here.",
      },
      {
        id: "backgroundColor",
        type: "color",
        label: "Background color",
        default: "",
      },
      GENTS_COLOR_SCHEME_SETTING,
      GENTS_PADDING_Y_SETTING,
    ],
    editableNodes: [
      { id: "$section-description", label: "Description", kind: "text" },
      { id: "$section-cta", label: "View All Button", kind: "button" },
    ],
    presets: [{ name: "Typographic Category List" }],
  },

  "product-rail": {
    type: "product-rail",
    name: "Editorial Product Rail",
    category: "Merchandising",
    description:
      "Horizontal snap-scrolling shelf of sharp editorial product cards bound to any collection source.",
    settings: [
      {
        id: "heading",
        type: "text",
        label: "Section heading",
        default: "New Arrivals",
      },
      {
        id: "collectionSource",
        type: "collection_source",
        label: "Product source",
        default: "recent",
      },
      {
        id: "badgeLabel",
        type: "text",
        label: "Card badge label (optional)",
        placeholder: "e.g. New or SALE",
        default: "",
      },
      {
        id: "badgeTone",
        type: "select",
        label: "Badge style",
        default: "dark",
        options: [
          { value: "dark", label: "Charcoal" },
          { value: "sale", label: "Sale Red" },
          { value: "accent", label: "Brand Accent" },
        ],
      },
      {
        id: "showPulseDot",
        type: "checkbox",
        label: "Show live pulse indicator",
        default: false,
      },
      {
        id: "pulseColor",
        type: "color",
        label: "Pulse indicator color",
        default: "#DC2626",
      },
      {
        id: "showCta",
        type: "checkbox",
        label: "Show more button",
        default: true,
      },
      {
        id: "ctaLabel",
        type: "text",
        label: "Button label",
        default: "More",
      },
      {
        id: "ctaHref",
        type: "url",
        label: "Button link",
        default: "/categories",
      },
      {
        id: "emptyText",
        type: "text",
        label: "Empty state message",
        default: "No products match this source yet.",
      },
      {
        id: "limit",
        type: "range",
        label: "Maximum products",
        min: 2,
        max: 12,
        step: 1,
        default: 8,
      },
      {
        id: "backgroundColor",
        type: "color",
        label: "Background color",
        default: "",
      },
      GENTS_COLOR_SCHEME_SETTING,
      GENTS_PADDING_Y_SETTING,
      ...GENTS_CARD_OPTION_SETTINGS,
    ],
    editableNodes: [
      { id: "$section-heading", label: "Section Heading", kind: "heading" },
      { id: "$section-cta", label: "More Button", kind: "button" },
    ],
    presets: [{ name: "Editorial Product Rail" }],
  },

  "editorial-spotlight": {
    type: "editorial-spotlight",
    name: "Editorial Spotlight",
    category: "Story",
    description:
      "Full-width 50/50 image-and-statement split with monumental italic headline and color scheme control.",
    settings: [
      {
        id: "eyebrow",
        type: "text",
        label: "Eyebrow",
        default: "The Signature Collection",
      },
      {
        id: "heading",
        type: "textarea",
        label: "Heading",
        default: "Grooming and\nSelf Care",
      },
      {
        id: "body",
        type: "textarea",
        label: "Description",
        default:
          "The ultimate arsenal for the modern gentleman. Precision essentials built to keep you sharp, confident, and ready for every day.",
      },
      {
        id: "ctaLabel",
        type: "text",
        label: "Link label",
        default: "Explore Collection",
      },
      {
        id: "ctaHref",
        type: "url",
        label: "Link destination",
        default: "/categories",
      },
      {
        id: "imageUrl",
        type: "image_picker",
        label: "Editorial image",
        default: "/templates/gents/spotlight-grooming.jpg",
      },
      {
        id: "imagePosition",
        type: "select",
        label: "Image position",
        default: "left",
        options: [
          { value: "left", label: "Left" },
          { value: "right", label: "Right" },
        ],
      },
      {
        id: "imageAspect",
        type: "select",
        label: "Image aspect ratio",
        default: "4/5",
        options: [
          { value: "4/5", label: "Portrait (4:5)" },
          { value: "square", label: "Square (1:1)" },
          { value: "4/3", label: "Landscape (4:3)" },
        ],
      },
      {
        id: "showCta",
        type: "checkbox",
        label: "Show action link",
        default: true,
      },
      {
        id: "backgroundColor",
        type: "color",
        label: "Background override",
        default: "",
      },
      {
        id: "textColor",
        type: "color",
        label: "Text color override",
        default: "",
      },
      GENTS_PADDING_Y_SETTING,
      {
        id: "colorScheme",
        type: "color_scheme",
        label: "Color scheme",
        default: "scheme-1",
        options: [
          { value: "scheme-1", label: "Gallery Off-White" },
          { value: "scheme-2", label: "Warm Linen" },
          { value: "scheme-3", label: "Charcoal Reserve" },
        ],
      },
    ],
    editableNodes: [
      { id: "$section-eyebrow", label: "Eyebrow", kind: "text" },
      { id: "$section-heading", label: "Heading", kind: "heading" },
      { id: "$section-body", label: "Description", kind: "text" },
      {
        id: "$section-cta-marker",
        label: "Action Marker",
        kind: "icon",
        defaultIconName: "square",
      },
      { id: "$section-cta", label: "Action Link", kind: "button" },
    ],
    presets: [{ name: "Editorial Spotlight" }],
  },

  "tabbed-collections": {
    type: "tabbed-collections",
    name: "Tabbed Collections",
    category: "Merchandising",
    description:
      "Centered heading with instant category filter tabs above a horizontal product rail.",
    settings: [
      {
        id: "heading",
        type: "text",
        label: "Heading",
        default: "Featured Collections",
      },
      {
        id: "limit",
        type: "range",
        label: "Maximum products per tab",
        min: 4,
        max: 12,
        step: 1,
        default: 8,
      },
      {
        id: "showAllTab",
        type: "checkbox",
        label: "Show 'All' tab",
        default: true,
      },
      {
        id: "allTabLabel",
        type: "text",
        label: "'All' tab label",
        default: "All",
      },
      {
        id: "emptyText",
        type: "text",
        label: "Empty state text",
        default: "No items available in this collection yet.",
      },
      {
        id: "backgroundColor",
        type: "color",
        label: "Background color",
        default: "",
      },
      GENTS_COLOR_SCHEME_SETTING,
      GENTS_PADDING_Y_SETTING,
      ...GENTS_CARD_OPTION_SETTINGS,
    ],
    editableNodes: [
      { id: "$section-heading", label: "Heading", kind: "heading" },
    ],
    presets: [{ name: "Tabbed Collections" }],
  },

  "brand-manifesto": {
    type: "brand-manifesto",
    name: "Brand Manifesto",
    category: "Story",
    description:
      "Monumental two-column uppercase editorial statement alternating muted and full-contrast phrases.",
    settings: [
      {
        id: "label",
        type: "text",
        label: "Side label",
        default: "The Brand",
      },
      {
        id: "prefixText",
        type: "text",
        label: "Opening phrase",
        default: "{{ store.name }} IS THE STANDARD FOR THE",
      },
      {
        id: "highlight1",
        type: "text",
        label: "Highlight 1",
        default: "VISION-DRIVEN MODERN MAN",
      },
      {
        id: "middleText",
        type: "text",
        label: "Middle phrase",
        default: ". WE CURATE REFINED MENSWEAR, ACCESSORIES, AND ESSENTIALS THAT EMBODY",
      },
      {
        id: "highlight2",
        type: "text",
        label: "Highlight 2",
        default: "CALM CONFIDENCE",
      },
      {
        id: "suffixText",
        type: "text",
        label: "Closing phrase",
        default: ", INTENTIONAL LIVING, AND",
      },
      {
        id: "highlight3",
        type: "text",
        label: "Highlight 3",
        default: "TIMELESS STYLE",
      },
      {
        id: "backgroundColor",
        type: "color",
        label: "Background color",
        default: "",
      },
      GENTS_COLOR_SCHEME_SETTING,
      GENTS_PADDING_Y_SETTING,
    ],
    editableNodes: [
      { id: "$section-label", label: "Side Label", kind: "text" },
      { id: "$section-statement", label: "Manifesto Statement", kind: "heading" },
    ],
    presets: [{ name: "Brand Manifesto" }],
  },

  "dual-lookbook": {
    type: "dual-lookbook",
    name: "Dual Image Lookbook",
    category: "Story",
    description:
      "Editorial resort-style campaign pairing copy and superscript edition tag with two portrait photos.",
    settings: [
      {
        id: "eyebrow",
        type: "text",
        label: "Top label",
        default: "The Resort Collection",
      },
      {
        id: "heading",
        type: "text",
        label: "Heading",
        default: "The Signature Edit",
      },
      {
        id: "editionTag",
        type: "text",
        label: "Edition tag",
        default: "SS-26",
      },
      {
        id: "body",
        type: "textarea",
        label: "Description",
        default:
          "Engineered for the art of unwinding. Hand-selected textures and refined silhouettes designed to anchor your off-duty wardrobe.",
      },
      {
        id: "ctaLabel",
        type: "text",
        label: "Button label",
        default: "Shop Collection",
      },
      {
        id: "ctaHref",
        type: "url",
        label: "Button link",
        default: "/categories",
      },
      {
        id: "image1Url",
        type: "image_picker",
        label: "Lookbook photo 1",
        default:
          "https://images.unsplash.com/photo-1603487742131-4160ec999306?auto=format&fit=crop&q=80&w=800",
      },
      {
        id: "image2Url",
        type: "image_picker",
        label: "Lookbook photo 2",
        default:
          "https://images.unsplash.com/photo-1562183241-b937e95585b6?auto=format&fit=crop&q=80&w=800",
      },
      {
        id: "imageHeight",
        type: "select",
        label: "Gallery height",
        default: "medium",
        options: [
          { value: "compact", label: "Compact" },
          { value: "medium", label: "Balanced" },
          { value: "tall", label: "Tall" },
        ],
      },
      {
        id: "showSlashAccent",
        type: "checkbox",
        label: "Show slash accent",
        default: true,
      },
      {
        id: "showEditionTag",
        type: "checkbox",
        label: "Show edition tag",
        default: true,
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
        label: "Background override",
        default: "",
      },
      {
        id: "textColor",
        type: "color",
        label: "Text color override",
        default: "",
      },
      GENTS_PADDING_Y_SETTING,
      {
        id: "colorScheme",
        type: "color_scheme",
        label: "Color scheme",
        default: "scheme-2",
        options: [
          { value: "scheme-1", label: "Gallery Off-White" },
          { value: "scheme-2", label: "Warm Linen" },
          { value: "scheme-3", label: "Charcoal Reserve" },
        ],
      },
    ],
    editableNodes: [
      { id: "$section-eyebrow", label: "Top Label", kind: "text" },
      { id: "$section-slash", label: "Slash Accent", kind: "text" },
      { id: "$section-heading", label: "Heading", kind: "heading" },
      { id: "$section-edition", label: "Edition Tag", kind: "text" },
      { id: "$section-body", label: "Description", kind: "text" },
      { id: "$section-cta", label: "Shop Button", kind: "button" },
    ],
    presets: [{ name: "Dual Image Lookbook" }],
  },

  "social-strip": {
    type: "social-strip",
    name: "Social Lookbook Strip",
    category: "Story",
    description:
      "Horizontal square gallery strip displaying Instagram handle and curated social tiles.",
    maxBlocks: 8,
    settings: [
      {
        id: "handle",
        type: "text",
        label: "Social handle",
        default: "@{{ store.name }}",
      },
      {
        id: "linkLabel",
        type: "text",
        label: "Profile link label",
        default: "Follow Us On Instagram",
      },
      {
        id: "profileHref",
        type: "url",
        label: "Profile URL",
        default: "https://instagram.com",
      },
      {
        id: "showProfileLink",
        type: "checkbox",
        label: "Show profile link",
        default: true,
      },
      {
        id: "hoverIcon",
        type: "icon_picker",
        label: "Tile hover icon",
        default: "instagram",
      },
      {
        id: "backgroundColor",
        type: "color",
        label: "Background color",
        default: "",
      },
      GENTS_COLOR_SCHEME_SETTING,
      GENTS_PADDING_Y_SETTING,
    ],
    editableNodes: [
      {
        id: "$section-icon",
        label: "Social Icon",
        kind: "icon",
        defaultIconName: "instagram",
      },
      { id: "$section-handle", label: "Social Handle", kind: "text" },
      { id: "$section-link", label: "Profile Link", kind: "button" },
    ],
    blocks: [
      {
        type: "post",
        name: "Gallery Tile",
        settings: [
          {
            id: "imageUrl",
            type: "image_picker",
            label: "Image",
            default:
              "https://images.unsplash.com/photo-1503342394128-c104d54dba01?auto=format&fit=crop&q=80&w=600",
          },
          {
            id: "href",
            type: "url",
            label: "Post URL",
            default: "https://instagram.com",
          },
          {
            id: "caption",
            type: "text",
            label: "Alt text",
            default: "Editorial lookbook",
          },
        ],
      },
    ],
    presets: [
      {
        name: "Social Lookbook Strip",
        blocks: [
          {
            type: "post",
            settings: {
              imageUrl:
                "https://images.unsplash.com/photo-1503342394128-c104d54dba01?auto=format&fit=crop&q=80&w=600",
              href: "https://instagram.com",
              caption: "Editorial look 1",
            },
          },
          {
            type: "post",
            settings: {
              imageUrl:
                "https://images.unsplash.com/photo-1503341455253-b2e723bb3dbb?auto=format&fit=crop&q=80&w=600",
              href: "https://instagram.com",
              caption: "Editorial look 2",
            },
          },
          {
            type: "post",
            settings: {
              imageUrl: "/templates/gents/spotlight-grooming.jpg",
              href: "https://instagram.com",
              caption: "Editorial look 3",
            },
          },
          {
            type: "post",
            settings: {
              imageUrl: "/templates/gents/spotlight-lifestyle.jpg",
              href: "https://instagram.com",
              caption: "Editorial look 4",
            },
          },
          {
            type: "post",
            settings: {
              imageUrl: "/templates/gents/spotlight-carry.jpg",
              href: "https://instagram.com",
              caption: "Editorial look 5",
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
    description: "Focused monochrome typography block for notes, policies, or announcements.",
    settings: [
      {
        id: "eyebrow",
        type: "text",
        label: "Eyebrow label",
        default: "",
      },
      {
        id: "heading",
        type: "text",
        label: "Heading",
        default: "Built with Intention",
      },
      {
        id: "body",
        type: "richtext",
        label: "Statement copy",
        default: "Share brand ethos, sizing notes, or shipping details in clean editorial type.",
      },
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
      {
        id: "backgroundColor",
        type: "color",
        label: "Background color",
        default: "",
      },
      GENTS_COLOR_SCHEME_SETTING,
      GENTS_PADDING_Y_SETTING,
    ],
    editableNodes: [
      { id: "$section-eyebrow", label: "Eyebrow", kind: "text" },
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
    description: "Expandable monochrome editorial questions and answers.",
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
        default: "Answers on delivery, sizing, and care",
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
      GENTS_COLOR_SCHEME_SETTING,
      GENTS_PADDING_Y_SETTING,
    ],
    editableNodes: [
      { id: "$section-heading", label: "Heading", kind: "heading" },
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
            default: "How fast is delivery?",
          },
          {
            id: "answer",
            type: "textarea",
            label: "Answer",
            default: "Orders ship within 1–3 business days with tracking updates sent directly to you.",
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
              answer: "Orders ship within 1–3 business days with tracking updates sent directly to you.",
            },
          },
          {
            type: "question",
            settings: {
              question: "What is your return policy?",
              answer: "Unworn items in original condition may be exchanged or returned within 30 days.",
            },
          },
        ],
      },
    ],
  },

  "main-about": {
    type: "main-about",
    name: "Editorial About Story",
    category: "Page Core",
    description:
      "Multi-band brand story page with hero, manifesto, philosophy split, pillars, and concierge CTA.",
    limit: 1,
    enabledOn: { templates: ["about"] },
    maxBlocks: 6,
    blocks: [
      {
        type: "pillar",
        name: "Brand Pillar",
        settings: [
          {
            id: "icon",
            type: "icon_picker",
            label: "Icon",
            default: "shield",
          },
          {
            id: "title",
            type: "text",
            label: "Title",
            default: "Uncompromising Quality",
          },
          {
            id: "body",
            type: "textarea",
            label: "Description",
            default: "Built to endure with intentional materials and refined craft.",
          },
        ],
      },
    ],
    settings: [
      { id: "showHero", type: "checkbox", label: "Show hero band", default: true },
      { id: "showManifesto", type: "checkbox", label: "Show manifesto band", default: true },
      { id: "showPhilosophy", type: "checkbox", label: "Show philosophy band", default: true },
      { id: "showPillars", type: "checkbox", label: "Show pillars band", default: true },
      { id: "showConcierge", type: "checkbox", label: "Show concierge CTA band", default: true },
      {
        id: "heroImageOpacity",
        type: "range",
        label: "Hero image opacity (%)",
        min: 10,
        max: 100,
        step: 5,
        default: 40,
      },
      ...buildOverlayOS2Settings({
        defaultStyle: "solid",
        defaultOpacity: 35,
        defaultColor: "#000000",
        label: "Hero Overlay",
      }),
      {
        id: "philosophyCtaLabel",
        type: "text",
        label: "Philosophy link label",
        default: "Explore The Collection",
      },
      {
        id: "philosophyCtaHref",
        type: "url",
        label: "Philosophy link URL",
        default: "/categories",
      },
      {
        id: "ctaButtonHref",
        type: "url",
        label: "Concierge button URL override",
        placeholder: "Leave blank to use store email",
        default: "",
      },
      {
        id: "journalCtaLabel",
        type: "text",
        label: "Secondary card button label",
        default: "Browse Collection",
      },
      {
        id: "conciergeBgColor",
        type: "color",
        label: "Concierge band background",
        default: "",
      },
      GENTS_PADDING_Y_SETTING,
      {
        id: "heroTitle",
        type: "textarea",
        label: "Hero title",
        default: "/More Than\nA Store.\nA Standard.",
      },
      {
        id: "heroCtaLabel",
        type: "text",
        label: "Hero link label",
        default: "Discover Our Vision",
      },
      {
        id: "heroImage",
        type: "image_picker",
        label: "Hero image",
        default: "/templates/gents/hero.jpg",
      },
      {
        id: "manifestoLabel",
        type: "text",
        label: "Manifesto label",
        default: "The Manifesto",
      },
      {
        id: "manifestoPrefix",
        type: "text",
        label: "Manifesto opening",
        default: "{{ store.name }} IS THE PREMIER LIFESTYLE DESTINATION FOR THE",
      },
      {
        id: "manifestoHighlight1",
        type: "text",
        label: "Manifesto highlight 1",
        default: "VISION-DRIVEN MAN",
      },
      {
        id: "manifestoMiddle",
        type: "text",
        label: "Manifesto middle",
        default: ". BUILT FOR THOSE WHO DEMAND",
      },
      {
        id: "manifestoHighlight2",
        type: "text",
        label: "Manifesto highlight 2",
        default: "UNCOMPROMISING QUALITY",
      },
      {
        id: "manifestoSuffix",
        type: "text",
        label: "Manifesto closing",
        default: "AND TIMELESS SOPHISTICATION OVER FLEETING TRENDS.",
      },
      {
        id: "philosophyEyebrow",
        type: "text",
        label: "Philosophy eyebrow",
        default: "Our Philosophy",
      },
      {
        id: "philosophyHeading",
        type: "textarea",
        label: "Philosophy heading",
        default: "INTENTIONAL\nLIVING",
      },
      {
        id: "philosophyBody",
        type: "textarea",
        label: "Philosophy copy",
        default:
          "We present a meticulously curated portfolio of menswear, distinct accessories, and foundational essentials. Every piece is chosen to reflect calm confidence and an intentional approach to living.",
      },
      {
        id: "philosophyImage",
        type: "image_picker",
        label: "Philosophy image",
        default: "/templates/gents/about-curation.jpg",
      },
      {
        id: "pillarsLabel",
        type: "text",
        label: "Pillars label",
        default: "Pillars of the Brand",
      },
      {
        id: "pillarsStatement",
        type: "textarea",
        label: "Pillars intro",
        default:
          "We operate on three distinct principles that dictate every product we source and every interaction we have: Quality, Style and Decency.",
      },
      {
        id: "pillar1Title",
        type: "text",
        label: "Pillar 1 title",
        default: "Uncompromising Quality",
      },
      {
        id: "pillar1Body",
        type: "textarea",
        label: "Pillar 1 copy",
        default:
          "We partner exclusively with makers who prioritize premium materials and meticulous craftsmanship. If it is not built to endure, it does not belong here.",
      },
      {
        id: "pillar2Title",
        type: "text",
        label: "Pillar 2 title",
        default: "Purposeful Design",
      },
      {
        id: "pillar2Body",
        type: "textarea",
        label: "Pillar 2 copy",
        default:
          "Function dictates form. Every item you carry and wear should elevate your daily rituals with maximum utility and minimalist aesthetics.",
      },
      {
        id: "pillar3Title",
        type: "text",
        label: "Pillar 3 title",
        default: "Timeless Style",
      },
      {
        id: "pillar3Body",
        type: "textarea",
        label: "Pillar 3 copy",
        default:
          "We ignore the noise of fast fashion. Our curation focuses on enduring silhouettes and neutral palettes that stay relevant year after year.",
      },
      {
        id: "ctaHeading",
        type: "textarea",
        label: "Concierge heading",
        default: "ELEVATE\nYOUR\nSTANDARD",
      },
      {
        id: "ctaBody",
        type: "textarea",
        label: "Concierge copy",
        default:
          "Whether you are rebuilding your wardrobe or searching for the perfect statement piece, our team is ready to assist you.",
      },
      {
        id: "ctaButtonLabel",
        type: "text",
        label: "Concierge button label",
        default: "Contact Concierge",
      },
      {
        id: "journalHeading",
        type: "text",
        label: "Secondary card label",
        default: "Visit Our Catalog",
      },
      {
        id: "journalBody",
        type: "textarea",
        label: "Secondary card copy",
        default:
          "Explore our latest curated arrivals built for intentional living and timeless utility.",
      },
      {
        id: "journalHref",
        type: "url",
        label: "Secondary card link",
        default: "/categories",
      },
    ],
    editableNodes: [
      { id: "$section-hero-title", label: "Hero Title", kind: "heading" },
      { id: "$section-hero-cta", label: "Hero Label", kind: "text" },
      { id: "$section-manifesto-label", label: "Manifesto Label", kind: "text" },
      { id: "$section-manifesto-body", label: "Manifesto Statement", kind: "heading" },
      { id: "$section-philosophy-eyebrow", label: "Philosophy Eyebrow", kind: "text" },
      { id: "$section-philosophy-heading", label: "Philosophy Heading", kind: "heading" },
      { id: "$section-philosophy-body", label: "Philosophy Copy", kind: "text" },
      {
        id: "$section-philosophy-marker",
        label: "Philosophy Marker",
        kind: "icon",
        defaultIconName: "square",
      },
      { id: "$section-philosophy-cta", label: "Philosophy Link", kind: "button" },
      { id: "$section-pillars-label", label: "Pillars Label", kind: "text" },
      { id: "$section-pillars-statement", label: "Pillars Statement", kind: "heading" },
      {
        id: "$section-pillar-1-icon",
        label: "Pillar 1 Icon",
        kind: "icon",
        defaultIconName: "shield",
      },
      { id: "$section-pillar-1-title", label: "Pillar 1 Title", kind: "heading" },
      { id: "$section-pillar-1-body", label: "Pillar 1 Copy", kind: "text" },
      {
        id: "$section-pillar-2-icon",
        label: "Pillar 2 Icon",
        kind: "icon",
        defaultIconName: "layers",
      },
      { id: "$section-pillar-2-title", label: "Pillar 2 Title", kind: "heading" },
      { id: "$section-pillar-2-body", label: "Pillar 2 Copy", kind: "text" },
      {
        id: "$section-pillar-3-icon",
        label: "Pillar 3 Icon",
        kind: "icon",
        defaultIconName: "compass",
      },
      { id: "$section-pillar-3-title", label: "Pillar 3 Title", kind: "heading" },
      { id: "$section-pillar-3-body", label: "Pillar 3 Copy", kind: "text" },
      { id: "$section-cta-heading", label: "Concierge Heading", kind: "heading" },
      { id: "$section-cta-body", label: "Concierge Copy", kind: "text" },
      { id: "$section-concierge-cta", label: "Concierge Button", kind: "button" },
      { id: "$section-journal-heading", label: "Catalog Card Label", kind: "text" },
      { id: "$section-journal-body", label: "Catalog Card Copy", kind: "heading" },
      { id: "$section-journal-cta", label: "Catalog Card Link", kind: "button" },
    ],
    presets: [{ name: "Editorial About Story" }],
  },

  "main-categories-index": {
    type: "main-categories-index",
    name: "Collections & Catalog Browser",
    category: "Page Core",
    description:
      "Alternating 50/50 editorial collections view paired with a searchable, paginated All Products grid.",
    limit: 1,
    enabledOn: { templates: ["categories-index"] },
    settings: [
      {
        id: "heading",
        type: "text",
        label: "Page heading",
        default: "Our Collections",
      },
      {
        id: "subtitle",
        type: "textarea",
        label: "Page subtitle",
        default:
          "A curated selection of our finest pieces, meticulously categorized for the modern gentleman. Discover timeless aesthetics and uncompromising quality.",
      },
      {
        id: "defaultView",
        type: "select",
        label: "Default view",
        default: "collections",
        options: [
          { value: "collections", label: "Editorial Collections" },
          { value: "all-products", label: "All Products Grid" },
        ],
      },
      {
        id: "columns",
        type: "select",
        label: "Desktop product columns",
        default: "4",
        options: [
          { value: "2", label: "2 Columns" },
          { value: "3", label: "3 Columns" },
          { value: "4", label: "4 Columns" },
        ],
      },
      { id: "showViewSwitcher", type: "checkbox", label: "Show Collections / All toggle", default: true },
      { id: "collectionsTabLabel", type: "text", label: "Collections tab label", default: "Collections" },
      { id: "allProductsTabLabel", type: "text", label: "All products tab label", default: "All Products" },
      { id: "allProductsHeading", type: "text", label: "All products heading", default: "All Products" },
      { id: "collectionsEyebrow", type: "text", label: "Collections eyebrow", default: "Curated Index" },
      { id: "allProductsEyebrow", type: "text", label: "All products eyebrow", default: "Full Catalogue" },
      { id: "showSearchBar", type: "checkbox", label: "Show search bar", default: true },
      { id: "searchPlaceholder", type: "text", label: "Search placeholder", default: "SEARCH BY NAME OR CATEGORY..." },
      { id: "itemsPerPage", type: "range", label: "Products per page", min: 4, max: 24, step: 4, default: 12 },
      { id: "collectionCtaLabel", type: "text", label: "Collection card link label", default: "Explore Collection" },
      { id: "emptyCollectionsTitle", type: "text", label: "Empty collections title", default: "No Collections Found" },
      { id: "emptyCollectionsBody", type: "text", label: "Empty collections message", default: "We are currently updating our catalog. Please check back soon." },
      { id: "emptyProductsText", type: "text", label: "No products found text", default: "No products found." },
      { id: "backgroundColor", type: "color", label: "Background color", default: "" },
      GENTS_PADDING_Y_SETTING,
      ...GENTS_CARD_OPTION_SETTINGS,
    ],
    editableNodes: [
      {
        id: "$section-eyebrow-icon",
        label: "Eyebrow Icon",
        kind: "icon",
        defaultIconName: "layers",
      },
      { id: "$section-eyebrow", label: "Eyebrow Label", kind: "text" },
      { id: "$section-heading", label: "Page Heading", kind: "heading" },
      { id: "$section-subtitle", label: "Page Subtitle", kind: "text" },
    ],
    presets: [{ name: "Collections & Catalog Browser" }],
  },

  "main-category": {
    type: "main-category",
    name: "Collection Header & Grid",
    category: "Page Core",
    description:
      "Centered collection header with live search bar, sharp product grid, and pagination controls.",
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
        id: "itemsPerPage",
        type: "range",
        label: "Products per page",
        min: 4,
        max: 16,
        step: 4,
        default: 8,
      },
      { id: "showBreadcrumb", type: "checkbox", label: "Show breadcrumb", default: false },
      { id: "showDescription", type: "checkbox", label: "Show collection description", default: true },
      { id: "showItemCount", type: "checkbox", label: "Show product count", default: true },
      { id: "showBanner", type: "checkbox", label: "Show banner image", default: false },
      { id: "fallbackBannerImage", type: "image_picker", label: "Fallback banner image", default: "" },
      { id: "showSearchBar", type: "checkbox", label: "Show search bar", default: true },
      { id: "searchPlaceholder", type: "text", label: "Search placeholder", default: "" },
      { id: "emptyText", type: "text", label: "Empty collection text", default: "No products found in this collection." },
      { id: "backgroundColor", type: "color", label: "Background color", default: "" },
      GENTS_PADDING_Y_SETTING,
      ...GENTS_CARD_OPTION_SETTINGS,
    ],
    editableNodes: [
      {
        id: "$section-eyebrow-icon",
        label: "Eyebrow Icon",
        kind: "icon",
        defaultIconName: "layers",
      },
      { id: "$section-eyebrow", label: "Eyebrow Label", kind: "text" },
      { id: "$section-title", label: "Collection Title", kind: "heading", readOnly: true },
    ],
    presets: [{ name: "Collection Header & Grid" }],
  },

  "main-product": {
    type: "main-product",
    name: "Main Product",
    category: "Page Core",
    description:
      "Editorial 60/40 product page with snap-scroll gallery, sticky purchase panel, accordions, and related rail.",
    limit: 1,
    enabledOn: { templates: ["product-detail"] },
    maxBlocks: 10,
    settings: [
      {
        id: "galleryAspect",
        type: "select",
        label: "Image aspect ratio",
        default: "portrait",
        options: [
          { value: "portrait", label: "Portrait (4:5)" },
          { value: "square", label: "Square (1:1)" },
        ],
      },
      {
        id: "showRecommended",
        type: "checkbox",
        label: "Show related products rail",
        default: true,
      },
      { id: "recommendedEyebrow", type: "text", label: "Related eyebrow", default: "Complete The Look" },
      { id: "recommendedHeading", type: "text", label: "Related heading", default: "You May Also Like" },
      { id: "recommendedLimit", type: "range", label: "Related products limit", min: 2, max: 8, step: 1, default: 4 },
      { id: "showBreadcrumb", type: "checkbox", label: "Show breadcrumb bar", default: true },
      { id: "breadcrumbHomeLabel", type: "text", label: "Breadcrumb home label", default: "Home" },
      { id: "showImageCounter", type: "checkbox", label: "Show gallery image counter", default: true },
      { id: "showStickyMobileBar", type: "checkbox", label: "Show sticky mobile buy bar", default: true },
      { id: "showShipping", type: "checkbox", label: "Show shipping accordion", default: true },
      { id: "shippingTitle", type: "text", label: "Shipping accordion title", default: "Shipping & Returns" },
      {
        id: "shippingContent",
        type: "textarea",
        label: "Shipping & returns accordion",
        default:
          "Free shipping on qualifying orders. Delivery within 3-5 business days. 30-day return policy for unworn items with original tags attached.",
      },
      { id: "showWarranty", type: "checkbox", label: "Show warranty accordion", default: true },
      { id: "warrantyTitle", type: "text", label: "Warranty accordion title", default: "Warranty" },
      {
        id: "warrantyContent",
        type: "textarea",
        label: "Warranty accordion",
        default:
          "Backed by our 2-Year durability guarantee. We will repair or replace any manufacturing defects.",
      },
      { id: "backgroundColor", type: "color", label: "Background color", default: "" },
      GENTS_PADDING_Y_SETTING,
    ],
    editableNodes: [
      { id: "$section-recommended-eyebrow", label: "Related Eyebrow", kind: "text" },
      { id: "$section-recommended-heading", label: "Related Heading", kind: "heading" },
    ],
    blocks: [
      { type: "title", name: "Product Title", limit: 1, settings: [] },
      { type: "price", name: "Price", limit: 1, settings: [] },
      { type: "description", name: "Description", limit: 1, settings: [] },
      {
        type: "variant_picker",
        name: "Variant Selector",
        limit: 1,
        settings: [
          {
            id: "label",
            type: "text",
            label: "Selector label",
            default: "Select Option",
          },
        ],
      },
      {
        type: "buy_buttons",
        name: "Add to Cart & Buy Now",
        limit: 1,
        settings: [
          {
            id: "ctaLabel",
            type: "text",
            label: "Add button label",
            default: "Add to Cart",
          },
          {
            id: "addedLabel",
            type: "text",
            label: "Added confirmation label",
            default: "Added to Bag",
          },
          {
            id: "soldOutLabel",
            type: "text",
            label: "Sold out label",
            default: "Out of Stock",
          },
          {
            id: "showBuyNow",
            type: "checkbox",
            label: "Show Buy It Now button",
            default: true,
          },
          {
            id: "buyNowLabel",
            type: "text",
            label: "Buy now button label",
            default: "Buy It Now",
          },
        ],
      },
      { type: "trust_badges", name: "Trust Badges", limit: 1, settings: [] },
      { type: "accordions", name: "Shipping & Warranty", limit: 1, settings: [] },
      {
        type: "share",
        name: "Share Link",
        limit: 1,
        settings: [
          { id: "label", type: "text", label: "Copy link label", default: "Share Product" },
          { id: "copiedLabel", type: "text", label: "Copied label", default: "Link Copied" },
          { id: "showWhatsApp", type: "checkbox", label: "Show WhatsApp share", default: true },
          { id: "whatsappLabel", type: "text", label: "WhatsApp share label", default: "Share on WhatsApp" },
        ],
      },
    ],
    presets: [
      {
        name: "Main Product",
        blocks: [
          { type: "title" },
          { type: "price" },
          { type: "description" },
          { type: "variant_picker", settings: { label: "Select Option" } },
          {
            type: "buy_buttons",
            settings: { ctaLabel: "Add to Cart", buyNowLabel: "Buy It Now" },
          },
          { type: "trust_badges" },
          { type: "accordions" },
          { type: "share" },
        ],
      },
    ],
  },
} satisfies Record<string, OS2SectionSchema>;

export type GentsSectionType = keyof typeof OS2_SECTIONS;

const DEFAULT_HEADER_GROUP: OS2SectionGroupJson = {
  sections: {
    "announcement-1": {
      type: "announcement-bar",
      settings: {
        text: "Complimentary delivery on orders over ₦100,000",
        text2: "2-Year durability guarantee on all essentials",
        text3: "New season pieces now available",
        linkHref: "/categories",
      },
    },
    "header-1": {
      type: "header-navbar",
      settings: {
        sticky: true,
        showLogo: true,
        showBrandText: false,
        showSearch: true,
        showCartButton: true,
      },
    },
  },
  order: ["announcement-1", "header-1"],
};

const DEFAULT_FOOTER_GROUP: OS2SectionGroupJson = {
  sections: {
    "footer-1": {
      type: "footer-columns",
      settings: {
        tagline: "",
        showContact: true,
      },
    },
  },
  order: ["footer-1"],
};

const DEFAULT_HOME_TEMPLATE: OS2PageTemplateJson = {
  sections: {
    "hero-main": {
      type: "hero-banner",
      settings: {
        backgroundImage: "/templates/gents/hero.jpg",
        overlayStyle: "solid",
        overlayOpacity: 40,
        overlayColor: "#1A1C1C",
        alignment: "left",
        height: "tall",
      },
      blocks: {
        "hero-heading": {
          type: "heading",
          settings: {
            text: "{{ store.name }}\nCollections\nBuilt for Men",
          },
        },
        "hero-buttons": {
          type: "buttons",
          settings: {
            primaryLabel: "Explore Now",
            primaryHref: "/categories",
          },
        },
      },
      blockOrder: ["hero-heading", "hero-buttons"],
    },
    "values-main": {
      type: "values-ticker",
      settings: {
        autoRotateMobile: true,
      },
      blocks: {
        "val-1": {
          type: "value",
          settings: {
            icon: "sparkles",
            title: "Eco-Friendly",
            description:
              "Thoughtfully sourced materials designed with sustainability in mind.",
          },
        },
        "val-2": {
          type: "value",
          settings: {
            icon: "truck",
            title: "Free Shipping",
            description:
              "Complimentary delivery on all qualifying orders nationwide.",
          },
        },
        "val-3": {
          type: "value",
          settings: {
            icon: "shield-check",
            title: "2-Year Warranty",
            description:
              "We stand behind our durability. Repair or replace guaranteed.",
          },
        },
      },
      blockOrder: ["val-1", "val-2", "val-3"],
    },
    "categories-index-strip": {
      type: "editorial-category-list",
      settings: {
        description:
          "A hand-selected selection of the best selling products in our online store. Discover the favorite pieces of our community.",
        ctaLabel: "View All Products",
        ctaHref: "/categories",
        maxCategories: 6,
      },
    },
    "rail-new-arrivals": {
      type: "product-rail",
      settings: {
        heading: "New Arrivals",
        collectionSource: "recent",
        badgeLabel: "New",
        badgeTone: "dark",
        showPulseDot: false,
        ctaLabel: "More",
        ctaHref: "/categories",
        limit: 8,
      },
    },
    "spotlight-grooming": {
      type: "editorial-spotlight",
      settings: {
        eyebrow: "The Signature Collection",
        heading: "Grooming and\nSelf Care",
        body: "The ultimate grooming arsenal for the modern gentleman. Curated essentials built to keep you sharp, confident, and ready for every day.",
        ctaLabel: "Shop Grooming Kits",
        ctaHref: "/categories",
        imageUrl: "/templates/gents/spotlight-grooming.jpg",
        imagePosition: "left",
        colorScheme: "scheme-1",
      },
    },
    "rail-trending": {
      type: "product-rail",
      settings: {
        heading: "Trending Now",
        collectionSource: "featured",
        badgeLabel: "",
        badgeTone: "dark",
        showPulseDot: false,
        ctaLabel: "More",
        ctaHref: "/categories",
        limit: 8,
      },
    },
    "spotlight-lifestyle": {
      type: "editorial-spotlight",
      settings: {
        eyebrow: "Style Essentials",
        heading: "Accessories\nand Style",
        body: "From precision-crafted tools to refined everyday accessories, we source essentials built for durability, performance, and timeless style.",
        ctaLabel: "Explore Essentials",
        ctaHref: "/categories",
        imageUrl: "/templates/gents/spotlight-lifestyle.jpg",
        imagePosition: "right",
        colorScheme: "scheme-1",
      },
    },
    "rail-flash-sale": {
      type: "product-rail",
      settings: {
        heading: "Flash Sale",
        collectionSource: "hot-deals",
        badgeLabel: "SALE",
        badgeTone: "sale",
        showPulseDot: true,
        ctaLabel: "More",
        ctaHref: "/categories",
        limit: 8,
      },
    },
    "spotlight-carry": {
      type: "editorial-spotlight",
      settings: {
        eyebrow: "Exclusive Collection",
        heading: "Everyday\nCarry",
        body: "The essentials of everyday carry, refined. Durable, precision-built pieces balancing function, reliability, and timeless masculine style.",
        ctaLabel: "Explore The Reserve",
        ctaHref: "/categories",
        imageUrl: "/templates/gents/spotlight-carry.jpg",
        imagePosition: "right",
        colorScheme: "scheme-3",
      },
    },
    "featured-tabs": {
      type: "tabbed-collections",
      settings: {
        heading: "Featured Collections",
        limit: 8,
      },
    },
    "brand-story": {
      type: "brand-manifesto",
      settings: {
        label: "The Brand",
        prefixText: "{{ store.name }} IS THE STANDARD FOR THE",
        highlight1: "VISION-DRIVEN MODERN MAN",
        middleText:
          ". WE CURATE REFINED MENSWEAR, ACCESSORIES, AND ESSENTIALS THAT EMBODY",
        highlight2: "CALM CONFIDENCE",
        suffixText: ", INTENTIONAL LIVING, AND",
        highlight3: "TIMELESS STYLE",
      },
    },
    "lookbook-resort": {
      type: "dual-lookbook",
      settings: {
        eyebrow: "The Resort Collection",
        heading: "The Leather Palms",
        editionTag: "SS-26",
        body: "Engineered for the art of unwinding. Hand-cut full-grain leather paired with contoured comfort designed to anchor your off-duty wardrobe.",
        ctaLabel: "Shop Footwear",
        ctaHref: "/categories",
        image1Url:
          "https://images.unsplash.com/photo-1603487742131-4160ec999306?auto=format&fit=crop&q=80&w=800",
        image2Url:
          "https://images.unsplash.com/photo-1562183241-b937e95585b6?auto=format&fit=crop&q=80&w=800",
        colorScheme: "scheme-2",
      },
    },
    "social-gallery": {
      type: "social-strip",
      settings: {
        handle: "@{{ store.name }}",
        linkLabel: "Follow Us On Instagram",
        profileHref: "https://instagram.com",
      },
      blocks: {
        "post-1": {
          type: "post",
          settings: {
            imageUrl:
              "https://images.unsplash.com/photo-1503342394128-c104d54dba01?auto=format&fit=crop&q=80&w=600",
            href: "https://instagram.com",
            caption: "Look 1",
          },
        },
        "post-2": {
          type: "post",
          settings: {
            imageUrl:
              "https://images.unsplash.com/photo-1503341455253-b2e723bb3dbb?auto=format&fit=crop&q=80&w=600",
            href: "https://instagram.com",
            caption: "Look 2",
          },
        },
        "post-3": {
          type: "post",
          settings: {
            imageUrl: "/templates/gents/spotlight-grooming.jpg",
            href: "https://instagram.com",
            caption: "Look 3",
          },
        },
        "post-4": {
          type: "post",
          settings: {
            imageUrl: "/templates/gents/spotlight-lifestyle.jpg",
            href: "https://instagram.com",
            caption: "Look 4",
          },
        },
        "post-5": {
          type: "post",
          settings: {
            imageUrl: "/templates/gents/spotlight-carry.jpg",
            href: "https://instagram.com",
            caption: "Look 5",
          },
        },
      },
      blockOrder: ["post-1", "post-2", "post-3", "post-4", "post-5"],
    },
  },
  order: [
    "hero-main",
    "values-main",
    "categories-index-strip",
    "rail-new-arrivals",
    "spotlight-grooming",
    "rail-trending",
    "spotlight-lifestyle",
    "rail-flash-sale",
    "spotlight-carry",
    "featured-tabs",
    "brand-story",
    "lookbook-resort",
    "social-gallery",
  ],
};

const DEFAULT_ABOUT_TEMPLATE: OS2PageTemplateJson = {
  sections: {
    "about-core": {
      type: "main-about",
      settings: {
        heroTitle: "/More Than\nA Store.\nA Standard.",
        heroCtaLabel: "Discover Our Vision",
        heroImage: "/templates/gents/hero.jpg",
        manifestoLabel: "The Manifesto",
        manifestoPrefix:
          "{{ store.name }} IS THE PREMIER LIFESTYLE DESTINATION FOR THE",
        manifestoHighlight1: "VISION-DRIVEN MAN",
        manifestoMiddle: ". BUILT FOR THOSE WHO DEMAND",
        manifestoHighlight2: "UNCOMPROMISING QUALITY",
        manifestoSuffix: "AND TIMELESS SOPHISTICATION OVER FLEETING TRENDS.",
        philosophyEyebrow: "Our Philosophy",
        philosophyHeading: "INTENTIONAL\nLIVING",
        philosophyBody:
          "We present a meticulously curated portfolio of menswear, distinct accessories, and foundational essentials. Every piece is chosen to reflect calm confidence and an intentional approach to living.",
        philosophyImage: "/templates/gents/about-curation.jpg",
        pillarsLabel: "Pillars of the Brand",
        pillarsStatement:
          "We operate on three distinct principles that dictate every product we source and every interaction we have: Quality, Style and Decency.",
        pillar1Title: "Uncompromising Quality",
        pillar1Body:
          "We partner exclusively with makers who prioritize premium materials and meticulous craftsmanship. If it is not built to endure, it does not belong here.",
        pillar2Title: "Purposeful Design",
        pillar2Body:
          "Function dictates form. Every item you carry and wear should elevate your daily rituals with maximum utility and minimalist aesthetics.",
        pillar3Title: "Timeless Style",
        pillar3Body:
          "We ignore the noise of fast fashion. Our curation focuses on enduring silhouettes and neutral palettes that stay relevant year after year.",
        ctaHeading: "ELEVATE\nYOUR\nSTANDARD",
        ctaBody:
          "Whether you are rebuilding your wardrobe or searching for the perfect statement piece, our team is ready to assist you.",
        ctaButtonLabel: "Contact Concierge",
        journalHeading: "Visit Our Catalog",
        journalBody:
          "Explore our latest curated arrivals built for intentional living and timeless utility.",
        journalHref: "/categories",
      },
    },
  },
  order: ["about-core"],
};

const DEFAULT_CATEGORIES_INDEX_TEMPLATE: OS2PageTemplateJson = {
  sections: {
    "catalog-core": {
      type: "main-categories-index",
      settings: {
        heading: "Our Collections",
        subtitle:
          "A curated selection of our finest pieces, meticulously categorized for the modern gentleman. Discover timeless aesthetics and uncompromising quality.",
        defaultView: "collections",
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
        itemsPerPage: 8,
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
        galleryAspect: "portrait",
        showRecommended: true,
        shippingContent:
          "Free shipping on qualifying orders. Delivery within 3-5 business days. 30-day return policy for unworn items with original tags attached.",
        warrantyContent:
          "Backed by our 2-Year durability guarantee. We will repair or replace any manufacturing defects.",
      },
      blocks: {
        "p-title": { type: "title", settings: {} },
        "p-price": { type: "price", settings: {} },
        "p-desc": { type: "description", settings: {} },
        "p-variants": {
          type: "variant_picker",
          settings: { label: "Select Option" },
        },
        "p-buy": {
          type: "buy_buttons",
          settings: { ctaLabel: "Add to Cart", buyNowLabel: "Buy It Now" },
        },
        "p-trust": { type: "trust_badges", settings: {} },
        "p-acc": { type: "accordions", settings: {} },
        "p-share": { type: "share", settings: {} },
      },
      blockOrder: [
        "p-title",
        "p-price",
        "p-desc",
        "p-variants",
        "p-buy",
        "p-trust",
        "p-acc",
        "p-share",
      ],
    },
  },
  order: ["product-core"],
};

const DEFAULT_CUSTOM_PAGE_TEMPLATE: OS2PageTemplateJson = {
  sections: {
    "custom-manifesto": {
      type: "brand-manifesto",
      settings: {
        label: "Editorial",
        prefixText: "BUILT FOR",
        highlight1: "{{ store.name }}",
        middleText: ". ADD SPOTLIGHTS, PRODUCT RAILS, OR",
        highlight2: "LOOKBOOK STRIPS",
        suffixText: "TO TELL YOUR",
        highlight3: "BRAND STORY",
      },
    },
  },
  order: ["custom-manifesto"],
};

export const GENTS_MANIFEST: TemplateManifestV2 = {
  id: "gents",
  name: "Gents Editorial",
  description:
    "Sharp monochrome menswear and lifestyle storefront with monumental editorial headlines, staggered category index, spotlight splits, and live search.",
  version: 1,
  engineVersion: 2,
  previewImage: "/templates/gents.png",
  accessTier: "free",
  googleFonts: [
    "Plus Jakarta Sans:ital,wght@0,500;0,600;0,700;1,500;1,700",
    "Inter:wght@400;500;600;700",
  ],
  brandDefaults: {
    primaryColor: "#171717",
    secondaryColor: "#787574",
    backgroundColor: "#FAFAFA",
    textColor: "#171717",
    headingFont: "'Plus Jakarta Sans', Inter, sans-serif",
    bodyFont: "Inter, sans-serif",
    borderRadius: "sharp",
    navbarHeight: "64px",
  },
  colorSchemes: {
    "scheme-1": {
      id: "scheme-1",
      label: "Gallery Off-White",
      background: "#FAFAFA",
      surface: "#FFFFFF",
      text: "#171717",
      accent: "#171717",
    },
    "scheme-2": {
      id: "scheme-2",
      label: "Warm Linen",
      background: "#E6E4DF",
      surface: "#F5F5F5",
      text: "#171717",
      accent: "#171717",
    },
    "scheme-3": {
      id: "scheme-3",
      label: "Charcoal Reserve",
      background: "#171717",
      surface: "#222222",
      text: "#FFFFFF",
      accent: "#FFFFFF",
    },
  },
  presets: [
    {
      id: "editorial-monochrome",
      name: "Editorial Monochrome",
      description: "Gallery off-white canvas with charcoal ink and sharp edges",
      settingsData: {
        primaryColor: "#171717",
        secondaryColor: "#787574",
        backgroundColor: "#FAFAFA",
        textColor: "#171717",
        headingFont: "'Plus Jakarta Sans', Inter, sans-serif",
        bodyFont: "Inter, sans-serif",
        borderRadius: "sharp",
      },
    },
    {
      id: "warm-linen",
      name: "Warm Linen",
      description: "Soft parchment surface paired with serif editorial display",
      settingsData: {
        primaryColor: "#BC5633",
        secondaryColor: "#78716C",
        backgroundColor: "#FAF8F5",
        textColor: "#1C1917",
        headingFont: "'Playfair Display', serif",
        bodyFont: "Inter, sans-serif",
        borderRadius: "sharp",
      },
    },
    {
      id: "obsidian-reserve",
      name: "Obsidian Reserve",
      description: "Deep charcoal studio canvas with warm amber accent",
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
          default: "#171717",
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
          default: "#FAFAFA",
        },
        {
          id: "textColor",
          type: "color",
          label: "Body Text",
          default: "#171717",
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
            {
              value: "'Plus Jakarta Sans', Inter, sans-serif",
              label: "Plus Jakarta Sans",
            },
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
            {
              value: "'Plus Jakarta Sans', Inter, sans-serif",
              label: "Plus Jakarta Sans",
            },
            { value: "'DM Sans', Inter, sans-serif", label: "DM Sans" },
            { value: "system-ui, -apple-system, sans-serif", label: "System UI" },
          ],
        },
        {
          id: "borderRadius",
          type: "select",
          label: "Corner style",
          default: "sharp",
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
