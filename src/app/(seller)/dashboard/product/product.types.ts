// types.ts

export interface Category {
  id: string;
  name: string;
  slug?: string;
  description?: string | null;
  image?: string | null;
  storeId?: string;
  product_count?: number;
}

export interface ProductImage {
  id?: string; // Optional for images that haven't been saved to the DB yet
  url: string;
  isThumbnail: boolean;
  order?: number;
  productId?: string;
}

export interface ProductOption {
  id?: string;
  options: string[];
  asTemplate?: boolean;
  templateName?: string | null;
  productId?: string;
  note?: { note: string }; // For frontend UI compatibility
}

export interface Product {
  id: string;
  name: string;
  slug?: string;
  description?: string | null;

  price: number | string;
  discountPrice?: number | string | null;
  quantity: number | string;

  availability: boolean;
  adminUnlistedAt?: string | null;
  adminUnlistedReason?: string | null;
  allowResellerClone?: boolean;
  wholesalePrice?: string | null;
  sourceProductId?: string | null;
  sourceStoreId?: string | null;
  sourceStoreName?: string | null;
  syncStock?: boolean;
  syncPrice?: boolean;
  markupTypeOverride?: "FIXED" | "PERCENT" | null;
  markupValueOverride?: string | null;
  lastSyncedAt?: string | null;
  wholesaleSyncState?: "synced" | "manual" | "source_out_of_stock" | null;
  featured?: boolean;
  hotDeal?: boolean;
  recent?: boolean;
  extraInfo?: string | null;

  storeId?: string;
  storeSlug?: string | null;
  storeName?: string | null;
  categoryId: string;

  category?: Category | { id: string; name: string };

  images: ProductImage[];
  options: ProductOption[];

  createdAt: string;
  updatedAt: string;
}
