"use client";

import { memo, useCallback, useMemo } from "react";
import Link from "next/link";
import {
  MinusIcon,
  PlusIcon,
  ShoppingBagIcon,
  ShoppingCartIcon,
} from "@/src/components/icons";
import { useOptionalStorefrontCheckout } from "@/src/components/checkout/StorefrontCheckoutProvider";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import {
  buildCartItemFromProduct,
  type CheckoutProductInput,
} from "@/src/lib/checkout/cart-engine";
import { buildProductPath } from "@/src/lib/site";
import type { UIProduct } from "@/src/storefront-core/catalog";
import type { Product, ProductOption } from "@/src/storefront-core/product";

export type UnifiedCardProduct = UIProduct | Product;

export interface ProductCardDisplayOptions {
  showDiscountBadge?: boolean;
  showCategoryLabel?: boolean;
  showQuickAdd?: boolean;
  addLabel?: string;
  selectLabel?: string;
  soldOutLabel?: string;
  imageAspect?: "default" | "square" | "portrait";
}

interface ProductCardProps {
  product: UnifiedCardProduct;
  storeSlug?: string;
  accentColor?: string;
  isDesignMode?: boolean;
  cardOptions?: ProductCardDisplayOptions;
}

const ProductCard = memo(function ProductCard({
  product,
  storeSlug,
  accentColor,
  isDesignMode = false,
  cardOptions,
}: ProductCardProps) {
  const showDiscountBadge = cardOptions?.showDiscountBadge !== false;
  const showCategoryLabel = cardOptions?.showCategoryLabel !== false;
  const showQuickAdd = cardOptions?.showQuickAdd !== false;
  const addLabel = cardOptions?.addLabel?.trim() || "Add";
  const selectLabel = cardOptions?.selectLabel?.trim() || "Select";
  const soldOutLabel = cardOptions?.soldOutLabel?.trim() || "Sold out";
  const imageAspectClass =
    cardOptions?.imageAspect === "square"
      ? "aspect-square"
      : cardOptions?.imageAspect === "portrait"
        ? "aspect-[4/5]"
        : "h-32 @sm:h-40";
  const checkout = useOptionalStorefrontCheckout();
  const resolveHref = useStorefrontHref(storeSlug);

  const norm = useMemo(() => {
    const p = product as Product & UIProduct;
    const rawImages = Array.isArray(p.images) ? p.images : [];
    const images = rawImages.length
      ? rawImages.map((i) => ({
          image: i.image,
          is_thumbnail: Boolean(i.is_thumbnail),
        }))
      : p.image
        ? [{ image: p.image, is_thumbnail: true }]
        : [];
    const options: ProductOption[] = Array.isArray(p.options) ? p.options : [];
    const category =
      typeof p.category === "string"
        ? { name: p.category }
        : (p.category ?? null);
    const price = Number(p.price) || 0;
    const discount =
      p.discount_price != null ? Number(p.discount_price) : null;

    return {
      id: String(p.id),
      slug: p.slug ? String(p.slug) : "",
      name: p.name,
      price,
      discount,
      quantity: Number(p.quantity) || 0,
      available: p.available ?? true,
      images,
      options,
      category,
      thumbnail: images[0]?.image || "/placeholder.png",
    };
  }, [product]);

  const checkoutProduct: CheckoutProductInput = useMemo(
    () => ({
      id: norm.id,
      slug: norm.slug || undefined,
      name: norm.name,
      price: norm.price,
      discount_price: norm.discount,
      quantity: norm.quantity,
      image: norm.thumbnail,
      images: norm.images,
      options: norm.options,
    }),
    [norm],
  );

  const productHref = norm.slug
    ? resolveHref(buildProductPath(norm.slug))
    : null;

  const hasDiscount = norm.discount !== null && norm.discount < norm.price;
  const discountPercent = hasDiscount
    ? ((norm.price - (norm.discount as number)) / norm.price) * 100
    : 0;
  const finalPrice = norm.discount ?? norm.price;
  const hasOptions = norm.options.length > 0;
  const isSoldOut = !norm.available || norm.quantity <= 0;

  const checkoutItems = checkout?.items;
  const cartLines = useMemo(
    () => (checkoutItems ?? []).filter((item) => item.productId === norm.id),
    [checkoutItems, norm.id],
  );
  const totalQuantity = cartLines.reduce((sum, item) => sum + item.quantity, 0);

  const handleOpenQuickVariant = useCallback(() => {
    if (isDesignMode || !checkout) return;
    checkout.openQuickVariant(checkoutProduct, "add_to_cart");
  }, [isDesignMode, checkout, checkoutProduct]);

  const handleAdd = useCallback(() => {
    if (isDesignMode || !checkout || isSoldOut) return;
    if (hasOptions) {
      checkout.openQuickVariant(checkoutProduct, "add_to_cart");
      return;
    }
    if (norm.price <= 0) return;
    checkout.addItem(buildCartItemFromProduct(checkoutProduct, null, 1));
  }, [isDesignMode, checkout, isSoldOut, hasOptions, checkoutProduct, norm.price]);

  const handleDecrease = useCallback(() => {
    if (isDesignMode || !checkout) return;
    if (cartLines.length > 1 || hasOptions) {
      handleOpenQuickVariant();
    } else if (cartLines[0]) {
      checkout.updateQty(cartLines[0].lineKey, cartLines[0].quantity - 1);
    }
  }, [isDesignMode, checkout, cartLines, hasOptions, handleOpenQuickVariant]);

  const handleIncrease = useCallback(() => {
    if (isDesignMode || !checkout) return;
    if (hasOptions) {
      handleOpenQuickVariant();
    } else if (cartLines[0]) {
      checkout.updateQty(cartLines[0].lineKey, cartLines[0].quantity + 1);
    } else {
      handleAdd();
    }
  }, [isDesignMode, checkout, hasOptions, cartLines, handleOpenQuickVariant, handleAdd]);

  const accent =
    accentColor || "var(--co-brand, var(--brand-primary, var(--color-brand-primary, #f97316)))";

  return (
    <div className="group min-w-0 bg-[var(--brand-surface,var(--color-bg-primary,#ffffff))] rounded-[var(--radius-storefront,24px)] border border-[var(--brand-border,var(--color-border-default,#e5e7eb))] overflow-hidden shadow-sm hover:shadow-xl transition-[transform,box-shadow] duration-300 hover:-translate-y-2 relative">
      {/* Discount Badge */}
      {showDiscountBadge && hasDiscount && (
        <div className="absolute top-2 left-2 z-10 bg-[var(--color-danger,#ef4444)] text-white text-[10px] font-semibold tabular-nums px-2 py-1 rounded-full shadow-sm">
          -{discountPercent.toFixed(0)}%
        </div>
      )}

      {/* Image */}
      {isDesignMode ? (
        <div className={`block w-full relative ${imageAspectClass} bg-[var(--brand-surface-subtle,#f2f4f5)] cursor-default overflow-hidden`}>
          <img
            src={norm.thumbnail}
            alt={norm.name}
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
          />
        </div>
      ) : productHref ? (
        <Link
          href={productHref}
          className={`block w-full relative ${imageAspectClass} bg-[var(--brand-surface-subtle,#f2f4f5)] cursor-pointer overflow-hidden`}
          aria-label={`View ${norm.name}`}
        >
          <img
            src={norm.thumbnail}
            alt={norm.name}
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
          />
          {isSoldOut && (
            <span className="absolute top-2 left-2 inline-flex items-center px-2 py-0.5 rounded-full bg-[#0F0E0D] text-white text-[10px] font-semibold tracking-wide">
              {soldOutLabel}
            </span>
          )}
        </Link>
      ) : (
        <button
          type="button"
          onClick={handleOpenQuickVariant}
          className={`block w-full relative ${imageAspectClass} bg-[var(--brand-surface-subtle,#f2f4f5)] cursor-pointer overflow-hidden`}
          aria-label={`View ${norm.name}`}
        >
          <img
            src={norm.thumbnail}
            alt={norm.name}
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
          />
          {isSoldOut && (
            <span className="absolute top-2 left-2 inline-flex items-center px-2 py-0.5 rounded-full bg-[#0F0E0D] text-white text-[10px] font-semibold tracking-wide">
              {soldOutLabel}
            </span>
          )}
        </button>
      )}

      {/* Content */}
      <div className="py-3 @sm:py-5 px-2 @sm:px-4">
        {isDesignMode ? (
          <h3
            className="block w-full text-left font-semibold text-[var(--color-text-primary,#1f2937)] text-xs @sm:text-sm mb-2 line-clamp-1 cursor-default transition-colors group-hover:text-[var(--color-brand-primary)]"
            title={norm.name}
          >
            {norm.name}
          </h3>
        ) : productHref ? (
          <Link
            href={productHref}
            className="block w-full text-left font-semibold text-[var(--color-text-primary)] text-xs @sm:text-sm mb-2 line-clamp-1 cursor-pointer hover:text-[var(--color-brand-primary)] transition-colors"
            title={norm.name}
          >
            {norm.name}
          </Link>
        ) : (
          <button
            type="button"
            onClick={handleOpenQuickVariant}
            className="block w-full text-left font-semibold text-[var(--color-text-primary)] text-xs @sm:text-sm mb-2 line-clamp-1 cursor-pointer hover:text-[var(--color-brand-primary)] transition-colors"
            title={norm.name}
          >
            {norm.name}
          </button>
        )}

        {showCategoryLabel && (
          <div className="space-y-1 @sm:space-y-2 mb-3">
            <div className="flex items-center gap-1">
              <ShoppingBagIcon className="w-2.5 h-2.5" style={{ color: accent }} />
              <span className="font-semibold text-xs truncate" style={{ color: accent }}>
                {norm.category?.name || "Collection"}
              </span>
            </div>
          </div>
        )}

        <div className="flex text-xs flex-wrap items-center justify-between gap-1.5 min-w-0">
          <div className="flex flex-col min-w-0 tabular-nums">
            {hasDiscount ? (
              <>
                <span className="text-[10px] text-[var(--color-text-muted,#9ca3af)] line-through truncate">
                  ₦{norm.price.toLocaleString()}
                </span>
                <span className="font-semibold text-[var(--color-text-primary,#1f2937)] text-xs truncate">
                  ₦{finalPrice.toLocaleString()}
                </span>
              </>
            ) : (
              <span className="font-semibold text-[var(--color-text-primary,#1f2937)] text-xs truncate">
                ₦{norm.price.toLocaleString()}
              </span>
            )}
          </div>

          {!showQuickAdd ? null : isDesignMode ? (
            <div className="flex items-center gap-1 bg-[var(--co-brand,var(--color-brand-primary))] text-[var(--co-brand-fg,var(--color-on-brand,#ffffff))] rounded-full min-h-[36px] px-2.5 py-1 shadow-md cursor-default transition-transform group-hover:translate-x-1 shrink-0">
              <span className="font-medium text-[10px]">
                {addLabel}
              </span>
              <ShoppingCartIcon className="w-3 h-3" />
            </div>
          ) : isSoldOut ? (
            <span className="inline-flex items-center rounded-full bg-[var(--brand-surface-subtle,#f2f4f5)] text-[var(--brand-text-muted,#787574)] border border-[var(--brand-border,#ebebeb)] min-h-[36px] px-2.5 py-1 text-[10px] font-medium shrink-0">
              {soldOutLabel}
            </span>
          ) : totalQuantity === 0 ? (
            hasOptions ? (
              <button
                type="button"
                onClick={handleOpenQuickVariant}
                className="bg-[var(--co-brand,var(--color-brand-primary))] text-[var(--co-brand-fg,var(--color-on-brand,#ffffff))] hover:bg-[var(--co-brand-hover)] rounded-full min-h-[36px] py-1 px-2.5 transition-[background-color,transform] duration-150 group-hover:translate-x-1 active:scale-[0.96] cursor-pointer flex items-center gap-1 border border-[var(--co-brand-border,transparent)] shadow-md shrink-0"
                aria-label="Select options"
              >
                <span className="inline font-semibold text-[10px]">{selectLabel}</span>
                <ShoppingCartIcon className="w-3 h-3" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleAdd}
                className="bg-[var(--co-brand,var(--color-brand-primary))] text-[var(--co-brand-fg,var(--color-on-brand,#ffffff))] hover:bg-[var(--co-brand-hover)] rounded-full min-h-[36px] py-1 px-2.5 transition-[background-color,transform] duration-150 group-hover:translate-x-1 active:scale-[0.96] cursor-pointer flex items-center gap-1 border border-[var(--co-brand-border,transparent)] shadow-md shrink-0"
                aria-label="Add to bag"
              >
                <span className="inline font-semibold text-[10px]">{addLabel}</span>
                <ShoppingCartIcon className="w-3 h-3" />
              </button>
            )
          ) : hasOptions ? (
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex items-center gap-1 shrink-0"
            >
              <span className="text-[10px] font-semibold tabular-nums text-[var(--co-brand,var(--color-brand-primary))]">
                {totalQuantity}
              </span>
              <button
                type="button"
                onClick={handleOpenQuickVariant}
                className="bg-[var(--co-brand,var(--color-brand-primary))] text-[var(--co-brand-fg,var(--color-on-brand,#ffffff))] hover:bg-[var(--co-brand-hover)] rounded-full min-w-[36px] min-h-[36px] p-1.5 inline-flex items-center justify-center transition-transform hover:scale-110 active:scale-[0.96] cursor-pointer border border-[var(--co-brand-border,transparent)] shadow-md"
                aria-label="Manage options"
              >
                <ShoppingCartIcon className="w-3 h-3" />
              </button>
            </div>
          ) : (
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex items-center gap-1 bg-[var(--co-brand,var(--color-brand-primary))] text-[var(--co-brand-fg,var(--color-on-brand,#ffffff))] rounded-full min-h-[36px] px-1.5 py-1 shadow-md shrink-0"
            >
              <button
                type="button"
                onClick={handleDecrease}
                className="hover:bg-[var(--co-brand-hover)] rounded-full min-w-[28px] min-h-[28px] p-0.5 transition-colors border-none cursor-pointer flex items-center justify-center"
                aria-label="Decrease quantity"
              >
                <MinusIcon className="w-2.5 h-2.5" />
              </button>
              <span className="font-semibold text-[10px] min-w-[16px] text-center select-none tabular-nums">
                {totalQuantity}
              </span>
              <button
                type="button"
                onClick={handleIncrease}
                className="hover:bg-[var(--co-brand-hover)] rounded-full min-w-[28px] min-h-[28px] p-0.5 transition-colors border-none cursor-pointer flex items-center justify-center"
                aria-label="Increase quantity"
              >
                <PlusIcon className="w-2.5 h-2.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});

ProductCard.displayName = "ProductCard";

export default ProductCard;
