"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeftIcon, ChevronRightIcon } from "@/src/components/icons";
import { useOptionalStorefrontCheckout } from "@/src/components/checkout/StorefrontCheckoutProvider";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import {
  buildCartItemFromProduct,
  type CheckoutProductInput,
} from "@/src/lib/checkout/cart-engine";
import {
  resolveCollectionSource,
  resolveDynamicString,
} from "@/src/storefront-core/dynamic-sources";
import { OS2InlineSettingText } from "@/src/storefront-core/os2/canvas-primitives";
import {
  OS2EditableImage,
  useOS2ImageEditTrigger,
} from "@/src/storefront-core/os2/editable-image";
import {
  sanitizeBuilderUrl,
  useOS2Editor,
} from "@/src/storefront-core/os2/editor-context";
import {
  extractOverlayProps,
  renderOverlay,
} from "@/src/storefront-core/overlay-presets";
import { formatNaira } from "@/src/storefront-core/product";
import type { OS2SectionRenderProps } from "@/src/templates/os2.types";
import { openMSales1Compare } from "./compare-events";
import {
  HERO_STUDIO_STAGE_STYLE,
  pickMSales1FallbackImage,
  readMSales1PaddingY,
  resolveMSales1Scheme,
} from "./studio-styles";

function HeroSlideImageTrigger({
  scope,
  sectionId,
  blockId,
  imageUrl,
  alt,
  active,
}: {
  scope: OS2SectionRenderProps["scope"];
  sectionId: string;
  blockId: string;
  imageUrl: string;
  alt: string;
  active: boolean;
}) {
  const { isDesignMode, linksDisabled = true } = useOS2Editor();
  const isEditMode = isDesignMode && linksDisabled;
  const { openImageEditor } = useOS2ImageEditTrigger({
    scope,
    sectionId,
    blockId,
    settingKey: "imageUrl",
    label: "Hero Slide Image",
    mode: "single",
    defaultUrl: "/image1.jpg",
  });

  if (!isEditMode) {
    return (
      <img
        src={imageUrl}
        alt={alt}
        loading={active ? "eager" : "lazy"}
        decoding="async"
        className="w-full h-full object-cover opacity-55"
      />
    );
  }

  return (
    <button
      type="button"
      data-os2-image-trigger="true"
      onClick={(e) => {
        e.stopPropagation();
        openImageEditor(e);
      }}
      aria-label="Edit hero slide image"
      className="absolute inset-0 w-full h-full cursor-pointer"
    >
      <img
        src={imageUrl}
        alt={alt}
        className="w-full h-full object-cover opacity-55"
      />
    </button>
  );
}

export function HeroBannerSection({
  sectionId,
  scope,
  settings,
  blocks,
  blockOrder,
  storeData,
  storeSlug,
  routeEntity,
}: OS2SectionRenderProps) {
  const resolveHref = useStorefrontHref(storeSlug);
  const {
    isDesignMode,
    linksDisabled = true,
    selectedTarget,
    onNavigateInEditor,
  } = useOS2Editor();
  const isEditMode = isDesignMode && linksDisabled;

  const slides = useMemo(() => {
    const active = blockOrder
      .map((id) => ({ id, block: blocks[id] }))
      .filter((entry) => entry.block && !entry.block.disabled);
    if (active.length > 0) return active;
    return [
      {
        id: "default-slide",
        block: {
          type: "slide",
          settings: {
            eyebrow: "New Arrival",
            titleStrong: "SIGNATURE",
            titleLight: " SERIES",
            subtitle: "Curated essentials designed for everyday clarity.",
            selectorLabel: "Signature Series",
            primaryLabel: "Learn More",
            primaryHref: "/categories",
            secondaryLabel: "Buy Now",
            secondaryHref: "/categories",
            imageUrl: "/image1.jpg",
          },
        },
      },
    ];
  }, [blockOrder, blocks]);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const selectedSlideIdx =
    selectedTarget?.sectionId === sectionId && selectedTarget.blockId
      ? slides.findIndex((entry) => entry.id === selectedTarget.blockId)
      : -1;
  const safeIndex =
    selectedSlideIdx >= 0 ? selectedSlideIdx : currentIndex % slides.length;
  const autoRotate = settings.autoRotate !== false;
  const intervalMs =
    (typeof settings.intervalSeconds === "number" &&
    Number.isFinite(settings.intervalSeconds)
      ? Math.min(12, Math.max(4, settings.intervalSeconds))
      : 6) * 1000;
  const showArrows = settings.showArrows !== false && slides.length > 1;
  const showSelector = settings.showSelector !== false && slides.length > 1;

  const heightClass =
    settings.height === "compact"
      ? "min-h-[460px] @md:min-h-[520px]"
      : settings.height === "medium"
        ? "min-h-[540px] @md:min-h-[620px]"
        : "min-h-[600px] @md:min-h-[720px]";

  const overlay = extractOverlayProps(settings, {
    defaultStyle: "solid",
    defaultOpacity: 35,
    defaultColor: "#000000",
  });

  useEffect(() => {
    if (isDesignMode || paused || !autoRotate || slides.length <= 1) {
      return undefined;
    }
    const timer = window.setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % slides.length);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isDesignMode, paused, autoRotate, slides.length, intervalMs]);

  const ctx = {
    storeName: storeData.store_name,
    storeDescription: storeData.description,
    product: routeEntity.kind === "product" ? routeEntity.product : null,
    categoryName:
      routeEntity.kind === "category" ? routeEntity.category.name : null,
  };

  const goSlide = (idx: number) => {
    setCurrentIndex(((idx % slides.length) + slides.length) % slides.length);
  };

  return (
    <section
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className={`relative w-full overflow-hidden select-none ${heightClass}`}
      style={HERO_STUDIO_STAGE_STYLE}
    >
      {slides.map((entry, idx) => {
        const s = entry.block.settings;
        const active = idx === safeIndex;
        const rawEyebrow = typeof s.eyebrow === "string" ? s.eyebrow : "";
        const rawTitleStrong =
          typeof s.titleStrong === "string" ? s.titleStrong : "";
        const rawTitleLight =
          typeof s.titleLight === "string" ? s.titleLight : "";
        const rawSubtitle = typeof s.subtitle === "string" ? s.subtitle : "";
        const eyebrow = resolveDynamicString(rawEyebrow, ctx);
        const titleStrong = resolveDynamicString(rawTitleStrong, ctx);
        const titleLight = resolveDynamicString(rawTitleLight, ctx);
        const subtitle = resolveDynamicString(rawSubtitle, ctx);
        const primaryLabel =
          typeof s.primaryLabel === "string" ? s.primaryLabel.trim() : "";
        const primaryHref =
          typeof s.primaryHref === "string" && s.primaryHref.trim()
            ? sanitizeBuilderUrl(s.primaryHref) || "/categories"
            : "/categories";
        const secondaryLabel =
          typeof s.secondaryLabel === "string" ? s.secondaryLabel.trim() : "";
        const secondaryHref =
          typeof s.secondaryHref === "string" && s.secondaryHref.trim()
            ? sanitizeBuilderUrl(s.secondaryHref) || "/categories"
            : "/categories";
        const imageUrl =
          typeof s.imageUrl === "string" && s.imageUrl.trim()
            ? s.imageUrl.trim()
            : pickMSales1FallbackImage(idx);
        const editableBlockId =
          entry.id !== "default-slide" ? entry.id : undefined;

        return (
          <div
            key={entry.id}
            aria-hidden={!active}
            className={`absolute inset-0 flex flex-col items-center justify-center px-5 pb-20 pt-24 text-center transition-opacity duration-500 @md:pt-28 ${
              active ? "z-10 opacity-100" : "pointer-events-none z-0 opacity-0"
            }`}
          >
            <div className="absolute inset-0 overflow-hidden">
              <HeroSlideImageTrigger
                scope={scope}
                sectionId={sectionId}
                blockId={entry.id}
                imageUrl={imageUrl}
                alt={`${titleStrong}${titleLight}`.trim() || "Hero slide"}
                active={active}
              />
              {renderOverlay(overlay)}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    "linear-gradient(180deg, rgba(0,0,0,0.58) 0%, rgba(0,0,0,0.22) 45%, rgba(0,0,0,0.72) 100%)",
                }}
              />
            </div>

            <div className="relative z-10 mx-auto max-w-3xl">
              {eyebrow ? (
                <p className="mb-2 text-[13px] @sm:text-[14px] font-normal text-[#EDEDED]">
                  {editableBlockId ? (
                    <OS2InlineSettingText
                      scope={scope}
                      sectionId={sectionId}
                      blockId={editableBlockId}
                      settingKey="eyebrow"
                      value={eyebrow}
                      fallback="Featured Collection"
                      label="Slide Eyebrow"
                    />
                  ) : (
                    eyebrow
                  )}
                </p>
              ) : null}
              <h1 className="text-[32px] @sm:text-[44px] @md:text-[52px] leading-[1.15] tracking-[-0.03em] text-white">
                {editableBlockId ? (
                  <>
                    <OS2InlineSettingText
                      scope={scope}
                      sectionId={sectionId}
                      blockId={editableBlockId}
                      settingKey="titleStrong"
                      value={titleStrong}
                      fallback="SIGNATURE"
                      label="Slide Heading (Bold)"
                      className="font-semibold"
                    />
                    <OS2InlineSettingText
                      scope={scope}
                      sectionId={sectionId}
                      blockId={editableBlockId}
                      settingKey="titleLight"
                      value={titleLight}
                      fallback=" SERIES"
                      label="Slide Heading (Light)"
                      className="font-light"
                    />
                  </>
                ) : (
                  <>
                    <span className="font-semibold">{titleStrong}</span>
                    <span className="font-light">{titleLight}</span>
                  </>
                )}
              </h1>
              {subtitle ? (
                <p className="mt-3 text-[15px] @sm:text-[18px] font-normal text-[#EDEDED]/95">
                  {editableBlockId ? (
                    <OS2InlineSettingText
                      scope={scope}
                      sectionId={sectionId}
                      blockId={editableBlockId}
                      settingKey="subtitle"
                      value={subtitle}
                      fallback="Curated essentials designed for everyday clarity."
                      singleLine={false}
                      label="Slide Subtitle"
                    />
                  ) : (
                    subtitle
                  )}
                </p>
              ) : null}
              {(primaryLabel || secondaryLabel) ? (
                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  {primaryLabel ? (
                    <Link
                      href={resolveHref(primaryHref)}
                      draggable={isEditMode ? false : undefined}
                      onClick={(e) => {
                        if (isDesignMode) {
                          e.preventDefault();
                          if (!linksDisabled) onNavigateInEditor?.(primaryHref);
                        }
                      }}
                      className="inline-flex min-h-[42px] items-center gap-1 rounded-full border border-white px-6 py-2 text-[14px] font-medium text-white transition-[background-color,transform] duration-150 hover:bg-white/15 active:scale-[0.96]"
                    >
                      {editableBlockId ? (
                        <OS2InlineSettingText
                          scope={scope}
                          sectionId={sectionId}
                          blockId={editableBlockId}
                          settingKey="primaryLabel"
                          value={primaryLabel}
                          fallback="Learn More"
                          label="Primary Button Label"
                        />
                      ) : (
                        <span>{primaryLabel}</span>
                      )}
                      <span aria-hidden="true">&rsaquo;</span>
                    </Link>
                  ) : null}
                  {secondaryLabel ? (
                    <Link
                      href={resolveHref(secondaryHref)}
                      draggable={isEditMode ? false : undefined}
                      onClick={(e) => {
                        if (isDesignMode) {
                          e.preventDefault();
                          if (!linksDisabled) onNavigateInEditor?.(secondaryHref);
                        }
                      }}
                      className="inline-flex min-h-[42px] items-center gap-1 rounded-full border border-white px-6 py-2 text-[14px] font-medium text-white transition-[background-color,transform] duration-150 hover:bg-white/15 active:scale-[0.96]"
                    >
                      {editableBlockId ? (
                        <OS2InlineSettingText
                          scope={scope}
                          sectionId={sectionId}
                          blockId={editableBlockId}
                          settingKey="secondaryLabel"
                          value={secondaryLabel}
                          fallback="Buy Now"
                          label="Secondary Button Label"
                        />
                      ) : (
                        <span>{secondaryLabel}</span>
                      )}
                      <span aria-hidden="true">&rsaquo;</span>
                    </Link>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        );
      })}

      {/* Left / Right Chevrons */}
      {showArrows ? (
        <>
          <button
            type="button"
            data-builder-ui={isDesignMode ? "true" : undefined}
            aria-label="Previous slide"
            onClick={() => goSlide(safeIndex - 1)}
            className="hidden @sm:flex absolute left-4 @lg:left-7 top-1/2 z-20 h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-white/80 transition-[color,transform] duration-150 hover:text-white active:scale-[0.96] cursor-pointer"
          >
            <ChevronLeftIcon className="h-6 w-6" />
          </button>
          <button
            type="button"
            data-builder-ui={isDesignMode ? "true" : undefined}
            aria-label="Next slide"
            onClick={() => goSlide(safeIndex + 1)}
            className="hidden @sm:flex absolute right-4 @lg:right-7 top-1/2 z-20 h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-white/80 transition-[color,transform] duration-150 hover:text-white active:scale-[0.96] cursor-pointer"
          >
            <ChevronRightIcon className="h-6 w-6" />
          </button>
        </>
      ) : null}

      {/* Bottom-Left Vertical Slide Selector */}
      {showSelector ? (
        <div
          aria-label="Slide selector"
          className="absolute bottom-7 @sm:bottom-10 left-5 @sm:left-10 @lg:left-14 z-20 flex flex-col gap-2"
        >
          {slides.map((entry, idx) => {
            const active = idx === safeIndex;
            const s = entry.block.settings;
            const label =
              typeof s.selectorLabel === "string" && s.selectorLabel.trim()
                ? s.selectorLabel.trim()
                : resolveDynamicString(
                    `${typeof s.titleStrong === "string" ? s.titleStrong : ""}${typeof s.titleLight === "string" ? s.titleLight : ""}`.trim(),
                    ctx,
                  ) || `Slide ${idx + 1}`;
            const editableBlockId =
              entry.id !== "default-slide" ? entry.id : undefined;
            return (
              <button
                key={entry.id}
                type="button"
                data-builder-ui={isDesignMode ? "true" : undefined}
                onClick={() => goSlide(idx)}
                aria-current={active ? "true" : undefined}
                className={`flex items-center gap-3 text-left text-[13px] transition-colors duration-150 cursor-pointer ${
                  active ? "font-medium text-white" : "font-normal text-white/50 hover:text-white/80"
                }`}
              >
                <span
                  className={`h-4 w-[2px] bg-white transition-opacity duration-150 ${
                    active ? "opacity-100" : "opacity-0"
                  }`}
                />
                {editableBlockId ? (
                  <OS2InlineSettingText
                    scope={scope}
                    sectionId={sectionId}
                    blockId={editableBlockId}
                    settingKey="selectorLabel"
                    value={label}
                    fallback={`Slide ${idx + 1}`}
                    label="Slide Selector Label"
                  />
                ) : (
                  <span>{label}</span>
                )}
              </button>
            );
          })}
        </div>
      ) : null}
    </section>
  );
}

export function ShowcaseGridSection({
  sectionId,
  scope,
  settings,
  catalog,
  storeSlug,
  colorSchemes,
  isPreview,
}: OS2SectionRenderProps) {
  const resolveHref = useStorefrontHref(storeSlug);
  const { isDesignMode, linksDisabled = true, onNavigateInEditor } = useOS2Editor();
  const isEditMode = isDesignMode && linksDisabled;
  const checkout = useOptionalStorefrontCheckout();

  const scheme = resolveMSales1Scheme(settings.colorScheme, colorSchemes);
  const bg = scheme?.background ?? "#EDEDED";
  const limit =
    typeof settings.limit === "number" && Number.isFinite(settings.limit)
      ? Math.min(8, Math.max(2, settings.limit))
      : 5;
  const source =
    typeof settings.collectionSource === "string"
      ? settings.collectionSource
      : "all";
  const showCompareCard = settings.showCompareCard !== false;
  const primaryActionLabel =
    typeof settings.primaryActionLabel === "string" &&
    settings.primaryActionLabel.trim()
      ? settings.primaryActionLabel.trim()
      : "Learn More";
  const secondaryActionLabel =
    typeof settings.secondaryActionLabel === "string" &&
    settings.secondaryActionLabel.trim()
      ? settings.secondaryActionLabel.trim()
      : "Buy Now";
  const soldOutLabel =
    typeof settings.soldOutLabel === "string" && settings.soldOutLabel.trim()
      ? settings.soldOutLabel.trim()
      : "Sold Out";
  const fallbackCategoryLabel =
    typeof settings.fallbackCategoryLabel === "string" &&
    settings.fallbackCategoryLabel.trim()
      ? settings.fallbackCategoryLabel.trim()
      : "Featured";
  const compareEyebrow =
    typeof settings.compareEyebrow === "string" && settings.compareEyebrow.trim()
      ? settings.compareEyebrow.trim()
      : "Product Guide";
  const compareTitle =
    typeof settings.compareTitle === "string" && settings.compareTitle.trim()
      ? settings.compareTitle.trim()
      : "Compare Products";
  const compareSubtitle =
    typeof settings.compareSubtitle === "string" &&
    settings.compareSubtitle.trim()
      ? settings.compareSubtitle.trim()
      : "See prices, availability, and options side by side";
  const compareCtaLabel =
    typeof settings.compareCtaLabel === "string" &&
    settings.compareCtaLabel.trim()
      ? settings.compareCtaLabel.trim()
      : "Compare Now";
  const compareImageUrl =
    typeof settings.compareImageUrl === "string" &&
    settings.compareImageUrl.trim()
      ? settings.compareImageUrl.trim()
      : "/image6.jpg";

  const products = useMemo(
    () =>
      resolveCollectionSource(source, catalog, {
        limit,
        usePreviewFallback: isPreview || isDesignMode,
      }),
    [source, catalog, limit, isPreview, isDesignMode],
  );

  const handleQuickBuy = (
    e: React.MouseEvent<HTMLButtonElement>,
    product: (typeof products)[number],
  ) => {
    e.preventDefault();
    e.stopPropagation();
    if (isDesignMode || !checkout) return;
    const isSoldOut = !product.available || product.quantity <= 0;
    if (isSoldOut) return;
    const options = Array.isArray(product.options) ? product.options : [];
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
    if (options.length > 0) {
      checkout.openQuickVariant(checkoutProduct, "add_to_cart");
    } else {
      checkout.addItem(buildCartItemFromProduct(checkoutProduct, null, 1));
      checkout.openCart();
    }
  };

  return (
    <section
      className={`w-full px-3 @sm:px-4 ${readMSales1PaddingY(settings.paddingY, "py-6 @md:py-10")}`}
      style={{ backgroundColor: bg }}
    >
      <div
        className="mx-auto grid grid-cols-1 gap-4 @md:grid-cols-2"
        style={{ maxWidth: "min(var(--os2-container-max, 1360px), 1360px)" }}
      >
        {products.map((product, idx) => {
          const isSoldOut = !product.available || product.quantity <= 0;
          const hasDiscount =
            product.discount_price !== null &&
            product.discount_price > 0 &&
            product.discount_price < product.price;
          const effectivePrice = hasDiscount
            ? product.discount_price!
            : product.price;
          const productHref = resolveHref(`/p/${product.slug || product.id}`);
          const imageSrc = product.image || pickMSales1FallbackImage(idx);

          return (
            <article
              key={product.id}
              className="group flex min-h-[440px] @sm:min-h-[500px] flex-col justify-between overflow-hidden rounded-[4px] bg-[var(--brand-surface,#FFFFFF)] text-[var(--brand-text,#303233)] border border-black/5"
            >
              <div className="px-6 pb-4 pt-9 @sm:pt-10 text-center">
                <p className="text-[12px] leading-[1.5] text-[var(--brand-text-muted,#6C7073)]">
                  {product.category || fallbackCategoryLabel}
                </p>
                <h2 className="mt-1 text-[26px] @sm:text-[32px] font-semibold leading-[1.2] tracking-[-0.02em]">
                  <Link
                    href={productHref}
                    draggable={isEditMode ? false : undefined}
                    onClick={(e) => {
                      if (isDesignMode) {
                        e.preventDefault();
                        if (!linksDisabled) onNavigateInEditor?.("/product/[id]");
                      }
                    }}
                    className="hover:opacity-75 transition-opacity duration-150"
                  >
                    {product.name}
                  </Link>
                </h2>
                <div className="mt-1.5 flex items-baseline justify-center gap-2 tabular-nums">
                  <span className="text-[15px] text-[var(--brand-text-secondary,#595959)]">
                    {formatNaira(effectivePrice)}
                  </span>
                  {hasDiscount ? (
                    <span className="text-[13px] text-[var(--brand-text-muted,#8C8C8C)] line-through">
                      {formatNaira(product.price)}
                    </span>
                  ) : null}
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-center gap-5 text-[14px]">
                  <Link
                    href={productHref}
                    draggable={isEditMode ? false : undefined}
                    onClick={(e) => {
                      if (isDesignMode) {
                        e.preventDefault();
                        if (!linksDisabled) onNavigateInEditor?.("/product/[id]");
                      }
                    }}
                    className="inline-flex min-h-[36px] items-center gap-0.5 font-medium transition-colors duration-150 hover:text-[var(--brand-primary,#0070D5)]"
                  >
                    <OS2InlineSettingText
                      scope={scope}
                      sectionId={sectionId}
                      settingKey="primaryActionLabel"
                      value={primaryActionLabel}
                      fallback="Learn More"
                      label="Learn More Label"
                    />
                    <span aria-hidden="true">&rsaquo;</span>
                  </Link>
                  <button
                    type="button"
                    disabled={isSoldOut || (!isDesignMode && !checkout)}
                    onClick={(e) => handleQuickBuy(e, product)}
                    className="inline-flex min-h-[36px] items-center gap-0.5 font-medium transition-colors duration-150 hover:text-[var(--brand-primary,#0070D5)] active:scale-[0.96] disabled:opacity-45 cursor-pointer"
                  >
                    {isSoldOut ? (
                      <span>{soldOutLabel}</span>
                    ) : (
                      <OS2InlineSettingText
                        scope={scope}
                        sectionId={sectionId}
                        settingKey="secondaryActionLabel"
                        value={secondaryActionLabel}
                        fallback="Buy Now"
                        label="Buy Now Label"
                      />
                    )}
                    <span aria-hidden="true">&rsaquo;</span>
                  </button>
                </div>
              </div>

              <Link
                href={productHref}
                draggable={isEditMode ? false : undefined}
                onClick={(e) => {
                  if (isDesignMode) {
                    e.preventDefault();
                    if (!linksDisabled) onNavigateInEditor?.("/product/[id]");
                  }
                }}
                className="relative mx-5 mb-5 block h-[240px] @sm:h-[290px] overflow-hidden rounded-[4px] bg-[#E8EAED] outline outline-1 outline-black/10"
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
              </Link>
            </article>
          );
        })}

        {showCompareCard ? (
          <article className="group flex min-h-[440px] @sm:min-h-[500px] flex-col justify-between overflow-hidden rounded-[4px] bg-[var(--brand-surface,#FFFFFF)] text-[var(--brand-text,#303233)] border border-black/5">
            <div className="px-6 pb-4 pt-9 @sm:pt-10 text-center">
              <p className="text-[12px] leading-[1.5] text-[var(--brand-text-muted,#6C7073)]">
                <OS2InlineSettingText
                  scope={scope}
                  sectionId={sectionId}
                  settingKey="compareEyebrow"
                  value={compareEyebrow}
                  fallback="Product Guide"
                  label="Compare Eyebrow"
                />
              </p>
              <h2 className="mt-1 text-[26px] @sm:text-[32px] font-semibold leading-[1.2] tracking-[-0.02em]">
                <OS2InlineSettingText
                  scope={scope}
                  sectionId={sectionId}
                  settingKey="compareTitle"
                  value={compareTitle}
                  fallback="Compare Products"
                  label="Compare Title"
                />
              </h2>
              <p className="mt-1.5 text-[15px] text-[var(--brand-text-secondary,#595959)]">
                <OS2InlineSettingText
                  scope={scope}
                  sectionId={sectionId}
                  settingKey="compareSubtitle"
                  value={compareSubtitle}
                  fallback="See prices, availability, and options side by side"
                  singleLine={false}
                  label="Compare Subtitle"
                />
              </p>
              <div className="mt-3 flex items-center justify-center">
                <button
                  type="button"
                  onClick={() => {
                    if (isEditMode) return;
                    openMSales1Compare(storeSlug, {
                      title: compareTitle,
                      productIds: products.slice(0, 3).map((p) => p.id),
                    });
                  }}
                  className="inline-flex min-h-[38px] items-center gap-1 rounded-full px-5 py-1.5 text-[13px] font-medium transition-[opacity,transform] duration-150 hover:opacity-90 active:scale-[0.96] cursor-pointer"
                  style={{
                    backgroundColor: "var(--brand-primary, #0070D5)",
                    color: "var(--brand-on-primary, #FFFFFF)",
                  }}
                >
                  <OS2InlineSettingText
                    scope={scope}
                    sectionId={sectionId}
                    settingKey="compareCtaLabel"
                    value={compareCtaLabel}
                    fallback="Compare Now"
                    label="Compare CTA Label"
                  />
                  <span aria-hidden="true">&rsaquo;</span>
                </button>
              </div>
            </div>

            <div className="mx-5 mb-5 h-[240px] @sm:h-[290px] overflow-hidden rounded-[4px] bg-[#E8EAED] outline outline-1 outline-black/10">
              <OS2EditableImage
                scope={scope}
                sectionId={sectionId}
                settingKey="compareImageUrl"
                label="Compare Card Image"
                defaultUrl="/image6.jpg"
                src={compareImageUrl}
                alt={compareTitle}
                className="block h-full w-full"
                imgClassName="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
              />
            </div>
          </article>
        ) : null}
      </div>
    </section>
  );
}

export function PeekCarouselSection({
  sectionId,
  scope,
  settings,
  blocks,
  blockOrder,
  catalog,
  storeSlug,
  colorSchemes,
  isPreview,
}: OS2SectionRenderProps) {
  const resolveHref = useStorefrontHref(storeSlug);
  const {
    isDesignMode,
    linksDisabled = true,
    selectedTarget,
    onNavigateInEditor,
  } = useOS2Editor();
  const isEditMode = isDesignMode && linksDisabled;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [containerWidth, setContainerWidth] = useState(1200);
  const [currentIdx, setCurrentIdx] = useState(0);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const update = () => setContainerWidth(Math.max(320, el.clientWidth));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const useLiveCatalog = settings.useLiveCatalog === true;
  const limit =
    typeof settings.limit === "number" && Number.isFinite(settings.limit)
      ? Math.min(6, Math.max(3, settings.limit))
      : 4;
  const source =
    typeof settings.collectionSource === "string"
      ? settings.collectionSource
      : "featured";
  const livePrimaryLabel =
    typeof settings.livePrimaryLabel === "string" &&
    settings.livePrimaryLabel.trim()
      ? settings.livePrimaryLabel.trim()
      : "Learn More";
  const fallbackCategoryLabel =
    typeof settings.fallbackCategoryLabel === "string" &&
    settings.fallbackCategoryLabel.trim()
      ? settings.fallbackCategoryLabel.trim()
      : "Featured";

  const slides = useMemo(() => {
    if (useLiveCatalog) {
      const items = resolveCollectionSource(source, catalog, {
        limit,
        usePreviewFallback: isPreview || isDesignMode,
      });
      return items.map((p, idx) => ({
        id: p.id,
        blockId: undefined as string | undefined,
        labelTop: p.category || fallbackCategoryLabel,
        title: p.name,
        primaryLabel: livePrimaryLabel,
        primaryHref: `/p/${p.slug || p.id}`,
        secondaryLabel: formatNaira(
          p.discount_price && p.discount_price < p.price
            ? p.discount_price
            : p.price,
        ),
        secondaryHref: `/p/${p.slug || p.id}`,
        imageUrl: p.image || pickMSales1FallbackImage(idx),
      }));
    }

    const active = blockOrder
      .map((id) => ({ id, block: blocks[id] }))
      .filter((entry) => entry.block && !entry.block.disabled);

    if (active.length > 0) {
      return active.map((entry, idx) => {
        const s = entry.block.settings;
        return {
          id: entry.id,
          blockId: entry.id as string | undefined,
          labelTop:
            typeof s.labelTop === "string" ? s.labelTop : "Featured Look",
          title:
            typeof s.title === "string" ? s.title : "Everyday Excellence",
          primaryLabel:
            typeof s.primaryLabel === "string" ? s.primaryLabel : "Learn More",
          primaryHref:
            typeof s.primaryHref === "string" && s.primaryHref.trim()
              ? sanitizeBuilderUrl(s.primaryHref) || "/categories"
              : "/categories",
          secondaryLabel:
            typeof s.secondaryLabel === "string" ? s.secondaryLabel : "Buy Now",
          secondaryHref:
            typeof s.secondaryHref === "string" && s.secondaryHref.trim()
              ? sanitizeBuilderUrl(s.secondaryHref) || "/categories"
              : "/categories",
          imageUrl:
            typeof s.imageUrl === "string" && s.imageUrl.trim()
              ? s.imageUrl.trim()
              : pickMSales1FallbackImage(idx),
        };
      });
    }
    return [];
  }, [
    useLiveCatalog,
    source,
    catalog,
    limit,
    livePrimaryLabel,
    fallbackCategoryLabel,
    isPreview,
    isDesignMode,
    blockOrder,
    blocks,
  ]);

  if (slides.length === 0) return null;

  const selectedSlideIdx =
    selectedTarget?.sectionId === sectionId && selectedTarget.blockId
      ? slides.findIndex((slide) => slide.blockId === selectedTarget.blockId)
      : -1;
  const safeIdx =
    selectedSlideIdx >= 0 ? selectedSlideIdx : currentIdx % slides.length;
  const scheme = resolveMSales1Scheme(settings.colorScheme, colorSchemes);
  const bg = scheme?.background ?? "#FFFFFF";
  const showArrows = settings.showArrows !== false && slides.length > 1;
  const showIndicators = settings.showIndicators !== false && slides.length > 1;

  const isCompact = containerWidth < 640;
  const slideWidthPx = Math.round(containerWidth * (isCompact ? 0.84 : 0.78));
  const gapPx = 16;
  const sideOffsetPx = Math.round((containerWidth - slideWidthPx) / 2);
  const translatePx = sideOffsetPx - safeIdx * (slideWidthPx + gapPx);

  const goTo = (idx: number) => {
    setCurrentIdx(((idx % slides.length) + slides.length) % slides.length);
  };

  return (
    <section
      ref={containerRef}
      className={`w-full overflow-hidden ${readMSales1PaddingY(settings.paddingY, "py-10 @md:py-12")}`}
      style={{ backgroundColor: bg }}
    >
      <div className="relative w-full">
        <div
          className="flex transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            gap: `${gapPx}px`,
            transform: `translateX(${translatePx}px)`,
          }}
        >
          {slides.map((slide) => (
            <div
              key={slide.id}
              className="relative h-[380px] @sm:h-[460px] @md:h-[520px] shrink-0 overflow-hidden rounded-[4px] bg-[#272727] outline outline-1 outline-black/10"
              style={{ width: `${slideWidthPx}px` }}
            >
              {slide.blockId ? (
                <OS2EditableImage
                  scope={scope}
                  sectionId={sectionId}
                  blockId={slide.blockId}
                  settingKey="imageUrl"
                  label="Carousel Slide Image"
                  defaultUrl="/images/lpimg1.webp"
                  src={slide.imageUrl}
                  alt={slide.title}
                  className="block h-full w-full"
                  imgClassName="h-full w-full object-cover"
                />
              ) : (
                <img
                  src={slide.imageUrl}
                  alt={slide.title}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
              )}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    "linear-gradient(180deg, rgba(0,0,0,0.48) 0%, rgba(0,0,0,0.18) 55%, rgba(0,0,0,0.42) 100%)",
                }}
              />
              <div className="pointer-events-none absolute left-0 right-0 top-8 @sm:top-10 px-5 text-center text-white">
                <p className="pointer-events-auto text-[22px] @sm:text-[32px] font-semibold leading-[1.15] tracking-[-0.02em]">
                  {slide.blockId ? (
                    <OS2InlineSettingText
                      scope={scope}
                      sectionId={sectionId}
                      blockId={slide.blockId}
                      settingKey="labelTop"
                      value={slide.labelTop}
                      fallback="Featured Look"
                      label="Slide Top Label"
                    />
                  ) : (
                    slide.labelTop
                  )}
                </p>
                <h3 className="pointer-events-auto mt-0.5 text-[24px] @sm:text-[36px] font-light leading-[1.15] tracking-[-0.02em]">
                  {slide.blockId ? (
                    <OS2InlineSettingText
                      scope={scope}
                      sectionId={sectionId}
                      blockId={slide.blockId}
                      settingKey="title"
                      value={slide.title}
                      fallback="Everyday Excellence"
                      label="Slide Title"
                    />
                  ) : (
                    slide.title
                  )}
                </h3>
                <div className="pointer-events-auto mt-3 flex items-center justify-center gap-5 text-[14px] font-medium">
                  {slide.primaryLabel ? (
                    <Link
                      href={resolveHref(slide.primaryHref)}
                      draggable={isEditMode ? false : undefined}
                      onClick={(e) => {
                        if (isDesignMode) {
                          e.preventDefault();
                          if (!linksDisabled) onNavigateInEditor?.(slide.primaryHref);
                        }
                      }}
                      className="inline-flex items-center gap-0.5 hover:underline"
                    >
                      <OS2InlineSettingText
                        scope={scope}
                        sectionId={sectionId}
                        blockId={slide.blockId}
                        settingKey={slide.blockId ? "primaryLabel" : "livePrimaryLabel"}
                        value={slide.primaryLabel}
                        fallback="Learn More"
                        label="Primary Link Label"
                      />
                      <span aria-hidden="true">&rsaquo;</span>
                    </Link>
                  ) : null}
                  {slide.secondaryLabel ? (
                    <Link
                      href={resolveHref(slide.secondaryHref)}
                      draggable={isEditMode ? false : undefined}
                      onClick={(e) => {
                        if (isDesignMode) {
                          e.preventDefault();
                          if (!linksDisabled) onNavigateInEditor?.(slide.secondaryHref);
                        }
                      }}
                      className="inline-flex items-center gap-0.5 hover:underline tabular-nums"
                    >
                      {slide.blockId ? (
                        <OS2InlineSettingText
                          scope={scope}
                          sectionId={sectionId}
                          blockId={slide.blockId}
                          settingKey="secondaryLabel"
                          value={slide.secondaryLabel}
                          fallback="Buy Now"
                          label="Secondary Link Label"
                        />
                      ) : (
                        <span>{slide.secondaryLabel}</span>
                      )}
                      <span aria-hidden="true">&rsaquo;</span>
                    </Link>
                  ) : null}
                </div>
              </div>
            </div>
          ))}
        </div>

        {showArrows ? (
          <>
            <button
              type="button"
              data-builder-ui={isDesignMode ? "true" : undefined}
              aria-label="Previous showcase"
              onClick={() => goTo(safeIdx - 1)}
              className="absolute left-3 @sm:left-[12%] top-1/2 z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/25 text-white/90 transition-[background-color,transform] duration-150 hover:bg-black/45 active:scale-[0.96] cursor-pointer"
            >
              <ChevronLeftIcon className="h-6 w-6" />
            </button>
            <button
              type="button"
              data-builder-ui={isDesignMode ? "true" : undefined}
              aria-label="Next showcase"
              onClick={() => goTo(safeIdx + 1)}
              className="absolute right-3 @sm:right-[12%] top-1/2 z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/25 text-white/90 transition-[background-color,transform] duration-150 hover:bg-black/45 active:scale-[0.96] cursor-pointer"
            >
              <ChevronRightIcon className="h-6 w-6" />
            </button>
          </>
        ) : null}

        {showIndicators ? (
          <div className="absolute bottom-5 left-0 right-0 z-20 flex items-center justify-center gap-2">
            {slides.map((slide, idx) => (
              <button
                key={slide.id}
                type="button"
                data-builder-ui={isDesignMode ? "true" : undefined}
                aria-label={`Go to slide ${idx + 1}`}
                onClick={() => goTo(idx)}
                className={`h-[3px] w-7 rounded-full transition-colors duration-150 cursor-pointer ${
                  idx === safeIdx ? "bg-white" : "bg-white/40 hover:bg-white/70"
                }`}
              />
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}
