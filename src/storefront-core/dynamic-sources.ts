import type {
  StoreCatalogData,
  StoreCatalogProduct,
} from "@/src/actions/store-catalog.actions";
import {
  mapCategory,
  mapProduct,
  type UICategory,
  type UIProduct,
} from "@/src/storefront-core/catalog";
import {
  PREVIEW_SAMPLE_CATEGORIES,
  PREVIEW_SAMPLE_HOT_DEALS,
  PREVIEW_SAMPLE_PRODUCTS,
  PREVIEW_SAMPLE_RECENT,
} from "@/src/storefront-core/preview-sample-catalog";
import { flattenOptions, formatNaira, type Product } from "@/src/storefront-core/product";

export interface CollectionSourceOptions {
  limit?: number;
  usePreviewFallback?: boolean;
}

/**
 * Resolves a schema `collection_source` setting onto live UIProduct records:
 * - `"all"` | `""` | `undefined`: all available store products
 * - `"featured"`: products flagged featured (or top slice if none flagged)
 * - `"hot-deals"`: products flagged hotDeal or with active discount_price
 * - `"recent"`: products flagged recent or newest created
 * - `"category:<categoryId>"`: products belonging to `<categoryId>`
 */
export function resolveCollectionSource(
  source: string | undefined | null,
  catalog: StoreCatalogData | null | undefined,
  options: CollectionSourceOptions = {},
): UIProduct[] {
  const { limit, usePreviewFallback = false } = options;
  const rawProducts = catalog?.products ?? [];
  const mapped = rawProducts.map(mapProduct);

  const trimLimit = (items: UIProduct[]): UIProduct[] =>
    typeof limit === "number" && limit > 0 ? items.slice(0, limit) : items;

  if (mapped.length === 0) {
    if (!usePreviewFallback) return [];
    const normalized = (source || "all").trim();
    if (normalized === "hot-deals") return trimLimit(PREVIEW_SAMPLE_HOT_DEALS);
    if (normalized === "recent") return trimLimit(PREVIEW_SAMPLE_RECENT);
    if (normalized.startsWith("category:")) {
      const catSlugOrId = normalized.slice("category:".length);
      const filtered = PREVIEW_SAMPLE_PRODUCTS.filter(
        (p) => p.categoryId === catSlugOrId || p.category?.toLowerCase() === catSlugOrId.toLowerCase(),
      );
      return trimLimit(filtered.length > 0 ? filtered : PREVIEW_SAMPLE_PRODUCTS);
    }
    return trimLimit(PREVIEW_SAMPLE_PRODUCTS);
  }

  const normalized = (source || "all").trim();

  if (normalized === "featured") {
    const flagged = mapped.filter((_, idx) => Boolean(rawProducts[idx]?.featured));
    return trimLimit(flagged.length > 0 ? flagged : mapped);
  }

  if (normalized === "hot-deals") {
    const deals = mapped.filter(
      (item, idx) =>
        Boolean(rawProducts[idx]?.hotDeal) ||
        (item.discount_price !== null && item.discount_price < item.price),
    );
    return trimLimit(deals);
  }

  if (normalized === "recent") {
    const recents = mapped.filter((_, idx) => Boolean(rawProducts[idx]?.recent));
    return trimLimit(recents.length > 0 ? recents : mapped);
  }

  if (normalized.startsWith("category:")) {
    const targetCat = normalized.slice("category:".length);
    return trimLimit(mapped.filter((item) => item.categoryId === targetCat));
  }

  return trimLimit(mapped);
}

export function resolveStoreCategories(
  catalog: StoreCatalogData | null | undefined,
  usePreviewFallback = false,
): UICategory[] {
  const raw = catalog?.categories ?? [];
  if (raw.length > 0) {
    return raw.map(mapCategory);
  }
  return usePreviewFallback ? PREVIEW_SAMPLE_CATEGORIES : [];
}

export function resolveCategoryById(
  categoryId: string | undefined | null,
  catalog: StoreCatalogData | null | undefined,
  usePreviewFallback = false,
): UICategory | null {
  if (!categoryId) return null;
  const list = resolveStoreCategories(catalog, usePreviewFallback);
  return list.find((cat) => cat.id === categoryId || cat.slug === categoryId) ?? null;
}

export function resolveProductById(
  productId: string | undefined | null,
  catalog: StoreCatalogData | null | undefined,
  usePreviewFallback = false,
): UIProduct | null {
  if (!productId) return null;
  const list = resolveCollectionSource("all", catalog, { usePreviewFallback });
  return list.find((p) => p.id === productId || p.slug === productId) ?? null;
}

export function catalogProductToDetailProduct(
  p: StoreCatalogProduct,
): Product {
  const numericPrice = Number(p.price);
  const numericDiscount =
    p.discountPrice != null && p.discountPrice !== ""
      ? Number(p.discountPrice)
      : null;

  const images =
    Array.isArray(p.images) && p.images.length > 0
      ? p.images.map((img) => ({
          image: img.url,
          is_thumbnail: Boolean(img.isThumbnail),
        }))
      : p.image
        ? [{ image: p.image, is_thumbnail: true }]
        : [];

  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    description: p.description ?? null,
    price: Number.isFinite(numericPrice) ? numericPrice : 0,
    discount_price:
      numericDiscount !== null && Number.isFinite(numericDiscount)
        ? numericDiscount
        : null,
    quantity: p.quantity,
    category: p.categoryName ? { name: p.categoryName } : null,
    images,
    options: flattenOptions(p.options),
  };
}

export interface DynamicStringContext {
  storeName?: string | null;
  storeDescription?: string | null;
  product?: Product | null;
  categoryName?: string | null;
}

/**
 * Safely interpolates allowlisted `{{ token }}` expressions in schema text
 * fields (no `eval`, no script injection).
 */
export function resolveDynamicString(
  raw: unknown,
  context: DynamicStringContext,
): string {
  const input = typeof raw === "string" ? raw : "";
  if (!input.includes("{{")) return input;

  const productPrice =
    context.product && Number.isFinite(context.product.discount_price ?? context.product.price)
      ? formatNaira(context.product.discount_price ?? context.product.price)
      : "";

  const tokenMap: Record<string, string> = {
    "store.name": context.storeName?.trim() || "My Store",
    "store.description": context.storeDescription?.trim() || "",
    "product.name": context.product?.name?.trim() || "",
    "product.price": productPrice,
    "category.name": context.categoryName?.trim() || "",
  };

  return input.replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g, (match, key: string) =>
    key in tokenMap ? tokenMap[key] : match,
  );
}
