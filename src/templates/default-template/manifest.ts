import type {
  OS2PageTemplateJson,
  OS2SectionGroupJson,
  OS2SectionSchema,
} from "@/src/templates/os2.types";
import type { TemplateManifestV2 } from "@/src/templates/template.types";

const OS2_SECTIONS: Record<string, OS2SectionSchema> = {
  "announcement-bar": {
    type: "announcement-bar",
    name: "Announcement Bar",
    category: "Layout",
    description: "Top utility bar for promotions, delivery updates, or store notices.",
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
        id: "linkHref",
        type: "url",
        label: "Link destination",
        default: "/categories",
      },
      {
        id: "backgroundColor",
        type: "color",
        label: "Bar background",
        default: "#0F0E0D",
      },
      {
        id: "textColor",
        type: "color",
        label: "Text color",
        default: "#FFFFFF",
      },
    ],
    presets: [{ name: "Announcement Bar" }],
  },

  "header-navbar": {
    type: "header-navbar",
    name: "Header Navigation",
    category: "Layout",
    description:
      "Modern Marketplace floating pill header with logo, navigation links, inline product search, and live cart drawer.",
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
        id: "floatingPill",
        type: "checkbox",
        label: "Floating pill frame",
        default: true,
      },
      {
        id: "showLogo",
        type: "checkbox",
        label: "Show store logo",
        default: true,
      },
      {
        id: "showSearch",
        type: "checkbox",
        label: "Show product search button",
        default: true,
      },
      {
        id: "showCartButton",
        type: "checkbox",
        label: "Show cart button",
        default: true,
      },
    ],
    presets: [{ name: "Header Navigation" }],
  },

  "hero-banner": {
    type: "hero-banner",
    name: "Hero Banner",
    category: "Hero",
    description:
      "Editorial full-width hero banner with customizable backdrop image, overlay mood, and composable text/button blocks.",
    maxBlocks: 6,
    settings: [
      {
        id: "backgroundImage",
        type: "image_picker",
        label: "Background image URL",
        default:
          "https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&q=80&w=1600",
      },
      {
        id: "overlayStyle",
        type: "select",
        label: "Backdrop overlay",
        default: "frosted-glass",
        options: [
          { value: "frosted-glass", label: "Frosted Glass" },
          { value: "dark-vignette", label: "Dark Vignette" },
          { value: "brand-wash", label: "Brand Wash" },
          { value: "subtle", label: "Subtle Vignette" },
          { value: "none", label: "None" },
        ],
      },
      {
        id: "overlayOpacity",
        type: "range",
        label: "Overlay intensity",
        default: 55,
        min: 0,
        max: 90,
        step: 5,
        unit: "%",
      },
      {
        id: "alignment",
        type: "select",
        label: "Content alignment",
        default: "left",
        options: [
          { value: "left", label: "Left aligned" },
          { value: "center", label: "Centered" },
          { value: "right", label: "Right aligned" },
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
          { value: "tall", label: "Full Marketplace Hero" },
        ],
      },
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
        name: "Eyebrow",
        limit: 1,
        settings: [
          {
            id: "text",
            type: "text",
            label: "Eyebrow text",
            default: "Curated Marketplace · {{ store.name }}",
          },
        ],
      },
      {
        type: "heading",
        name: "Headline",
        limit: 1,
        settings: [
          {
            id: "text",
            type: "text",
            label: "Heading",
            default: "Elevate Your Lifestyle",
          },
          {
            id: "size",
            type: "select",
            label: "Title scale",
            default: "xl",
            options: [
              { value: "md", label: "Medium" },
              { value: "lg", label: "Large" },
              { value: "xl", label: "Editorial Display" },
            ],
          },
        ],
      },
      {
        type: "text",
        name: "Subheading",
        limit: 2,
        settings: [
          {
            id: "text",
            type: "textarea",
            label: "Body text",
            default:
              "Experience the perfect blend of style and quality with our curated essentials.",
          },
        ],
      },
      {
        type: "button",
        name: "CTA Button",
        limit: 2,
        settings: [
          {
            id: "label",
            type: "text",
            label: "Button label",
            default: "Shop Collection",
          },
          {
            id: "href",
            type: "url",
            label: "Button link",
            default: "/categories",
          },
          {
            id: "style",
            type: "select",
            label: "Button style",
            default: "primary",
            options: [
              { value: "primary", label: "Primary Accent" },
              { value: "secondary", label: "Frosted Light" },
              { value: "outline", label: "Outline" },
            ],
          },
        ],
      },
    ],
    presets: [
      {
        name: "Hero Banner",
        blocks: [
          { type: "heading", settings: { text: "Elevate Your Lifestyle", size: "xl" } },
          {
            type: "text",
            settings: {
              text: "Experience the perfect blend of style and quality with our curated essentials.",
            },
          },
          {
            type: "button",
            settings: { label: "Shop Collection", href: "/categories", style: "primary" },
          },
          {
            type: "button",
            settings: { label: "Learn More", href: "/about", style: "outline" },
          },
        ],
      },
    ],
  },

  "bento-showcase": {
    type: "bento-showcase",
    name: "Bento Item Groups",
    category: "Merchandising",
    description:
      "Asymmetric 3-card marketplace showcase linking to All Items, Featured Picks, and Recent Arrivals with live product counts.",
    maxBlocks: 3,
    settings: [
      {
        id: "heading",
        type: "text",
        label: "Optional section heading",
        default: "",
      },
      {
        id: "paddingY",
        type: "select",
        label: "Vertical spacing",
        default: "normal",
        options: [
          { value: "compact", label: "Compact" },
          { value: "normal", label: "Normal" },
          { value: "spacious", label: "Spacious" },
        ],
      },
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
        type: "bento_card",
        name: "Showcase Card",
        limit: 3,
        settings: [
          {
            id: "title",
            type: "text",
            label: "Card title",
            default: "All Items",
          },
          {
            id: "subtitle",
            type: "text",
            label: "Custom count label (leave blank for live catalog count)",
            default: "",
          },
          {
            id: "source",
            type: "select",
            label: "Collection source",
            default: "all",
            options: [
              { value: "all", label: "All Store Products" },
              { value: "featured", label: "Featured Products" },
              { value: "recent", label: "Recently Added" },
              { value: "custom", label: "Custom Static Label" },
            ],
          },
          {
            id: "image",
            type: "image_picker",
            label: "Override image URL",
            default: "",
          },
          {
            id: "href",
            type: "url",
            label: "Destination URL",
            default: "/categories",
          },
        ],
      },
    ],
    presets: [
      {
        name: "Bento Item Groups",
        blocks: [
          {
            type: "bento_card",
            settings: {
              title: "All Items",
              source: "all",
              image:
                "https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?w=800&q=80",
              href: "/categories",
            },
          },
          {
            type: "bento_card",
            settings: {
              title: "Featured",
              source: "featured",
              image:
                "https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=800&q=80",
              href: "/categories",
            },
          },
          {
            type: "bento_card",
            settings: {
              title: "Recent",
              source: "recent",
              image:
                "https://images.unsplash.com/photo-1472851294608-062f824d29cc?w=800&q=80",
              href: "/categories",
            },
          },
        ],
      },
    ],
  },

  "featured-products": {
    type: "featured-products",
    name: "Featured Products",
    category: "Merchandising",
    description:
      "Filterable product grid bound to live store collections with inline cart controls.",
    settings: [
      {
        id: "heading",
        type: "text",
        label: "Section title",
        default: "Featured Items",
      },
      {
        id: "source",
        type: "collection_source",
        label: "Collection source",
        default: "featured",
      },
      {
        id: "showCategoryFilter",
        type: "checkbox",
        label: "Show category filter pills",
        default: true,
      },
      {
        id: "columns",
        type: "range",
        label: "Desktop columns",
        default: 4,
        min: 2,
        max: 5,
        step: 1,
      },
      {
        id: "limit",
        type: "range",
        label: "Maximum products",
        default: 8,
        min: 2,
        max: 16,
        step: 1,
      },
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
    presets: [{ name: "Featured Products" }],
  },

  "categories-carousel": {
    type: "categories-carousel",
    name: "Categories Carousel",
    category: "Merchandising",
    description:
      "Horizontal snap-scrolling storefront category rail with smooth arrow navigation.",
    settings: [
      {
        id: "heading",
        type: "text",
        label: "Section title",
        default: "Browse Categories",
      },
      {
        id: "showArrows",
        type: "checkbox",
        label: "Show scroll arrows",
        default: true,
      },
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
    presets: [{ name: "Categories Carousel" }],
  },

  "product-shelf": {
    type: "product-shelf",
    name: "Product Shelf",
    category: "Merchandising",
    description:
      "Focused product shelf for Hot Deals, New Arrivals, or any category.",
    settings: [
      {
        id: "heading",
        type: "text",
        label: "Shelf title",
        default: "Hot Deals",
      },
      {
        id: "source",
        type: "collection_source",
        label: "Collection source",
        default: "hot-deals",
      },
      {
        id: "columns",
        type: "range",
        label: "Desktop columns",
        default: 4,
        min: 2,
        max: 5,
        step: 1,
      },
      {
        id: "limit",
        type: "range",
        label: "Maximum products",
        default: 4,
        min: 2,
        max: 12,
        step: 1,
      },
      {
        id: "emptyText",
        type: "text",
        label: "Preview empty state message",
        default: "No items match this shelf yet.",
      },
      {
        id: "colorScheme",
        type: "color_scheme",
        label: "Color surface",
        default: "scheme-2",
        options: [
          { value: "scheme-1", label: "Canvas Default" },
          { value: "scheme-2", label: "Warm Stone" },
          { value: "scheme-3", label: "Deep Ink" },
        ],
      },
    ],
    presets: [{ name: "Product Shelf" }],
  },

  "rich-text": {
    type: "rich-text",
    name: "Rich Text Editorial",
    category: "Story",
    description: "Focused editorial heading, paragraph, and optional call-to-action.",
    maxBlocks: 4,
    settings: [
      {
        id: "alignment",
        type: "select",
        label: "Text alignment",
        default: "center",
        options: [
          { value: "left", label: "Left" },
          { value: "center", label: "Center" },
        ],
      },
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
      {
        id: "heading",
        type: "text",
        label: "Heading",
        default: "About {{ store.name }}",
      },
      {
        id: "body",
        type: "textarea",
        label: "Body text",
        default:
          "Use the Sections panel to add curated shelves, hero stories, and rich content blocks anywhere on this page.",
      },
      {
        id: "ctaLabel",
        type: "text",
        label: "Button label",
        default: "Browse Categories",
      },
      {
        id: "ctaHref",
        type: "url",
        label: "Button link",
        default: "/categories",
      },
    ],
    presets: [{ name: "Rich Text Editorial" }],
  },

  "footer-columns": {
    type: "footer-columns",
    name: "Footer",
    category: "Layout",
    description:
      "Multi-column store footer with brand bio, link columns, store contact info, and social links.",
    limit: 1,
    enabledOn: { groups: ["footer"] },
    maxBlocks: 3,
    settings: [
      {
        id: "description",
        type: "textarea",
        label: "Store summary (falls back to store description)",
        default: "",
      },
      {
        id: "showContact",
        type: "checkbox",
        label: "Show contact details",
        default: true,
      },
      {
        id: "showSocials",
        type: "checkbox",
        label: "Show social media icons",
        default: true,
      },
      {
        id: "copyrightText",
        type: "text",
        label: "Copyright suffix",
        default: "All rights reserved.",
      },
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
        type: "link_list",
        name: "Link Column",
        limit: 3,
        settings: [
          {
            id: "heading",
            type: "text",
            label: "Column heading",
            default: "Navigation",
          },
          {
            id: "linksText",
            type: "textarea",
            label: "Links (Label | /path, one per line)",
            default:
              "Shop All | /categories\nFeatured | /categories\nAbout Us | /about",
          },
        ],
      },
    ],
    presets: [
      {
        name: "Footer",
        blocks: [
          {
            type: "link_list",
            settings: {
              heading: "Navigation",
              linksText:
                "Shop All | /categories\nFeatured | /categories\nAbout Us | /about",
            },
          },
        ],
      },
    ],
  },

  "main-about": {
    type: "main-about",
    name: "About Page Showcase",
    category: "Page Core",
    description:
      "About hero banner, brand introduction, masonry lookbook gallery, and brand story section.",
    limit: 1,
    maxBlocks: 6,
    enabledOn: { templates: ["about"] },
    settings: [
      {
        id: "heroImage",
        type: "image_picker",
        label: "Hero image URL",
        default:
          "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&q=80&w=1600",
      },
      {
        id: "title",
        type: "text",
        label: "Page heading",
        default: "Our Story",
      },
      {
        id: "intro",
        type: "textarea",
        label: "Lead statement",
        default: "Welcome to {{ store.name }} — where quality meets everyday living.",
      },
      {
        id: "showGallery",
        type: "checkbox",
        label: "Show lookbook gallery",
        default: true,
      },
      {
        id: "galleryColumns",
        type: "range",
        label: "Gallery columns",
        default: 3,
        min: 2,
        max: 4,
        step: 1,
      },
      {
        id: "challengeLabel",
        type: "text",
        label: "Story eyebrow",
        default: "The Craft",
      },
      {
        id: "offerTitle",
        type: "text",
        label: "Story heading",
        default: "What We Offer",
      },
      {
        id: "offerDesc",
        type: "textarea",
        label: "Primary story paragraph",
        default:
          "We specialize in delivering thoughtfully selected products and seamless customer care at {{ store.name }}.",
      },
      {
        id: "offerStory",
        type: "textarea",
        label: "Supporting story copy",
        default:
          "Every piece in our catalog is chosen for lasting value, fair pricing, and everyday usefulness.",
      },
    ],
    blocks: [
      {
        type: "gallery_image",
        name: "Gallery Image",
        limit: 6,
        settings: [
          {
            id: "image",
            type: "image_picker",
            label: "Image URL",
            default:
              "https://images.unsplash.com/photo-1600880292203-757bb62b4baf?auto=format&fit=crop&q=80&w=800",
          },
          {
            id: "caption",
            type: "text",
            label: "Image alt / caption",
            default: "Store lookbook moment",
          },
        ],
      },
    ],
    presets: [{ name: "About Page Showcase" }],
  },

  "main-categories-index": {
    type: "main-categories-index",
    name: "Categories Index Explorer",
    category: "Page Core",
    description:
      "Full store catalog header, live search bar, category filter bar, and product grid.",
    limit: 1,
    enabledOn: { templates: ["categories-index"] },
    settings: [
      {
        id: "heroImage",
        type: "image_picker",
        label: "Header image URL",
        default:
          "https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&q=80&w=1600",
      },
      {
        id: "title",
        type: "text",
        label: "Page heading",
        default: "Browse Categories",
      },
      {
        id: "subtitle",
        type: "textarea",
        label: "Page subtitle",
        default: "Explore every category and find exactly what you're looking for.",
      },
      {
        id: "showSearchBar",
        type: "checkbox",
        label: "Show sticky search & filter bar",
        default: true,
      },
      {
        id: "columns",
        type: "range",
        label: "Desktop columns",
        default: 4,
        min: 2,
        max: 5,
        step: 1,
      },
      {
        id: "emptyLabel",
        type: "text",
        label: "Empty state text",
        default: "No products match your filter.",
      },
    ],
    presets: [{ name: "Categories Index Explorer" }],
  },

  "main-category": {
    type: "main-category",
    name: "Main Category Collection",
    category: "Page Core",
    description:
      "Category banner, breadcrumb navigation, item count, and responsive category product grid.",
    limit: 1,
    enabledOn: { templates: ["category-detail"] },
    settings: [
      {
        id: "showBreadcrumb",
        type: "checkbox",
        label: "Show breadcrumb navigation",
        default: true,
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
        id: "columns",
        type: "range",
        label: "Desktop columns",
        default: 4,
        min: 2,
        max: 5,
        step: 1,
      },
      {
        id: "fallbackImage",
        type: "image_picker",
        label: "Fallback banner image (when category has none)",
        default:
          "https://images.unsplash.com/photo-1498049794561-7780e7231661?w=1200&q=80",
      },
    ],
    presets: [{ name: "Main Category Collection" }],
  },

  "main-product": {
    type: "main-product",
    name: "Main Product Details",
    category: "Page Core",
    description:
      "Interactive product gallery, variant selector, cart CTA, share actions, and recommended grid.",
    limit: 1,
    maxBlocks: 8,
    enabledOn: { templates: ["product-detail"] },
    settings: [
      {
        id: "galleryAspect",
        type: "select",
        label: "Gallery aspect ratio",
        default: "square",
        options: [
          { value: "square", label: "Square (1:1)" },
          { value: "portrait", label: "Portrait (4:5)" },
        ],
      },
      {
        id: "showStockBadge",
        type: "checkbox",
        label: "Show stock badge",
        default: true,
      },
      {
        id: "showCategoryBadge",
        type: "checkbox",
        label: "Show category badge",
        default: true,
      },
      {
        id: "showDescription",
        type: "checkbox",
        label: "Show product description",
        default: true,
      },
      {
        id: "showShareActions",
        type: "checkbox",
        label: "Show Copy & WhatsApp share actions",
        default: true,
      },
      {
        id: "showRecommended",
        type: "checkbox",
        label: "Show recommended products",
        default: true,
      },
      {
        id: "recommendedHeading",
        type: "text",
        label: "Recommended section heading",
        default: "Recommended Items",
      },
      {
        id: "recommendedColumns",
        type: "range",
        label: "Recommended columns",
        default: 4,
        min: 2,
        max: 5,
        step: 1,
      },
      {
        id: "ctaLabel",
        type: "text",
        label: "Primary button label",
        default: "Add to Cart",
      },
    ],
    blocks: [
      { type: "title", name: "Title", limit: 1, settings: [] },
      { type: "price", name: "Price", limit: 1, settings: [] },
      { type: "badges", name: "Stock & Category Badges", limit: 1, settings: [] },
      { type: "variants", name: "Variant Options", limit: 1, settings: [] },
      { type: "buy_buttons", name: "Buy / Quantity Controls", limit: 1, settings: [] },
      {
        type: "description",
        name: "Description",
        limit: 1,
        settings: [
          {
            id: "heading",
            type: "text",
            label: "Description heading",
            default: "Description",
          },
        ],
      },
      { type: "share", name: "Share Buttons", limit: 1, settings: [] },
    ],
    presets: [
      {
        name: "Main Product Details",
        blocks: [
          { type: "title" },
          { type: "price" },
          { type: "badges" },
          { type: "variants" },
          { type: "buy_buttons" },
          { type: "description", settings: { heading: "Description" } },
          { type: "share" },
        ],
      },
    ],
  },
};

const DEFAULT_HEADER_GROUP: OS2SectionGroupJson = {
  sections: {
    "hdr-nav": {
      type: "header-navbar",
      settings: {
        sticky: true,
        floatingPill: true,
        showLogo: true,
        showSearch: true,
        showCartButton: true,
      },
    },
  },
  order: ["hdr-nav"],
};

const DEFAULT_FOOTER_GROUP: OS2SectionGroupJson = {
  sections: {
    "ftr-main": {
      type: "footer-columns",
      settings: {
        description: "",
        showContact: true,
        showSocials: true,
        copyrightText: "All rights reserved.",
        colorScheme: "scheme-1",
      },
      blocks: {
        col1: {
          type: "link_list",
          settings: {
            heading: "Navigation",
            linksText:
              "Shop All | /categories\nFeatured | /categories\nAbout Us | /about",
          },
        },
        col2: {
          type: "link_list",
          settings: {
            heading: "Explore",
            linksText: "All Categories | /categories\nOur Story | /about",
          },
        },
      },
      blockOrder: ["col1", "col2"],
    },
  },
  order: ["ftr-main"],
};

const DEFAULT_HOME_TEMPLATE: OS2PageTemplateJson = {
  sections: {
    "hero-1": {
      type: "hero-banner",
      settings: {
        backgroundImage:
          "https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&q=80&w=1600",
        overlayStyle: "frosted-glass",
        overlayOpacity: 55,
        alignment: "left",
        height: "tall",
        colorScheme: "scheme-1",
      },
      blocks: {
        headline: {
          type: "heading",
          settings: { text: "Elevate Your Lifestyle", size: "xl" },
        },
        subheading: {
          type: "text",
          settings: {
            text: "Experience the perfect blend of style and quality with our curated essentials.",
          },
        },
        cta1: {
          type: "button",
          settings: {
            label: "Shop Collection",
            href: "/categories",
            style: "primary",
          },
        },
        cta2: {
          type: "button",
          settings: {
            label: "Learn More",
            href: "/about",
            style: "outline",
          },
        },
      },
      blockOrder: ["headline", "subheading", "cta1", "cta2"],
    },
    "bento-1": {
      type: "bento-showcase",
      settings: {
        heading: "",
        paddingY: "normal",
        colorScheme: "scheme-1",
      },
      blocks: {
        "bento-all": {
          type: "bento_card",
          settings: {
            title: "All Items",
            subtitle: "",
            source: "all",
            image:
              "https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?w=800&q=80",
            href: "/categories",
          },
        },
        "bento-featured": {
          type: "bento_card",
          settings: {
            title: "Featured",
            subtitle: "",
            source: "featured",
            image:
              "https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=800&q=80",
            href: "/categories",
          },
        },
        "bento-recent": {
          type: "bento_card",
          settings: {
            title: "Recent",
            subtitle: "",
            source: "recent",
            image:
              "https://images.unsplash.com/photo-1472851294608-062f824d29cc?w=800&q=80",
            href: "/categories",
          },
        },
      },
      blockOrder: ["bento-all", "bento-featured", "bento-recent"],
    },
    "featured-1": {
      type: "featured-products",
      settings: {
        heading: "Featured Items",
        source: "featured",
        showCategoryFilter: true,
        columns: 4,
        limit: 8,
        colorScheme: "scheme-1",
      },
    },
    "hot-deals-1": {
      type: "product-shelf",
      settings: {
        heading: "Hot Deals",
        source: "hot-deals",
        columns: 4,
        limit: 4,
        emptyText: "No hot deals available right now.",
        colorScheme: "scheme-2",
      },
    },
    "categories-1": {
      type: "categories-carousel",
      settings: {
        heading: "Browse Categories",
        showArrows: true,
        colorScheme: "scheme-1",
      },
    },
    "recent-1": {
      type: "product-shelf",
      settings: {
        heading: "Recently Added",
        source: "recent",
        columns: 4,
        limit: 4,
        emptyText: "No recently added products yet.",
        colorScheme: "scheme-1",
      },
    },
  },
  order: [
    "hero-1",
    "bento-1",
    "featured-1",
    "hot-deals-1",
    "categories-1",
    "recent-1",
  ],
};

const DEFAULT_ABOUT_TEMPLATE: OS2PageTemplateJson = {
  sections: {
    "about-main": {
      type: "main-about",
      settings: {
        heroImage:
          "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&q=80&w=1600",
        title: "Our Story",
        intro: "Welcome to {{ store.name }} — where quality meets everyday living.",
        showGallery: true,
        galleryColumns: 3,
        challengeLabel: "The Challenge",
        offerTitle: "What We Offer",
        offerDesc:
          "We specialize in delivering great products and experiences at {{ store.name }}.",
        offerStory:
          "Learn more about {{ store.name }} and what makes us different.",
      },
      blocks: {
        g1: {
          type: "gallery_image",
          settings: {
            image:
              "https://images.unsplash.com/photo-1600880292203-757bb62b4baf?auto=format&fit=crop&q=80&w=800",
            caption: "Studio craft",
          },
        },
        g2: {
          type: "gallery_image",
          settings: {
            image:
              "https://images.unsplash.com/photo-1573164713988-8665fc963095?auto=format&fit=crop&q=80&w=800",
            caption: "Thoughtful curation",
          },
        },
        g3: {
          type: "gallery_image",
          settings: {
            image:
              "https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&q=80&w=800",
            caption: "Community & care",
          },
        },
        g4: {
          type: "gallery_image",
          settings: {
            image:
              "https://images.unsplash.com/photo-1600880292089-90a7e086ee0c?auto=format&fit=crop&q=80&w=800",
            caption: "Daily essentials",
          },
        },
        g5: {
          type: "gallery_image",
          settings: {
            image:
              "https://images.unsplash.com/photo-1556761175-4b46a572b786?auto=format&fit=crop&q=80&w=800",
            caption: "Designed for purpose",
          },
        },
        g6: {
          type: "gallery_image",
          settings: {
            image:
              "https://images.unsplash.com/photo-1517048676732-d65bc937f952?auto=format&fit=crop&q=80&w=800",
            caption: "Made to last",
          },
        },
      },
      blockOrder: ["g1", "g2", "g3", "g4", "g5", "g6"],
    },
  },
  order: ["about-main"],
};

const DEFAULT_CATEGORIES_INDEX_TEMPLATE: OS2PageTemplateJson = {
  sections: {
    "categories-index-main": {
      type: "main-categories-index",
      settings: {
        heroImage:
          "https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&q=80&w=1600",
        title: "Browse Categories",
        subtitle: "Explore every category and find exactly what you're looking for.",
        showSearchBar: true,
        columns: 4,
        emptyLabel: "No products match your filter.",
      },
    },
  },
  order: ["categories-index-main"],
};

const DEFAULT_CATEGORY_DETAIL_TEMPLATE: OS2PageTemplateJson = {
  sections: {
    "category-detail-main": {
      type: "main-category",
      settings: {
        showBreadcrumb: true,
        showItemCount: true,
        showDescription: true,
        columns: 4,
        fallbackImage:
          "https://images.unsplash.com/photo-1498049794561-7780e7231661?w=1200&q=80",
      },
    },
  },
  order: ["category-detail-main"],
};

const DEFAULT_PRODUCT_DETAIL_TEMPLATE: OS2PageTemplateJson = {
  sections: {
    "product-detail-main": {
      type: "main-product",
      settings: {
        galleryAspect: "square",
        showStockBadge: true,
        showCategoryBadge: true,
        showDescription: true,
        showShareActions: true,
        showRecommended: true,
        recommendedHeading: "Recommended Items",
        recommendedColumns: 4,
        ctaLabel: "Add to Cart",
      },
      blocks: {
        "p-title": { type: "title", settings: {} },
        "p-price": { type: "price", settings: {} },
        "p-badges": { type: "badges", settings: {} },
        "p-variants": { type: "variants", settings: {} },
        "p-buy": { type: "buy_buttons", settings: {} },
        "p-desc": {
          type: "description",
          settings: { heading: "Description" },
        },
        "p-share": { type: "share", settings: {} },
      },
      blockOrder: [
        "p-title",
        "p-price",
        "p-badges",
        "p-variants",
        "p-buy",
        "p-desc",
        "p-share",
      ],
    },
  },
  order: ["product-detail-main"],
};

const DEFAULT_CUSTOM_PAGE_TEMPLATE: OS2PageTemplateJson = {
  sections: {
    "custom-rich-text": {
      type: "rich-text",
      settings: {
        alignment: "left",
        colorScheme: "scheme-1",
        heading: "About {{ store.name }}",
        body: "Use the Sections panel to add Hero Banners, Featured Products, Categories Carousels, or Rich Text anywhere on this page.",
        ctaLabel: "Browse Store",
        ctaHref: "/categories",
      },
    },
  },
  order: ["custom-rich-text"],
};

export const DEFAULT_TEMPLATE_MANIFEST: TemplateManifestV2 = {
  id: "default-template",
  name: "Modern Marketplace",
  description:
    "Clean modern marketplace storefront with floating pill header, editorial hero, asymmetric bento showcase, filterable product grids, category carousel, and modular OS 2.0 sections.",
  version: 2,
  engineVersion: 2,
  previewImage: "/templates/default-template.png",
  accessTier: "free",
  googleFonts: [
    "Playfair Display:wght@500;600;700",
    "Inter:wght@400;500;600;700",
  ],
  brandDefaults: {
    primaryColor: "#BC5633",
    secondaryColor: "#787574",
    backgroundColor: "#FFFFFF",
    textColor: "#0F0E0D",
    headingFont: "'Playfair Display', serif",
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
      id: "modern-marketplace",
      name: "Modern Marketplace",
      description: "Crisp white marble canvas with SellExplore Orange and Playfair titles",
      settingsData: {
        primaryColor: "#BC5633",
        secondaryColor: "#787574",
        backgroundColor: "#FFFFFF",
        textColor: "#0F0E0D",
        headingFont: "'Playfair Display', serif",
        bodyFont: "Inter, sans-serif",
        borderRadius: "soft",
      },
    },
    {
      id: "warm-editorial",
      name: "Warm Editorial",
      description: "Soft parchment canvas paired with warm sienna accents",
      settingsData: {
        primaryColor: "#9A3412",
        secondaryColor: "#78716C",
        backgroundColor: "#FAF8F5",
        textColor: "#1C1917",
        headingFont: "'Playfair Display', serif",
        bodyFont: "'DM Sans', Inter, sans-serif",
        borderRadius: "pill",
      },
    },
    {
      id: "midnight-studio",
      name: "Midnight Studio",
      description: "High-contrast dark showcase with crisp geometric sans typography",
      settingsData: {
        primaryColor: "#D97706",
        secondaryColor: "#9CA3AF",
        backgroundColor: "#0F0E0D",
        textColor: "#F9FAFB",
        headingFont: "'Space Grotesk', sans-serif",
        bodyFont: "Inter, sans-serif",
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
      ],
    },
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

  // Lightweight v1 metadata compatibility fields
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
    const schema = OS2_SECTIONS[inst.type];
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
