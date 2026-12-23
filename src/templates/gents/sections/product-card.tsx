"use client";

import React, { memo } from "react";
import Link from "next/link";
import { useOptionalStorefrontCheckout } from "@/src/components/checkout/StorefrontCheckoutProvider";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import {
  buildCartItemFromProduct,
  type CheckoutProductInput,
} from "@/src/lib/checkout/cart-engine";
import type { UIProduct } from "@/src/storefront-core/catalog";
import { formatNaira } from "@/src/storefront-core/product";
import { useOS2Editor } from "@/src/storefront-core/os2/editor-context";

export type GentsBadgeTone = "dark" | "sale" | "accent";

export interface GentsProductCardOptions {
  showQuickAdd?: boolean;
  showBadges?: boolean;
  quickAddLabel?: string;
  selectOptionsLabel?: string;
  soldOutLabel?: string;
  imageAspect?: "editorial" | "portrait" | "square";
}

export interface GentsProductCardProps {
  product: UIProduct;
  storeSlug: string;
  badgeLabel?: string;
  badgeTone?: GentsBadgeTone;
  cardOptions?: GentsProductCardOptions;
  onAfterAction?: () => void;
}

export const GentsProductCard = memo(function GentsProductCard({
  product,
  storeSlug,
  badgeLabel,
  badgeTone = "dark",
  cardOptions,
  onAfterAction,
}: GentsProductCardProps) {
  const resolveHref = useStorefrontHref(storeSlug);
  const { isDesignMode, onNavigateInEditor } = useOS2Editor();
  const checkout = useOptionalStorefrontCheckout();

  const showQuickAdd = cardOptions?.showQuickAdd !== false;
  const showBadges = cardOptions?.showBadges !== false;
  const quickAddLabel = cardOptions?.quickAddLabel?.trim() || "Quick Add";
  const selectOptionsLabel =
    cardOptions?.selectOptionsLabel?.trim() || "Select Options";
  const soldOutLabel = cardOptions?.soldOutLabel?.trim() || "Sold Out";
  const aspectClass =
    cardOptions?.imageAspect === "square"
      ? "aspect-square"
      : cardOptions?.imageAspect === "portrait"
        ? "aspect-[4/5]"
        : "aspect-[3/4] @sm:aspect-[4/5]";

  const options = Array.isArray(product.options) ? product.options : [];
  const hasOptions = options.length > 0;
  const isSoldOut = !product.available || product.quantity <= 0;
  const hasDiscount =
    product.discount_price !== null &&
    product.discount_price > 0 &&
    product.discount_price < product.price;
  const effectivePrice = hasDiscount ? product.discount_price! : product.price;

  const checkoutProduct: CheckoutProductInput = {
    id: product.id,
    slug: product.slug,
    name: product.name,
    price: product.price,
    discount_price: product.discount_price,
    quantity: product.quantity,
    image: product.image,
    options,
  };

  const inBagQty = (checkout?.items ?? [])
    .filter((item) => item.productId === product.id)
    .reduce((sum, item) => sum + item.quantity, 0);

  const actionLabel = hasOptions
    ? selectOptionsLabel
    : inBagQty > 0
      ? `${quickAddLabel} (${inBagQty})`
      : quickAddLabel;

  const handleQuickAction = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (isDesignMode || !checkout || isSoldOut) return;
    if (hasOptions) {
      checkout.openQuickVariant(checkoutProduct, "add_to_cart");
    } else {
      checkout.addItem(buildCartItemFromProduct(checkoutProduct, null, 1));
      checkout.openCart();
    }
    onAfterAction?.();
  };

  const badgeStyle: React.CSSProperties =
    badgeTone === "sale"
      ? { backgroundColor: "#DC2626", color: "#FFFFFF" }
      : badgeTone === "accent"
        ? {
            backgroundColor: "var(--co-brand, var(--brand-primary, #171717))",
            color: "var(--co-brand-fg, var(--brand-on-primary, #FFFFFF))",
          }
        : {
            backgroundColor: "var(--brand-text, #171717)",
            color: "var(--brand-bg, #FFFFFF)",
          };

  const resolvedBadge = badgeLabel?.trim()
    ? badgeLabel.trim()
    : hasDiscount
      ? "SALE"
      : "";
  const effectiveBadgeStyle: React.CSSProperties =
    !badgeLabel?.trim() && hasDiscount
      ? { backgroundColor: "#DC2626", color: "#FFFFFF" }
      : badgeStyle;

  return (
    <article className="w-full min-w-0 group flex flex-col">
      <Link
        href={resolveHref(`/p/${product.slug || product.id}`)}
        onClick={(e) => {
          if (isDesignMode) {
            e.preventDefault();
            onNavigateInEditor?.("/product/[id]");
          } else {
            onAfterAction?.();
          }
        }}
        className="flex flex-col flex-1 min-w-0"
      >
        <div
          className={`${aspectClass} w-full bg-[var(--brand-surface-subtle,#EFEFEF)] relative overflow-hidden outline outline-1 outline-black/10`}
          style={{ borderRadius: "var(--brand-radius, 0px)" }}
        >
          {/* Status / Promo Badge */}
          {showBadges && isSoldOut ? (
            <div className="absolute top-2.5 left-2.5 @sm:top-3 @sm:left-3 z-20">
              <span className="inline-block bg-[var(--brand-surface,#FFFFFF)] text-[var(--brand-text,#171717)] px-2 py-1 text-[9px] font-semibold uppercase tracking-[0.14em] border border-[var(--brand-border,rgba(0,0,0,0.1))]">
                {soldOutLabel}
              </span>
            </div>
          ) : showBadges && resolvedBadge ? (
            <div className="absolute top-2.5 left-2.5 @sm:top-3 @sm:left-3 z-20">
              <span
                className="inline-block px-2 py-1 text-[9px] font-semibold uppercase tracking-[0.14em]"
                style={effectiveBadgeStyle}
              >
                {resolvedBadge}
              </span>
            </div>
          ) : null}

          {/* Product Photography */}
          <div className="absolute inset-0 flex items-center justify-center p-3 @sm:p-5 bg-[var(--brand-surface-subtle,#EFEFEF)] transition-colors duration-300 group-hover:bg-[var(--brand-surface-hover,#E5E5E5)]">
            {product.image ? (
              <img
                src={product.image}
                alt={product.name}
                loading="lazy"
                decoding="async"
                className={`w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105 ${
                  isSoldOut ? "opacity-50 grayscale" : ""
                }`}
              />
            ) : (
              <span className="text-[10px] font-medium uppercase tracking-[0.16em] text-[var(--brand-text-muted,#787574)]">
                No Image
              </span>
            )}
          </div>

          {/* Desktop Slide-Up Quick Add Bar */}
          {showQuickAdd && !isSoldOut ? (
            <div className="hidden @md:block absolute bottom-0 left-0 right-0 z-20 translate-y-full transition-transform duration-300 ease-out group-hover:translate-y-0 group-focus-within:translate-y-0">
              <button
                type="button"
                onClick={handleQuickAction}
                aria-label={`${actionLabel}: ${product.name}`}
                className="w-full py-3.5 text-[10px] font-semibold uppercase tracking-[0.18em] transition-opacity duration-150 hover:opacity-90 active:scale-[0.96] cursor-pointer"
                style={{
                  backgroundColor: "var(--brand-text, #171717)",
                  color: "var(--brand-bg, #FFFFFF)",
                }}
              >
                {actionLabel}
              </button>
            </div>
          ) : null}
        </div>

        {/* Title & Tabular Pricing */}
        <div className="mt-3 @sm:mt-4 flex flex-col items-center text-center space-y-1 px-1 min-w-0">
          <h3
            className="text-[10px] @sm:text-[11px] font-semibold uppercase tracking-[0.14em] leading-[1.35] line-clamp-2 min-h-[2.7em] break-words w-full"
            style={{ color: "var(--brand-text, #171717)" }}
          >
            {product.name}
          </h3>
          <div className="flex items-center justify-center flex-wrap gap-x-2 gap-y-0.5 tabular-nums">
            {hasDiscount ? (
              <>
                <span className="text-[10px] @sm:text-[11px] font-medium text-[var(--brand-text-muted,#787574)] line-through">
                  {formatNaira(product.price)}
                </span>
                <span className="text-[10px] @sm:text-[11px] font-semibold text-[#DC2626]">
                  {formatNaira(effectivePrice)}
                </span>
              </>
            ) : (
              <span
                className="text-[10px] @sm:text-[11px] font-semibold"
                style={{ color: "var(--brand-text, #171717)" }}
              >
                {formatNaira(effectivePrice)}
              </span>
            )}
          </div>
        </div>
      </Link>

      {/* Mobile Always-Visible Quick Add Control (no hover dependency) */}
      {showQuickAdd ? (
        !isSoldOut ? (
          <button
            type="button"
            onClick={handleQuickAction}
            aria-label={`${actionLabel}: ${product.name}`}
            className="@md:hidden mt-2.5 w-full min-h-[44px] px-2 border border-[var(--brand-border-strong,#D1D1D1)] bg-[var(--brand-surface,#FFFFFF)] text-[var(--brand-text,#171717)] text-[10px] font-semibold uppercase tracking-[0.14em] hover:border-[var(--brand-text,#171717)] active:scale-[0.96] transition-[background-color,border-color,transform] duration-150 cursor-pointer"
            style={{ borderRadius: "var(--brand-radius, 0px)" }}
          >
            {actionLabel}
          </button>
        ) : (
          <span
            className="@md:hidden mt-2.5 w-full min-h-[44px] px-2 inline-flex items-center justify-center border border-[var(--brand-border,#EBEBEB)] bg-[var(--brand-surface-subtle,#F2F4F5)] text-[var(--brand-text-muted,#787574)] text-[10px] font-semibold uppercase tracking-[0.14em]"
            style={{ borderRadius: "var(--brand-radius, 0px)" }}
          >
            {soldOutLabel}
          </span>
        )
      ) : null}
    </article>
  );
});
