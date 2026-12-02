"use client";

import React, { useMemo } from "react";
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
import type { UIProduct } from "@/src/storefront-core/catalog";
import { useOS2Editor } from "@/src/storefront-core/os2/editor-context";
import { formatNaira, type Product } from "@/src/storefront-core/product";

export function MarketplaceProductCard({
  product,
  storeSlug,
}: {
  product: UIProduct | Product;
  storeSlug: string;
}) {
  const resolveHref = useStorefrontHref(storeSlug);
  const { isDesignMode, onNavigateInEditor } = useOS2Editor();
  const cart = useOptionalCart();

  const normalized = useMemo(() => {
    const p = product as Product & UIProduct;
    const rawImages = Array.isArray(p.images) ? p.images : [];
    const thumbnail =
      rawImages.find((i) => i.is_thumbnail)?.image ||
      rawImages[0]?.image ||
      p.image ||
      "";
    const rawCategory = product.category;
    const categoryName =
      typeof rawCategory === "string"
        ? rawCategory
        : rawCategory?.name ?? null;
    const price = Number(p.price) || 0;
    const discountPrice =
      p.discount_price != null ? Number(p.discount_price) : null;
    const options = Array.isArray(p.options) ? p.options : [];
    return {
      id: String(p.id),
      slug: p.slug ? String(p.slug) : String(p.id),
      name: p.name,
      price,
      discountPrice,
      available: p.available ?? true,
      thumbnail,
      categoryName,
      hasOptions: options.length > 0,
    };
  }, [product]);

  const effectivePrice = normalized.discountPrice ?? normalized.price;
  const hasDiscount =
    normalized.discountPrice !== null &&
    normalized.discountPrice < normalized.price;
  const discountPercent = hasDiscount
    ? Math.round(
        ((normalized.price - (normalized.discountPrice as number)) /
          normalized.price) *
          100,
      )
    : 0;

  const cartLines = cart
    ? cart.cart.filter((item) => item.id === normalized.id)
    : [];
  const totalQuantity = cartLines.reduce((sum, item) => sum + item.quantity, 0);
  const href = resolveHref(buildProductPath(normalized.slug));

  const handleCardNavigation = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (isDesignMode) {
      e.preventDefault();
      onNavigateInEditor?.("/product/[id]");
    }
  };

  const handleQuickAdd = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (isDesignMode || !cart || normalized.price <= 0) return;
    if (normalized.hasOptions) {
      onNavigateInEditor?.("/product/[id]");
      return;
    }
    cart.addToCart({
      id: normalized.id,
      name: normalized.name,
      price: normalized.price,
      discount_price: normalized.discountPrice,
      selectedOption: "default",
      quantity: 1,
      image: normalized.thumbnail,
    });
  };

  const handleAdjustQty = (
    e: React.MouseEvent<HTMLButtonElement>,
    delta: number,
  ) => {
    e.preventDefault();
    e.stopPropagation();
    if (isDesignMode || !cart || cartLines.length === 0) return;
    cart.updateQuantity(
      cartLines[0].cartItemId,
      Math.max(0, cartLines[0].quantity + delta),
    );
  };

  return (
    <div
      className="group relative flex flex-col bg-white p-1.5 sm:p-2 border border-black/[0.08] shadow-[0_2px_8px_rgba(0,0,0,0.06)] hover:shadow-[0_6px_20px_rgba(0,0,0,0.10)] hover:-translate-y-0.5 transition-[transform,box-shadow] duration-200 text-[#0F0E0D]"
      style={{ borderRadius: "var(--brand-radius, 1.25rem)" }}
    >
      <Link
        href={href}
        onClick={handleCardNavigation}
        aria-label={`View ${normalized.name}`}
        className="relative aspect-[4/5] w-full overflow-hidden bg-black/5 outline outline-1 outline-black/10"
        style={{
          borderRadius: "calc(var(--brand-radius, 1.25rem) * 0.72)",
        }}
      >
        {normalized.thumbnail ? (
          <img
            src={normalized.thumbnail}
            alt={normalized.name}
            loading="lazy"
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-black/25">
            <ShoppingBagIcon className="w-8 h-8" strokeWidth={1.4} />
          </div>
        )}

        {hasDiscount ? (
          <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-[#0F0E0D] text-white text-[10px] font-semibold tabular-nums">
            -{discountPercent}%
          </span>
        ) : null}

        {!normalized.available ? (
          <div className="absolute inset-0 bg-black/45 flex items-center justify-center">
            <span className="px-2.5 py-1 rounded-full bg-white text-[#0F0E0D] text-[11px] font-semibold">
              Sold out
            </span>
          </div>
        ) : null}
      </Link>

      <div className="px-1.5 pt-2.5 pb-1.5 flex-1 flex flex-col justify-between gap-2.5">
        <div className="space-y-1">
          {normalized.categoryName ? (
            <p
              className="text-[11px] font-medium truncate"
              style={{ color: "var(--brand-primary, #bc5633)" }}
            >
              {normalized.categoryName}
            </p>
          ) : null}
          <Link
            href={href}
            onClick={handleCardNavigation}
            className="block text-xs sm:text-sm font-medium tracking-[-0.014em] leading-snug line-clamp-1 hover:opacity-75 transition-opacity"
          >
            {normalized.name}
          </Link>
        </div>

        <div className="flex items-end justify-between gap-2">
          <div className="flex flex-col tabular-nums min-w-0">
            {hasDiscount ? (
              <span className="text-[10px] sm:text-[11px] text-black/45 line-through">
                {formatNaira(normalized.price)}
              </span>
            ) : null}
            <span
              className="text-xs sm:text-sm font-semibold"
              style={{ color: "var(--brand-primary, #bc5633)" }}
            >
              {formatNaira(effectivePrice)}
            </span>
          </div>

          {normalized.available && !normalized.hasOptions ? (
            totalQuantity > 0 && !isDesignMode ? (
              <div className="inline-flex items-center gap-0.5 rounded-full bg-[#0F0E0D] text-white px-1 py-0.5 shrink-0">
                <button
                  type="button"
                  onClick={(e) => handleAdjustQty(e, -1)}
                  aria-label="Decrease quantity"
                  className="w-7 h-7 rounded-full inline-flex items-center justify-center hover:bg-white/15 active:scale-[0.96] transition-[background-color,transform] duration-150 cursor-pointer"
                >
                  <MinusIcon className="w-3 h-3" strokeWidth={2} />
                </button>
                <span className="text-[11px] font-semibold min-w-[16px] text-center tabular-nums">
                  {totalQuantity}
                </span>
                <button
                  type="button"
                  onClick={(e) => handleAdjustQty(e, 1)}
                  aria-label="Increase quantity"
                  className="w-7 h-7 rounded-full inline-flex items-center justify-center hover:bg-white/15 active:scale-[0.96] transition-[background-color,transform] duration-150 cursor-pointer"
                >
                  <PlusIcon className="w-3 h-3" strokeWidth={2} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleQuickAdd}
                aria-label={`Add ${normalized.name} to cart`}
                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-full text-white text-[11px] font-semibold active:scale-[0.96] transition-[opacity,transform] duration-150 hover:opacity-90 cursor-pointer shrink-0"
                style={{ backgroundColor: "var(--brand-primary, #bc5633)" }}
              >
                <ShoppingCartIcon className="w-3 h-3" strokeWidth={2} />
                <span>Add</span>
              </button>
            )
          ) : (
            <Link
              href={href}
              onClick={handleCardNavigation}
              className="inline-flex items-center h-8 px-2.5 rounded-full border border-black/15 text-[11px] font-medium hover:bg-black/5 active:scale-[0.96] transition-[background-color,transform] duration-150 shrink-0"
            >
              View
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
