"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRightIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  HeartIcon,
  LayersIcon,
} from "@/src/components/icons";
import { RegistryIcon } from "@/src/builder/registry-icon";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import {
  resolveCollectionSource,
  resolveDynamicString,
  resolveStoreCategories,
} from "@/src/storefront-core/dynamic-sources";
import { renderOverlay, type OverlayType } from "@/src/storefront-core/overlay-presets";
import {
  OS2EditableButton,
  OS2EditableText,
  resolveBlockStyleCss,
} from "@/src/storefront-core/os2/editable-primitives";
import { useOS2Editor } from "@/src/storefront-core/os2/editor-context";
import { BlockFrame } from "@/src/storefront-core/os2/section-frame";
import type { OS2BlockInstance, OS2SectionRenderProps } from "@/src/templates/os2.types";
import { MarketplaceProductCard } from "./product-card";

function resolveColsClass(cols: number): string {
  switch (Math.min(5, Math.max(2, cols))) {
    case 2:
      return "grid-cols-2";
    case 3:
      return "grid-cols-2 md:grid-cols-3";
    case 5:
      return "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5";
    default:
      return "grid-cols-2 md:grid-cols-3 lg:grid-cols-4";
  }
}

function mapOverlayStyle(raw: unknown): OverlayType {
  if (raw === "dark-vignette") return "classic-noir";
  if (raw === "brand-wash") return "accent-glow";
  if (
    raw === "frosted-glass" ||
    raw === "classic-noir" ||
    raw === "warm-cinematic" ||
    raw === "accent-glow" ||
    raw === "subtle" ||
    raw === "none"
  ) {
    return raw;
  }
  return "frosted-glass";
}

export function HeroBannerSection({
  sectionId,
  scope,
  settings,
  blocks,
  blockOrder,
  storeData,
  storeSlug,
  colorSchemes,
  routeEntity,
}: OS2SectionRenderProps) {
  const resolveHref = useStorefrontHref(storeSlug);
  const { isDesignMode, onNavigateInEditor } = useOS2Editor();

  const schemeKey =
    typeof settings.colorScheme === "string"
      ? settings.colorScheme
      : "scheme-1";
  const scheme = colorSchemes?.[schemeKey];

  const bgImage =
    typeof settings.backgroundImage === "string"
      ? settings.backgroundImage.trim()
      : "";
  const overlayStyle = mapOverlayStyle(settings.overlayStyle);
  const overlayOpacity =
    typeof settings.overlayOpacity === "number" ? settings.overlayOpacity : 55;

  const align =
    settings.alignment === "center"
      ? "items-center text-center"
      : settings.alignment === "right"
        ? "items-end text-right"
        : "items-start text-left";
  const buttonJustify =
    settings.alignment === "center"
      ? "justify-center"
      : settings.alignment === "right"
        ? "justify-end"
        : "justify-start";

  const heightClass =
    settings.height === "compact"
      ? "min-h-[300px] sm:min-h-[360px] py-10 sm:py-14"
      : settings.height === "medium"
        ? "min-h-[380px] sm:min-h-[480px] py-14 sm:py-20"
        : "min-h-[440px] sm:min-h-[580px] py-16 sm:py-24";

  const ctx = {
    storeName: storeData.store_name,
    storeDescription: storeData.description,
    product: routeEntity.kind === "product" ? routeEntity.product : null,
    categoryName:
      routeEntity.kind === "category" ? routeEntity.category.name : null,
  };

  const orderedBlocks = blockOrder
    .map((id, orderIdx) => ({ id, block: blocks[id], orderIdx }))
    .filter(
      (entry): entry is { id: string; block: OS2BlockInstance; orderIdx: number } =>
        Boolean(entry.block && !entry.block.disabled),
    );
  const contentBlocks = orderedBlocks.filter(
    (entry) => entry.block.type !== "button",
  );
  const buttonBlocks = orderedBlocks.filter(
    (entry) => entry.block.type === "button",
  );

  return (
    <section
      className="w-full px-3 sm:px-6 pt-3 sm:pt-5 pb-3"
      style={{ fontFamily: "var(--font-body, inherit)" }}
    >
      <div
        className={`relative mx-auto overflow-hidden flex flex-col justify-center px-5 sm:px-12 ${heightClass} ${
          bgImage ? "bg-[#0F0E0D] text-white" : "border border-black/[0.08]"
        }`}
        style={{
          maxWidth: "var(--os2-container-max, 1200px)",
          borderRadius: "var(--brand-radius, 1.25rem)",
          backgroundColor: bgImage
            ? "#0F0E0D"
            : (scheme?.surface ?? "var(--brand-bg, #ffffff)"),
          color: bgImage
            ? "#FFFFFF"
            : (scheme?.text ?? "var(--brand-text, #0f0e0d)"),
        }}
      >
        {bgImage ? (
          <>
            <img
              src={bgImage}
              alt={storeData.store_name || "Marketplace hero"}
              className="absolute inset-0 w-full h-full object-cover pointer-events-none"
            />
            {renderOverlay(overlayStyle, {
              opacity: overlayOpacity,
              accentGradient: "from-[#BC5633] to-[#9A3412]",
            })}
          </>
        ) : null}

        <div className={`relative z-20 flex flex-col gap-3.5 max-w-2xl ${align} ${
          settings.alignment === "center"
            ? "mx-auto"
            : settings.alignment === "right"
              ? "ml-auto"
              : ""
        }`}>
          {contentBlocks.map(({ id: blockId, block, orderIdx }) => {
            if (block.type === "eyebrow") {
              const rawText = typeof block.settings.text === "string" ? block.settings.text : "";
              const label = resolveDynamicString(rawText, ctx);
              return (
                <BlockFrame
                  key={blockId}
                  scope={scope}
                  sectionId={sectionId}
                  blockId={blockId}
                  blockType={block.type}
                  label="Eyebrow"
                  index={orderIdx}
                  totalCount={blockOrder.length}
                  draggableBlock
                >
                  <OS2EditableText
                    value={label}
                    rawValue={rawText}
                    as="p"
                    scope={scope}
                    sectionId={sectionId}
                    blockId={blockId}
                    settingKey="text"
                    blockStyle={block.style}
                    className="text-[11px] font-semibold uppercase tracking-[0.16em] opacity-80"
                  />
                </BlockFrame>
              );
            }

            if (block.type === "heading") {
              const rawText = typeof block.settings.text === "string" ? block.settings.text : "";
              const text = resolveDynamicString(rawText, ctx);
              const sizeClass =
                block.settings.size === "md"
                  ? "text-2xl sm:text-4xl"
                  : block.settings.size === "lg"
                    ? "text-3xl sm:text-5xl"
                    : "text-3xl sm:text-6xl";
              return (
                <BlockFrame
                  key={blockId}
                  scope={scope}
                  sectionId={sectionId}
                  blockId={blockId}
                  blockType={block.type}
                  label="Headline"
                  index={orderIdx}
                  totalCount={blockOrder.length}
                  draggableBlock
                >
                  <OS2EditableText
                    value={text}
                    rawValue={rawText}
                    as="h1"
                    scope={scope}
                    sectionId={sectionId}
                    blockId={blockId}
                    settingKey="text"
                    blockStyle={block.style}
                    className={`${sizeClass} font-semibold tracking-[-0.04em] leading-[1.06] text-balance`}
                    style={{ fontFamily: "var(--font-heading, inherit)" }}
                  />
                </BlockFrame>
              );
            }

            if (block.type === "text") {
              const rawText = typeof block.settings.text === "string" ? block.settings.text : "";
              const text = resolveDynamicString(rawText, ctx);
              return (
                <BlockFrame
                  key={blockId}
                  scope={scope}
                  sectionId={sectionId}
                  blockId={blockId}
                  blockType={block.type}
                  label="Subheading"
                  index={orderIdx}
                  totalCount={blockOrder.length}
                  draggableBlock
                >
                  <OS2EditableText
                    value={text}
                    rawValue={rawText}
                    as="p"
                    scope={scope}
                    sectionId={sectionId}
                    blockId={blockId}
                    settingKey="text"
                    multiline
                    blockStyle={block.style}
                    className="text-sm sm:text-base opacity-85 leading-relaxed max-w-xl"
                  />
                </BlockFrame>
              );
            }

            return null;
          })}

          {buttonBlocks.length > 0 ? (
            <div className={`flex flex-wrap items-center gap-3 pt-2 ${buttonJustify}`}>
              {buttonBlocks.map(({ id: blockId, block, orderIdx }) => {
                const rawLabel = typeof block.settings.label === "string" ? block.settings.label : "";
                const label = resolveDynamicString(rawLabel, ctx);
                const href =
                  typeof block.settings.href === "string" && block.settings.href
                    ? block.settings.href
                    : "/categories";
                const variant =
                  block.settings.style === "secondary"
                    ? "secondary"
                    : block.settings.style === "outline"
                      ? "outline"
                      : "primary";

                return (
                  <BlockFrame
                    key={blockId}
                    scope={scope}
                    sectionId={sectionId}
                    blockId={blockId}
                    blockType={block.type}
                    label={label || "Button"}
                    index={orderIdx}
                    totalCount={blockOrder.length}
                    draggableBlock
                  >
                    <OS2EditableButton
                      label={label}
                      href={href}
                      scope={scope}
                      sectionId={sectionId}
                      blockId={blockId}
                      labelSettingKey="label"
                      blockStyle={block.style}
                      className={`inline-flex items-center justify-center gap-2 h-11 px-6 rounded-full text-sm font-semibold active:scale-[0.96] transition-[opacity,background-color,transform] duration-150 ${
                        variant === "primary"
                          ? "text-white hover:opacity-90 shadow-sm"
                          : variant === "secondary"
                            ? "bg-white text-[#0F0E0D] hover:bg-white/90"
                            : bgImage
                              ? "border border-white/45 text-white hover:bg-white/15"
                              : "border border-black/20 hover:bg-black/5"
                      }`}
                      style={
                        variant === "primary"
                          ? { backgroundColor: "var(--brand-primary, #bc5633)" }
                          : undefined
                      }
                    />
                  </BlockFrame>
                );
              })}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

export function BentoShowcaseSection({
  sectionId,
  scope,
  settings,
  blocks,
  blockOrder,
  catalog,
  storeSlug,
  colorSchemes,
  isPreview,
  isDesignMode,
}: OS2SectionRenderProps) {
  const resolveHref = useStorefrontHref(storeSlug);
  const { onNavigateInEditor } = useOS2Editor();
  const schemeKey =
    typeof settings.colorScheme === "string"
      ? settings.colorScheme
      : "scheme-1";
  const scheme = colorSchemes?.[schemeKey];
  const heading =
    typeof settings.heading === "string" ? settings.heading.trim() : "";

  const pyClass =
    settings.paddingY === "compact"
      ? "py-4 sm:py-6"
      : settings.paddingY === "spacious"
        ? "py-10 sm:py-16"
        : "py-6 sm:py-10";

  const cards = blockOrder
    .map((id, orderIdx) => ({ id, block: blocks[id], orderIdx }))
    .filter(
      (entry): entry is { id: string; block: OS2BlockInstance; orderIdx: number } =>
        Boolean(entry.block && !entry.block.disabled && entry.block.type === "bento_card"),
    );

  if (cards.length === 0) return null;

  const resolveCardData = (block: OS2BlockInstance) => {
    const src = typeof block.settings.source === "string" ? block.settings.source : "all";
    const collectionItems =
      src === "custom"
        ? []
        : resolveCollectionSource(src, catalog, {
            usePreviewFallback: isPreview || isDesignMode,
          });
    const customSubtitle =
      typeof block.settings.subtitle === "string"
        ? block.settings.subtitle.trim()
        : "";
    const countLabel =
      customSubtitle ||
      `${collectionItems.length} ${collectionItems.length === 1 ? "Item" : "Items"} Available`;
    const fallbackImg = collectionItems[0]?.image || "";
    const overrideImg =
      typeof block.settings.image === "string" ? block.settings.image.trim() : "";
    return {
      title:
        typeof block.settings.title === "string" && block.settings.title.trim()
          ? block.settings.title
          : "Collection",
      countLabel,
      image: overrideImg || fallbackImg,
      href:
        typeof block.settings.href === "string" && block.settings.href.trim()
          ? block.settings.href.trim()
          : "/categories",
    };
  };

  const primary = cards[0];
  const secondaryCards = cards.slice(1, 3);

  const renderCard = (
    entry: { id: string; block: OS2BlockInstance; orderIdx: number },
    size: "large" | "medium",
  ) => {
    const data = resolveCardData(entry.block);
    const heightClass =
      size === "large"
        ? "h-64 sm:h-80 lg:h-[540px]"
        : "h-48 sm:h-56 lg:h-[260px]";

    return (
      <BlockFrame
        key={entry.id}
        scope={scope}
        sectionId={sectionId}
        blockId={entry.id}
        blockType={entry.block.type}
        label={data.title}
        index={entry.orderIdx}
        totalCount={blockOrder.length}
        draggableBlock
        className="h-full"
      >
        <Link
          href={resolveHref(data.href)}
          onClick={(e) => {
            if (isDesignMode) {
              e.preventDefault();
            }
          }}
          className={`group relative block w-full ${heightClass} overflow-hidden bg-[#18181B] text-white outline outline-1 outline-black/10 shadow-[0_2px_10px_rgba(0,0,0,0.06)] hover:shadow-[0_8px_24px_rgba(0,0,0,0.12)] active:scale-[0.98] transition-[transform,box-shadow] duration-200`}
          style={{
            borderRadius: "var(--brand-radius, 1.25rem)",
            ...resolveBlockStyleCss(entry.block.style),
          }}
        >
          {data.image ? (
            <img
              src={data.image}
              alt={data.title}
              className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
            />
          ) : null}
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />

          <span className="absolute top-3.5 right-3.5 w-9 h-9 rounded-full bg-white text-[#0F0E0D] shadow-md flex items-center justify-center transition-transform duration-300 group-hover:rotate-45">
            <RegistryIcon
              name={entry.block.style?.iconName || "arrow-up-right"}
              className="w-4 h-4"
              strokeWidth={1.8}
            />
          </span>

          <div className="absolute bottom-0 left-0 right-0 p-4 sm:p-7 space-y-1.5">
            <OS2EditableText
              value={data.countLabel}
              rawValue={
                typeof entry.block.settings.subtitle === "string"
                  ? entry.block.settings.subtitle
                  : ""
              }
              as="p"
              scope={scope}
              sectionId={sectionId}
              blockId={entry.id}
              settingKey="subtitle"
              className="text-[10px] sm:text-xs font-semibold uppercase tracking-[0.18em] text-white/80 tabular-nums"
            />
            <OS2EditableText
              value={data.title}
              rawValue={data.title}
              as="h3"
              scope={scope}
              sectionId={sectionId}
              blockId={entry.id}
              settingKey="title"
              blockStyle={entry.block.style}
              className={`${
                size === "large" ? "text-2xl sm:text-4xl" : "text-lg sm:text-2xl"
              } font-semibold tracking-[-0.03em] leading-tight`}
              style={{ fontFamily: "var(--font-heading, inherit)" }}
            />
          </div>
        </Link>
      </BlockFrame>
    );
  };

  return (
    <section
      className={`w-full px-3 sm:px-6 ${pyClass}`}
      style={{
        backgroundColor: scheme?.background ?? "var(--brand-bg, #ffffff)",
        color: scheme?.text ?? "var(--brand-text, #0f0e0d)",
      }}
    >
      <div
        className="mx-auto space-y-4"
        style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
      >
        {heading ? (
          <OS2EditableText
            value={heading}
            rawValue={heading}
            as="h2"
            scope={scope}
            sectionId={sectionId}
            settingKey="heading"
            className="text-lg sm:text-2xl font-semibold tracking-[-0.03em]"
            style={{ fontFamily: "var(--font-heading, inherit)" }}
          />
        ) : null}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-5">
          {renderCard(primary, "large")}
          {secondaryCards.length > 0 ? (
            <div className="grid grid-cols-2 lg:flex lg:flex-col gap-3 sm:gap-5">
              {secondaryCards.map((entry) => renderCard(entry, "medium"))}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

export function FeaturedProductsSection({
  sectionId,
  scope,
  settings,
  catalog,
  storeSlug,
  colorSchemes,
  isPreview,
  isDesignMode,
}: OS2SectionRenderProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const schemeKey =
    typeof settings.colorScheme === "string"
      ? settings.colorScheme
      : "scheme-1";
  const scheme = colorSchemes?.[schemeKey];

  const heading =
    typeof settings.heading === "string" && settings.heading.trim()
      ? settings.heading
      : "Featured Items";
  const source =
    typeof settings.source === "string" ? settings.source : "featured";
  const showCategoryFilter = settings.showCategoryFilter !== false;
  const columns =
    typeof settings.columns === "number" ? settings.columns : 4;
  const limit = typeof settings.limit === "number" ? settings.limit : 8;

  const products = useMemo(
    () =>
      resolveCollectionSource(source, catalog, {
        limit,
        usePreviewFallback: isPreview || isDesignMode,
      }),
    [source, catalog, limit, isPreview, isDesignMode],
  );
  const categories = useMemo(
    () => resolveStoreCategories(catalog, isPreview || isDesignMode),
    [catalog, isPreview, isDesignMode],
  );

  const visibleProducts = useMemo(() => {
    if (selectedCategory === "all") return products;
    return products.filter(
      (p) => p.category === selectedCategory || p.categoryId === selectedCategory,
    );
  }, [products, selectedCategory]);

  if (products.length === 0 && !isPreview && !isDesignMode) {
    return null;
  }

  return (
    <section
      className="w-full px-3 sm:px-6 py-7 sm:py-11"
      style={{
        backgroundColor: scheme?.background ?? "var(--brand-bg, #ffffff)",
        color: scheme?.text ?? "var(--brand-text, #0f0e0d)",
      }}
    >
      <div
        className="mx-auto space-y-5"
        style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <OS2EditableText
            value={heading}
            rawValue={heading}
            as="h2"
            scope={scope}
            sectionId={sectionId}
            settingKey="heading"
            className="text-lg sm:text-2xl font-semibold tracking-[-0.03em]"
            style={{ fontFamily: "var(--font-heading, inherit)" }}
          />

          {showCategoryFilter && categories.length > 0 ? (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1">
              <button
                type="button"
                onClick={() => setSelectedCategory("all")}
                className={`h-8 px-3.5 rounded-full text-xs font-medium shrink-0 active:scale-[0.96] transition-[background-color,color,transform] duration-150 cursor-pointer ${
                  selectedCategory === "all"
                    ? "text-white"
                    : "bg-black/[0.05] hover:bg-black/10"
                }`}
                style={
                  selectedCategory === "all"
                    ? { backgroundColor: "var(--brand-primary, #bc5633)" }
                    : undefined
                }
              >
                All
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.name)}
                  className={`h-8 px-3.5 rounded-full text-xs font-medium shrink-0 active:scale-[0.96] transition-[background-color,color,transform] duration-150 cursor-pointer ${
                    selectedCategory === cat.name
                      ? "text-white"
                      : "bg-black/[0.05] hover:bg-black/10"
                  }`}
                  style={
                    selectedCategory === cat.name
                      ? { backgroundColor: "var(--brand-primary, #bc5633)" }
                      : undefined
                  }
                >
                  {cat.name}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {visibleProducts.length === 0 ? (
          <div className="rounded-2xl border border-black/[0.08] bg-black/[0.02] py-12 text-center space-y-2">
            <HeartIcon className="w-8 h-8 mx-auto opacity-30" strokeWidth={1.5} />
            <p className="text-sm opacity-65">No featured products in this view yet.</p>
          </div>
        ) : (
          <div className={`grid ${resolveColsClass(columns)} gap-2.5 sm:gap-4`}>
            {visibleProducts.map((product) => (
              <MarketplaceProductCard
                key={product.id}
                product={product}
                storeSlug={storeSlug}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export function CategoriesCarouselSection({
  sectionId,
  scope,
  settings,
  catalog,
  storeSlug,
  colorSchemes,
  isPreview,
  isDesignMode,
}: OS2SectionRenderProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const resolveHref = useStorefrontHref(storeSlug);
  const { onNavigateInEditor } = useOS2Editor();
  const schemeKey =
    typeof settings.colorScheme === "string"
      ? settings.colorScheme
      : "scheme-1";
  const scheme = colorSchemes?.[schemeKey];

  const heading =
    typeof settings.heading === "string" && settings.heading.trim()
      ? settings.heading
      : "Browse Categories";
  const showArrows = settings.showArrows !== false;
  const categories = resolveStoreCategories(catalog, isPreview || isDesignMode);

  if (categories.length === 0) return null;

  const scrollByAmount = (dir: -1 | 1) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth * 0.72, behavior: "smooth" });
  };

  return (
    <section
      className="w-full px-3 sm:px-6 py-7 sm:py-11"
      style={{
        backgroundColor: scheme?.background ?? "var(--brand-bg, #ffffff)",
        color: scheme?.text ?? "var(--brand-text, #0f0e0d)",
      }}
    >
      <div
        className="mx-auto space-y-5"
        style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
      >
        <div className="flex items-center justify-between gap-3">
          <OS2EditableText
            value={heading}
            rawValue={heading}
            as="h2"
            scope={scope}
            sectionId={sectionId}
            settingKey="heading"
            className="text-lg sm:text-2xl font-semibold tracking-[-0.03em]"
            style={{ fontFamily: "var(--font-heading, inherit)" }}
          />

          {showArrows ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Scroll categories left"
                onClick={() => scrollByAmount(-1)}
                className="w-9 h-9 rounded-full bg-white text-[#0F0E0D] border border-black/10 shadow-sm flex items-center justify-center hover:border-black/25 active:scale-[0.96] transition-[border-color,transform] duration-150 cursor-pointer"
              >
                <ChevronLeftIcon className="w-4 h-4" strokeWidth={1.8} />
              </button>
              <button
                type="button"
                aria-label="Scroll categories right"
                onClick={() => scrollByAmount(1)}
                className="w-9 h-9 rounded-full bg-white text-[#0F0E0D] border border-black/10 shadow-sm flex items-center justify-center hover:border-black/25 active:scale-[0.96] transition-[border-color,transform] duration-150 cursor-pointer"
              >
                <ChevronRightIcon className="w-4 h-4" strokeWidth={1.8} />
              </button>
            </div>
          ) : null}
        </div>

        <div
          ref={scrollRef}
          className="flex gap-3 sm:gap-4 overflow-x-auto pb-2 snap-x snap-mandatory -mx-1 px-1"
        >
          {categories.map((cat) => (
            <Link
              key={cat.id}
              href={resolveHref(`/categories/${cat.slug}`)}
              onClick={(e) => {
                if (isDesignMode) {
                  e.preventDefault();
                  onNavigateInEditor?.("/categories/[slug]");
                }
              }}
              className="group shrink-0 w-[176px] sm:w-[228px] snap-start bg-white text-[#0F0E0D] p-2 border border-black/[0.08] shadow-[0_2px_8px_rgba(0,0,0,0.05)] hover:shadow-[0_6px_18px_rgba(0,0,0,0.10)] hover:-translate-y-0.5 active:scale-[0.98] transition-[transform,box-shadow] duration-200 flex flex-col"
              style={{ borderRadius: "var(--brand-radius, 1.25rem)" }}
            >
              <div
                className="aspect-[4/3] w-full bg-black/5 overflow-hidden outline outline-1 outline-black/10 relative"
                style={{
                  borderRadius: "calc(var(--brand-radius, 1.25rem) * 0.72)",
                }}
              >
                {cat.image ? (
                  <img
                    src={cat.image}
                    alt={cat.name}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center opacity-35">
                    <LayersIcon className="w-8 h-8" strokeWidth={1.5} />
                  </div>
                )}
              </div>

              <div className="px-1.5 pt-3 pb-1 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-semibold truncate">
                    {cat.name}
                  </p>
                  <p className="text-[11px] opacity-55">Explore</p>
                </div>
                <span
                  className="w-7 h-7 rounded-full bg-black/[0.05] flex items-center justify-center shrink-0 transition-colors group-hover:bg-[#0F0E0D] group-hover:text-white"
                  style={{ color: "var(--brand-primary, #bc5633)" }}
                >
                  <ArrowRightIcon className="w-3.5 h-3.5" strokeWidth={1.8} />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

export function ProductShelfSection({
  sectionId,
  scope,
  settings,
  catalog,
  storeSlug,
  colorSchemes,
  isPreview,
  isDesignMode,
}: OS2SectionRenderProps) {
  const resolveHref = useStorefrontHref(storeSlug);
  const { onNavigateInEditor } = useOS2Editor();
  const schemeKey =
    typeof settings.colorScheme === "string"
      ? settings.colorScheme
      : "scheme-1";
  const scheme = colorSchemes?.[schemeKey];

  const heading =
    typeof settings.heading === "string" && settings.heading.trim()
      ? settings.heading
      : "Collection";
  const source = typeof settings.source === "string" ? settings.source : "all";
  const columns =
    typeof settings.columns === "number" ? settings.columns : 4;
  const limit = typeof settings.limit === "number" ? settings.limit : 4;
  const emptyText =
    typeof settings.emptyText === "string" && settings.emptyText.trim()
      ? settings.emptyText
      : "No items match this shelf yet.";

  const products = resolveCollectionSource(source, catalog, {
    limit,
    usePreviewFallback: isPreview || isDesignMode,
  });

  if (products.length === 0 && !isPreview && !isDesignMode) {
    return null;
  }

  return (
    <section
      className="w-full px-3 sm:px-6 py-7 sm:py-11"
      style={{
        backgroundColor: scheme?.background ?? "var(--brand-bg, #ffffff)",
        color: scheme?.text ?? "var(--brand-text, #0f0e0d)",
      }}
    >
      <div
        className="mx-auto space-y-5"
        style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
      >
        <div className="flex items-center justify-between gap-3">
          <OS2EditableText
            value={heading}
            rawValue={heading}
            as="h2"
            scope={scope}
            sectionId={sectionId}
            settingKey="heading"
            className="text-lg sm:text-2xl font-semibold tracking-[-0.03em]"
            style={{ fontFamily: "var(--font-heading, inherit)" }}
          />
          <Link
            href={resolveHref("/categories")}
            onClick={(e) => {
              if (isDesignMode) {
                e.preventDefault();
                onNavigateInEditor?.("/categories");
              }
            }}
            className="text-xs font-medium opacity-70 hover:opacity-100 inline-flex items-center gap-1"
          >
            <span>View all</span>
            <ArrowRightIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
          </Link>
        </div>

        {products.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-black/15 py-10 text-center text-sm opacity-60">
            {emptyText}
          </div>
        ) : (
          <div className={`grid ${resolveColsClass(columns)} gap-2.5 sm:gap-4`}>
            {products.map((product) => (
              <MarketplaceProductCard
                key={product.id}
                product={product}
                storeSlug={storeSlug}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export function RichTextSection({
  sectionId,
  scope,
  settings,
  storeData,
  storeSlug,
  colorSchemes,
  routeEntity,
}: OS2SectionRenderProps) {
  const schemeKey =
    typeof settings.colorScheme === "string"
      ? settings.colorScheme
      : "scheme-1";
  const scheme = colorSchemes?.[schemeKey];
  const centered = settings.alignment !== "left";

  const ctx = {
    storeName: storeData.store_name,
    storeDescription: storeData.description,
    product: routeEntity.kind === "product" ? routeEntity.product : null,
    categoryName:
      routeEntity.kind === "category" ? routeEntity.category.name : null,
  };

  const rawHeading = typeof settings.heading === "string" ? settings.heading : "";
  const rawBody = typeof settings.body === "string" ? settings.body : "";
  const rawCtaLabel = typeof settings.ctaLabel === "string" ? settings.ctaLabel : "";
  const heading = resolveDynamicString(rawHeading, ctx);
  const body = resolveDynamicString(rawBody, ctx);
  const ctaLabel = resolveDynamicString(rawCtaLabel, ctx);
  const ctaHref =
    typeof settings.ctaHref === "string" && settings.ctaHref
      ? settings.ctaHref
      : "/categories";

  return (
    <section
      className="w-full px-3 sm:px-6 py-8 sm:py-14"
      style={{
        backgroundColor: scheme?.background ?? "var(--brand-bg, #ffffff)",
        color: scheme?.text ?? "var(--brand-text, #0f0e0d)",
      }}
    >
      <div
        className={`mx-auto max-w-3xl space-y-3 ${centered ? "text-center" : "text-left"}`}
      >
        {heading ? (
          <OS2EditableText
            value={heading}
            rawValue={rawHeading}
            as="h2"
            scope={scope}
            sectionId={sectionId}
            settingKey="heading"
            className="text-2xl sm:text-4xl font-semibold tracking-[-0.03em]"
            style={{ fontFamily: "var(--font-heading, inherit)" }}
          />
        ) : null}
        {body ? (
          <OS2EditableText
            value={body}
            rawValue={rawBody}
            as="p"
            scope={scope}
            sectionId={sectionId}
            settingKey="body"
            multiline
            className="text-sm sm:text-base opacity-75 leading-relaxed"
          />
        ) : null}
        {ctaLabel ? (
          <div className="pt-2">
            <OS2EditableButton
              label={ctaLabel}
              href={ctaHref}
              scope={scope}
              sectionId={sectionId}
              labelSettingKey="ctaLabel"
              className="inline-flex items-center justify-center gap-2 h-10 px-5 rounded-full text-sm font-semibold text-white active:scale-[0.96] transition-[opacity,transform] duration-150 hover:opacity-90"
              style={{ backgroundColor: "var(--brand-primary, #bc5633)" }}
            />
          </div>
        ) : null}
      </div>
    </section>
  );
}
