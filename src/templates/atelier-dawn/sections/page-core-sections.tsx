"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckIcon,
  CopyIcon,
  MinusIcon,
  PlusIcon,
  SearchIcon,
} from "@/src/components/icons";
import { useOptionalStorefrontCheckout } from "@/src/components/checkout/StorefrontCheckoutProvider";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import {
  buildCartItemFromProduct,
  resolveCheckoutUnitPrice,
  type CheckoutProductInput,
} from "@/src/lib/checkout/cart-engine";
import {
  catalogProductToDetailProduct,
  resolveCollectionSource,
  resolveDynamicString,
  resolveStoreCategories,
} from "@/src/storefront-core/dynamic-sources";
import type { UIProduct } from "@/src/storefront-core/catalog";
import { PREVIEW_SAMPLE_PRODUCTS } from "@/src/storefront-core/preview-sample-catalog";
import { formatNaira, type Product } from "@/src/storefront-core/product";
import { MobileLayoutStyles } from "@/src/storefront-core/layout-utils";
import {
  canvasToLayoutShape,
  OS2CanvasButton,
  OS2CanvasText,
} from "@/src/storefront-core/os2/canvas-primitives";
import { OS2EditableImage } from "@/src/storefront-core/os2/editable-image";
import { useOS2Editor } from "@/src/storefront-core/os2/editor-context";
import type { OS2SectionRenderProps } from "@/src/templates/os2.types";

const SAMPLE_DETAIL_PRODUCT: Product = {
  id: "sample-product",
  slug: "sample-linen-shirt",
  name: "Relaxed Linen Overshirt",
  price: 45000,
  discount_price: 38500,
  quantity: 12,
  category: { name: "Essentials" },
  description:
    "Breathable everyday silhouette tailored with reinforced seams and soft natural weave.",
  images: [
    {
      image:
        "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=900&q=80",
      is_thumbnail: true,
    },
  ],
  options: [
    { id: "opt-s", name: "Small", price: 0 },
    { id: "opt-m", name: "Medium", price: 0 },
    { id: "opt-l", name: "Large", price: 47500 },
  ],
};

function CoreProductCard({
  product,
  storeSlug,
}: {
  product: UIProduct;
  storeSlug: string;
}) {
  const resolveHref = useStorefrontHref(storeSlug);
  const { isDesignMode, onNavigateInEditor } = useOS2Editor();
  const checkout = useOptionalStorefrontCheckout();
  const effectivePrice = product.discount_price ?? product.price;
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
      className="group flex flex-col p-1.5 @sm:p-2 bg-[var(--brand-surface,#ffffff)] border border-[var(--brand-border,#e5e7eb)] shadow-sm hover:shadow-md transition-shadow duration-150 text-[var(--brand-text,#0f0e0d)] min-w-0"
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
          className="aspect-[4/5] w-full bg-[var(--brand-surface-subtle,#f2f4f5)] overflow-hidden outline outline-1 outline-[var(--brand-border,#e5e7eb)] relative"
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
            <span className="absolute top-2 left-2 inline-flex items-center px-2 py-0.5 rounded-full bg-[#0F0E0D] text-white text-[10px] font-semibold tracking-wide">
              Sold out
            </span>
          ) : null}
        </div>
        <div className="px-1.5 pt-2.5 min-w-0">
          <p className="text-xs @sm:text-sm font-medium line-clamp-1 break-words">
            {product.name}
          </p>
        </div>
      </Link>

      <div className="px-1.5 pt-1.5 pb-1 mt-auto flex flex-col @sm:flex-row @sm:items-center @sm:justify-between gap-2 min-w-0">
        <p
          className="text-xs @sm:text-sm font-semibold tabular-nums truncate"
          style={{ color: "var(--co-brand, var(--brand-primary, #bc5633))" }}
        >
          {formatNaira(effectivePrice)}
        </p>

        {isSoldOut ? (
          <span className="inline-flex items-center justify-center min-h-[44px] @sm:min-h-[36px] w-full @sm:w-auto px-2.5 text-[11px] font-medium bg-[var(--brand-surface-subtle,#f2f4f5)] text-[var(--brand-text-muted,#787574)] border border-[var(--brand-border,#ebebeb)] rounded-full shrink-0">
            Sold out
          </span>
        ) : (
          <button
            type="button"
            onClick={handleQuickAction}
            aria-label={hasOptions ? `Select options for ${product.name}` : `Add ${product.name} to bag`}
            className="min-h-[44px] @sm:min-h-[36px] w-full @sm:w-auto px-2.5 inline-flex items-center justify-center gap-1 text-[11px] font-semibold tabular-nums shrink-0 active:scale-[0.96] transition-[background-color,opacity,transform] duration-150 hover:opacity-90 cursor-pointer"
            style={{
              backgroundColor: "var(--co-brand, var(--brand-primary, #bc5633))",
              color: "var(--co-brand-fg, var(--brand-on-primary, #ffffff))",
              borderRadius: "var(--co-radius, var(--brand-radius, 0.75rem))",
            }}
          >
            <PlusIcon className="w-3.5 h-3.5 shrink-0" />
            <span>
              {hasOptions ? "Select" : inBagQty > 0 ? `Add (${inBagQty})` : "Add"}
            </span>
          </button>
        )}
      </div>
    </article>
  );
}

export function MainProductSection({
  sectionId,
  settings,
  blocks,
  blockOrder,
  canvas,
  routeEntity,
  catalog,
  storeSlug,
  isDesignMode,
}: OS2SectionRenderProps) {
  const checkout = useOptionalStorefrontCheckout();
  const firstCatalogProduct = catalog?.products?.[0];

  const product: Product = useMemo(() => {
    if (routeEntity.kind === "product") return routeEntity.product;
    if (firstCatalogProduct) {
      return catalogProductToDetailProduct(firstCatalogProduct);
    }
    return SAMPLE_DETAIL_PRODUCT;
  }, [routeEntity, firstCatalogProduct]);

  const recommended =
    routeEntity.kind === "product" ? routeEntity.recommended : [];

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [selectedOptionName, setSelectedOptionName] = useState(
    product.options[0]?.name ?? "",
  );
  const [qty, setQty] = useState(1);
  const [copied, setCopied] = useState(false);
  const [justAdded, setJustAdded] = useState(false);

  const safeImgIndex =
    selectedImageIdx < product.images.length ? selectedImageIdx : 0;
  const activeImage = product.images[safeImgIndex]?.image ?? "";

  const effectiveSelectedOption = product.options.some(
    (opt) => opt.name === selectedOptionName,
  )
    ? selectedOptionName
    : (product.options[0]?.name ?? "");
  const activeOption = product.options.find(
    (opt) => opt.name === effectiveSelectedOption,
  );
  const hasVariantOverride = Boolean(activeOption && activeOption.price > 0);
  const baseEffective = resolveCheckoutUnitPrice(product, activeOption ?? null);
  const originalWithOption = product.price;
  const hasDiscount =
    !hasVariantOverride &&
    product.discount_price !== null &&
    product.discount_price > 0 &&
    product.discount_price < product.price;

  const aspectClass =
    settings.galleryAspect === "portrait" ? "aspect-[4/5]" : "aspect-square";
  const showRecommended = settings.showRecommended !== false;

  const handleAdd = () => {
    if (isDesignMode || !checkout || product.quantity <= 0) return;
    checkout.addItem(
      buildCartItemFromProduct(product, activeOption ?? null, qty),
    );
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1800);
  };

  const handleBuyNow = () => {
    if (isDesignMode || !checkout || product.quantity <= 0) return;
    checkout.buyNow(product, activeOption ?? null, qty);
  };

  const handleCopyShare = async () => {
    if (typeof window === "undefined") return;
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <section className="w-full px-3 @sm:px-6 py-7 @sm:py-12">
      <div
        className="mx-auto space-y-12"
        style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
      >
        <div className="grid grid-cols-1 @md:grid-cols-2 gap-6 @sm:gap-10 items-start">
          {/* Gallery */}
          <div className="space-y-3 min-w-0">
            <div
              className={`${aspectClass} w-full bg-[var(--brand-surface-subtle,#f2f4f5)] overflow-hidden outline outline-1 outline-[var(--brand-border,#e5e7eb)]`}
              style={{ borderRadius: "var(--brand-radius, 1rem)" }}
            >
              {activeImage ? (
                <img
                  src={activeImage}
                  alt={product.name}
                  className="w-full h-full object-cover"
                />
              ) : null}
            </div>

            {product.images.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {product.images.map((img, idx) => (
                  <button
                    key={`${img.image}-${idx}`}
                    type="button"
                    onClick={() => setSelectedImageIdx(idx)}
                    className={`w-16 h-16 shrink-0 overflow-hidden border-2 transition-opacity cursor-pointer ${
                      idx === safeImgIndex
                        ? "border-[var(--brand-primary,#bc5633)] opacity-100"
                        : "border-transparent opacity-65 hover:opacity-100"
                    }`}
                    style={{
                      borderRadius: "calc(var(--brand-radius, 0.75rem) * 0.7)",
                    }}
                  >
                    <img
                      src={img.image}
                      alt={`${product.name} ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Composable Purchase Column */}
          <div className="space-y-4 min-w-0">
            {blockOrder.map((blockId) => {
              const block = blocks[blockId];
              if (!block || block.disabled) return null;

              if (block.type === "title") {
                return (
                  <div key={blockId} className="space-y-1 min-w-0">
                    {product.category?.name ? (
                      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] opacity-55 truncate">
                        {product.category.name}
                      </p>
                    ) : null}
                    <OS2CanvasText
                      id={`${sectionId}-product-title`}
                      canvas={canvas}
                      as="h1"
                      label="Product Title"
                      readOnly={true}
                      defaultText={product.name}
                      className="text-2xl @sm:text-3xl font-semibold tracking-[-0.03em] break-words block"
                      style={{
                        color: "var(--brand-text, #0f0e0d)",
                        fontFamily: "var(--font-heading, inherit)",
                        fontWeight: "600",
                      }}
                      defaults={{ fontWeight: "600" }}
                      resizable={true}
                      minWidth={160}
                      maxWidth={600}
                    />
                  </div>
                );
              }

              if (block.type === "price") {
                return (
                  <div key={blockId} className="flex items-center gap-2.5 tabular-nums flex-wrap">
                    <OS2CanvasText
                      id={`${sectionId}-product-price`}
                      canvas={canvas}
                      as="span"
                      label="Product Price"
                      readOnly={true}
                      defaultText={formatNaira(baseEffective)}
                      display="inline-block"
                      resizable={false}
                      movable={false}
                      className="text-xl @sm:text-2xl font-semibold whitespace-nowrap"
                      style={{
                        color: "var(--brand-primary, #bc5633)",
                        fontWeight: "600",
                      }}
                      defaults={{ fontWeight: "600" }}
                    />
                    {hasDiscount ? (
                      <span className="text-sm opacity-45 line-through">
                        {formatNaira(originalWithOption)}
                      </span>
                    ) : null}
                  </div>
                );
              }

              if (block.type === "variant_picker") {
                if (product.options.length === 0) return null;
                const label =
                  typeof block.settings.label === "string" &&
                  block.settings.label
                    ? block.settings.label
                    : "Select option";
                return (
                  <div key={blockId} className="pt-1 space-y-2">
                    <OS2CanvasText
                      id={`${sectionId}-variant-label`}
                      canvas={canvas}
                      as="p"
                      label="Options Label"
                      defaultText={label}
                      className="text-xs font-medium opacity-75 block"
                      style={{
                        color: "var(--brand-text, #0f0e0d)",
                        fontWeight: "500",
                      }}
                      defaults={{ fontWeight: "500" }}
                      resizable={false}
                      movable={false}
                    />
                    <div className="flex flex-wrap gap-2">
                      {product.options.map((opt) => {
                        const active = effectiveSelectedOption === opt.name;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setSelectedOptionName(opt.name)}
                            className={`min-h-[44px] @sm:min-h-[40px] px-3.5 text-xs font-medium border transition-colors cursor-pointer ${
                              active
                                ? ""
                                : "border-[var(--brand-border-strong,#d1d5db)] hover:border-[var(--brand-text,#0f0e0d)]"
                            }`}
                            style={{
                              borderRadius: "var(--brand-radius, 0.75rem)",
                              ...(active
                                ? {
                                    backgroundColor:
                                      "var(--co-brand, var(--brand-primary, #bc5633))",
                                    color: "var(--co-brand-fg, #ffffff)",
                                    borderColor:
                                      "var(--co-brand-border, var(--brand-primary, #bc5633))",
                                  }
                                : {}),
                            }}
                          >
                            {opt.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              }

              if (block.type === "buy_buttons") {
                const ctaLabel =
                  typeof block.settings.ctaLabel === "string" &&
                  block.settings.ctaLabel
                    ? block.settings.ctaLabel
                    : "Add to Cart";
                const outOfStock = product.quantity <= 0;

                return (
                  <div key={blockId} className="pt-2 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <div
                        className="inline-flex items-center border border-[var(--brand-border-strong,#d1d5db)] min-h-[44px] px-1 shrink-0"
                        style={{ borderRadius: "var(--brand-radius, 0.75rem)" }}
                      >
                        <button
                          type="button"
                          onClick={() => setQty((q) => Math.max(1, q - 1))}
                          aria-label="Decrease quantity"
                          className="min-w-[40px] min-h-[44px] inline-flex items-center justify-center opacity-70 hover:opacity-100 cursor-pointer"
                        >
                          <MinusIcon className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-8 text-center text-sm font-medium tabular-nums">
                          {qty}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setQty((q) => Math.min(Math.max(1, product.quantity), q + 1))
                          }
                          aria-label="Increase quantity"
                          className="min-w-[40px] min-h-[44px] inline-flex items-center justify-center opacity-70 hover:opacity-100 cursor-pointer"
                        >
                          <PlusIcon className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex-1 min-w-[160px]">
                        <OS2CanvasButton
                          id={`${sectionId}-buy-add`}
                          canvas={canvas}
                          label="Add to Cart Button"
                          defaultText={
                            outOfStock
                              ? "Sold Out"
                              : justAdded
                                ? "Added to Bag"
                                : ctaLabel
                          }
                          supportsLink={false}
                          disabled={outOfStock}
                          onLiveClick={handleAdd}
                          className="w-full min-h-[44px] px-5 text-sm font-semibold inline-flex items-center justify-center gap-2 active:scale-[0.96] transition-[opacity,transform] duration-150 hover:opacity-90 disabled:opacity-45 cursor-pointer"
                          style={{
                            display: "block",
                            width: "100%",
                            backgroundColor: "var(--co-brand, var(--brand-primary, #bc5633))",
                            color: "var(--co-brand-fg, #ffffff)",
                            borderRadius: "var(--co-radius, var(--brand-radius, 0.75rem))",
                            fontWeight: "600",
                          }}
                          resizable={false}
                          movable={false}
                        />
                      </div>
                    </div>
                    {(!outOfStock || isDesignMode) && (
                      <OS2CanvasButton
                        id={`${sectionId}-buy-now`}
                        canvas={canvas}
                        label="Buy Now Button"
                        defaultText="Buy Now"
                        supportsLink={false}
                        disabled={!isDesignMode && outOfStock}
                        onLiveClick={handleBuyNow}
                        className="w-full min-h-[44px] px-5 text-sm font-semibold inline-flex items-center justify-center border border-[var(--co-brand-border,var(--brand-primary,#bc5633))] bg-[var(--brand-surface,#ffffff)] text-[var(--brand-text,#0f0e0d)] hover:bg-[var(--brand-surface-hover,#f2f4f5)] active:scale-[0.96] transition-[background-color,border-color,color,transform] duration-150 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                        style={{
                          display: "block",
                          width: "100%",
                          color: "var(--brand-text, #0f0e0d)",
                          borderColor: "var(--co-brand-border, var(--brand-primary, #bc5633))",
                          borderWidth: "1px",
                          borderStyle: "solid",
                          borderRadius: "var(--co-radius, var(--brand-radius, 0.75rem))",
                          fontWeight: "600",
                        }}
                        resizable={false}
                        movable={false}
                      />
                    )}
                  </div>
                );
              }

              if (block.type === "description") {
                if (!product.description) return null;
                return (
                  <div
                    key={blockId}
                    className="pt-3 border-t border-[var(--brand-border,#e5e7eb)]"
                  >
                    <OS2CanvasText
                      id={`${sectionId}-product-description`}
                      canvas={canvas}
                      as="p"
                      label="Product Description"
                      readOnly={true}
                      defaultText={product.description}
                      className="text-sm opacity-80 leading-relaxed whitespace-pre-line break-words block"
                      style={{ color: "var(--brand-text, #0f0e0d)" }}
                      resizable={true}
                      minWidth={160}
                      maxWidth={600}
                    />
                  </div>
                );
              }

              if (block.type === "share") {
                return (
                  <button
                    key={blockId}
                    type="button"
                    onClick={handleCopyShare}
                    className="min-h-[44px] @sm:min-h-[36px] inline-flex items-center gap-1.5 text-xs font-medium opacity-75 hover:opacity-100 cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <CheckIcon className="w-3.5 h-3.5" />
                        <span>Link copied</span>
                      </>
                    ) : (
                      <>
                        <CopyIcon className="w-3.5 h-3.5" />
                        <span>Share product link</span>
                      </>
                    )}
                  </button>
                );
              }

              return null;
            })}
          </div>
        </div>

        {showRecommended && recommended.length > 0 && (
          <div className="space-y-4 pt-6 border-t border-[var(--brand-border,#e5e7eb)]">
            <OS2CanvasText
              id={`${sectionId}-recommended-heading`}
              canvas={canvas}
              as="h2"
              label="Recommended Heading"
              defaultText="You may also like"
              className="text-lg @sm:text-xl font-semibold tracking-[-0.02em] block"
              style={{
                color: "var(--brand-text, #0f0e0d)",
                fontFamily: "var(--font-heading, inherit)",
                fontWeight: "600",
              }}
              defaults={{ fontWeight: "600" }}
              resizable={true}
              minWidth={140}
              maxWidth={480}
            />
            <div className="grid grid-cols-2 @md:grid-cols-4 gap-2.5 @sm:gap-4">
              {recommended.slice(0, 4).map((rec) => {
                const img =
                  rec.images.find((i) => i.is_thumbnail)?.image ??
                  rec.images[0]?.image ??
                  null;
                const uiProduct: UIProduct = {
                  id: rec.id,
                  slug: rec.slug ?? rec.id,
                  name: rec.name,
                  price: rec.price,
                  discount_price: rec.discount_price,
                  image: img,
                  category: rec.category?.name ?? null,
                  categoryId: "",
                  quantity: rec.quantity,
                  available: rec.quantity > 0,
                  incoming: null,
                  options: rec.options,
                };
                return (
                  <CoreProductCard
                    key={rec.id}
                    product={uiProduct}
                    storeSlug={storeSlug}
                  />
                );
              })}
            </div>
          </div>
        )}
      </div>
      {!isDesignMode && (
        <MobileLayoutStyles
          layout={canvasToLayoutShape(canvas)}
          ids={[
            `${sectionId}-product-title`,
            `${sectionId}-product-price`,
            `${sectionId}-product-description`,
            `${sectionId}-variant-label`,
            `${sectionId}-buy-add`,
            `${sectionId}-buy-now`,
            `${sectionId}-recommended-heading`,
          ]}
        />
      )}
    </section>
  );
}

export function MainCategorySection({
  sectionId,
  settings,
  canvas,
  routeEntity,
  storeSlug,
  isDesignMode,
}: OS2SectionRenderProps) {
  const categoryName =
    routeEntity.kind === "category"
      ? routeEntity.category.name
      : "Featured Category";
  const categoryDescription =
    routeEntity.kind === "category"
      ? routeEntity.category.description
      : "Explore curated items inside this category.";
  const products =
    routeEntity.kind === "category"
      ? routeEntity.products
      : PREVIEW_SAMPLE_PRODUCTS;

  const cols =
    settings.columns === "2"
      ? "grid-cols-2"
      : settings.columns === "3"
        ? "grid-cols-2 @md:grid-cols-3"
        : "grid-cols-2 @md:grid-cols-4";
  const showItemCount = settings.showItemCount !== false;

  return (
    <section className="w-full px-3 @sm:px-6 py-7 @sm:py-12">
      <div
        className="mx-auto space-y-6"
        style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
      >
        <div className="pb-4 border-b border-[var(--brand-border,#e5e7eb)] space-y-1.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2 @sm:gap-4 min-w-0">
            <OS2CanvasText
              id={`${sectionId}-title`}
              canvas={canvas}
              as="h1"
              label="Category Title"
              readOnly={true}
              defaultText={categoryName}
              className="text-2xl @sm:text-4xl font-semibold tracking-[-0.03em] min-w-0 break-words block"
              style={{
                color: "var(--brand-text, #0f0e0d)",
                fontFamily: "var(--font-heading, inherit)",
                fontWeight: "600",
              }}
              defaults={{ fontWeight: "600" }}
              resizable={true}
              minWidth={140}
              maxWidth={560}
            />
            {showItemCount ? (
              <span className="text-xs @sm:text-sm opacity-60 tabular-nums shrink-0">
                {products.length} {products.length === 1 ? "item" : "items"}
              </span>
            ) : null}
          </div>
          {categoryDescription ? (
            <p className="text-sm opacity-75 max-w-2xl break-words">{categoryDescription}</p>
          ) : null}
        </div>

        {products.length === 0 ? (
          <div
            className="py-12 px-4 text-center border border-dashed border-[var(--brand-border-strong,#d1d5db)] bg-[var(--brand-surface-subtle,#f2f4f5)] space-y-1"
            style={{ borderRadius: "var(--brand-radius, 0.75rem)" }}
          >
            <p className="text-sm font-semibold text-[var(--brand-text,#0f0e0d)]">
              No products in this category yet
            </p>
            <p className="text-xs text-[var(--brand-text-secondary,#6e6a68)]">
              Check back soon for new items added to {categoryName}.
            </p>
          </div>
        ) : (
          <div className={`grid ${cols} gap-2.5 @sm:gap-4`}>
            {products.map((product) => (
              <CoreProductCard
                key={product.id}
                product={product}
                storeSlug={storeSlug}
              />
            ))}
          </div>
        )}
      </div>
      {!isDesignMode && (
        <MobileLayoutStyles
          layout={canvasToLayoutShape(canvas)}
          ids={[`${sectionId}-title`]}
        />
      )}
    </section>
  );
}

export function MainCategoriesIndexSection({
  sectionId,
  settings,
  canvas,
  catalog,
  storeSlug,
  isPreview,
  isDesignMode,
}: OS2SectionRenderProps) {
  const [query, setQuery] = useState("");
  const [activeCat, setActiveCat] = useState("all");

  const heading =
    typeof settings.heading === "string" && settings.heading
      ? settings.heading
      : "All Products";
  const subtitle =
    typeof settings.subtitle === "string" ? settings.subtitle : "";
  const cols =
    settings.columns === "2"
      ? "grid-cols-2"
      : settings.columns === "3"
        ? "grid-cols-2 @md:grid-cols-3"
        : "grid-cols-2 @md:grid-cols-4";

  const categories = resolveStoreCategories(
    catalog,
    isPreview || isDesignMode,
  );
  const allProducts = resolveCollectionSource("all", catalog, {
    usePreviewFallback: isPreview || isDesignMode,
  });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allProducts.filter((item) => {
      if (activeCat !== "all" && item.categoryId !== activeCat) return false;
      if (q && !item.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [allProducts, activeCat, query]);

  return (
    <section className="w-full px-3 @sm:px-6 py-7 @sm:py-12">
      <div
        className="mx-auto space-y-6"
        style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
      >
        <div className="flex flex-col @md:flex-row @md:items-end justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-1">
            <OS2CanvasText
              id={`${sectionId}-heading`}
              canvas={canvas}
              as="h1"
              label="Page Heading"
              defaultText={heading}
              className="text-2xl @sm:text-4xl font-semibold tracking-[-0.03em] break-words block"
              style={{
                color: "var(--brand-text, #0f0e0d)",
                fontFamily: "var(--font-heading, inherit)",
                fontWeight: "600",
              }}
              defaults={{ fontWeight: "600" }}
              resizable={true}
              minWidth={160}
              maxWidth={560}
            />
            {subtitle ? (
              <OS2CanvasText
                id={`${sectionId}-subtitle`}
                canvas={canvas}
                as="p"
                label="Page Subtitle"
                defaultText={subtitle}
                className="text-sm opacity-70 break-words block"
                style={{ color: "var(--brand-text-secondary, #6e6a68)" }}
                resizable={true}
                minWidth={160}
                maxWidth={560}
              />
            ) : null}
          </div>

          <div
            className="relative w-full @md:w-72 border border-[var(--brand-border-strong,#d1d5db)] flex items-center px-3 min-h-[44px] bg-[var(--brand-surface,#ffffff)] text-[var(--brand-text,#0f0e0d)]"
            style={{ borderRadius: "var(--brand-radius, 9999px)" }}
          >
            <SearchIcon className="w-4 h-4 opacity-50 shrink-0 mr-2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search catalog..."
              aria-label="Search catalog"
              className="w-full bg-transparent text-base @sm:text-sm outline-none"
            />
          </div>
        </div>

        {categories.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setActiveCat("all")}
              className={`min-h-[44px] @sm:min-h-[36px] px-4 rounded-full text-xs font-medium tabular-nums shrink-0 border transition-colors cursor-pointer ${
                activeCat === "all"
                  ? "border-transparent"
                  : "border-[var(--brand-border-strong,#d1d5db)] hover:border-[var(--brand-text,#0f0e0d)]"
              }`}
              style={
                activeCat === "all"
                  ? {
                      backgroundColor: "var(--co-brand, var(--brand-primary, #bc5633))",
                      color: "var(--co-brand-fg, #ffffff)",
                    }
                  : undefined
              }
            >
              All ({allProducts.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCat(cat.id)}
                className={`min-h-[44px] @sm:min-h-[36px] px-4 rounded-full text-xs font-medium shrink-0 border transition-colors cursor-pointer ${
                  activeCat === cat.id
                    ? "border-transparent"
                    : "border-[var(--brand-border-strong,#d1d5db)] hover:border-[var(--brand-text,#0f0e0d)]"
                }`}
                style={
                  activeCat === cat.id
                    ? {
                        backgroundColor: "var(--co-brand, var(--brand-primary, #bc5633))",
                        color: "var(--co-brand-fg, #ffffff)",
                      }
                    : undefined
                }
              >
                {cat.name}
              </button>
            ))}
          </div>
        )}

        {allProducts.length === 0 ? (
          <div
            className="py-12 px-4 text-center border border-dashed border-[var(--brand-border-strong,#d1d5db)] bg-[var(--brand-surface-subtle,#f2f4f5)] space-y-1"
            style={{ borderRadius: "var(--brand-radius, 0.75rem)" }}
          >
            <p className="text-sm font-semibold text-[var(--brand-text,#0f0e0d)]">
              Catalog is being stocked
            </p>
            <p className="text-xs text-[var(--brand-text-secondary,#6e6a68)] max-w-sm mx-auto">
              This store hasn&apos;t published products yet. Check back soon.
            </p>
          </div>
        ) : filtered.length === 0 ? (
          <div
            className="py-12 px-4 text-center border border-dashed border-[var(--brand-border-strong,#d1d5db)] bg-[var(--brand-surface-subtle,#f2f4f5)] space-y-3"
            style={{ borderRadius: "var(--brand-radius, 0.75rem)" }}
          >
            <p className="text-sm font-medium text-[var(--brand-text,#0f0e0d)]">
              No matching products found.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setActiveCat("all");
              }}
              className="min-h-[44px] @sm:min-h-[36px] px-4 rounded-full text-xs font-semibold inline-flex items-center justify-center cursor-pointer"
              style={{
                backgroundColor: "var(--co-brand, var(--brand-primary, #bc5633))",
                color: "var(--co-brand-fg, #ffffff)",
              }}
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div className={`grid ${cols} gap-2.5 @sm:gap-4`}>
            {filtered.map((product) => (
              <CoreProductCard
                key={product.id}
                product={product}
                storeSlug={storeSlug}
              />
            ))}
          </div>
        )}
      </div>
      {!isDesignMode && (
        <MobileLayoutStyles
          layout={canvasToLayoutShape(canvas)}
          ids={[`${sectionId}-heading`, `${sectionId}-subtitle`]}
        />
      )}
    </section>
  );
}

export function MainAboutSection({
  sectionId,
  scope,
  settings,
  canvas,
  storeData,
  routeEntity,
  isDesignMode,
}: OS2SectionRenderProps) {
  const ctx = {
    storeName: storeData.store_name,
    storeDescription: storeData.description,
    product: routeEntity.kind === "product" ? routeEntity.product : null,
    categoryName:
      routeEntity.kind === "category" ? routeEntity.category.name : null,
  };

  const heading = resolveDynamicString(
    settings.heading || "About {{ store.name }}",
    ctx,
  );
  const story =
    (typeof settings.story === "string" && settings.story.trim()) ||
    storeData.description ||
    "We are dedicated to thoughtful products, transparent pricing, and fast local delivery.";
  const coverImage =
    typeof settings.coverImage === "string" ? settings.coverImage.trim() : "";

  return (
    <section className="w-full px-3 @sm:px-6 py-7 @sm:py-12">
      <div
        className="mx-auto space-y-8"
        style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
      >
        <OS2EditableImage
          scope={scope}
          sectionId={sectionId}
          settingKey="coverImage"
          label="Editorial Cover Image"
          defaultUrl="https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1400&q=80"
          hideWhenEmptyLive={true}
          emptyLabel="Click to add cover image"
          src={coverImage}
          alt={heading}
          loading="lazy"
          decoding="async"
          className="aspect-[21/9] w-full overflow-hidden bg-[var(--brand-surface-subtle,#f2f4f5)] outline outline-1 outline-[var(--brand-border,#e5e7eb)]"
          imgClassName="w-full h-full object-cover"
          style={{ borderRadius: "var(--brand-radius, 1rem)" }}
        />

        <div className="max-w-3xl space-y-4 min-w-0">
          <OS2CanvasText
            id={`${sectionId}-heading`}
            canvas={canvas}
            as="h1"
            label="Page Heading"
            defaultText={heading}
            className="text-3xl @sm:text-4xl font-semibold tracking-[-0.03em] break-words block"
            style={{
              color: "var(--brand-text, #0f0e0d)",
              fontFamily: "var(--font-heading, inherit)",
              fontWeight: "600",
            }}
            defaults={{ fontWeight: "600" }}
            resizable={true}
            minWidth={160}
            maxWidth={680}
          />
          <OS2CanvasText
            id={`${sectionId}-story`}
            canvas={canvas}
            as="p"
            label="Brand Story"
            defaultText={story}
            className="text-sm @sm:text-base opacity-80 leading-relaxed whitespace-pre-line break-words block"
            style={{ color: "var(--brand-text, #0f0e0d)" }}
            resizable={true}
            minWidth={160}
            maxWidth={720}
          />
        </div>
      </div>
      {!isDesignMode && (
        <MobileLayoutStyles
          layout={canvasToLayoutShape(canvas)}
          ids={[`${sectionId}-heading`, `${sectionId}-story`]}
        />
      )}
    </section>
  );
}
