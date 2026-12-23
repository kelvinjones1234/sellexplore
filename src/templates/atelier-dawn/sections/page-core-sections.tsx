"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckIcon,
  CopyIcon,
  MessageCircleIcon,
  MinusIcon,
  PlusIcon,
  SearchIcon,
} from "@/src/components/icons";
import { useOptionalStorefrontCheckout } from "@/src/components/checkout/StorefrontCheckoutProvider";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import {
  buildCartItemFromProduct,
  resolveCheckoutUnitPrice,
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
import type { OS2SectionRenderProps } from "@/src/templates/os2.types";
import {
  AtelierProductCard,
  type AtelierProductCardOptions,
} from "./product-card";

function readPaddingY(value: unknown, fallback = "py-7 @sm:py-12"): string {
  if (value === "compact") return "py-4 @sm:py-7";
  if (value === "spacious") return "py-10 @sm:py-16";
  return fallback;
}

function readCardOptions(
  settings: Record<string, unknown>,
): AtelierProductCardOptions {
  return {
    showQuickAdd: settings.showQuickAdd !== false,
    showDiscount: settings.showDiscount !== false,
    addLabel:
      typeof settings.cardAddLabel === "string" ? settings.cardAddLabel : "Add",
    selectLabel:
      typeof settings.cardSelectLabel === "string"
        ? settings.cardSelectLabel
        : "Select",
    soldOutLabel:
      typeof settings.cardSoldOutLabel === "string"
        ? settings.cardSoldOutLabel
        : "Sold out",
    imageAspect:
      settings.cardImageAspect === "square" ||
      settings.cardImageAspect === "landscape"
        ? settings.cardImageAspect
        : "portrait",
  };
}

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
  const resolveHref = useStorefrontHref(storeSlug);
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
  const recommendedHeading =
    typeof settings.recommendedHeading === "string" &&
    settings.recommendedHeading.trim()
      ? settings.recommendedHeading.trim()
      : "You may also like";
  const recommendedCols =
    settings.recommendedColumns === "2"
      ? "grid-cols-2"
      : settings.recommendedColumns === "3"
        ? "grid-cols-2 @md:grid-cols-3"
        : "grid-cols-2 @md:grid-cols-4";
  const recommendedLimit =
    typeof settings.recommendedLimit === "number" &&
    Number.isFinite(settings.recommendedLimit)
      ? Math.max(1, Math.min(8, settings.recommendedLimit))
      : 4;
  const showBreadcrumb = settings.showBreadcrumb === true;
  const showCategoryLabel = settings.showCategoryLabel !== false;
  const bgColor =
    typeof settings.backgroundColor === "string" && settings.backgroundColor.trim()
      ? settings.backgroundColor.trim()
      : "";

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

  const whatsappShareHref =
    typeof window !== "undefined"
      ? `https://wa.me/?text=${encodeURIComponent(`${product.name} — ${window.location.href}`)}`
      : `https://wa.me/?text=${encodeURIComponent(product.name)}`;

  return (
    <section
      className={`w-full px-3 @sm:px-6 ${readPaddingY(settings.paddingY)}`}
      style={bgColor ? { backgroundColor: bgColor } : undefined}
    >
      <div
        className="mx-auto space-y-8 @sm:space-y-12"
        style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
      >
        {showBreadcrumb ? (
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-1.5 text-xs opacity-65"
          >
            <Link href={resolveHref("/")} className="hover:opacity-100">
              Home
            </Link>
            <span>/</span>
            <Link href={resolveHref("/categories")} className="hover:opacity-100">
              Catalog
            </Link>
            {product.category?.name ? (
              <>
                <span>/</span>
                <span className="truncate">{product.category.name}</span>
              </>
            ) : null}
            <span>/</span>
            <span className="opacity-100 font-medium truncate">
              {product.name}
            </span>
          </nav>
        ) : null}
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
                    {showCategoryLabel && product.category?.name ? (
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
                  block.settings.ctaLabel.trim()
                    ? block.settings.ctaLabel.trim()
                    : "Add to Cart";
                const addedLabel =
                  typeof block.settings.addedLabel === "string" &&
                  block.settings.addedLabel.trim()
                    ? block.settings.addedLabel.trim()
                    : "Added to Bag";
                const soldOutLabel =
                  typeof block.settings.soldOutLabel === "string" &&
                  block.settings.soldOutLabel.trim()
                    ? block.settings.soldOutLabel.trim()
                    : "Sold Out";
                const showBuyNow = block.settings.showBuyNow !== false;
                const buyNowLabel =
                  typeof block.settings.buyNowLabel === "string" &&
                  block.settings.buyNowLabel.trim()
                    ? block.settings.buyNowLabel.trim()
                    : "Buy Now";
                const showQuantity = block.settings.showQuantity !== false;
                const outOfStock = product.quantity <= 0;

                return (
                  <div key={blockId} className="pt-2 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      {showQuantity ? (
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
                      ) : null}

                      <div className="flex-1 min-w-[160px]">
                        <OS2CanvasButton
                          id={`${sectionId}-buy-add`}
                          canvas={canvas}
                          label="Add to Cart Button"
                          defaultText={
                            outOfStock
                              ? soldOutLabel
                              : justAdded
                                ? addedLabel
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
                    {showBuyNow && (!outOfStock || isDesignMode) && (
                      <OS2CanvasButton
                        id={`${sectionId}-buy-now`}
                        canvas={canvas}
                        label="Buy Now Button"
                        defaultText={buyNowLabel}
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
                const shareLabel =
                  typeof block.settings.label === "string" &&
                  block.settings.label.trim()
                    ? block.settings.label.trim()
                    : "Share product link";
                const copiedLabel =
                  typeof block.settings.copiedLabel === "string" &&
                  block.settings.copiedLabel.trim()
                    ? block.settings.copiedLabel.trim()
                    : "Link copied";
                const showWhatsApp = block.settings.showWhatsApp !== false;
                const whatsappLabel =
                  typeof block.settings.whatsappLabel === "string" &&
                  block.settings.whatsappLabel.trim()
                    ? block.settings.whatsappLabel.trim()
                    : "Share on WhatsApp";

                return (
                  <div
                    key={blockId}
                    className="flex flex-wrap items-center gap-4 pt-1"
                  >
                    <button
                      type="button"
                      onClick={handleCopyShare}
                      className="min-h-[44px] @sm:min-h-[36px] inline-flex items-center gap-1.5 text-xs font-medium opacity-75 hover:opacity-100 cursor-pointer"
                    >
                      {copied ? (
                        <>
                          <CheckIcon className="w-3.5 h-3.5" />
                          <span>{copiedLabel}</span>
                        </>
                      ) : (
                        <>
                          <CopyIcon className="w-3.5 h-3.5" />
                          <span>{shareLabel}</span>
                        </>
                      )}
                    </button>
                    {showWhatsApp ? (
                      <a
                        href={whatsappShareHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => {
                          if (isDesignMode) e.preventDefault();
                        }}
                        className="min-h-[44px] @sm:min-h-[36px] inline-flex items-center gap-1.5 text-xs font-medium opacity-75 hover:opacity-100"
                      >
                        <MessageCircleIcon className="w-3.5 h-3.5" />
                        <span>{whatsappLabel}</span>
                      </a>
                    ) : null}
                  </div>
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
              defaultText={recommendedHeading}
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
            <div className={`grid ${recommendedCols} gap-2.5 @sm:gap-4`}>
              {recommended.slice(0, recommendedLimit).map((rec) => {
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
                  <AtelierProductCard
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
  const resolveHref = useStorefrontHref(storeSlug);
  const [query, setQuery] = useState("");
  const categoryName =
    routeEntity.kind === "category"
      ? routeEntity.category.name
      : "Featured Category";
  const categoryDescription =
    routeEntity.kind === "category"
      ? routeEntity.category.description
      : "Explore curated items inside this category.";
  const categoryBanner =
    routeEntity.kind === "category" ? routeEntity.category.image : null;
  const fallbackBanner =
    typeof settings.fallbackBannerImage === "string"
      ? settings.fallbackBannerImage.trim()
      : "";
  const effectiveBanner = categoryBanner || fallbackBanner;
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
  const showDescription = settings.showDescription !== false;
  const showBreadcrumb = settings.showBreadcrumb !== false;
  const showCoverBanner = settings.showCoverBanner === true;
  const showSearchBar = settings.showSearchBar === true;
  const searchPlaceholder =
    typeof settings.searchPlaceholder === "string" &&
    settings.searchPlaceholder.trim()
      ? settings.searchPlaceholder.trim()
      : "Filter products in this category...";
  const emptyTitle =
    typeof settings.emptyTitle === "string" && settings.emptyTitle.trim()
      ? settings.emptyTitle.trim()
      : "No products in this category yet";
  const emptyBody =
    typeof settings.emptyBody === "string" && settings.emptyBody.trim()
      ? settings.emptyBody.trim()
      : `Check back soon for new items added to ${categoryName}.`;
  const bgColor =
    typeof settings.backgroundColor === "string" && settings.backgroundColor.trim()
      ? settings.backgroundColor.trim()
      : "";
  const cardOptions = readCardOptions(settings);

  const visibleProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => p.name.toLowerCase().includes(q));
  }, [products, query]);

  return (
    <section
      className={`w-full px-3 @sm:px-6 ${readPaddingY(settings.paddingY)}`}
      style={bgColor ? { backgroundColor: bgColor } : undefined}
    >
      <div
        className="mx-auto space-y-6"
        style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
      >
        {showBreadcrumb ? (
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-1.5 text-xs opacity-65"
          >
            <Link href={resolveHref("/")} className="hover:opacity-100">
              Home
            </Link>
            <span>/</span>
            <Link href={resolveHref("/categories")} className="hover:opacity-100">
              Categories
            </Link>
            <span>/</span>
            <span className="opacity-100 font-medium truncate">
              {categoryName}
            </span>
          </nav>
        ) : null}

        {showCoverBanner && effectiveBanner ? (
          <div
            className="aspect-[21/7] w-full overflow-hidden bg-[var(--brand-surface-subtle,#f2f4f5)] border border-[var(--brand-border,#e5e7eb)]"
            style={{ borderRadius: "var(--brand-radius, 1rem)" }}
          >
            <img
              src={effectiveBanner}
              alt={categoryName}
              className="w-full h-full object-cover"
            />
          </div>
        ) : null}

        <div className="pb-4 border-b border-[var(--brand-border,#e5e7eb)] space-y-2">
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
                {visibleProducts.length}{" "}
                {visibleProducts.length === 1 ? "item" : "items"}
              </span>
            ) : null}
          </div>
          {showDescription && categoryDescription ? (
            <OS2CanvasText
              id={`${sectionId}-description`}
              canvas={canvas}
              as="p"
              label="Category Description"
              defaultText={categoryDescription}
              className="text-sm opacity-75 max-w-2xl break-words block"
              style={{ color: "var(--brand-text, #0f0e0d)" }}
              resizable={false}
              movable={false}
            />
          ) : null}
          {showSearchBar ? (
            <div
              className="relative w-full @md:w-72 mt-2 border border-[var(--brand-border-strong,#d1d5db)] flex items-center px-3 min-h-[44px] bg-[var(--brand-surface,#ffffff)] text-[var(--brand-text,#0f0e0d)]"
              style={{ borderRadius: "var(--brand-radius, 9999px)" }}
            >
              <SearchIcon className="w-4 h-4 opacity-50 shrink-0 mr-2" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className="w-full bg-transparent text-base @sm:text-sm outline-none"
              />
            </div>
          ) : null}
        </div>

        {visibleProducts.length === 0 ? (
          <div
            className="py-12 px-4 text-center border border-dashed border-[var(--brand-border-strong,#d1d5db)] bg-[var(--brand-surface-subtle,#f2f4f5)] space-y-1"
            style={{ borderRadius: "var(--brand-radius, 0.75rem)" }}
          >
            <p className="text-sm font-semibold text-[var(--brand-text,#0f0e0d)]">
              {emptyTitle}
            </p>
            <p className="text-xs text-[var(--brand-text-secondary,#6e6a68)]">
              {emptyBody}
            </p>
          </div>
        ) : (
          <div className={`grid ${cols} gap-2.5 @sm:gap-4`}>
            {visibleProducts.map((product) => (
              <AtelierProductCard
                key={product.id}
                product={product}
                storeSlug={storeSlug}
                cardOptions={cardOptions}
              />
            ))}
          </div>
        )}
      </div>
      {!isDesignMode && (
        <MobileLayoutStyles
          layout={canvasToLayoutShape(canvas)}
          ids={[`${sectionId}-title`, `${sectionId}-description`]}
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
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const qParam = params.get("q");
    if (!qParam) return;
    const rafId = window.requestAnimationFrame(() => setQuery(qParam));
    return () => window.cancelAnimationFrame(rafId);
  }, []);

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
  const showSearchBar = settings.showSearchBar !== false;
  const searchPlaceholder =
    typeof settings.searchPlaceholder === "string" &&
    settings.searchPlaceholder.trim()
      ? settings.searchPlaceholder.trim()
      : "Search catalog...";
  const showCategoryFilters = settings.showCategoryFilters !== false;
  const allFilterLabel =
    typeof settings.allFilterLabel === "string" &&
    settings.allFilterLabel.trim()
      ? settings.allFilterLabel.trim()
      : "All";
  const itemsPerPage =
    typeof settings.itemsPerPage === "number" && settings.itemsPerPage > 0
      ? Math.floor(settings.itemsPerPage)
      : 0;
  const emptyCatalogTitle =
    typeof settings.emptyCatalogTitle === "string" &&
    settings.emptyCatalogTitle.trim()
      ? settings.emptyCatalogTitle.trim()
      : "Catalog is being stocked";
  const emptyCatalogBody =
    typeof settings.emptyCatalogBody === "string" &&
    settings.emptyCatalogBody.trim()
      ? settings.emptyCatalogBody.trim()
      : "This store hasn't published products yet. Check back soon.";
  const emptyFilterText =
    typeof settings.emptyFilterText === "string" &&
    settings.emptyFilterText.trim()
      ? settings.emptyFilterText.trim()
      : "No matching products found.";
  const clearFiltersLabel =
    typeof settings.clearFiltersLabel === "string" &&
    settings.clearFiltersLabel.trim()
      ? settings.clearFiltersLabel.trim()
      : "Clear filters";
  const bgColor =
    typeof settings.backgroundColor === "string" && settings.backgroundColor.trim()
      ? settings.backgroundColor.trim()
      : "";
  const cardOptions = readCardOptions(settings);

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

  const totalPages =
    itemsPerPage > 0 ? Math.max(1, Math.ceil(filtered.length / itemsPerPage)) : 1;
  const currentPage = Math.min(page, totalPages);
  const paginated =
    itemsPerPage > 0
      ? filtered.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage)
      : filtered;

  return (
    <section
      className={`w-full px-3 @sm:px-6 ${readPaddingY(settings.paddingY)}`}
      style={bgColor ? { backgroundColor: bgColor } : undefined}
    >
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

          {showSearchBar ? (
            <div
              className="relative w-full @md:w-72 border border-[var(--brand-border-strong,#d1d5db)] flex items-center px-3 min-h-[44px] bg-[var(--brand-surface,#ffffff)] text-[var(--brand-text,#0f0e0d)]"
              style={{ borderRadius: "var(--brand-radius, 9999px)" }}
            >
              <SearchIcon className="w-4 h-4 opacity-50 shrink-0 mr-2" />
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className="w-full bg-transparent text-base @sm:text-sm outline-none"
              />
            </div>
          ) : null}
        </div>

        {showCategoryFilters && categories.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => {
                setActiveCat("all");
                setPage(1);
              }}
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
              {allFilterLabel} ({allProducts.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setActiveCat(cat.id);
                  setPage(1);
                }}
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
              {emptyCatalogTitle}
            </p>
            <p className="text-xs text-[var(--brand-text-secondary,#6e6a68)] max-w-sm mx-auto">
              {emptyCatalogBody}
            </p>
          </div>
        ) : filtered.length === 0 ? (
          <div
            className="py-12 px-4 text-center border border-dashed border-[var(--brand-border-strong,#d1d5db)] bg-[var(--brand-surface-subtle,#f2f4f5)] space-y-3"
            style={{ borderRadius: "var(--brand-radius, 0.75rem)" }}
          >
            <p className="text-sm font-medium text-[var(--brand-text,#0f0e0d)]">
              {emptyFilterText}
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setActiveCat("all");
                setPage(1);
              }}
              className="min-h-[44px] @sm:min-h-[36px] px-4 rounded-full text-xs font-semibold inline-flex items-center justify-center cursor-pointer"
              style={{
                backgroundColor: "var(--co-brand, var(--brand-primary, #bc5633))",
                color: "var(--co-brand-fg, #ffffff)",
              }}
            >
              {clearFiltersLabel}
            </button>
          </div>
        ) : (
          <>
            <div className={`grid ${cols} gap-2.5 @sm:gap-4`}>
              {paginated.map((product) => (
                <AtelierProductCard
                  key={product.id}
                  product={product}
                  storeSlug={storeSlug}
                  cardOptions={cardOptions}
                />
              ))}
            </div>
            {itemsPerPage > 0 && totalPages > 1 ? (
              <div className="flex items-center justify-center gap-3 pt-4">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="min-h-[40px] px-4 text-xs font-medium border border-[var(--brand-border-strong,#d1d5db)] disabled:opacity-40 cursor-pointer"
                  style={{ borderRadius: "var(--brand-radius, 0.75rem)" }}
                >
                  Previous
                </button>
                <span className="text-xs opacity-70 tabular-nums">
                  Page {currentPage} of {totalPages}
                </span>
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="min-h-[40px] px-4 text-xs font-medium border border-[var(--brand-border-strong,#d1d5db)] disabled:opacity-40 cursor-pointer"
                  style={{ borderRadius: "var(--brand-radius, 0.75rem)" }}
                >
                  Next
                </button>
              </div>
            ) : null}
          </>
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
  storeSlug,
  colorSchemes,
  routeEntity,
  isDesignMode,
}: OS2SectionRenderProps) {
  const schemeKey =
    typeof settings.colorScheme === "string"
      ? settings.colorScheme
      : "scheme-1";
  const scheme = schemeKey === "scheme-1" ? undefined : colorSchemes?.[schemeKey];
  const bgColor =
    typeof settings.backgroundColor === "string" && settings.backgroundColor.trim()
      ? settings.backgroundColor.trim()
      : scheme?.background;

  const ctx = {
    storeName: storeData.store_name,
    storeDescription: storeData.description,
    product: routeEntity.kind === "product" ? routeEntity.product : null,
    categoryName:
      routeEntity.kind === "category" ? routeEntity.category.name : null,
  };

  const eyebrow = resolveDynamicString(
    typeof settings.eyebrow === "string" ? settings.eyebrow : "",
    ctx,
  );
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
  const showCoverImage = settings.showCoverImage !== false;
  const coverAspectClass =
    settings.coverAspect === "16/9"
      ? "aspect-[16/9]"
      : settings.coverAspect === "4/3"
        ? "aspect-[4/3]"
        : "aspect-[21/9]";
  const centered = settings.alignment === "center";
  const ctaLabel = resolveDynamicString(
    typeof settings.ctaLabel === "string" ? settings.ctaLabel : "",
    ctx,
  );
  const ctaHref =
    typeof settings.ctaHref === "string" && settings.ctaHref.trim()
      ? settings.ctaHref.trim()
      : "/categories";
  const showContactCard = settings.showContactCard !== false;
  const contactCardHeading =
    typeof settings.contactCardHeading === "string" &&
    settings.contactCardHeading.trim()
      ? settings.contactCardHeading.trim()
      : "Get in touch";
  const hasContactDetails = Boolean(
    storeData.contactEmail || storeData.phone || storeData.address,
  );

  return (
    <section
      className={`w-full px-3 @sm:px-6 ${readPaddingY(settings.paddingY)}`}
      style={{
        ...(bgColor ? { backgroundColor: bgColor } : {}),
        ...(scheme?.text ? { color: scheme.text } : {}),
      }}
    >
      <div
        className="mx-auto space-y-8"
        style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
      >
        {showCoverImage ? (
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
            className={`${coverAspectClass} w-full overflow-hidden bg-[var(--brand-surface-subtle,#f2f4f5)] outline outline-1 outline-[var(--brand-border,#e5e7eb)]`}
            imgClassName="w-full h-full object-cover"
            style={{ borderRadius: "var(--brand-radius, 1rem)" }}
          />
        ) : null}

        <div
          className={`max-w-3xl space-y-4 min-w-0 ${
            centered ? "mx-auto text-center flex flex-col items-center" : ""
          }`}
        >
          {eyebrow ? (
            <OS2CanvasText
              id={`${sectionId}-eyebrow`}
              canvas={canvas}
              as="p"
              label="Eyebrow Label"
              defaultText={eyebrow}
              className="text-[11px] font-semibold uppercase tracking-[0.14em] opacity-65 block"
              style={{
                color: scheme?.text ?? "var(--brand-secondary, #787574)",
                fontWeight: "600",
              }}
              defaults={{ fontWeight: "600" }}
              resizable={false}
              movable={false}
            />
          ) : null}
          <OS2CanvasText
            id={`${sectionId}-heading`}
            canvas={canvas}
            as="h1"
            label="Page Heading"
            defaultText={heading}
            className="text-3xl @sm:text-4xl font-semibold tracking-[-0.03em] break-words block"
            style={{
              color: scheme?.text ?? "var(--brand-text, #0f0e0d)",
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
            style={{ color: scheme?.text ?? "var(--brand-text, #0f0e0d)" }}
            resizable={true}
            minWidth={160}
            maxWidth={720}
          />
          {ctaLabel ? (
            <div className="pt-2">
              <OS2CanvasButton
                id={`${sectionId}-cta`}
                canvas={canvas}
                label="Action Button"
                defaultText={ctaLabel}
                defaultHref={ctaHref}
                storeSlug={storeSlug}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] w-full @sm:w-auto px-5 text-sm font-semibold active:scale-[0.96] transition-[opacity,transform] duration-150 hover:opacity-90"
                style={{
                  backgroundColor: "var(--co-brand, var(--brand-primary, #bc5633))",
                  color: "var(--co-brand-fg, #ffffff)",
                  borderRadius: "var(--brand-radius, 0.75rem)",
                  fontWeight: "600",
                }}
                resizable={true}
                minWidth={120}
                maxWidth={340}
              />
            </div>
          ) : null}
        </div>

        {showContactCard && (hasContactDetails || isDesignMode) ? (
          <div
            className={`max-w-3xl border border-[var(--brand-border,#e5e7eb)] p-5 @sm:p-6 space-y-3 ${
              centered ? "mx-auto" : ""
            }`}
            style={{
              borderRadius: "var(--brand-radius, 1rem)",
              backgroundColor: scheme?.surface ?? "var(--brand-surface, #ffffff)",
            }}
          >
            <OS2CanvasText
              id={`${sectionId}-contact-heading`}
              canvas={canvas}
              as="h2"
              label="Contact Heading"
              defaultText={contactCardHeading}
              className="text-base @sm:text-lg font-semibold tracking-[-0.02em] block"
              style={{
                color: scheme?.text ?? "var(--brand-text, #0f0e0d)",
                fontFamily: "var(--font-heading, inherit)",
                fontWeight: "600",
              }}
              defaults={{ fontWeight: "600" }}
              resizable={false}
              movable={false}
            />
            {hasContactDetails ? (
              <div className="grid grid-cols-1 @sm:grid-cols-3 gap-3 text-xs @sm:text-sm opacity-80">
                {storeData.contactEmail ? (
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wide opacity-55">
                      Email
                    </p>
                    <p className="break-all">{storeData.contactEmail}</p>
                  </div>
                ) : null}
                {storeData.phone ? (
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wide opacity-55">
                      Phone
                    </p>
                    <p className="tabular-nums">{storeData.phone}</p>
                  </div>
                ) : null}
                {typeof storeData.address === "string" && storeData.address ? (
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wide opacity-55">
                      Address
                    </p>
                    <p className="break-words">{storeData.address}</p>
                  </div>
                ) : null}
              </div>
            ) : (
              <p className="text-xs opacity-60">
                Add your email, phone, or address in Store Settings to display contact details here.
              </p>
            )}
          </div>
        ) : null}
      </div>
      {!isDesignMode && (
        <MobileLayoutStyles
          layout={canvasToLayoutShape(canvas)}
          ids={[
            `${sectionId}-eyebrow`,
            `${sectionId}-heading`,
            `${sectionId}-story`,
            `${sectionId}-cta`,
            `${sectionId}-contact-heading`,
          ]}
        />
      )}
    </section>
  );
}
