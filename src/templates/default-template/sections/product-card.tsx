"use client";

import { memo, useCallback, useMemo } from "react";
import Link from "next/link";
import {
  MinusIcon,
  PlusIcon,
  ShoppingBagIcon,
  ShoppingCartIcon,
} from "@/src/components/icons";
import { useOptionalCart } from "@/src/context/cart-context";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import { buildProductPath } from "@/src/lib/site";
import { useOptionalQuickView } from "@/src/storefront-core/quick-view-context";
import type { UIProduct } from "@/src/storefront-core/catalog";
import type { Product, ProductOption } from "@/src/storefront-core/product";

export type UnifiedCardProduct = UIProduct | Product;

interface ProductCardProps {
  product: UnifiedCardProduct;
  storeSlug?: string;
  accentColor?: string;
  isDesignMode?: boolean;
  onOpenDetail?: (p: Product) => void;
  onOpenOptions?: (p: Product) => void;
}

const ProductCard = memo(function ProductCard({
  product,
  storeSlug,
  accentColor,
  isDesignMode = false,
  onOpenDetail,
  onOpenOptions,
}: ProductCardProps) {
  const cartCtx = useOptionalCart();
  const quickViewCtx = useOptionalQuickView();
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

  const richProduct: Product = useMemo(
    () => ({
      id: norm.id,
      slug: norm.slug || undefined,
      name: norm.name,
      price: norm.price,
      discount_price: norm.discount,
      quantity: norm.quantity,
      images: norm.images,
      options: norm.options,
      category: norm.category,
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

  const cartItems = cartCtx?.cart;
  const cartLines = useMemo(
    () => (cartItems ?? []).filter((item) => item.id === norm.id),
    [cartItems, norm.id],
  );
  const totalQuantity = cartLines.reduce((sum, item) => sum + item.quantity, 0);

  const handleOpenDetail = useCallback(() => {
    if (isDesignMode) return;
    if (onOpenDetail) onOpenDetail(richProduct);
    else quickViewCtx?.openDetail(richProduct);
  }, [isDesignMode, onOpenDetail, quickViewCtx, richProduct]);

  const handleOpenOptions = useCallback(() => {
    if (isDesignMode) return;
    if (onOpenOptions) onOpenOptions(richProduct);
    else handleOpenDetail();
  }, [isDesignMode, onOpenOptions, richProduct, handleOpenDetail]);

  const handleAdd = useCallback(() => {
    if (isDesignMode || !cartCtx) return;
    if (hasOptions) {
      handleOpenOptions();
      return;
    }
    if (norm.price <= 0) return;
    cartCtx.addToCart({
      id: norm.id,
      name: norm.name,
      price: norm.price,
      discount_price: norm.discount,
      selectedOption: "default",
      quantity: 1,
      image: norm.thumbnail,
    });
  }, [isDesignMode, cartCtx, hasOptions, handleOpenOptions, norm]);

  const handleDecrease = useCallback(() => {
    if (isDesignMode || !cartCtx) return;
    if (cartLines.length > 1 || hasOptions) {
      handleOpenOptions();
    } else if (cartLines.length > 0) {
      cartCtx.updateQuantity(cartLines[0].cartItemId, cartLines[0].quantity - 1);
    }
  }, [isDesignMode, cartCtx, cartLines, hasOptions, handleOpenOptions]);

  const handleIncrease = useCallback(() => {
    if (isDesignMode || !cartCtx) return;
    if (hasOptions) {
      handleOpenOptions();
    } else if (cartLines.length > 0) {
      cartCtx.updateQuantity(cartLines[0].cartItemId, cartLines[0].quantity + 1);
    } else {
      handleAdd();
    }
  }, [isDesignMode, cartCtx, hasOptions, cartLines, handleOpenOptions, handleAdd]);

  const accent =
    accentColor || "var(--brand-primary, var(--color-brand-primary, #f97316))";

  return (
    <div className="group bg-[var(--color-bg-primary,#ffffff)] rounded-[var(--radius-storefront,24px)] border border-[var(--color-border-default,#e5e7eb)] overflow-hidden shadow-sm hover:shadow-xl transition-[transform,box-shadow] duration-300 hover:-translate-y-2 relative">
      {/* Discount Badge */}
      {hasDiscount && (
        <div className="absolute top-2 left-2 z-10 bg-[var(--color-danger,#ef4444)] text-white text-[10px] font-bold px-2 py-1 rounded-full shadow-sm">
          -{discountPercent.toFixed(0)}%
        </div>
      )}

      {/* Image */}
      {isDesignMode ? (
        <div className="block w-full relative h-32 @sm:h-40 bg-gradient-to-br from-[var(--color-brand-primary)]/20 to-[var(--color-brand-primary)]/5 cursor-default overflow-hidden">
          <img
            src={norm.thumbnail}
            alt={norm.name}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
          />
        </div>
      ) : productHref && !onOpenDetail ? (
        <Link
          href={productHref}
          className="block w-full relative h-32 @sm:h-40 bg-gradient-to-br from-[var(--color-brand-primary)]/20 to-[var(--color-brand-primary)]/5 cursor-pointer overflow-hidden"
          aria-label={`View ${norm.name}`}
        >
          <img
            src={norm.thumbnail}
            alt={norm.name}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
          />
          {!norm.available && (
            <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
              <span className="text-white text-xs font-semibold tracking-wide">
                Sold out
              </span>
            </div>
          )}
        </Link>
      ) : (
        <button
          type="button"
          onClick={handleOpenDetail}
          className="block w-full relative h-32 @sm:h-40 bg-gradient-to-br from-[var(--color-brand-primary)]/20 to-[var(--color-brand-primary)]/5 cursor-pointer overflow-hidden"
          aria-label={`View ${norm.name}`}
        >
          <img
            src={norm.thumbnail}
            alt={norm.name}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
          />
          {!norm.available && (
            <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
              <span className="text-white text-xs font-semibold tracking-wide">
                Sold out
              </span>
            </div>
          )}
        </button>
      )}

      {/* Content */}
      <div className="py-3 @sm:py-5 px-2 @sm:px-4">
        {isDesignMode ? (
          <h3
            className="block w-full text-left font-bold text-[var(--color-text-primary,#1f2937)] text-xs @sm:text-sm mb-2 line-clamp-1 cursor-default transition-colors group-hover:text-[var(--color-brand-primary)]"
            title={norm.name}
          >
            {norm.name}
          </h3>
        ) : productHref && !onOpenDetail ? (
          <Link
            href={productHref}
            className="block w-full text-left font-bold text-[var(--color-text-primary)] text-xs @sm:text-sm mb-2 line-clamp-1 cursor-pointer hover:text-[var(--color-brand-primary)] transition-colors"
            title={norm.name}
          >
            {norm.name}
          </Link>
        ) : (
          <button
            type="button"
            onClick={handleOpenDetail}
            className="block w-full text-left font-bold text-[var(--color-text-primary)] text-xs @sm:text-sm mb-2 line-clamp-1 cursor-pointer hover:text-[var(--color-brand-primary)] transition-colors"
            title={norm.name}
          >
            {norm.name}
          </button>
        )}

        <div className="space-y-1 @sm:space-y-2 mb-3">
          <div className="flex items-center gap-1">
            <ShoppingBagIcon className="w-2.5 h-2.5" style={{ color: accent }} />
            <span className="font-bold text-xs truncate" style={{ color: accent }}>
              {norm.category?.name || "Collection"}
            </span>
          </div>
        </div>

        <div className="flex text-xs items-end justify-between">
          <div className="flex flex-col">
            {hasDiscount ? (
              <>
                <span className="text-[10px] text-[var(--color-text-muted,#9ca3af)] line-through">
                  ₦{norm.price.toLocaleString()}
                </span>
                <span className="font-bold text-[var(--color-text-primary,#1f2937)] text-xs">
                  ₦{finalPrice.toLocaleString()}
                </span>
              </>
            ) : (
              <span className="font-bold text-[var(--color-text-primary,#1f2937)] text-xs">
                ₦{norm.price.toLocaleString()}
              </span>
            )}
          </div>

          {isDesignMode ? (
            <div className="flex items-center gap-1 bg-[var(--color-brand-primary)] rounded-full px-2 py-1 shadow-md cursor-default transition-transform group-hover:translate-x-1">
              <span className="text-[var(--color-on-brand,#ffffff)] font-medium text-[10px]">
                Add
              </span>
              <ShoppingCartIcon className="text-[var(--color-on-brand,#ffffff)] w-3 h-3" />
            </div>
          ) : totalQuantity === 0 ? (
            hasOptions ? (
              <button
                type="button"
                onClick={handleOpenOptions}
                className="text-[var(--color-on-brand,#ffffff)] bg-[var(--color-brand-primary)] rounded-full py-1 px-2 transition-transform group-hover:translate-x-1 cursor-pointer flex items-center gap-1 border-none shadow-md"
                aria-label="Select options"
              >
                <span className="inline font-medium text-[10px]">Select</span>
                <ShoppingCartIcon className="w-3 h-3" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleAdd}
                className="text-[var(--color-on-brand,#ffffff)] bg-[var(--color-brand-primary)] rounded-full py-1 px-2 transition-transform group-hover:translate-x-1 cursor-pointer flex items-center gap-1 border-none shadow-md"
                aria-label="Add to cart"
              >
                <span className="inline font-medium text-[10px]">Add</span>
                <ShoppingCartIcon className="w-3 h-3" />
              </button>
            )
          ) : hasOptions ? (
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex items-center gap-1"
            >
              <span className="text-[10px] font-semibold text-[var(--color-brand-primary)]">
                {totalQuantity}
              </span>
              <button
                type="button"
                onClick={handleOpenOptions}
                className="text-[var(--color-on-brand,#ffffff)] bg-[var(--color-brand-primary)] rounded-full p-1.5 transition-transform hover:scale-110 cursor-pointer border-none shadow-md"
                aria-label="Manage options"
              >
                <ShoppingCartIcon className="w-3 h-3" />
              </button>
            </div>
          ) : (
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex items-center gap-1 bg-[var(--color-brand-primary)] rounded-full px-1.5 py-1 shadow-md"
            >
              <button
                type="button"
                onClick={handleDecrease}
                className="text-[var(--color-on-brand,#ffffff)] hover:bg-white/20 rounded-full p-0.5 transition-colors border-none cursor-pointer flex items-center justify-center"
                aria-label="Decrease quantity"
              >
                <MinusIcon className="w-2.5 h-2.5" />
              </button>
              <span className="text-[var(--color-on-brand,#ffffff)] font-semibold text-[10px] min-w-[16px] text-center select-none">
                {totalQuantity}
              </span>
              <button
                type="button"
                onClick={handleIncrease}
                className="text-[var(--color-on-brand,#ffffff)] hover:bg-white/20 rounded-full p-0.5 transition-colors border-none cursor-pointer flex items-center justify-center"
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
