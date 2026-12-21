#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";

const ROOT_DIR = process.cwd();
const TEMPLATES_DIR = path.join(ROOT_DIR, "src", "templates");
const MANIFESTS_FILE = path.join(TEMPLATES_DIR, "manifests.ts");
const OS2_REGISTRY_FILE = path.join(TEMPLATES_DIR, "os2-registry.ts");

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const RESERVED_SLUGS = new Set([
  "all",
  "new",
  "edit",
  "admin",
  "api",
  "dashboard",
  "checkout",
  "store",
  "preview",
  "index",
  "registry",
  "manifests",
  "constants",
  "template",
  "templates",
  "themes",
  "default-template",
]);

function printUsage() {
  console.log(`
Usage:
  npm run new:template <slug> [-- --name "Template Name" --tier free|pro]

Examples:
  npm run new:template luxe-atelier
  npm run new:template noir-studio -- --name "Noir Studio" --tier pro
`);
}

function parseArgs(argv) {
  const args = argv.slice(2);
  let slug = "";
  let customName = "";
  let tier = "free";

  for (let i = 0; i < args.length; i += 1) {
    const token = args[i];
    if (token === "--") {
      continue;
    } else if (token === "--help" || token === "-h") {
      printUsage();
      process.exit(0);
    } else if (token === "--name" && args[i + 1]) {
      customName = args[i + 1].trim();
      i += 1;
    } else if (token.startsWith("--name=")) {
      customName = token.slice("--name=".length).trim();
    } else if (token === "--tier" && args[i + 1]) {
      tier = args[i + 1].trim().toLowerCase();
      i += 1;
    } else if (token.startsWith("--tier=")) {
      tier = token.slice("--tier=".length).trim().toLowerCase();
    } else if (!token.startsWith("-") && !slug) {
      slug = token.trim().toLowerCase();
    } else {
      console.error(`Unknown argument: ${token}`);
      printUsage();
      process.exit(1);
    }
  }

  return { slug, customName, tier };
}

function toTitleCase(slug) {
  return slug
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function toConstantPrefix(slug) {
  const normalized = slug.replace(/[^a-z0-9]+/gi, "_").toUpperCase();
  return /^[0-9]/.test(normalized) ? `TPL_${normalized}` : normalized;
}

function toPascalCase(slug) {
  const pascal = slug
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");
  return /^[0-9]/.test(pascal) ? `Tpl${pascal}` : pascal;
}

function escapeLiteral(value) {
  return JSON.stringify(value);
}

function insertBeforeMarker(source, marker, lineToInsert, duplicateCheck) {
  if (source.includes(duplicateCheck)) {
    return source;
  }
  const idx = source.indexOf(marker);
  if (idx === -1) {
    throw new Error(`Missing scaffold marker "${marker}".`);
  }
  return `${source.slice(0, idx)}${lineToInsert}\n${source.slice(idx)}`;
}

function buildManifestSource(slug, name, tier, constPrefix, pascalName) {
  const safeName = escapeLiteral(name);
  const safeSlug = escapeLiteral(slug);
  const safeDesc = escapeLiteral(
    `${name} — Shopify OS 2.0 unified storefront theme with composable sections, blocks, and brand token inheritance.`,
  );

  return `import type {
  OS2PageTemplateJson,
  OS2SectionGroupJson,
  OS2SectionSchema,
} from "@/src/templates/os2.types";
import type { TemplateManifestV2 } from "@/src/templates/template.types";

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
        label: "Announcement text",
        default: "Complimentary delivery on curated orders this week",
      },
      {
        id: "linkHref",
        type: "url",
        label: "Link destination",
        default: "/categories",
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
    description: "Sticky store header with logo, navigation links, and cart drawer.",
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
        label: "Show store logo",
        default: true,
      },
      {
        id: "showCartButton",
        type: "checkbox",
        label: "Show cart button",
        default: true,
      },
    ],
    editableNodes: [
      { id: "$section-brand", label: "Brand Name", kind: "heading" },
    ],
    presets: [{ name: "Header Navigation" }],
  },

  "hero-banner": {
    type: "hero-banner",
    name: "Hero Banner",
    category: "Hero",
    description: "Editorial hero banner with composable blocks and brand styling.",
    maxBlocks: 6,
    settings: [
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
            default: ${safeName},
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
            default: "Curated essentials from {{ store.name }}",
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
              "Explore thoughtful products crafted for daily living and delivered straight to your door.",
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
        ],
      },
    ],
    presets: [
      {
        name: "Hero Banner",
        blocks: [
          { type: "eyebrow", settings: { text: ${safeName} } },
          {
            type: "heading",
            settings: { text: "Curated essentials from {{ store.name }}" },
          },
          {
            type: "text",
            settings: {
              text: "Explore thoughtful products crafted for daily living and delivered straight to your door.",
            },
          },
          {
            type: "buttons",
            settings: {
              primaryLabel: "Shop Collection",
              primaryHref: "/categories",
            },
          },
        ],
      },
    ],
  },

  "featured-collection": {
    type: "featured-collection",
    name: "Featured Collection",
    category: "Merchandising",
    description: "Product grid bound to any live store collection or category.",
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
        default: "Popular items available right now",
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
    ],
    editableNodes: [
      { id: "$section-heading", label: "Section Heading", kind: "heading" },
      { id: "$section-subtitle", label: "Subtitle", kind: "text" },
      { id: "$section-cta", label: "View All Link", kind: "button" },
    ],
    presets: [{ name: "Featured Collection" }],
  },

  "rich-text": {
    type: "rich-text",
    name: "Editorial Statement",
    category: "Story",
    description: "Focused typography section for brand story or store ethos.",
    settings: [
      {
        id: "alignment",
        type: "select",
        label: "Alignment",
        default: "center",
        options: [
          { value: "left", label: "Left" },
          { value: "center", label: "Centered" },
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
        label: "Optional CTA label",
        default: "Browse Catalog",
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

  "footer-columns": {
    type: "footer-columns",
    name: "Store Footer",
    category: "Layout",
    description: "Brand summary, navigation links, and store contact details.",
    limit: 1,
    enabledOn: { groups: ["footer"] },
    settings: [
      {
        id: "tagline",
        type: "textarea",
        label: "Brand tagline override",
        default: "",
      },
      {
        id: "showContact",
        type: "checkbox",
        label: "Show email, phone & address",
        default: true,
      },
    ],
    editableNodes: [
      { id: "$section-brand", label: "Brand Name", kind: "heading" },
      { id: "$section-tagline", label: "Brand Tagline", kind: "text" },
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
    ],
    blocks: [
      { type: "title", name: "Product Title", limit: 1, settings: [] },
      { type: "price", name: "Price", limit: 1, settings: [] },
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
        name: "Add to Cart",
        limit: 1,
        settings: [
          {
            id: "ctaLabel",
            type: "text",
            label: "Button text",
            default: "Add to Cart",
          },
        ],
      },
      { type: "description", name: "Description", limit: 1, settings: [] },
      { type: "share", name: "Share Link", limit: 1, settings: [] },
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
    description: "Category banner and filtered collection grid.",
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
    ],
    editableNodes: [
      { id: "$section-title", label: "Category Title", kind: "heading", readOnly: true },
    ],
    presets: [{ name: "Category Header & Grid" }],
  },

  "main-categories-index": {
    type: "main-categories-index",
    name: "Catalog Browser",
    category: "Page Core",
    description: "Searchable store catalog with category filter pills.",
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
    ],
    editableNodes: [
      { id: "$section-heading", label: "Page Heading", kind: "heading" },
    ],
    presets: [{ name: "Catalog Browser" }],
  },

  "main-about": {
    type: "main-about",
    name: "Brand Story",
    category: "Page Core",
    description: "Store story rendered on the About page.",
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
    ],
    editableNodes: [
      { id: "$section-heading", label: "Page Heading", kind: "heading" },
      { id: "$section-story", label: "Brand Story", kind: "text" },
    ],
    presets: [{ name: "Brand Story" }],
  },
} satisfies Record<string, OS2SectionSchema>;

export type ${pascalName}SectionType = keyof typeof OS2_SECTIONS;

const DEFAULT_HEADER_GROUP: OS2SectionGroupJson = {
  sections: {
    "announcement-1": {
      type: "announcement-bar",
      settings: {
        text: "Complimentary delivery on curated orders this week",
        linkHref: "/categories",
      },
    },
    "header-1": {
      type: "header-navbar",
      settings: {
        sticky: true,
        showLogo: true,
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
        alignment: "left",
        height: "medium",
        colorScheme: "scheme-2",
      },
      blocks: {
        "hero-eyebrow": {
          type: "eyebrow",
          settings: { text: ${safeName} },
        },
        "hero-heading": {
          type: "heading",
          settings: { text: "Curated essentials from {{ store.name }}" },
        },
        "hero-text": {
          type: "text",
          settings: {
            text: "Explore thoughtful products crafted for daily living and delivered straight to your door.",
          },
        },
        "hero-buttons": {
          type: "buttons",
          settings: {
            primaryLabel: "Shop Collection",
            primaryHref: "/categories",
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
      },
    },
    "story-main": {
      type: "rich-text",
      settings: {
        alignment: "center",
        heading: "Crafted for {{ store.name }}",
        body: "Direct checkout, transparent pricing, and reliable support on every order.",
        ctaLabel: "Browse Catalog",
        ctaHref: "/categories",
      },
    },
  },
  order: ["hero-main", "featured-main", "story-main"],
};

const DEFAULT_ABOUT_TEMPLATE: OS2PageTemplateJson = {
  sections: {
    "about-core": {
      type: "main-about",
      settings: {
        heading: "About {{ store.name }}",
        story: "",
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
        heading: "Browse Catalog",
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
  },
  order: ["product-core"],
};

const DEFAULT_CUSTOM_PAGE_TEMPLATE: OS2PageTemplateJson = {
  sections: {
    "custom-rich-text": {
      type: "rich-text",
      settings: {
        alignment: "center",
        heading: "Custom Page",
        body: "Use the Sections tree to add Hero Banners, Featured Collections, or Editorial Statements.",
        ctaLabel: "Browse Store",
        ctaHref: "/categories",
      },
    },
  },
  order: ["custom-rich-text"],
};

export const ${constPrefix}_MANIFEST: TemplateManifestV2 = {
  id: ${safeSlug},
  name: ${safeName},
  description: ${safeDesc},
  version: 1,
  engineVersion: 2,
  previewImage: "/logo-orange.svg",
  accessTier: ${escapeLiteral(tier)},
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
      description: "Crisp white surface with Riff Orange",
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
            {
              value: "'Plus Jakarta Sans', Inter, sans-serif",
              label: "Plus Jakarta Sans",
            },
            { value: "Inter, sans-serif", label: "Inter" },
            { value: "'Playfair Display', serif", label: "Playfair Display" },
            { value: "'DM Sans', Inter, sans-serif", label: "DM Sans" },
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
`;
}

function buildSectionsSource() {
  return `"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckIcon,
  CopyIcon,
  MenuIcon,
  MinusIcon,
  PlusIcon,
  SearchIcon,
  ShoppingCartIcon,
  XIcon,
} from "@/src/components/icons";
import { useOptionalStorefrontCheckout } from "@/src/components/checkout/StorefrontCheckoutProvider";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import { RIFF_BRAND_ASSETS } from "@/src/lib/brand/logo";
import {
  buildCartItemFromProduct,
  resolveCheckoutUnitPrice,
  type CheckoutProductInput,
} from "@/src/lib/checkout/cart-engine";
import type { UIProduct } from "@/src/storefront-core/catalog";
import {
  catalogProductToDetailProduct,
  resolveCollectionSource,
  resolveDynamicString,
  resolveStoreCategories,
} from "@/src/storefront-core/dynamic-sources";
import { MobileLayoutStyles } from "@/src/storefront-core/layout-utils";
import {
  canvasToLayoutShape,
  OS2CanvasButton,
  OS2CanvasText,
} from "@/src/storefront-core/os2/canvas-primitives";
import { useOS2Editor } from "@/src/storefront-core/os2/editor-context";
import { PREVIEW_SAMPLE_PRODUCTS } from "@/src/storefront-core/preview-sample-catalog";
import { formatNaira, type Product } from "@/src/storefront-core/product";
import type { OS2SectionRenderProps } from "@/src/templates/os2.types";

const SAMPLE_DETAIL_PRODUCT: Product = {
  id: "sample-product",
  slug: "sample-essential",
  name: "Curated Everyday Essential",
  price: 25000,
  discount_price: null,
  quantity: 12,
  category: { name: "Essentials" },
  description:
    "Thoughtfully crafted daily staple designed with durable materials and clean proportions.",
  images: [],
  options: [],
};

function ProductCard({
  product,
  storeSlug,
}: {
  product: UIProduct;
  storeSlug: string;
}) {
  const resolveHref = useStorefrontHref(storeSlug);
  const { isDesignMode, onNavigateInEditor } = useOS2Editor();
  const checkout = useOptionalStorefrontCheckout();
  const effectivePrice = product.discount_price ?? product.price;
  const hasDiscount =
    product.discount_price !== null && product.discount_price < product.price;
  const options = Array.isArray(product.options) ? product.options : [];
  const hasOptions = options.length > 0;
  const isSoldOut = !product.available || product.quantity <= 0;

  const checkoutProduct: CheckoutProductInput = {
    id: product.id,
    slug: product.slug,
    name: product.name,
    price: product.price,
    discount_price: product.discount_price,
    quantity: product.quantity,
    image: product.image,
    options,
  };

  const handleQuickAdd = () => {
    if (isDesignMode || !checkout || isSoldOut) return;
    if (hasOptions) {
      checkout.openQuickVariant(checkoutProduct, "add_to_cart");
    } else {
      checkout.addItem(buildCartItemFromProduct(checkoutProduct, null, 1));
    }
  };

  return (
    <article
      className="group flex flex-col p-1.5 @sm:p-2 bg-[var(--brand-surface,#ffffff)] border border-[var(--brand-border,#e5e7eb)] shadow-sm hover:shadow-md transition-shadow duration-150 text-[var(--brand-text,#0f0e0d)] min-w-0"
      style={{ borderRadius: "var(--brand-radius, 0.75rem)" }}
    >
      <Link
        href={resolveHref(\`/p/\${product.slug || product.id}\`)}
        onClick={(e) => {
          if (isDesignMode) {
            e.preventDefault();
            onNavigateInEditor?.("/product/[id]");
          }
        }}
        className="block"
      >
        <div
          className="aspect-[4/5] w-full bg-[var(--brand-surface-subtle,#f2f4f5)] overflow-hidden outline outline-1 outline-[var(--brand-border,#e5e7eb)] relative"
          style={{
            borderRadius: "calc(var(--brand-radius, 0.75rem) * 0.75)",
          }}
        >
          {product.image ? (
            <img
              src={product.image}
              alt={product.name}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : null}
          {isSoldOut ? (
            <span className="absolute top-2 left-2 inline-flex items-center px-2 py-0.5 rounded-full bg-[#0F0E0D] text-white text-[10px] font-semibold tracking-wide">
              Sold out
            </span>
          ) : null}
        </div>
        <div className="px-1.5 pt-2.5 min-w-0">
          <p className="text-xs @sm:text-sm font-medium line-clamp-1 break-words">
            {product.name}
          </p>
        </div>
      </Link>
      <div className="px-1.5 pt-1.5 pb-1 mt-auto flex flex-col @sm:flex-row @sm:items-center @sm:justify-between gap-2 min-w-0">
        <div className="flex flex-col min-w-0 tabular-nums">
          <span
            className="text-xs @sm:text-sm font-semibold truncate"
            style={{ color: "var(--co-brand, var(--brand-primary, #BC5633))" }}
          >
            {formatNaira(effectivePrice)}
          </span>
          {hasDiscount ? (
            <span className="text-[11px] text-[var(--brand-text-muted,#787574)] line-through truncate">
              {formatNaira(product.price)}
            </span>
          ) : null}
        </div>
        {isSoldOut ? (
          <span className="inline-flex items-center justify-center min-h-[44px] @sm:min-h-[36px] w-full @sm:w-auto px-2.5 text-[11px] font-medium bg-[var(--brand-surface-subtle,#f2f4f5)] text-[var(--brand-text-muted,#787574)] border border-[var(--brand-border,#ebebeb)] rounded-full shrink-0">
            Sold out
          </span>
        ) : (
          <button
            type="button"
            onClick={handleQuickAdd}
            aria-label={hasOptions ? \`Select options for \${product.name}\` : \`Add \${product.name} to bag\`}
            className="min-h-[44px] @sm:min-h-[36px] w-full @sm:w-auto px-2.5 inline-flex items-center justify-center gap-1 text-[11px] font-semibold shrink-0 active:scale-[0.96] transition-[opacity,transform] duration-150 hover:opacity-90 cursor-pointer"
            style={{
              backgroundColor: "var(--co-brand, var(--brand-primary, #bc5633))",
              color: "var(--co-brand-fg, var(--brand-on-primary, #ffffff))",
              borderRadius: "var(--co-radius, var(--brand-radius, 0.75rem))",
            }}
          >
            <PlusIcon className="w-3.5 h-3.5 shrink-0" />
            <span>{hasOptions ? "Select" : "Add"}</span>
          </button>
        )}
      </div>
    </article>
  );
}

export function AnnouncementBarSection({
  sectionId,
  settings,
  canvas,
  storeSlug,
}: OS2SectionRenderProps) {
  const { isDesignMode, onNavigateInEditor } = useOS2Editor();
  const resolveHref = useStorefrontHref(storeSlug);
  const text =
    typeof settings.text === "string" && settings.text.trim()
      ? settings.text
      : "Complimentary delivery on curated orders this week";
  const linkHref =
    typeof settings.linkHref === "string" ? settings.linkHref.trim() : "";

  const textNodeId = \`\${sectionId}-text\`;
  const textNode = (
    <OS2CanvasText
      id={textNodeId}
      canvas={canvas}
      as="span"
      label="Announcement"
      defaultText={text}
      display="inline-block"
      resizable={false}
      movable={false}
      className="text-[11px] @sm:text-xs font-medium truncate whitespace-nowrap"
      style={{ color: "var(--co-brand-fg, var(--brand-on-primary, #ffffff))" }}
    />
  );

  return (
    <div
      className="w-full py-2 px-4 text-center flex items-center justify-center"
      style={{
        backgroundColor: "var(--co-brand, var(--brand-primary, #BC5633))",
        color: "var(--co-brand-fg, var(--brand-on-primary, #ffffff))",
      }}
    >
      {isDesignMode ? (
        textNode
      ) : linkHref ? (
        <Link
          href={resolveHref(linkHref)}
          onClick={(e) => {
            if (isDesignMode) {
              e.preventDefault();
              onNavigateInEditor?.(linkHref);
            }
          }}
          className="hover:opacity-85 transition-opacity inline-flex items-center max-w-full"
        >
          {textNode}
        </Link>
      ) : (
        textNode
      )}
      {!isDesignMode && (
        <MobileLayoutStyles
          layout={canvasToLayoutShape(canvas)}
          ids={[textNodeId]}
        />
      )}
    </div>
  );
}

export function HeaderNavbarSection({
  sectionId,
  settings,
  canvas,
  storeData,
  storeSlug,
  navigation,
}: OS2SectionRenderProps) {
  const { isDesignMode, onNavigateInEditor } = useOS2Editor();
  const resolveHref = useStorefrontHref(storeSlug);
  const checkout = useOptionalStorefrontCheckout();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const sticky = settings.sticky !== false;
  const showLogo = settings.showLogo !== false;
  const showCartButton = settings.showCartButton !== false;
  const storeName = storeData.store_name || "My Store";
  const logoUrl =
    typeof storeData.logo === "string" && storeData.logo.trim()
      ? storeData.logo.trim()
      : RIFF_BRAND_ASSETS.logoOrangeSvg;
  const count = isDesignMode ? 0 : (checkout?.itemCount ?? 0);

  const navItems =
    navigation.length > 0
      ? navigation
      : [
          { label: "Home", href: "/" },
          { label: "Categories", href: "/categories" },
          { label: "About", href: "/about" },
        ];

  const handleNavClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    href: string,
  ) => {
    if (isDesignMode) {
      e.preventDefault();
      onNavigateInEditor?.(href);
    }
    setMobileMenuOpen(false);
  };

  return (
    <header
      className={\`\${sticky ? "sticky top-[var(--preview-banner-height,0px)] z-30" : "relative z-20"} w-full border-b border-[var(--brand-border,#e5e7eb)]\`}
      style={{
        backgroundColor: "var(--brand-bg, #ffffff)",
        color: "var(--brand-text, #0f0e0d)",
      }}
    >
      <div
        className="mx-auto px-3 @sm:px-6 flex items-center justify-between gap-4"
        style={{
          maxWidth: "var(--os2-container-max, 1200px)",
          minHeight: "var(--navbar-height, 64px)",
        }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((open) => !open)}
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            className="@md:hidden min-w-[44px] min-h-[44px] -ml-1.5 rounded-full inline-flex items-center justify-center hover:bg-[var(--brand-surface-hover,#f2f4f5)] active:scale-[0.96] transition-transform cursor-pointer shrink-0"
          >
            {mobileMenuOpen ? (
              <XIcon className="w-5 h-5" />
            ) : (
              <MenuIcon className="w-5 h-5" />
            )}
          </button>

          {isDesignMode ? (
            <div className="flex items-center gap-2.5 min-w-0 cursor-default select-none">
              {showLogo && logoUrl ? (
                <img
                  src={logoUrl}
                  alt={storeName}
                  onError={(e) => {
                    if (e.currentTarget.dataset.fallbackApplied) return;
                    e.currentTarget.dataset.fallbackApplied = "true";
                    e.currentTarget.src = RIFF_BRAND_ASSETS.logoOrangeSvg;
                  }}
                  className="h-8 max-h-[calc(var(--navbar-height,64px)-16px)] w-auto max-w-[140px] object-contain shrink-0"
                />
              ) : null}
              <OS2CanvasText
                id={\`\${sectionId}-brand\`}
                canvas={canvas}
                as="span"
                label="Brand Name"
                defaultText={storeName}
                display="inline-block"
                resizable={false}
                movable={false}
                className="text-base @sm:text-lg font-semibold tracking-[-0.03em] truncate whitespace-nowrap"
                style={{
                  color: "var(--brand-text, #0f0e0d)",
                  fontFamily: "var(--font-heading, inherit)",
                  fontWeight: "600",
                }}
                defaults={{ fontWeight: "600" }}
              />
            </div>
          ) : (
            <Link
              href={resolveHref("/")}
              onClick={(e) => handleNavClick(e, "/")}
              className="flex items-center gap-2.5 min-w-0"
            >
              {showLogo && logoUrl ? (
                <img
                  src={logoUrl}
                  alt={storeName}
                  onError={(e) => {
                    if (e.currentTarget.dataset.fallbackApplied) return;
                    e.currentTarget.dataset.fallbackApplied = "true";
                    e.currentTarget.src = RIFF_BRAND_ASSETS.logoOrangeSvg;
                  }}
                  className="h-8 max-h-[calc(var(--navbar-height,64px)-16px)] w-auto max-w-[140px] object-contain shrink-0"
                />
              ) : null}
              <OS2CanvasText
                id={\`\${sectionId}-brand\`}
                canvas={canvas}
                as="span"
                label="Brand Name"
                defaultText={storeName}
                display="inline-block"
                resizable={false}
                movable={false}
                className="text-base @sm:text-lg font-semibold tracking-[-0.03em] truncate whitespace-nowrap"
                style={{
                  color: "var(--brand-text, #0f0e0d)",
                  fontFamily: "var(--font-heading, inherit)",
                  fontWeight: "600",
                }}
                defaults={{ fontWeight: "600" }}
              />
            </Link>
          )}
        </div>

        <nav className="hidden @md:flex items-center gap-6">
          {navItems.map((item, idx) => (
            <Link
              key={\`\${item.label}-\${item.href}-\${idx}\`}
              href={resolveHref(item.href)}
              onClick={(e) => handleNavClick(e, item.href)}
              className="text-sm font-medium opacity-80 hover:opacity-100 transition-opacity"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {showCartButton ? (
          <button
            type="button"
            onClick={() => {
              if (!isDesignMode) checkout?.openCart();
            }}
            aria-label="Open cart"
            className="inline-flex items-center justify-center gap-2 min-h-[44px] @sm:min-h-0 @sm:h-10 px-3.5 text-xs font-semibold active:scale-[0.96] transition-[opacity,transform] duration-150 hover:opacity-90 cursor-pointer shrink-0"
            style={{
              backgroundColor: "var(--co-brand, var(--brand-primary, #bc5633))",
              color: "var(--co-brand-fg, var(--brand-on-primary, #ffffff))",
              borderRadius: "var(--brand-radius, 0.75rem)",
            }}
          >
            <ShoppingCartIcon className="w-4 h-4" />
            <span className="tabular-nums">{count}</span>
          </button>
        ) : (
          <span className="w-4" />
        )}
      </div>

      {mobileMenuOpen && (
        <div className="@md:hidden border-t border-[var(--brand-border,#e5e7eb)] px-3 py-3 space-y-1">
          {navItems.map((item, idx) => (
            <Link
              key={\`mob-\${item.label}-\${item.href}-\${idx}\`}
              href={resolveHref(item.href)}
              onClick={(e) => handleNavClick(e, item.href)}
              className="flex items-center h-11 px-3 rounded-xl text-sm font-medium hover:bg-[var(--brand-surface-hover,#f2f4f5)]"
            >
              {item.label}
            </Link>
          ))}
        </div>
      )}
    </header>
  );
}

export function HeroBannerSection({
  sectionId,
  settings,
  blocks,
  blockOrder,
  canvas,
  storeData,
  storeSlug,
  colorSchemes,
  routeEntity,
}: OS2SectionRenderProps) {
  const { isDesignMode } = useOS2Editor();
  const schemeKey =
    typeof settings.colorScheme === "string"
      ? settings.colorScheme
      : "scheme-1";
  const scheme = schemeKey === "scheme-1" ? undefined : colorSchemes?.[schemeKey];
  const alignment = settings.alignment === "center" ? "center" : "left";
  const height =
    settings.height === "compact"
      ? "py-10 @sm:py-14"
      : settings.height === "tall"
        ? "py-20 @sm:py-28"
        : "py-14 @sm:py-20";

  const ctx = {
    storeName: storeData.store_name,
    storeDescription: storeData.description,
    product: routeEntity.kind === "product" ? routeEntity.product : null,
    categoryName:
      routeEntity.kind === "category" ? routeEntity.category.name : null,
  };

  const mobileIds: string[] = [];
  for (const blockId of blockOrder) {
    const block = blocks[blockId];
    if (!block || block.disabled) continue;
    if (block.type === "eyebrow" || block.type === "heading" || block.type === "text") {
      mobileIds.push(\`\${sectionId}-\${blockId}-text\`);
    } else if (block.type === "buttons") {
      mobileIds.push(\`\${sectionId}-\${blockId}-primary\`);
    }
  }

  return (
    <section
      className="w-full px-3 @sm:px-6 pt-5 @sm:pt-7 pb-3 @sm:pb-4"
      style={{ fontFamily: "var(--font-body, inherit)" }}
    >
      <div
        className={\`mx-auto border border-[var(--brand-border,#e5e7eb)] px-5 @sm:px-12 \${height}\`}
        style={{
          maxWidth: "var(--os2-container-max, 1200px)",
          borderRadius: "var(--brand-radius, 1rem)",
          backgroundColor:
            scheme?.surface ?? "var(--brand-surface-subtle, #f2f4f5)",
          color: scheme?.text ?? "var(--brand-text, #0f0e0d)",
        }}
      >
        <div
          className={\`flex flex-col gap-3 @sm:gap-4 \${
            alignment === "center"
              ? "items-center text-center mx-auto max-w-2xl"
              : "items-start text-left max-w-2xl"
          }\`}
        >
          {blockOrder.map((blockId) => {
            const block = blocks[blockId];
            if (!block || block.disabled) return null;

            if (block.type === "eyebrow") {
              const rawText = typeof block.settings.text === "string" ? block.settings.text : "";
              return (
                <OS2CanvasText
                  key={blockId}
                  id={\`\${sectionId}-\${blockId}-text\`}
                  canvas={canvas}
                  as="p"
                  label="Eyebrow Label"
                  defaultText={resolveDynamicString(rawText, ctx)}
                  className="text-[11px] @sm:text-xs font-semibold uppercase tracking-[0.14em] block"
                  style={{ color: "var(--brand-secondary, #787574)", fontWeight: "600" }}
                  defaults={{ fontWeight: "600" }}
                  resizable={true}
                  minWidth={100}
                  maxWidth={480}
                />
              );
            }

            if (block.type === "heading") {
              const rawText = typeof block.settings.text === "string" ? block.settings.text : "";
              return (
                <OS2CanvasText
                  key={blockId}
                  id={\`\${sectionId}-\${blockId}-text\`}
                  canvas={canvas}
                  as="h1"
                  label="Heading"
                  defaultText={resolveDynamicString(rawText, ctx)}
                  className="text-3xl @sm:text-5xl font-semibold tracking-[-0.04em] leading-[1.08] block"
                  style={{
                    color: scheme?.text ?? "var(--brand-text, #0f0e0d)",
                    fontFamily: "var(--font-heading, inherit)",
                    fontWeight: "600",
                  }}
                  defaults={{ fontWeight: "600" }}
                  resizable={true}
                  minWidth={180}
                  maxWidth={760}
                />
              );
            }

            if (block.type === "text") {
              const rawText = typeof block.settings.text === "string" ? block.settings.text : "";
              return (
                <OS2CanvasText
                  key={blockId}
                  id={\`\${sectionId}-\${blockId}-text\`}
                  canvas={canvas}
                  as="p"
                  label="Body Text"
                  defaultText={resolveDynamicString(rawText, ctx)}
                  className="text-sm @sm:text-base opacity-80 leading-relaxed max-w-xl block"
                  style={{ color: scheme?.text ?? "var(--brand-text, #0f0e0d)" }}
                  resizable={true}
                  minWidth={160}
                  maxWidth={680}
                />
              );
            }

            if (block.type === "buttons") {
              const pLabel = resolveDynamicString(
                block.settings.primaryLabel,
                ctx,
              );
              const pHref =
                typeof block.settings.primaryHref === "string"
                  ? block.settings.primaryHref
                  : "/categories";
              if (!pLabel) return null;
              return (
                <div key={blockId} className="pt-2">
                  <OS2CanvasButton
                    id={\`\${sectionId}-\${blockId}-primary\`}
                    canvas={canvas}
                    label="Primary Button"
                    defaultText={pLabel}
                    defaultHref={pHref}
                    storeSlug={storeSlug}
                    className="inline-flex items-center justify-center gap-2 h-11 px-5 text-sm font-semibold active:scale-[0.96] transition-[opacity,transform] duration-150 hover:opacity-90"
                    style={{
                      backgroundColor: "var(--co-brand, var(--brand-primary, #bc5633))",
                      color: "var(--co-brand-fg, var(--brand-on-primary, #ffffff))",
                      borderRadius: "var(--brand-radius, 0.75rem)",
                      fontWeight: "600",
                    }}
                    resizable={true}
                    minWidth={120}
                    maxWidth={340}
                  />
                </div>
              );
            }

            return null;
          })}
        </div>
      </div>
      {!isDesignMode && (
        <MobileLayoutStyles
          layout={canvasToLayoutShape(canvas)}
          ids={mobileIds}
        />
      )}
    </section>
  );
}

export function FeaturedCollectionSection({
  sectionId,
  settings,
  canvas,
  catalog,
  storeSlug,
  isPreview,
  isDesignMode,
}: OS2SectionRenderProps) {
  const heading =
    typeof settings.heading === "string" && settings.heading
      ? settings.heading
      : "Featured Collection";
  const subtitle =
    typeof settings.subtitle === "string" ? settings.subtitle : "";
  const source =
    typeof settings.collectionSource === "string"
      ? settings.collectionSource
      : "all";
  const limit = typeof settings.limit === "number" ? settings.limit : 8;
  const cols =
    settings.columns === "2"
      ? "grid-cols-2"
      : settings.columns === "3"
        ? "grid-cols-2 @md:grid-cols-3"
        : "grid-cols-2 @md:grid-cols-4";

  const products = resolveCollectionSource(source, catalog, {
    limit,
    usePreviewFallback: isPreview || isDesignMode,
  });

  const headingId = \`\${sectionId}-heading\`;
  const subtitleId = \`\${sectionId}-subtitle\`;
  const ctaId = \`\${sectionId}-cta\`;

  return (
    <section className="w-full px-3 @sm:px-6 py-7 @sm:py-12">
      <div
        className="mx-auto space-y-4 @sm:space-y-6"
        style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
      >
        <div className="flex items-end justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-0.5">
            <OS2CanvasText
              id={headingId}
              canvas={canvas}
              as="h2"
              label="Section Heading"
              defaultText={heading}
              className="text-lg @sm:text-2xl font-semibold tracking-[-0.03em] block"
              style={{
                color: "var(--brand-text, #0f0e0d)",
                fontFamily: "var(--font-heading, inherit)",
                fontWeight: "600",
              }}
              defaults={{ fontWeight: "600" }}
              resizable={true}
              minWidth={140}
              maxWidth={560}
            />
            {subtitle ? (
              <OS2CanvasText
                id={subtitleId}
                canvas={canvas}
                as="p"
                label="Subtitle"
                defaultText={subtitle}
                className="text-xs @sm:text-sm text-[var(--brand-text-secondary,#6e6a68)] block"
                style={{ color: "var(--brand-text-secondary, #6e6a68)" }}
                resizable={true}
                minWidth={140}
                maxWidth={560}
              />
            ) : null}
          </div>
          <OS2CanvasButton
            id={ctaId}
            canvas={canvas}
            label="View All Link"
            defaultText="View all"
            defaultHref="/categories"
            storeSlug={storeSlug}
            className="text-xs @sm:text-sm font-medium shrink-0 underline underline-offset-4 opacity-80 hover:opacity-100 inline-flex items-center"
            style={{ color: "var(--brand-text, #0f0e0d)" }}
            resizable={false}
            movable={false}
          />
        </div>

        {products.length === 0 ? (
          <div
            className="py-12 px-4 text-center border border-dashed border-[var(--brand-border-strong,#d1d5db)] bg-[var(--brand-surface-subtle,#f2f4f5)] text-sm text-[var(--brand-text-secondary,#6e6a68)]"
            style={{ borderRadius: "var(--brand-radius, 0.75rem)" }}
          >
            No products matched &ldquo;{source}&rdquo; yet.
          </div>
        ) : (
          <div className={\`grid \${cols} gap-2.5 @sm:gap-4\`}>
            {products.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                storeSlug={storeSlug}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export function RichTextSection({
  sectionId,
  settings,
  canvas,
  storeData,
  storeSlug,
  routeEntity,
}: OS2SectionRenderProps) {
  const { isDesignMode } = useOS2Editor();
  const centered = settings.alignment !== "left";
  const ctx = {
    storeName: storeData.store_name,
    storeDescription: storeData.description,
    product: routeEntity.kind === "product" ? routeEntity.product : null,
    categoryName:
      routeEntity.kind === "category" ? routeEntity.category.name : null,
  };

  const heading = resolveDynamicString(
    typeof settings.heading === "string" ? settings.heading : "",
    ctx,
  );
  const body = resolveDynamicString(
    typeof settings.body === "string" ? settings.body : "",
    ctx,
  );
  const ctaLabel = resolveDynamicString(
    typeof settings.ctaLabel === "string" ? settings.ctaLabel : "",
    ctx,
  );
  const ctaHref =
    typeof settings.ctaHref === "string" && settings.ctaHref
      ? settings.ctaHref
      : "/categories";

  const headingId = \`\${sectionId}-heading\`;
  const bodyId = \`\${sectionId}-body\`;
  const ctaId = \`\${sectionId}-cta\`;

  return (
    <section className="w-full px-3 @sm:px-6 py-8 @sm:py-14">
      <div
        className={\`mx-auto max-w-3xl space-y-3 @sm:space-y-4 flex flex-col \${
          centered ? "items-center text-center" : "items-start text-left"
        }\`}
      >
        {heading ? (
          <OS2CanvasText
            id={headingId}
            canvas={canvas}
            as="h2"
            label="Heading"
            defaultText={heading}
            className="text-2xl @sm:text-3xl font-semibold tracking-[-0.03em] block w-full"
            style={{
              color: "var(--brand-text, #0f0e0d)",
              fontFamily: "var(--font-heading, inherit)",
              fontWeight: "600",
              textAlign: centered ? "center" : "left",
            }}
            defaults={{ fontWeight: "600" }}
            resizable={true}
            minWidth={160}
            maxWidth={720}
          />
        ) : null}
        {body ? (
          <OS2CanvasText
            id={bodyId}
            canvas={canvas}
            as="p"
            label="Body Copy"
            defaultText={body}
            className="text-sm @sm:text-base text-[var(--brand-text-secondary,#6e6a68)] leading-relaxed whitespace-pre-line block w-full"
            style={{
              color: "var(--brand-text-secondary, #6e6a68)",
              textAlign: centered ? "center" : "left",
            }}
            resizable={true}
            minWidth={160}
            maxWidth={720}
          />
        ) : null}
        {ctaLabel ? (
          <div className="pt-2">
            <OS2CanvasButton
              id={ctaId}
              canvas={canvas}
              label="Action Button"
              defaultText={ctaLabel}
              defaultHref={ctaHref}
              storeSlug={storeSlug}
              className="inline-flex items-center justify-center gap-2 h-10 px-5 text-sm font-semibold active:scale-[0.96] transition-[opacity,transform] duration-150 hover:opacity-90"
              style={{
                backgroundColor: "var(--co-brand, var(--brand-primary, #bc5633))",
                color: "var(--co-brand-fg, var(--brand-on-primary, #ffffff))",
                borderRadius: "var(--brand-radius, 0.75rem)",
                fontWeight: "600",
              }}
              resizable={true}
              minWidth={120}
              maxWidth={340}
            />
          </div>
        ) : null}
      </div>
      {!isDesignMode && (
        <MobileLayoutStyles
          layout={canvasToLayoutShape(canvas)}
          ids={[headingId, bodyId, ctaId]}
        />
      )}
    </section>
  );
}

export function FooterColumnsSection({
  sectionId,
  settings,
  canvas,
  storeData,
  storeSlug,
  navigation,
}: OS2SectionRenderProps) {
  const resolveHref = useStorefrontHref(storeSlug);
  const { isDesignMode, onNavigateInEditor } = useOS2Editor();
  const storeName = storeData.store_name || "My Store";
  const tagline =
    (typeof settings.tagline === "string" && settings.tagline.trim()) ||
    storeData.description ||
    "Curated products crafted for thoughtful living.";
  const showContact = settings.showContact !== false;
  const navItems =
    navigation.length > 0
      ? navigation
      : [
          { label: "Home", href: "/" },
          { label: "Categories", href: "/categories" },
          { label: "About", href: "/about" },
        ];

  return (
    <footer className="w-full border-t border-[var(--brand-border,#e5e7eb)] px-3 @sm:px-6 py-10 @sm:py-12">
      <div
        className="mx-auto grid grid-cols-1 @md:grid-cols-3 gap-8"
        style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
      >
        <div className="space-y-2">
          <OS2CanvasText
            id={\`\${sectionId}-brand\`}
            canvas={canvas}
            as="p"
            label="Brand Name"
            defaultText={storeName}
            className="text-base font-semibold tracking-[-0.02em] block"
            style={{
              color: "var(--brand-text, #0f0e0d)",
              fontFamily: "var(--font-heading, inherit)",
              fontWeight: "600",
            }}
            defaults={{ fontWeight: "600" }}
            resizable={true}
            minWidth={100}
            maxWidth={340}
          />
          <OS2CanvasText
            id={\`\${sectionId}-tagline\`}
            canvas={canvas}
            as="p"
            label="Brand Tagline"
            defaultText={tagline}
            className="text-xs @sm:text-sm text-[var(--brand-text-secondary,#6e6a68)] leading-relaxed max-w-xs block"
            style={{ color: "var(--brand-text-secondary, #6e6a68)" }}
            resizable={true}
            minWidth={140}
            maxWidth={380}
          />
        </div>

        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--brand-text-muted,#787574)]">
            Explore
          </p>
          <ul className="space-y-1.5">
            {navItems.map((item, idx) => (
              <li key={\`ftr-\${item.label}-\${item.href}-\${idx}\`}>
                <Link
                  href={resolveHref(item.href)}
                  onClick={(e) => {
                    if (isDesignMode) {
                      e.preventDefault();
                      onNavigateInEditor?.(item.href);
                    }
                  }}
                  className="text-xs @sm:text-sm text-[var(--brand-text-secondary,#6e6a68)] hover:text-[var(--brand-text,#0f0e0d)] transition-colors"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {showContact ? (
          <div className="space-y-2 text-xs @sm:text-sm text-[var(--brand-text-secondary,#6e6a68)]">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--brand-text-muted,#787574)]">
              Contact
            </p>
            {storeData.contactEmail ? <p>{storeData.contactEmail}</p> : null}
            {storeData.phone ? <p>{storeData.phone}</p> : null}
          </div>
        ) : (
          <div />
        )}
      </div>
    </footer>
  );
}

export function MainProductSection({
  sectionId,
  settings,
  blocks,
  blockOrder,
  canvas,
  routeEntity,
  catalog,
  isDesignMode,
}: OS2SectionRenderProps) {
  const checkout = useOptionalStorefrontCheckout();
  const firstCatalogProduct = catalog?.products?.[0];

  const product: Product = useMemo(() => {
    if (routeEntity.kind === "product") return routeEntity.product;
    if (firstCatalogProduct) {
      return catalogProductToDetailProduct(firstCatalogProduct);
    }
    return SAMPLE_DETAIL_PRODUCT;
  }, [routeEntity, firstCatalogProduct]);

  const [qty, setQty] = useState(1);
  const [selectedOptionName, setSelectedOptionName] = useState(
    product.options[0]?.name ?? "",
  );
  const [copied, setCopied] = useState(false);
  const [justAdded, setJustAdded] = useState(false);

  const effectiveSelectedOption = product.options.some(
    (opt) => opt.name === selectedOptionName,
  )
    ? selectedOptionName
    : (product.options[0]?.name ?? "");
  const activeOption = product.options.find(
    (opt) => opt.name === effectiveSelectedOption,
  );
  const activeImage = product.images[0]?.image ?? "";
  const baseEffective = resolveCheckoutUnitPrice(product, activeOption ?? null);
  const aspectClass =
    settings.galleryAspect === "portrait" ? "aspect-[4/5]" : "aspect-square";

  const handleAdd = () => {
    if (isDesignMode || !checkout || product.quantity <= 0) return;
    checkout.addItem(
      buildCartItemFromProduct(product, activeOption ?? null, qty),
    );
    setJustAdded(true);
    checkout.openCart();
    setTimeout(() => setJustAdded(false), 1800);
  };

  return (
    <section className="w-full px-3 @sm:px-6 py-7 @sm:py-12">
      <div
        className="mx-auto grid grid-cols-1 @md:grid-cols-2 gap-6 @sm:gap-10 items-start"
        style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
      >
        <div
          className={\`\${aspectClass} w-full bg-[var(--brand-surface-subtle,#f2f4f5)] overflow-hidden outline outline-1 outline-[var(--brand-border,#e5e7eb)]\`}
          style={{ borderRadius: "var(--brand-radius, 1rem)" }}
        >
          {activeImage ? (
            <img
              src={activeImage}
              alt={product.name}
              className="w-full h-full object-cover"
            />
          ) : null}
        </div>

        <div className="space-y-4">
          {blockOrder.map((blockId) => {
            const block = blocks[blockId];
            if (!block || block.disabled) return null;

            if (block.type === "title") {
              return (
                <OS2CanvasText
                  key={blockId}
                  id={\`\${sectionId}-product-title\`}
                  canvas={canvas}
                  as="h1"
                  label="Product Title"
                  readOnly={true}
                  defaultText={product.name}
                  className="text-2xl @sm:text-3xl font-semibold tracking-[-0.03em] block"
                  style={{
                    color: "var(--brand-text, #0f0e0d)",
                    fontFamily: "var(--font-heading, inherit)",
                    fontWeight: "600",
                  }}
                  defaults={{ fontWeight: "600" }}
                  resizable={true}
                  minWidth={160}
                  maxWidth={600}
                />
              );
            }

            if (block.type === "price") {
              return (
                <OS2CanvasText
                  key={blockId}
                  id={\`\${sectionId}-product-price\`}
                  canvas={canvas}
                  as="p"
                  label="Product Price"
                  readOnly={true}
                  defaultText={formatNaira(baseEffective)}
                  className="text-xl @sm:text-2xl font-semibold tabular-nums block"
                  style={{
                    color: "var(--co-brand, var(--brand-primary, #bc5633))",
                    fontWeight: "600",
                  }}
                  defaults={{ fontWeight: "600" }}
                  resizable={false}
                  movable={false}
                />
              );
            }

            if (block.type === "variant_picker") {
              if (product.options.length === 0) return null;
              return (
                <div key={blockId} className="flex flex-wrap gap-2">
                  {product.options.map((opt) => {
                    const active = effectiveSelectedOption === opt.name;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setSelectedOptionName(opt.name)}
                        className={\`min-h-[40px] px-3.5 text-xs font-medium border transition-colors cursor-pointer \${
                          active
                            ? ""
                            : "border-[var(--brand-border-strong,#d1d5db)] hover:border-[var(--brand-text,#0f0e0d)]"
                        }\`}
                        style={{
                          borderRadius: "var(--brand-radius, 0.75rem)",
                          ...(active
                            ? {
                                backgroundColor:
                                  "var(--co-brand, var(--brand-primary, #bc5633))",
                                color:
                                  "var(--co-brand-fg, var(--brand-on-primary, #ffffff))",
                                borderColor:
                                  "var(--co-brand-border, var(--brand-primary, #bc5633))",
                              }
                            : {}),
                        }}
                      >
                        {opt.name}
                      </button>
                    );
                  })}
                </div>
              );
            }

            if (block.type === "buy_buttons") {
              const ctaLabel =
                typeof block.settings.ctaLabel === "string" &&
                block.settings.ctaLabel
                  ? block.settings.ctaLabel
                  : "Add to Cart";
              return (
                <div key={blockId} className="pt-2 flex items-center gap-2.5">
                  <div
                    className="inline-flex items-center border border-[var(--brand-border-strong,#d1d5db)] h-11 px-1 shrink-0"
                    style={{ borderRadius: "var(--brand-radius, 0.75rem)" }}
                  >
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                      className="w-8 h-8 inline-flex items-center justify-center cursor-pointer"
                    >
                      <MinusIcon className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-8 text-center text-sm font-medium tabular-nums">
                      {qty}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setQty((q) =>
                          Math.min(Math.max(1, product.quantity), q + 1),
                        )
                      }
                      aria-label="Increase quantity"
                      className="w-8 h-8 inline-flex items-center justify-center cursor-pointer"
                    >
                      <PlusIcon className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex-1 min-w-0">
                    <OS2CanvasButton
                      id={\`\${sectionId}-buy-add\`}
                      canvas={canvas}
                      label="Add to Cart Button"
                      defaultText={
                        product.quantity <= 0
                          ? "Sold Out"
                          : justAdded
                            ? "Added to Cart"
                            : ctaLabel
                      }
                      supportsLink={false}
                      disabled={product.quantity <= 0}
                      onLiveClick={handleAdd}
                      className="w-full min-h-[44px] h-11 px-5 text-sm font-semibold inline-flex items-center justify-center active:scale-[0.96] transition-[opacity,transform] duration-150 hover:opacity-90 disabled:opacity-45 cursor-pointer"
                      style={{
                        display: "block",
                        width: "100%",
                        backgroundColor:
                          "var(--co-brand, var(--brand-primary, #bc5633))",
                        color:
                          "var(--co-brand-fg, var(--brand-on-primary, #ffffff))",
                        borderRadius: "var(--brand-radius, 0.75rem)",
                        fontWeight: "600",
                      }}
                      resizable={false}
                      movable={false}
                    />
                  </div>
                </div>
              );
            }

            if (block.type === "description" && product.description) {
              return (
                <div
                  key={blockId}
                  className="pt-3 border-t border-[var(--brand-border,#e5e7eb)]"
                >
                  <OS2CanvasText
                    id={\`\${sectionId}-product-description\`}
                    canvas={canvas}
                    as="p"
                    label="Product Description"
                    readOnly={true}
                    defaultText={product.description}
                    className="text-sm text-[var(--brand-text-secondary,#6e6a68)] leading-relaxed whitespace-pre-line block"
                    style={{ color: "var(--brand-text-secondary, #6e6a68)" }}
                    resizable={true}
                    minWidth={160}
                    maxWidth={600}
                  />
                </div>
              );
            }

            if (block.type === "share") {
              return (
                <button
                  key={blockId}
                  type="button"
                  onClick={async () => {
                    if (typeof window === "undefined") return;
                    try {
                      await navigator.clipboard.writeText(
                        window.location.href,
                      );
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1800);
                    } catch {
                      // Ignore clipboard failures
                    }
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--brand-text-secondary,#6e6a68)] hover:text-[var(--brand-text,#0f0e0d)] cursor-pointer"
                >
                  {copied ? (
                    <>
                      <CheckIcon className="w-3.5 h-3.5" />
                      <span>Link copied</span>
                    </>
                  ) : (
                    <>
                      <CopyIcon className="w-3.5 h-3.5" />
                      <span>Share product link</span>
                    </>
                  )}
                </button>
              );
            }

            return null;
          })}
        </div>
      </div>
      {!isDesignMode && (
        <MobileLayoutStyles
          layout={canvasToLayoutShape(canvas)}
          ids={[
            \`\${sectionId}-product-title\`,
            \`\${sectionId}-product-price\`,
            \`\${sectionId}-product-description\`,
            \`\${sectionId}-buy-add\`,
          ]}
        />
      )}
    </section>
  );
}

export function MainCategorySection({
  sectionId,
  settings,
  canvas,
  routeEntity,
  storeSlug,
  isDesignMode,
}: OS2SectionRenderProps) {
  const categoryName =
    routeEntity.kind === "category"
      ? routeEntity.category.name
      : "Featured Category";
  const products =
    routeEntity.kind === "category"
      ? routeEntity.products
      : PREVIEW_SAMPLE_PRODUCTS;
  const cols =
    settings.columns === "2"
      ? "grid-cols-2"
      : settings.columns === "3"
        ? "grid-cols-2 @md:grid-cols-3"
        : "grid-cols-2 @md:grid-cols-4";

  return (
    <section className="w-full px-3 @sm:px-6 py-7 @sm:py-12">
      <div
        className="mx-auto space-y-6"
        style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
      >
        <div className="pb-4 border-b border-[var(--brand-border,#e5e7eb)] flex items-baseline justify-between gap-4">
          <OS2CanvasText
            id={\`\${sectionId}-title\`}
            canvas={canvas}
            as="h1"
            label="Category Title"
            readOnly={true}
            defaultText={categoryName}
            className="text-2xl @sm:text-4xl font-semibold tracking-[-0.03em] block"
            style={{
              color: "var(--brand-text, #0f0e0d)",
              fontFamily: "var(--font-heading, inherit)",
              fontWeight: "600",
            }}
            defaults={{ fontWeight: "600" }}
            resizable={true}
            minWidth={140}
            maxWidth={560}
          />
          <span className="text-xs @sm:text-sm text-[var(--brand-text-muted,#787574)] tabular-nums shrink-0">
            {products.length} {products.length === 1 ? "item" : "items"}
          </span>
        </div>

        {products.length === 0 ? (
          <div
            className="py-12 px-4 text-center border border-dashed border-[var(--brand-border-strong,#d1d5db)] bg-[var(--brand-surface-subtle,#f2f4f5)] space-y-1"
            style={{ borderRadius: "var(--brand-radius, 0.75rem)" }}
          >
            <p className="text-sm font-semibold text-[var(--brand-text,#0f0e0d)]">
              No products in this category yet
            </p>
            <p className="text-xs text-[var(--brand-text-secondary,#6e6a68)]">
              Check back soon for new items added to {categoryName}.
            </p>
          </div>
        ) : (
          <div className={\`grid \${cols} gap-2.5 @sm:gap-4\`}>
            {products.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                storeSlug={storeSlug}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export function MainCategoriesIndexSection({
  sectionId,
  settings,
  canvas,
  catalog,
  storeSlug,
  isPreview,
  isDesignMode,
}: OS2SectionRenderProps) {
  const [query, setQuery] = useState("");
  const [activeCat, setActiveCat] = useState("all");
  const heading =
    typeof settings.heading === "string" && settings.heading
      ? settings.heading
      : "Browse Catalog";
  const cols =
    settings.columns === "2"
      ? "grid-cols-2"
      : settings.columns === "3"
        ? "grid-cols-2 @md:grid-cols-3"
        : "grid-cols-2 @md:grid-cols-4";

  const categories = resolveStoreCategories(catalog, isPreview || isDesignMode);
  const allProducts = resolveCollectionSource("all", catalog, {
    usePreviewFallback: isPreview || isDesignMode,
  });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allProducts.filter((item) => {
      if (activeCat !== "all" && item.categoryId !== activeCat) return false;
      if (q && !item.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [allProducts, activeCat, query]);

  return (
    <section className="w-full px-3 @sm:px-6 py-7 @sm:py-12">
      <div
        className="mx-auto space-y-6"
        style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
      >
        <div className="flex flex-col @md:flex-row @md:items-end justify-between gap-4">
          <OS2CanvasText
            id={\`\${sectionId}-heading\`}
            canvas={canvas}
            as="h1"
            label="Page Heading"
            defaultText={heading}
            className="text-2xl @sm:text-4xl font-semibold tracking-[-0.03em] block"
            style={{
              color: "var(--brand-text, #0f0e0d)",
              fontFamily: "var(--font-heading, inherit)",
              fontWeight: "600",
            }}
            defaults={{ fontWeight: "600" }}
            resizable={true}
            minWidth={160}
            maxWidth={560}
          />
          <div
            className="relative w-full @md:w-72 border border-[var(--brand-border-strong,#d1d5db)] flex items-center px-3 min-h-[44px] bg-[var(--brand-surface,#ffffff)] text-[var(--brand-text,#0f0e0d)]"
            style={{ borderRadius: "var(--brand-radius, 9999px)" }}
          >
            <SearchIcon className="w-4 h-4 opacity-50 shrink-0 mr-2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search catalog..."
              aria-label="Search catalog"
              className="w-full bg-transparent text-base @sm:text-sm outline-none"
            />
          </div>
        </div>

        {categories.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setActiveCat("all")}
              className={\`h-9 px-4 rounded-full text-xs font-medium shrink-0 border transition-colors cursor-pointer \${
                activeCat === "all"
                  ? "border-transparent"
                  : "border-[var(--brand-border-strong,#d1d5db)] hover:border-[var(--brand-text,#0f0e0d)]"
              }\`}
              style={
                activeCat === "all"
                  ? {
                      backgroundColor:
                        "var(--co-brand, var(--brand-primary, #bc5633))",
                      color:
                        "var(--co-brand-fg, var(--brand-on-primary, #ffffff))",
                    }
                  : undefined
              }
            >
              All ({allProducts.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCat(cat.id)}
                className={\`h-9 px-4 rounded-full text-xs font-medium shrink-0 border transition-colors cursor-pointer \${
                  activeCat === cat.id
                    ? "border-transparent"
                    : "border-[var(--brand-border-strong,#d1d5db)] hover:border-[var(--brand-text,#0f0e0d)]"
                }\`}
                style={
                  activeCat === cat.id
                    ? {
                        backgroundColor:
                          "var(--co-brand, var(--brand-primary, #bc5633))",
                        color:
                          "var(--co-brand-fg, var(--brand-on-primary, #ffffff))",
                      }
                    : undefined
                }
              >
                {cat.name}
              </button>
            ))}
          </div>
        )}

        {allProducts.length === 0 ? (
          <div
            className="py-12 px-4 text-center border border-dashed border-[var(--brand-border-strong,#d1d5db)] bg-[var(--brand-surface-subtle,#f2f4f5)] space-y-1"
            style={{ borderRadius: "var(--brand-radius, 0.75rem)" }}
          >
            <p className="text-sm font-semibold text-[var(--brand-text,#0f0e0d)]">
              Catalog is being stocked
            </p>
            <p className="text-xs text-[var(--brand-text-secondary,#6e6a68)] max-w-sm mx-auto">
              This store hasn&apos;t published products yet. Check back soon.
            </p>
          </div>
        ) : filtered.length === 0 ? (
          <div
            className="py-12 px-4 text-center border border-dashed border-[var(--brand-border-strong,#d1d5db)] bg-[var(--brand-surface-subtle,#f2f4f5)] space-y-3"
            style={{ borderRadius: "var(--brand-radius, 0.75rem)" }}
          >
            <p className="text-sm font-medium text-[var(--brand-text,#0f0e0d)]">
              No matching products found.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setActiveCat("all");
              }}
              className="min-h-[44px] @sm:min-h-[36px] px-4 rounded-full text-xs font-semibold inline-flex items-center justify-center cursor-pointer"
              style={{
                backgroundColor: "var(--co-brand, var(--brand-primary, #bc5633))",
                color: "var(--co-brand-fg, var(--brand-on-primary, #ffffff))",
              }}
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div className={\`grid \${cols} gap-2.5 @sm:gap-4\`}>
            {filtered.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                storeSlug={storeSlug}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export function MainAboutSection({
  sectionId,
  settings,
  canvas,
  storeData,
  routeEntity,
}: OS2SectionRenderProps) {
  const { isDesignMode } = useOS2Editor();
  const ctx = {
    storeName: storeData.store_name,
    storeDescription: storeData.description,
    product: routeEntity.kind === "product" ? routeEntity.product : null,
    categoryName:
      routeEntity.kind === "category" ? routeEntity.category.name : null,
  };
  const heading = resolveDynamicString(
    settings.heading || "About {{ store.name }}",
    ctx,
  );
  const story =
    (typeof settings.story === "string" && settings.story.trim()) ||
    storeData.description ||
    "We are dedicated to thoughtful products, transparent pricing, and fast local delivery.";

  return (
    <section className="w-full px-3 @sm:px-6 py-7 @sm:py-12">
      <div
        className="mx-auto max-w-3xl space-y-4"
        style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
      >
        <OS2CanvasText
          id={\`\${sectionId}-heading\`}
          canvas={canvas}
          as="h1"
          label="Page Heading"
          defaultText={heading}
          className="text-3xl @sm:text-4xl font-semibold tracking-[-0.03em] block"
          style={{
            color: "var(--brand-text, #0f0e0d)",
            fontFamily: "var(--font-heading, inherit)",
            fontWeight: "600",
          }}
          defaults={{ fontWeight: "600" }}
          resizable={true}
          minWidth={160}
          maxWidth={680}
        />
        <OS2CanvasText
          id={\`\${sectionId}-story\`}
          canvas={canvas}
          as="p"
          label="Brand Story"
          defaultText={story}
          className="text-sm @sm:text-base text-[var(--brand-text-secondary,#6e6a68)] leading-relaxed whitespace-pre-line max-w-2xl block"
          style={{ color: "var(--brand-text-secondary, #6e6a68)" }}
          resizable={true}
          minWidth={160}
          maxWidth={720}
        />
      </div>
      {!isDesignMode && (
        <MobileLayoutStyles
          layout={canvasToLayoutShape(canvas)}
          ids={[\`\${sectionId}-heading\`, \`\${sectionId}-story\`]}
        />
      )}
    </section>
  );
}
`;
}

function buildEntrySource(slug, pascalName) {
  const safeSlug = escapeLiteral(slug);
  return `"use client";

import { createOS2ThemeBundle } from "@/src/templates/os2.types";
import type { ${pascalName}SectionType } from "./manifest";
import {
  AnnouncementBarSection,
  FooterColumnsSection,
  HeaderNavbarSection,
  HeroBannerSection,
  FeaturedCollectionSection,
  MainAboutSection,
  MainCategoriesIndexSection,
  MainCategorySection,
  MainProductSection,
  RichTextSection,
} from "./sections/sections";

const ${pascalName}Bundle = createOS2ThemeBundle<${pascalName}SectionType>(
  ${safeSlug},
  {
    "announcement-bar": AnnouncementBarSection,
    "header-navbar": HeaderNavbarSection,
    "hero-banner": HeroBannerSection,
    "featured-collection": FeaturedCollectionSection,
    "rich-text": RichTextSection,
    "footer-columns": FooterColumnsSection,
    "main-product": MainProductSection,
    "main-category": MainCategorySection,
    "main-categories-index": MainCategoriesIndexSection,
    "main-about": MainAboutSection,
  },
);

export default ${pascalName}Bundle;
`;
}

function main() {
  const { slug, customName, tier } = parseArgs(process.argv);

  if (!slug || !SLUG_REGEX.test(slug) || slug.length < 2 || slug.length > 64) {
    console.error(
      "Error: Provide a valid lowercase kebab-case slug (e.g., npm run new:template luxe-atelier).",
    );
    printUsage();
    process.exit(1);
  }

  if (RESERVED_SLUGS.has(slug)) {
    console.error(`Error: "${slug}" is a reserved slug.`);
    process.exit(1);
  }

  if (tier !== "free" && tier !== "pro") {
    console.error('Error: --tier must be "free" or "pro".');
    process.exit(1);
  }

  const targetDir = path.join(TEMPLATES_DIR, slug);
  if (fs.existsSync(targetDir)) {
    console.error(`Error: Template directory already exists at src/templates/${slug}`);
    process.exit(1);
  }

  const manifestsRaw = fs.readFileSync(MANIFESTS_FILE, "utf8");
  const os2RegistryRaw = fs.readFileSync(OS2_REGISTRY_FILE, "utf8");

  if (
    manifestsRaw.includes(`./${slug}/manifest`) ||
    os2RegistryRaw.includes(`"${slug}":`)
  ) {
    console.error(`Error: Template "${slug}" is already registered in code registries.`);
    process.exit(1);
  }

  const templateName = customName || toTitleCase(slug);
  const constPrefix = toConstantPrefix(slug);
  const pascalName = toPascalCase(slug);

  let nextManifests;
  let nextOs2Registry;
  try {
    nextManifests = insertBeforeMarker(
      manifestsRaw,
      "// __TEMPLATE_MANIFEST_IMPORTS__",
      `import { ${constPrefix}_MANIFEST } from "./${slug}/manifest";`,
      `./${slug}/manifest`,
    );
    nextManifests = insertBeforeMarker(
      nextManifests,
      "  // __TEMPLATE_MANIFEST_ENTRIES__",
      `  [${constPrefix}_MANIFEST.id]: ${constPrefix}_MANIFEST,`,
      `[${constPrefix}_MANIFEST.id]`,
    );
    nextOs2Registry = insertBeforeMarker(
      os2RegistryRaw,
      "  // __OS2_THEME_LOADERS__",
      `  "${slug}": () =>\n    import("./${slug}").then((m) => m.default),`,
      `"${slug}":`,
    );
  } catch (err) {
    console.error(`Error preparing registry updates: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }

  const sectionsDir = path.join(targetDir, "sections");
  try {
    fs.mkdirSync(sectionsDir, { recursive: true });
    fs.writeFileSync(
      path.join(targetDir, "manifest.ts"),
      buildManifestSource(slug, templateName, tier, constPrefix, pascalName),
      "utf8",
    );
    fs.writeFileSync(
      path.join(sectionsDir, "sections.tsx"),
      buildSectionsSource(),
      "utf8",
    );
    fs.writeFileSync(
      path.join(targetDir, "index.ts"),
      buildEntrySource(slug, pascalName),
      "utf8",
    );
    fs.writeFileSync(MANIFESTS_FILE, nextManifests, "utf8");
    fs.writeFileSync(OS2_REGISTRY_FILE, nextOs2Registry, "utf8");
  } catch (err) {
    // Atomic rollback so partial writes never corrupt registries or leave dangling folders
    try {
      if (fs.existsSync(targetDir)) {
        fs.rmSync(targetDir, { recursive: true, force: true });
      }
      fs.writeFileSync(MANIFESTS_FILE, manifestsRaw, "utf8");
      fs.writeFileSync(OS2_REGISTRY_FILE, os2RegistryRaw, "utf8");
    } catch {
      // Best-effort rollback
    }
    console.error(`Error scaffolding template "${slug}": ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }

  console.log(`
Scaffolded unified OS 2.0 template "${slug}" (${templateName}) [${tier}]:
  - src/templates/${slug}/manifest.ts
  - src/templates/${slug}/index.ts
  - src/templates/${slug}/sections/sections.tsx

Registered in:
  - src/templates/manifests.ts
  - src/templates/os2-registry.ts

Next steps:
  1. Customize sections and schema defaults inside src/templates/${slug}/
  2. Run "npm run dev" and open /admin/templates as a SUPER_ADMIN
  3. Click "Add to Catalog" on the auto-detected "${slug}" banner to publish it.
`);
}

main();
