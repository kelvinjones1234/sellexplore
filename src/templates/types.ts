// src/templates/types.ts
import type React from "react";
import type { StoreCatalogData } from "@/src/actions/storeCatalog.actions";
import type { LayoutShape } from "@/src/storefront-core/layoutUtils";
import type { Product } from "@/src/storefront-core/product";
import type { UIProduct } from "@/src/storefront-core/types";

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

export interface TemplateDefinition {
  id: string;
  name: string;
  description: string;
  version?: number;
  previewImage?: string;
  config: TemplateConfigShape;
  canvas: {
    layout: React.ComponentType<CanvasLayoutProps>;
    pages: Record<StandardPageKey, React.ComponentType>;
    sections: Record<string, React.ComponentType<never>>;
  };
  storefront: TemplateStorefrontBundle;
}
