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
import { OS2InlineSettingText } from "@/src/storefront-core/os2/canvas-primitives";
import { useOS2Editor } from "@/src/storefront-core/os2/editor-context";
import type { OS2Scope } from "@/src/templates/os2.types";
import { pickMSales1FallbackImage } from "./studio-styles";

export interface MSales1ProductCardInlineEdit {
  scope: OS2Scope;
  sectionId: string;
  primarySettingKey?: string;
  secondarySettingKey?: string;
}

export interface MSales1ProductCardProps {
  product: UIProduct;
  storeSlug: string;
  index?: number;
  primaryActionLabel?: string;
  secondaryActionLabel?: string;
  soldOutLabel?: string;
  selectOptionsLabel?: string;
  outOfStockBadge?: string;
  saleBadge?: string;
  inlineEdit?: MSales1ProductCardInlineEdit;
  onAfterAction?: () => void;
}

export const MSales1ProductCard = memo(function MSales1ProductCard({
  product,
  storeSlug,
  index = 0,
  primaryActionLabel = "Buy Now",
  secondaryActionLabel = "Learn More",
  soldOutLabel = "Sold Out",
  selectOptionsLabel = "Select Options",
  outOfStockBadge = "Out of stock",
  saleBadge = "Sale",
  inlineEdit,
  onAfterAction,
}: MSales1ProductCardProps) {
  const resolveHref = useStorefrontHref(storeSlug);
  const { isDesignMode, linksDisabled = true, onNavigateInEditor } = useOS2Editor();
  const isEditMode = isDesignMode && linksDisabled;
  const checkout = useOptionalStorefrontCheckout();

  const options = Array.isArray(product.options) ? product.options : [];
  const hasOptions = options.length > 0;
  const isSoldOut = !product.available || product.quantity <= 0;
  const hasDiscount =
    product.discount_price !== null &&
    product.discount_price > 0 &&
    product.discount_price < product.price;
  const effectivePrice = hasDiscount ? product.discount_price! : product.price;
  const imageSrc = product.image || pickMSales1FallbackImage(index);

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

  const handleBuyAction = (e: React.MouseEvent<HTMLButtonElement>) => {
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

  const productHref = resolveHref(`/p/${product.slug || product.id}`);

  const primaryButtonContent = isSoldOut ? (
    soldOutLabel
  ) : hasOptions ? (
    selectOptionsLabel
  ) : inlineEdit ? (
    <OS2InlineSettingText
      scope={inlineEdit.scope}
      sectionId={inlineEdit.sectionId}
      settingKey={inlineEdit.primarySettingKey ?? "primaryActionLabel"}
      value={primaryActionLabel}
      fallback="Buy Now"
      label="Primary CTA Label"
    />
  ) : (
    primaryActionLabel
  );

  const secondaryLinkContent = inlineEdit ? (
    <OS2InlineSettingText
      scope={inlineEdit.scope}
      sectionId={inlineEdit.sectionId}
      settingKey={inlineEdit.secondarySettingKey ?? "secondaryActionLabel"}
      value={secondaryActionLabel}
      fallback="Learn More"
      label="Secondary CTA Label"
    />
  ) : (
    secondaryActionLabel
  );

  return (
    <article
      className="group flex flex-col overflow-hidden bg-[var(--brand-surface,#FFFFFF)] border border-[var(--brand-border,#EDEDED)] transition-[border-color] duration-200 hover:border-[var(--brand-border-strong,#CCCCCC)]"
      style={{ borderRadius: "var(--brand-radius, 4px)" }}
    >
      <Link
        href={productHref}
        draggable={isEditMode ? false : undefined}
        onClick={(e) => {
          if (isDesignMode) {
            e.preventDefault();
            if (!linksDisabled) onNavigateInEditor?.("/product/[id]");
          } else {
            onAfterAction?.();
          }
        }}
        className="relative block aspect-[4/3] w-full overflow-hidden bg-[#E8EAED] outline outline-1 outline-black/10"
      >
        <img
          src={imageSrc}
          alt={product.name}
          loading="lazy"
          decoding="async"
          className={`h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105 ${
            isSoldOut ? "opacity-55 grayscale" : ""
          }`}
        />
        {isSoldOut ? (
          <span className="absolute left-3 top-3 rounded-full bg-[var(--brand-surface,#FFFFFF)] px-2.5 py-1 text-[11px] font-semibold text-[var(--brand-text,#000000)] border border-[var(--brand-border,#EDEDED)]">
            {outOfStockBadge}
          </span>
        ) : hasDiscount ? (
          <span className="absolute left-3 top-3 rounded-full bg-[#DC2626] px-2.5 py-1 text-[11px] font-semibold text-white">
            {saleBadge}
          </span>
        ) : null}
      </Link>

      <div className="flex flex-1 flex-col items-center px-5 py-6 text-center">
        {product.category ? (
          <p className="text-[12px] text-[var(--brand-text-muted,#6C7073)]">
            {product.category}
          </p>
        ) : null}
        <h3 className="mt-1 line-clamp-2 text-[17px] @sm:text-[18px] font-semibold tracking-[-0.02em] leading-[1.3] text-[var(--brand-text,#000000)]">
          <Link
            href={productHref}
            draggable={isEditMode ? false : undefined}
            onClick={(e) => {
              if (isDesignMode) {
                e.preventDefault();
                if (!linksDisabled) onNavigateInEditor?.("/product/[id]");
              } else {
                onAfterAction?.();
              }
            }}
            className="hover:opacity-75 transition-opacity duration-150"
          >
            {product.name}
          </Link>
        </h3>
        <div className="mt-1.5 flex items-baseline justify-center gap-2 tabular-nums">
          <span className="text-[14px] font-semibold text-[var(--brand-text,#000000)]">
            {formatNaira(effectivePrice)}
          </span>
          {hasDiscount ? (
            <span className="text-[12px] text-[var(--brand-text-muted,#6C7073)] line-through">
              {formatNaira(product.price)}
            </span>
          ) : null}
        </div>

        <div className="mt-auto flex flex-wrap items-center justify-center gap-2.5 pt-4">
          <button
            type="button"
            disabled={isSoldOut || (!isDesignMode && !checkout)}
            onClick={handleBuyAction}
            className="min-h-[40px] @sm:min-h-[36px] rounded-full px-5 py-1.5 text-[13px] font-medium transition-[opacity,transform] duration-150 hover:opacity-90 active:scale-[0.96] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
            style={{
              backgroundColor: "var(--brand-primary, #0070D5)",
              color: "var(--brand-on-primary, #FFFFFF)",
            }}
          >
            {primaryButtonContent}
          </button>
          <Link
            href={productHref}
            draggable={isEditMode ? false : undefined}
            onClick={(e) => {
              if (isDesignMode) {
                e.preventDefault();
                if (!linksDisabled) onNavigateInEditor?.("/product/[id]");
              } else {
                onAfterAction?.();
              }
            }}
            className="inline-flex min-h-[40px] @sm:min-h-[36px] items-center gap-0.5 px-2 text-[13px] font-medium text-[var(--brand-text-secondary,#303233)] hover:text-[var(--brand-primary,#0070D5)] transition-colors duration-150"
          >
            <span>{secondaryLinkContent}</span>
            <span aria-hidden="true">&rsaquo;</span>
          </Link>
        </div>
      </div>
    </article>
  );
});
