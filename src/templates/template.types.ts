// src/templates/types.ts
import type React from "react";
import type { StoreCatalogData } from "@/src/actions/store-catalog.actions";
import type { LayoutShape } from "@/src/storefront-core/layout-utils";
import type {
  OverlayHoverEffect,
  OverlayType,
} from "@/src/storefront-core/overlay-config";
import type { Product } from "@/src/storefront-core/product";
import type { UIProduct } from "@/src/storefront-core/storefront.types";
import type {
  OS2ColorScheme,
  OS2PageTemplateJson,
  OS2SectionGroupJson,
  OS2SectionSchema,
  OS2ThemePreset,
  OS2ThemeSettingsGroup,
} from "@/src/templates/os2.types";

/**
 * The standard 5 page keys every template in SellExplore must support.
 */
export type StandardPageKey =
  | "home"
  | "about"
  | "categories-index"
  | "category-detail"
  | "product-detail";

export type TemplateAccessTier = "free" | "pro" | "custom";

export interface GlobalBrandDefaults {
  primaryColor: string;
  secondaryColor: string;
  backgroundColor: string;
  textColor: string;
  headingFont: string;
  bodyFont: string;
  borderRadius?: "sharp" | "soft" | "pill";
  navbarHeight?: string;
}

export interface SectionDescriptor {
  id: string;
  label: string;
  description: string;
  thumbnail?: string;
  isRemovable?: boolean;
}

export type SectionControlDef =
  | { type: "alignment"; propKey: string; label: string }
  | {
      type: "select";
      propKey: string;
      label: string;
      defaultValue: string;
      options: { value: string; label: string }[];
    }
  | {
      type: "columns";
      propKey: string;
      label: string;
      defaultValue: number;
      options: number[];
    }
  | {
      type: "toggle";
      propKey: string;
      label: string;
      description?: string;
      defaultValue: boolean;
    }
  | {
      type: "color";
      propKey: string;
      label: string;
      defaultValue: string;
    }
  | {
      type: "text";
      propKey: string;
      label: string;
      placeholder: string;
      defaultValue?: string;
    }
  | {
      type: "link";
      propKey: string;
      label: string;
      placeholder: string;
      defaultValue?: string;
    }
  | {
      type: "backgroundMedia";
      label: string;
      maxImages?: number;
      allowAnimation?: boolean;
    }
  | {
      type: "overlay";
      label: string;
      allowOpacity?: boolean;
      defaultStyle?: OverlayType;
      defaultOpacity?: number;
      defaultHoverEffect?: OverlayHoverEffect;
      showHoverEffect?: boolean;
    };

export interface SectionNodeDef {
  id: string;
  label: string;
  kind: "heading" | "text" | "button" | "icon";
  defaultIconName?: string;
}

export interface SectionSubSectionDef {
  id: string;
  shortLabel: string;
}

export interface SectionSchema {
  id: string;
  label: string;
  description: string;
  pageId: string;
  removable?: boolean;
  reorderable?: boolean;
  editableNodes: SectionNodeDef[];
  controls: SectionControlDef[];
  subSections?: SectionSubSectionDef[];
}

export interface StorefrontStoreData {
  id?: string;
  slug?: string;
  store_name?: string;
  logo?: string | null;
  phone?: string | null;
  contactEmail?: string | null;
  description?: string | null;
  ownerId?: string | null;
  maintenanceMode?: boolean;
  configuration?: {
    templateId?: string | null;
    draftTemplateId?: string | null;
    schemaVersion?: number;
    globalTemplate?: unknown;
    navigation?: unknown;
    draftGlobalTemplate?: unknown;
    draftNavigation?: unknown;
  } | null;
  [key: string]: unknown;
}

export interface HomePageProps {
  storeData: StorefrontStoreData;
  customLayout?: unknown;
  catalog?: StoreCatalogData | null;
  storeSlug?: string;
  isPreview?: boolean;
}

export interface AboutPageProps {
  storeData?: StorefrontStoreData;
  customLayout?: unknown;
}

export interface CategoriesIndexPageProps {
  storeData?: StorefrontStoreData;
  customLayout?: unknown;
  storeSlug?: string;
  isPreview?: boolean;
}

export interface CategoryDetailPageProps {
  storeData: StorefrontStoreData;
  customLayout?: unknown;
  storeSlug?: string;
  categoryName?: string;
  categoryDescription?: string | null;
  categoryImage?: string | null;
  products?: UIProduct[];
}

export interface ProductDetailPageProps {
  storeData?: StorefrontStoreData;
  customLayout?: unknown;
  storeSlug?: string;
  productData?: Product;
  recommendedData?: Product[];
}

export interface StorefrontLayoutProps {
  children: React.ReactNode;
  storeName?: string;
  logoUrl?: string;
  navItems?: { label: string; href: string }[];
  storeData?: StorefrontStoreData;
  themeStyles?: React.CSSProperties;
  previewNotice?: React.ReactNode;
}

export interface CanvasLayoutProps {
  children: React.ReactNode;
}

export interface TemplateConfigShape {
  id: string;
  name: string;
  description: string;
  defaultSections: Record<string, string[]>;
  defaultLayout: Partial<LayoutShape> & Record<string, unknown>;
  sectionDefs?: SectionDescriptor[];
  brandDefaults?: GlobalBrandDefaults;
}

/**
 * Pure data + schema manifest for a template. MUST NOT import React components
 * so server actions, gallery filters, and lightweight helpers never pull UI
 * bundles into their module graphs.
 */
export interface TemplateManifest {
  id: string;
  name: string;
  description: string;
  version: number;
  engineVersion?: 1 | 2;
  previewImage?: string;
  googleFonts?: string[];
  accessTier?: TemplateAccessTier;
  brandDefaults: GlobalBrandDefaults;
  defaultSections: Record<string, string[]>;
  defaultLayout: Partial<LayoutShape> & Record<string, unknown>;
  homeSections: SectionDescriptor[];
  sectionSchemas: Record<string, SectionSchema>;
  pageStaticSections: Record<string, string[]>;
  getPageSectionIds: (
    pageId: string,
    pageSections: Record<string, string[]>,
  ) => string[];
  getMediaSectionIds: (
    pageId: string,
    pageSections: Record<string, string[]>,
  ) => string[];
}

/**
 * Shopify Online Store 2.0 manifest contract (engineVersion: 2).
 * Extends TemplateManifest so registry, gallery, and portability helpers
 * continue working uniformly across v1 and v2 themes.
 */
export interface TemplateManifestV2 extends TemplateManifest {
  engineVersion: 2;
  settingsSchema: OS2ThemeSettingsGroup[];
  colorSchemes?: Record<string, OS2ColorScheme>;
  presets?: OS2ThemePreset[];
  os2Sections: Record<string, OS2SectionSchema>;
  defaultHeaderGroup: OS2SectionGroupJson;
  defaultFooterGroup: OS2SectionGroupJson;
  defaultPageTemplates: Record<StandardPageKey, OS2PageTemplateJson>;
  defaultCustomPageTemplate: OS2PageTemplateJson;
}

export function isOS2Manifest(
  manifest: TemplateManifest | null | undefined,
): manifest is TemplateManifestV2 {
  return Boolean(
    manifest &&
      manifest.engineVersion === 2 &&
      "os2Sections" in manifest &&
      "defaultPageTemplates" in manifest,
  );
}

export interface TemplateStorefrontBundle {
  id: string;
  layout: React.ComponentType<StorefrontLayoutProps>;
  pages: {
    home: React.ComponentType<HomePageProps>;
    about: React.ComponentType<AboutPageProps>;
    "categories-index": React.ComponentType<CategoriesIndexPageProps>;
    "category-detail": React.ComponentType<CategoryDetailPageProps>;
    "product-detail": React.ComponentType<ProductDetailPageProps>;
  };
  sections: Record<string, React.ComponentType<never>>;
}

export interface TemplateCanvasBundle {
  id: string;
  layout: React.ComponentType<CanvasLayoutProps>;
  pages: Record<StandardPageKey, React.ComponentType>;
  sections: Record<string, React.ComponentType<never>>;
}
