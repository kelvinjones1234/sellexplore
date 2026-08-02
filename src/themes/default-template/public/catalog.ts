// src/themes/default-template/public/catalog.ts
//
// Pure mapping helpers + shared types that adapt the store catalog server
// action output into the shapes consumed by the storefront UI components.
// Kept free of "use client"/"use server" so it can be imported anywhere.

// Minimal structural types for the store row returned by `getCachedStoreData`
// (products + categories). Keeps the theme decoupled from Prisma's full type.
import type {
  StoreCatalogCategory,
  StoreCatalogData,
  StoreCatalogProduct,
} from "@/src/actions/storeCatalog.actions";
interface RawProductImage {
  url: string;
  isThumbnail: boolean | null;
}

interface RawProduct {
  id: string;
  name: string;
  description?: string | null;
  price?: { toString: () => string } | null;
  discountPrice?: { toString: () => string } | null;
  quantity?: number;
  availability?: boolean;
  featured?: boolean;
  hotDeal?: boolean;
  recent?: boolean;
  categoryId?: string | null;
  category?: { name: string } | null;
  images?: RawProductImage[];
  options?: unknown[];
  createdAt?: Date | string;
}

interface RawCategory {
  id: string;
  name: string;
  slug?: string | null;
  image?: string | null;
}

interface RawStore {
  id: string;
  store_name?: string | null;
  name?: string | null;
  products?: RawProduct[];
  categories?: RawCategory[];
}

export interface UIProduct {
  id: string;
  name: string;
  price: number;
  discount_price: number | null;
  image: string | null;
  category: string | null;
  categoryId: string;
  quantity: number;
  available: boolean;
  incoming: string | null;
}

export interface UICategory {
  id: string;
  name: string;
  image: string | null;
  slug: string;
}

export interface UIBanner {
  title: string;
  count: string;
  image: string | null;
  href: string;
}

// URL-safe slug derived from a name (categories have no slug column).
export const slugify = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "") || "category";

// Matches the currency formatting used on the public product detail page.
export const formatPrice = (value: number) => `₦ ${value.toLocaleString()}`;

export const mapProduct = (product: StoreCatalogProduct): UIProduct => ({
  id: product.id,
  name: product.name,
  price: Number(product.price),
  discount_price:
    product.discountPrice != null ? Number(product.discountPrice) : null,
  image: product.image,
  category: product.categoryName,
  categoryId: product.categoryId,
  quantity: product.quantity,
  available: product.availability,
  incoming: "all",
});

export const mapCategory = (category: StoreCatalogCategory): UICategory => ({
  id: category.id,
  name: category.name,
  image: category.image,
  slug: category.slug && category.slug.length > 0 ? category.slug : slugify(category.name),
});

export const toBanner = (
  title: string,
  count: number,
  image: string | null,
  href: string,
): UIBanner => ({
  title,
  count: `${count} ${count === 1 ? "item" : "items"} available`,
  image,
  href,
});

// Unique, link-safe category options for filter dropdowns.
export const categoryFilterOptions = (categories: UICategory[]) => [
  { value: "all", label: "All Categories" },
  ...categories.map((c) => ({ value: c.name, label: c.name })),
];

// Thumbnail-selection helper used when product rows carry their full image list.
const pickThumbnail = (raw: RawProduct): string | null => {
  const images = raw?.images;
  if (!Array.isArray(images) || images.length === 0) return null;
  return images.find((i: RawProductImage) => i.isThumbnail)?.url ?? images[0]?.url ?? null;
};

const mapRawProduct = (p: RawProduct): StoreCatalogProduct => ({
  id: p.id,
  name: p.name,
  description: p.description ?? null,
  price: p.price?.toString?.() ?? "0",
  discountPrice: p.discountPrice != null ? p.discountPrice.toString() : null,
  quantity: p.quantity ?? 0,
  availability: p.availability ?? true,
  featured: p.featured ?? false,
  hotDeal: p.hotDeal ?? false,
  recent: p.recent ?? false,
  categoryId: p.categoryId ?? "",
  categoryName: p.category?.name ?? null,
  image: pickThumbnail(p),
optionCount: Array.isArray(p.options) ? p.options.length : 0,
    createdAt:
      p.createdAt instanceof Date
        ? p.createdAt.toISOString()
        : (p.createdAt ?? ""),
});

// Build a `StoreCatalogData` payload from the store row already fetched by
// `getCachedStoreData`. This avoids a second DB round-trip and guarantees the
// public home page reflects the same (proven-working) store data.
export const buildCatalogFromStore = (store: RawStore): StoreCatalogData => {
  const products = (store?.products ?? []).map(mapRawProduct);
  const categoryRows: RawCategory[] = store?.categories ?? [];

  const categories: StoreCatalogCategory[] = categoryRows.map((c: RawCategory) => ({
    id: c.id,
    name: c.name,
    slug: c.slug && (c.slug as string).length > 0 ? c.slug : slugify(c.name),
    image: c.image ?? null,
    productCount: products.filter((p: StoreCatalogProduct) => p.categoryId === c.id).length,
  }));

  return {
    success: true,
    storeId: store?.id ?? null,
    storeName: store?.store_name ?? store?.name ?? null,
    products,
    categories,
    featuredProducts: products.filter((p: StoreCatalogProduct) => p.featured),
    hotDeals: products.filter((p: StoreCatalogProduct) => p.hotDeal),
    recentProducts: products.filter((p: StoreCatalogProduct) => p.recent),
    counts: {
      products: products.length,
      categories: categories.length,
      featured: products.filter((p: StoreCatalogProduct) => p.featured).length,
      hotDeals: products.filter((p: StoreCatalogProduct) => p.hotDeal).length,
      recent: products.filter((p: StoreCatalogProduct) => p.recent).length,
    },
  };
};