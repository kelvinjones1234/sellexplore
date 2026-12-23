"use client";

import React from "react";
import Link from "next/link";
import { PlusIcon } from "@/src/components/icons";
import { useOptionalStorefrontCheckout } from "@/src/components/checkout/StorefrontCheckoutProvider";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import {
  buildCartItemFromProduct,
  type CheckoutProductInput,
} from "@/src/lib/checkout/cart-engine";
import type { UIProduct } from "@/src/storefront-core/catalog";
import { formatNaira } from "@/src/storefront-core/product";
import { useOS2Editor } from "@/src/storefront-core/os2/editor-context";

export interface AtelierProductCardOptions {
  showQuickAdd?: boolean;
  showDiscount?: boolean;
  addLabel?: string;
  selectLabel?: string;
  soldOutLabel?: string;
  imageAspect?: "portrait" | "square" | "landscape";
}

function resolveAspectClass(aspect?: AtelierProductCardOptions["imageAspect"]) {
  if (aspect === "square") return "aspect-square";
  if (aspect === "landscape") return "aspect-[4/3]";
  return "aspect-[4/5]";
}

export function AtelierProductCard({
  product,
  storeSlug,
  cardOptions,
}: {
  product: UIProduct;
  storeSlug: string;
  cardOptions?: AtelierProductCardOptions;
}) {
  const resolveHref = useStorefrontHref(storeSlug);
  const { isDesignMode, onNavigateInEditor } = useOS2Editor();
  const checkout = useOptionalStorefrontCheckout();

  const showQuickAdd = cardOptions?.showQuickAdd !== false;
  const showDiscount = cardOptions?.showDiscount !== false;
  const addLabel = cardOptions?.addLabel?.trim() || "Add";
  const selectLabel = cardOptions?.selectLabel?.trim() || "Select";
  const soldOutLabel = cardOptions?.soldOutLabel?.trim() || "Sold out";
  const aspectClass = resolveAspectClass(cardOptions?.imageAspect);

  const effectivePrice = product.discount_price ?? product.price;
  const hasDiscount =
    product.discount_price !== null &&
    product.discount_price > 0 &&
    product.discount_price < product.price;
  const discountPct =
    hasDiscount && product.price > 0
      ? Math.round(((product.price - effectivePrice) / product.price) * 100)
      : 0;

  const options = Array.isArray(product.options) ? product.options : [];
  const hasOptions = options.length > 0;
  const isSoldOut = !product.available || product.quantity <= 0;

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

  const handleQuickAction = () => {
    if (isDesignMode || !checkout || isSoldOut) return;
    if (hasOptions) {
      checkout.openQuickVariant(checkoutProduct, "add_to_cart");
    } else {
      checkout.addItem(buildCartItemFromProduct(checkoutProduct, null, 1));
    }
  };

  return (
    <article
      className="group flex flex-col p-1.5 @sm:p-2 bg-[var(--brand-surface,#ffffff)] border border-[var(--brand-border,#e5e7eb)] text-[var(--brand-text,#0f0e0d)] shadow-sm hover:shadow-md transition-shadow duration-150 min-w-0"
      style={{ borderRadius: "var(--brand-radius, 0.75rem)" }}
    >
      <Link
        href={resolveHref(`/p/${product.slug || product.id}`)}
        onClick={(e) => {
          if (isDesignMode) {
            e.preventDefault();
            onNavigateInEditor?.("/product/[id]");
          }
        }}
        className="block min-w-0"
      >
        <div
          className={`${aspectClass} w-full bg-[var(--brand-surface-subtle,#f2f4f5)] overflow-hidden outline outline-1 outline-[var(--brand-border,#e5e7eb)] relative`}
          style={{
            borderRadius: "calc(var(--brand-radius, 0.75rem) * 0.75)",
          }}
        >
          {product.image ? (
            <img
              src={product.image}
              alt={product.name}
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : null}
          {isSoldOut ? (
            <span className="absolute top-2 left-2 inline-flex items-center px-2 py-0.5 rounded-full bg-[var(--brand-text,#0f0e0d)] text-[var(--brand-bg,#ffffff)] text-[10px] font-semibold tracking-wide">
              {soldOutLabel}
            </span>
          ) : showDiscount && discountPct > 0 ? (
            <span
              className="absolute top-2 left-2 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold tabular-nums tracking-wide"
              style={{
                backgroundColor: "var(--co-brand, var(--brand-primary, #bc5633))",
                color: "var(--co-brand-fg, var(--brand-on-primary, #ffffff))",
              }}
            >
              -{discountPct}%
            </span>
          ) : null}
        </div>
        <div className="px-1.5 pt-2.5 text-[var(--brand-text,#0f0e0d)] min-w-0">
          <p className="text-xs @sm:text-sm font-medium tracking-[-0.014em] line-clamp-1 break-words">
            {product.name}
          </p>
        </div>
      </Link>

      <div className="px-1.5 pt-1.5 pb-1 mt-auto flex flex-col @sm:flex-row @sm:items-center @sm:justify-between gap-2 min-w-0 text-[var(--brand-text,#0f0e0d)]">
        <div className="flex flex-col min-w-0 tabular-nums">
          <span
            className="text-xs @sm:text-sm font-semibold truncate"
            style={{ color: "var(--co-brand, var(--brand-primary, #bc5633))" }}
          >
            {formatNaira(effectivePrice)}
          </span>
          {showDiscount && hasDiscount ? (
            <span className="text-[11px] text-[var(--brand-text-muted,#787574)] line-through truncate">
              {formatNaira(product.price)}
            </span>
          ) : null}
        </div>

        {showQuickAdd ? (
          isSoldOut ? (
            <span className="inline-flex items-center justify-center min-h-[44px] @sm:min-h-[36px] w-full @sm:w-auto px-2.5 text-[11px] font-medium bg-[var(--brand-surface-subtle,#f2f4f5)] text-[var(--brand-text-muted,#787574)] border border-[var(--brand-border,#ebebeb)] rounded-full shrink-0">
              {soldOutLabel}
            </span>
          ) : (
            <button
              type="button"
              onClick={handleQuickAction}
              aria-label={
                hasOptions
                  ? `${selectLabel} options for ${product.name}`
                  : `${addLabel} ${product.name} to bag`
              }
              className="min-h-[44px] @sm:min-h-[36px] w-full @sm:w-auto px-2.5 inline-flex items-center justify-center gap-1 text-[11px] font-semibold tabular-nums shrink-0 active:scale-[0.96] transition-[background-color,opacity,transform] duration-150 hover:opacity-90 cursor-pointer"
              style={{
                backgroundColor: "var(--co-brand, var(--brand-primary, #bc5633))",
                color: "var(--co-brand-fg, var(--brand-on-primary, #ffffff))",
                borderRadius: "var(--co-radius, var(--brand-radius, 0.75rem))",
              }}
            >
              <PlusIcon className="w-3.5 h-3.5 shrink-0" />
              <span>
                {hasOptions
                  ? selectLabel
                  : inBagQty > 0
                    ? `${addLabel} (${inBagQty})`
                    : addLabel}
              </span>
            </button>
          )
        ) : null}
      </div>
    </article>
  );
}
