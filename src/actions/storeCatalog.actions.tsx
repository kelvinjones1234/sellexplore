"use server";

export interface StoreCatalogProduct {
  id: string;
  name: string;
  description: string | null;
  price: string;
  discountPrice: string | null;
  quantity: number;
  availability: boolean;
  featured: boolean;
  hotDeal: boolean;
  recent: boolean;
  categoryId: string;
  categoryName: string | null;
  image: string | null;
  optionCount: number;
  createdAt: string;
}

export interface StoreCatalogCategory {
  id: string;
  name: string;
  slug: string;
  image: string | null;
  productCount: number;
}

export interface StoreCatalogData {
  success: boolean;
  error?: string;
  storeId: string | null;
  storeName: string | null;
  products: StoreCatalogProduct[];
  categories: StoreCatalogCategory[];
  featuredProducts: StoreCatalogProduct[];
  hotDeals: StoreCatalogProduct[];
  recentProducts: StoreCatalogProduct[];
  counts: {
    products: number;
    categories: number;
    featured: number;
    hotDeals: number;
    recent: number;
  };
}

// ----------------------------------------------------------------------
// NOTE: Types above are consumed by
// src/themes/default-template/public/catalog.ts and LandingPageUI.tsx.
// The getStoreCatalogAction query was removed (dead code).
// ----------------------------------------------------------------------