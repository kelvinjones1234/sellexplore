// src/lib/checkout/cart-engine.ts
//
// Pure store-scoped cart engine: product+variant line-key deduplication,
// strict stock clamping, canonical variant pricing, exact kobo/Naira subtotal
// arithmetic, and defensive localStorage serialization.

import { decimalToMinorUnits } from "@/src/lib/bachs/money";
import type {
  ProductImage,
  ProductOption,
} from "@/src/storefront-core/storefront.types";

export type CheckoutVariant = ProductOption;

/**
 * Structural product input compatible with both `Product` and `UIProduct`
 * from `src/storefront-core/storefront.types.ts`.
 */
export interface CheckoutProductInput {
  id: string;
  slug?: string;
  name: string;
  price: number;
  discount_price?: number | null;
  quantity: number;
  image?: string | null;
  images?: ProductImage[];
  options?: CheckoutVariant[];
}

export interface CheckoutCartItem {
  lineKey: string;
  productId: string;
  slug?: string;
  name: string;
  variantId: string | null;
  variantName: string | null;
  /** Unit price in Naira (matching storefront UI money unit). */
  unitPrice: number;
  /** Original non-discounted unit price in Naira (for strikethrough display). */
  originalPrice: number;
  quantity: number;
  maxStock: number;
  image: string | null;
}

export interface AddCartItemInput {
  productId: string;
  slug?: string;
  name: string;
  variantId?: string | null;
  variantName?: string | null;
  unitPrice: number;
  originalPrice?: number;
  quantity?: number;
  maxStock: number;
  image?: string | null;
}

export type CartMutationStatus =
  | "added"
  | "updated"
  | "removed"
  | "clamped"
  | "out_of_stock"
  | "noop";

export interface CartMutationResult {
  items: CheckoutCartItem[];
  lineKey: string;
  status: CartMutationStatus;
  addedQuantity: number;
  resultingQuantity: number;
  maxStock: number;
  warningMessage: string | null;
}

export const CHECKOUT_CART_STORAGE_PREFIX = "riffcommerce:checkout:cart:";

/**
 * Returns the store-scoped `localStorage` key for a given `storeId`.
 */
export function getCheckoutCartStorageKey(storeId: string): string {
  const normalizedStoreId = storeId.trim();
  return `${CHECKOUT_CART_STORAGE_PREFIX}${normalizedStoreId}`;
}

/**
 * Builds a deterministic deduplication key for a product + optional variant.
 */
export function buildCartLineKey(
  productId: string,
  variantId?: string | null,
  variantName?: string | null,
): string {
  const pid = productId.trim();
  const vId = typeof variantId === "string" ? variantId.trim() : "";
  if (vId) return `${pid}::${vId}`;

  const vName = typeof variantName === "string" ? variantName.trim().toLowerCase() : "";
  if (vName) return `${pid}::${vName}`;

  return `${pid}::default`;
}

function sanitizeMoneyNaira(value: number | null | undefined): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    return 0;
  }
  return Math.round(value * 100) / 100;
}

function sanitizeStock(value: number | null | undefined): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    return 0;
  }
  return Math.floor(value);
}

/**
 * Resolves the canonical unit price (in Naira) for a product + optional variant:
 * - A positive `variant.price` acts as an absolute price override.
 * - Otherwise uses `discount_price` when positive and lower than `price`.
 * - Falls back to base `price`.
 */
export function resolveCheckoutUnitPrice(
  product: Pick<CheckoutProductInput, "price" | "discount_price">,
  variant?: Pick<CheckoutVariant, "price"> | null,
): number {
  if (
    variant &&
    typeof variant.price === "number" &&
    Number.isFinite(variant.price) &&
    variant.price > 0
  ) {
    return sanitizeMoneyNaira(variant.price);
  }

  const basePrice = sanitizeMoneyNaira(product.price);
  const discountPrice =
    product.discount_price !== null && product.discount_price !== undefined
      ? sanitizeMoneyNaira(product.discount_price)
      : null;

  if (discountPrice !== null && discountPrice > 0 && discountPrice < basePrice) {
    return discountPrice;
  }

  return basePrice;
}

/**
 * Resolves the best display image for a product + optional variant.
 */
export function resolveCheckoutProductImage(
  product: Pick<CheckoutProductInput, "image" | "images">,
  variant?: Pick<CheckoutVariant, "image"> | null,
): string | null {
  if (variant?.image) return variant.image;
  if (product.image) return product.image;
  if (Array.isArray(product.images) && product.images.length > 0) {
    const thumb = product.images.find((img) => img.is_thumbnail && img.image);
    if (thumb) return thumb.image;
    const first = product.images.find((img) => Boolean(img.image));
    if (first) return first.image;
  }
  return null;
}

/**
 * Converts a storefront `Product` / `UIProduct` + optional `ProductOption`
 * into an `AddCartItemInput` ready for `addItem` or `buyNow`.
 */
export function buildCartItemFromProduct(
  product: CheckoutProductInput,
  variant?: CheckoutVariant | null,
  quantity = 1,
): AddCartItemInput {
  const unitPrice = resolveCheckoutUnitPrice(product, variant);
  const basePrice = sanitizeMoneyNaira(product.price);
  const originalPrice =
    variant && variant.price > 0 ? unitPrice : Math.max(basePrice, unitPrice);

  return {
    productId: product.id,
    slug: product.slug,
    name: product.name,
    variantId: variant?.id ?? null,
    variantName: variant?.name ?? null,
    unitPrice,
    originalPrice,
    quantity,
    maxStock: sanitizeStock(product.quantity),
    image: resolveCheckoutProductImage(product, variant),
  };
}

/**
 * Adds an item to the cart, deduplicating by `productId + variant` line key
 * and strictly clamping quantity against `maxStock`.
 */
export function addCartItem(
  items: CheckoutCartItem[],
  input: AddCartItemInput,
): CartMutationResult {
  const lineKey = buildCartLineKey(
    input.productId,
    input.variantId,
    input.variantName,
  );
  const maxStock = sanitizeStock(input.maxStock);
  const requestedAdd = Math.max(
    1,
    Math.floor(
      typeof input.quantity === "number" && Number.isFinite(input.quantity)
        ? input.quantity
        : 1,
    ),
  );
  const unitPrice = sanitizeMoneyNaira(input.unitPrice);
  const originalPrice = sanitizeMoneyNaira(
    input.originalPrice !== undefined ? input.originalPrice : unitPrice,
  );
  const existingIndex = items.findIndex((item) => item.lineKey === lineKey);
  const existing = existingIndex >= 0 ? items[existingIndex] : null;

  if (maxStock <= 0) {
    return {
      items,
      lineKey,
      status: "out_of_stock",
      addedQuantity: 0,
      resultingQuantity: existing?.quantity ?? 0,
      maxStock: 0,
      warningMessage: "Out of stock",
    };
  }

  if (existing) {
    const desiredQty = existing.quantity + requestedAdd;
    const clampedQty = Math.min(desiredQty, maxStock);
    const exceeded = desiredQty > maxStock;
    const addedQuantity = Math.max(0, clampedQty - existing.quantity);

    const updatedItem: CheckoutCartItem = {
      ...existing,
      slug: input.slug ?? existing.slug,
      name: input.name || existing.name,
      variantId: input.variantId ?? existing.variantId,
      variantName: input.variantName ?? existing.variantName,
      unitPrice,
      originalPrice: Math.max(originalPrice, unitPrice),
      quantity: clampedQty,
      maxStock,
      image: input.image !== undefined ? input.image : existing.image,
    };

    const nextItems = items.map((item, idx) =>
      idx === existingIndex ? updatedItem : item,
    );

    return {
      items: nextItems,
      lineKey,
      status: exceeded ? "clamped" : "added",
      addedQuantity,
      resultingQuantity: clampedQty,
      maxStock,
      warningMessage: exceeded ? `Only ${maxStock} left in stock` : null,
    };
  }

  const clampedQty = Math.min(requestedAdd, maxStock);
  const exceeded = requestedAdd > maxStock;

  const newItem: CheckoutCartItem = {
    lineKey,
    productId: input.productId.trim(),
    slug: input.slug,
    name: input.name,
    variantId: input.variantId ?? null,
    variantName: input.variantName ?? null,
    unitPrice,
    originalPrice: Math.max(originalPrice, unitPrice),
    quantity: clampedQty,
    maxStock,
    image: input.image ?? null,
  };

  return {
    items: [...items, newItem],
    lineKey,
    status: exceeded ? "clamped" : "added",
    addedQuantity: clampedQty,
    resultingQuantity: clampedQty,
    maxStock,
    warningMessage: exceeded ? `Only ${maxStock} left in stock` : null,
  };
}

/**
 * Updates the quantity of an existing cart line item, removing it if `qty <= 0`
 * and clamping strictly against the item's `maxStock`.
 */
export function updateCartItemQty(
  items: CheckoutCartItem[],
  lineKey: string,
  qty: number,
): CartMutationResult {
  const existingIndex = items.findIndex((item) => item.lineKey === lineKey);
  if (existingIndex === -1) {
    return {
      items,
      lineKey,
      status: "noop",
      addedQuantity: 0,
      resultingQuantity: 0,
      maxStock: 0,
      warningMessage: null,
    };
  }

  const existing = items[existingIndex];
  const normalizedQty = Number.isFinite(qty) ? Math.floor(qty) : 0;

  if (normalizedQty <= 0) {
    return {
      items: items.filter((item) => item.lineKey !== lineKey),
      lineKey,
      status: "removed",
      addedQuantity: -existing.quantity,
      resultingQuantity: 0,
      maxStock: existing.maxStock,
      warningMessage: null,
    };
  }

  const maxStock = sanitizeStock(existing.maxStock);
  if (maxStock <= 0) {
    return {
      items: items.filter((item) => item.lineKey !== lineKey),
      lineKey,
      status: "out_of_stock",
      addedQuantity: -existing.quantity,
      resultingQuantity: 0,
      maxStock: 0,
      warningMessage: "Out of stock",
    };
  }

  if (normalizedQty > maxStock) {
    const nextItems = items.map((item, idx) =>
      idx === existingIndex ? { ...item, quantity: maxStock } : item,
    );
    return {
      items: nextItems,
      lineKey,
      status: "clamped",
      addedQuantity: maxStock - existing.quantity,
      resultingQuantity: maxStock,
      maxStock,
      warningMessage: `Only ${maxStock} left in stock`,
    };
  }

  const nextItems = items.map((item, idx) =>
    idx === existingIndex ? { ...item, quantity: normalizedQty } : item,
  );
  return {
    items: nextItems,
    lineKey,
    status: "updated",
    addedQuantity: normalizedQty - existing.quantity,
    resultingQuantity: normalizedQty,
    maxStock,
    warningMessage: null,
  };
}

/**
 * Removes a single line item by `lineKey`.
 */
export function removeCartItem(
  items: CheckoutCartItem[],
  lineKey: string,
): CheckoutCartItem[] {
  return items.filter((item) => item.lineKey !== lineKey);
}

/**
 * Sums total unit quantities across all cart line items.
 */
export function calculateCartItemCount(items: CheckoutCartItem[]): number {
  return items.reduce((sum, item) => sum + Math.max(0, Math.floor(item.quantity)), 0);
}

/**
 * Computes exact cart subtotal in integer kobo (minor units) via
 * `decimalToMinorUnits` to eliminate IEEE-754 floating-point drift.
 */
export function calculateCartSubtotalKobo(items: CheckoutCartItem[]): number {
  return items.reduce((totalMinor, item) => {
    const safePrice = sanitizeMoneyNaira(item.unitPrice);
    const safeQty = Math.max(0, Math.floor(item.quantity));
    if (safeQty === 0) return totalMinor;
    return totalMinor + decimalToMinorUnits(safePrice) * safeQty;
  }, 0);
}

/**
 * Computes exact cart subtotal in Naira (matching storefront UI money unit).
 */
export function calculateCartSubtotal(items: CheckoutCartItem[]): number {
  return calculateCartSubtotalKobo(items) / 100;
}

/**
 * Defensively parses and sanitizes a serialized cart from `localStorage`.
 */
export function parseStoredCart(raw: string | null): CheckoutCartItem[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const deduped = new Map<string, CheckoutCartItem>();
    for (const entry of parsed) {
      if (!entry || typeof entry !== "object") continue;
      const rec = entry as Record<string, unknown>;
      if (typeof rec.productId !== "string" || !rec.productId.trim()) continue;
      if (typeof rec.name !== "string" || !rec.name.trim()) continue;

      const maxStock = sanitizeStock(
        typeof rec.maxStock === "number" ? rec.maxStock : 0,
      );
      if (maxStock <= 0) continue;

      const rawQty =
        typeof rec.quantity === "number" && Number.isFinite(rec.quantity)
          ? Math.floor(rec.quantity)
          : 0;
      if (rawQty <= 0) continue;

      const variantId =
        typeof rec.variantId === "string" && rec.variantId.trim()
          ? rec.variantId.trim()
          : null;
      const variantName =
        typeof rec.variantName === "string" && rec.variantName.trim()
          ? rec.variantName.trim()
          : null;
      const lineKey = buildCartLineKey(rec.productId, variantId, variantName);
      const unitPrice = sanitizeMoneyNaira(
        typeof rec.unitPrice === "number" ? rec.unitPrice : 0,
      );
      const originalPrice = Math.max(
        unitPrice,
        sanitizeMoneyNaira(
          typeof rec.originalPrice === "number" ? rec.originalPrice : unitPrice,
        ),
      );
      const existing = deduped.get(lineKey);
      const mergedQty = Math.min((existing?.quantity ?? 0) + rawQty, maxStock);

      deduped.set(lineKey, {
        lineKey,
        productId: rec.productId.trim(),
        slug: typeof rec.slug === "string" ? rec.slug : undefined,
        name: rec.name.trim(),
        variantId,
        variantName,
        unitPrice,
        originalPrice,
        quantity: mergedQty,
        maxStock,
        image: typeof rec.image === "string" ? rec.image : null,
      });
    }

    return Array.from(deduped.values());
  } catch {
    return [];
  }
}
