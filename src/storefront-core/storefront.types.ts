// Shared interfaces used by BOTH the Canvas (builder) and Storefront (public)
// renderers. Keeping these in one place guarantees the two environments stay
// in lock-step and prevents duplicated/diverged shapes.
//
// This file is pure type/marker territory: no "use client", no React.

export interface CardItem {
  title: string;
  count: string;
  image: string | null;
  href?: string;
  // Images selected in the builder canvas (supports slideshows)
  backgroundImages?: string[];
  backgroundAnimation?: "none" | "crossfade" | "ken-burns";
}

export interface CategoryItem {
  id: string | number;
  name: string;
  image?: string | null;
  slug: string;
}

// --- Catalog (storefront-facing) types ---

export interface UIProduct {
  id: string;
  slug?: string;
  name: string;
  price: number;
  discount_price: number | null;
  image: string | null;
  category: string | null;
  categoryId: string;
  quantity: number;
  available: boolean;
  incoming: string | null;
  options?: ProductOption[];
}

export interface UICategory {
  id: string;
  name: string;
  description?: string | null;
  image: string | null;
  slug: string;
}

export interface UIBanner {
  title: string;
  count: string;
  image: string | null;
  href: string;
}

// --- Product detail types ---

export interface ProductOption {
  id: string;
  name: string;
  price: number;
  image?: string | null;
}

export interface ProductImage {
  image: string;
  is_thumbnail: boolean;
}

// The Prisma `ProductOption` stores options as string-encoded values like
// `["Red:100", "Blue:200"]`. Flatten them into UI options.
export interface RawOption {
  id: string;
  options: string[];
}

export interface Product {
  id: string;
  slug?: string;
  name: string;
  price: number;
  discount_price: number | null;
  quantity: number;
  category?: { name: string } | null;
  colors?: string[];
  length?: string;
  description?: string | null;
  images: ProductImage[];
  options: ProductOption[];
}