// src/templates/types.ts
import React from "react";

/**
 * The standard 5 page keys every template in SellExplore must support.
 */
export type StandardPageKey =
  | "home"
  | "about"
  | "categories-index"
  | "category-detail"
  | "product-detail";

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

export interface StorefrontPageProps {
  storeData: any;
  customLayout?: any;
  catalog?: any;
  storeSlug?: string;
  isPreview?: boolean;
  params?: Record<string, string>;
  categoryName?: string;
  categoryImage?: string | null;
  products?: any[];
  productData?: any;
  recommendedData?: any[];
  [key: string]: any;
}

export interface StorefrontLayoutProps {
  children: React.ReactNode;
  storeName?: string;
  logoUrl?: string;
  navItems?: { label: string; href: string }[];
  storeData?: any;
  themeStyles?: React.CSSProperties;
  previewNotice?: React.ReactNode;
  [key: string]: any;
}

export interface CanvasLayoutProps {
  children: React.ReactNode;
}

export interface TemplateConfigShape {
  id: string;
  name: string;
  description: string;
  defaultSections: Record<string, string[]>;
  defaultLayout: Record<string, any>;
  sectionDefs?: SectionDescriptor[];
  brandDefaults?: GlobalBrandDefaults;
}

export interface TemplateDefinition {
  /** Unique URL-safe identifier (e.g. "default-template", "minimalist") */
  id: string;
  name: string;
  description: string;
  version?: number;
  previewImage?: string;

  /** Template metadata, default layout AST, and default section order */
  config: TemplateConfigShape;

  /** Canvas (Page Builder) Environment */
  canvas: {
    layout: React.ComponentType<CanvasLayoutProps>;
    pages: Record<StandardPageKey, React.ComponentType<any>>;
    sections: Record<string, React.ComponentType<any>>;
  };

  /** Storefront (Production / Live) Environment */
  storefront: {
    layout: React.ComponentType<StorefrontLayoutProps>;
    pages: Record<StandardPageKey, React.ComponentType<any>>;
    sections: Record<string, React.ComponentType<any>>;
  };
}
