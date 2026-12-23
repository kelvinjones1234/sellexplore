"use client";

import React, { useRef } from "react";
import Link from "next/link";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  LayersIcon,
} from "@/src/components/icons";
import { RegistryIcon } from "@/src/builder/registry-icon";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import {
  resolveCollectionSource,
  resolveStoreCategories,
} from "@/src/storefront-core/dynamic-sources";
import {
  gridColsClass,
  MobileLayoutStyles,
  paddingYClass,
  resolveTextStyles,
} from "@/src/storefront-core/layout-utils";
import {
  extractOverlayProps,
  renderOverlay,
} from "@/src/storefront-core/overlay-presets";
import {
  canvasToLayoutShape,
  OS2CanvasText,
} from "@/src/storefront-core/os2/canvas-primitives";
import { useOS2Editor } from "@/src/storefront-core/os2/editor-context";
import type { OS2SectionRenderProps } from "@/src/templates/os2.types";
import ProductCard from "./product-card";

export function CategoriesRailSection({
  sectionId,
  settings,
  canvas,
  catalog,
  storeSlug,
  isPreview,
  isDesignMode,
}: OS2SectionRenderProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const resolveStoreHref = useStorefrontHref(storeSlug);
  const editor = useOS2Editor();

  const isSampleForced = isDesignMode && editor.previewDataMode === "sample";
  const effectiveCatalog = isSampleForced ? null : catalog;
  const useSampleFallback = isDesignMode ? true : Boolean(isPreview);

  const maxCategories =
    typeof settings.maxCategories === "number" && settings.maxCategories > 0
      ? settings.maxCategories
      : 12;
  const recentLimit =
    typeof settings.recentLimit === "number" && settings.recentLimit > 0
      ? settings.recentLimit
      : 5;
  const resolvedCategories = resolveStoreCategories(
    effectiveCatalog,
    useSampleFallback,
  ).slice(0, maxCategories);
  const resolvedRecent = resolveCollectionSource("recent", effectiveCatalog, {
    limit: recentLimit,
    usePreviewFallback: useSampleFallback,
  });

  const columns = Number(settings.columns ?? 5);
  const paddingY =
    typeof settings.paddingY === "string" ? settings.paddingY : "normal";
  const showCategoriesRail = settings.showCategoriesRail !== false;
  const showScrollArrows = settings.showScrollArrows !== false;
  const showRecentlyAdded = settings.showRecentlyAdded !== false;
  const cardLinkLabel =
    typeof settings.cardLinkLabel === "string" && settings.cardLinkLabel.trim()
      ? settings.cardLinkLabel.trim()
      : "Explore";
  const cardLinkIcon =
    typeof settings.cardLinkIcon === "string" && settings.cardLinkIcon
      ? settings.cardLinkIcon
      : "arrow-right";
  const cardImageHeightClass =
    settings.cardImageAspect === "square"
      ? "aspect-square"
      : settings.cardImageAspect === "wide"
        ? "aspect-[16/10]"
        : "h-32 @sm:h-40";
  const catOverlay = extractOverlayProps(settings, {
    defaultStyle: "none",
    defaultOpacity: 40,
    defaultHoverEffect: "reveal",
  });
  const bgColor =
    typeof settings.backgroundColor === "string" && settings.backgroundColor
      ? settings.backgroundColor
      : "var(--brand-bg, #ffffff)";

  if (!showCategoriesRail && (!showRecentlyAdded || !resolvedRecent.length)) {
    return null;
  }
  if (showCategoriesRail && !resolvedCategories.length && (!showRecentlyAdded || !resolvedRecent.length)) {
    return null;
  }

  const handleScroll = (direction: "left" | "right") => {
    if (!scrollContainerRef.current) return;
    const container = scrollContainerRef.current;
    const scrollAmount = container.clientWidth * 0.75;
    container.scrollBy({
      left: direction === "left" ? -scrollAmount : scrollAmount,
      behavior: "smooth",
    });
  };

  const titleId = `${sectionId}-title`;
  const recentTitleId = `${sectionId}-recent-title`;
  const itemsNodeId = `${sectionId}-items`;
  const layout = canvasToLayoutShape(canvas);

  return (
    <div style={{ backgroundColor: bgColor }}>
      {showCategoriesRail && resolvedCategories.length > 0 && (
      <section
        className={`w-full max-w-[var(--os2-container-max,1200px)] mx-auto ${paddingYClass(paddingY)}`}
        style={{
          fontFamily: "var(--font-body, inherit)",
          backgroundColor: bgColor,
        }}
      >
        <div className="flex items-center justify-between mb-8 px-4 @sm:px-6">
          <OS2CanvasText
            id={titleId}
            canvas={canvas}
            as="h2"
            defaultText="Browse Categories"
            display="inline-block"
            className="text-sm @md:text-lg font-semibold text-[var(--color-brand-primary,#f97316)] flex items-center gap-2 block"
            style={{ fontFamily: "var(--font-heading, inherit)" }}
            defaults={{ fontWeight: "600" }}
            resizable={true}
            minWidth={140}
            maxWidth={400}
          />

          {showScrollArrows && (
            <div className="flex gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleScroll("left")}
                className="w-11 h-11 @md:w-10 @md:h-10 flex items-center justify-center rounded-full bg-[var(--brand-surface,#f8fbfd)] border border-[var(--brand-border,#e5e7eb)] hover:border-[var(--color-brand-primary,#f97316)] text-[var(--brand-text,#1f2937)] hover:text-[var(--color-brand-primary,#f97316)] active:scale-95 transition-[border-color,color,transform] duration-150 shadow-sm cursor-pointer"
                aria-label="Scroll left"
                style={{ fontFamily: "var(--font-body, inherit)" }}
              >
                <ChevronLeftIcon className="w-4 h-4 @md:w-5 @md:h-5" />
              </button>
              <button
                type="button"
                onClick={() => handleScroll("right")}
                className="w-11 h-11 @md:w-10 @md:h-10 flex items-center justify-center rounded-full bg-[var(--brand-surface,#f8fbfd)] border border-[var(--brand-border,#e5e7eb)] hover:border-[var(--color-brand-primary,#f97316)] text-[var(--brand-text,#1f2937)] hover:text-[var(--color-brand-primary,#f97316)] active:scale-95 transition-[border-color,color,transform] duration-150 shadow-sm cursor-pointer"
                aria-label="Scroll right"
                style={{ fontFamily: "var(--font-body, inherit)" }}
              >
                <ChevronRightIcon className="w-4 h-4 @md:w-5 @md:h-5" />
              </button>
            </div>
          )}
        </div>

        <div className="w-full">
          <div
            ref={scrollContainerRef}
            className="flex overflow-x-auto gap-4 @sm:gap-6 px-4 @sm:px-6 pb-8 pt-2 scrollbar-hide snap-x snap-mandatory scroll-pl-4 @sm:scroll-pl-6 w-full"
          >
            {resolvedCategories.map((cat) => {
              const cardInner = (
                <>
                  <div className={`${cardImageHeightClass} relative bg-[var(--brand-surface-subtle,#f8fbfd)]`}>
                    <div className="absolute inset-0 bg-[var(--color-brand-primary,#f97316)] opacity-10" />
                    {cat.image ? (
                      <img
                        src={cat.image}
                        alt={cat.name}
                        loading="lazy"
                        decoding="async"
                        className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                      />
                    ) : (
                      <div className="absolute inset-0 w-full h-full flex items-center justify-center text-[var(--color-brand-primary,#f97316)] opacity-40">
                        <LayersIcon className="w-12 h-12" />
                      </div>
                    )}
                    {catOverlay.style !== "none"
                      ? renderOverlay(catOverlay, {
                          brandColor: "var(--color-brand-primary, #BC5633)",
                        })
                      : null}
                  </div>

                  <div className="p-4 @sm:p-5 flex flex-col flex-1 justify-between">
                    <div>
                      <h3
                        data-layout-node={itemsNodeId}
                        className="font-medium text-[var(--brand-text,#1f2937)] text-sm @sm:text-base line-clamp-1 mb-1"
                        style={{
                          fontFamily: "var(--font-heading, inherit)",
                          ...resolveTextStyles(layout, itemsNodeId, undefined, {
                            fontWeight: "600",
                          }),
                        }}
                      >
                        {cat.name}
                      </h3>
                    </div>

                    <div className="flex items-center justify-between mt-4 pt-4 border-t border-[var(--brand-border,#e5e7eb)]">
                      <span
                        className="text-xs font-semibold text-[var(--brand-text-muted,#9ca3af)] group-hover:text-[var(--color-brand-primary,#f97316)] transition-colors"
                        style={{ fontFamily: "var(--font-body, inherit)" }}
                      >
                        {cardLinkLabel}
                      </span>
                      {cardLinkIcon !== "none" && (
                        <div className="w-6 h-6 rounded-full bg-[var(--brand-surface-subtle,#f1f5f9)] flex items-center justify-center text-[var(--color-brand-primary,#f97316)] group-hover:bg-[var(--co-brand,var(--color-brand-primary,#f97316))] group-hover:text-[var(--co-brand-fg,var(--brand-on-primary,#ffffff))] transition-[background-color,color] duration-300">
                          <RegistryIcon name={cardLinkIcon} fallback="arrow-right" className="w-3 h-3" />
                        </div>
                      )}
                    </div>
                  </div>
                </>
              );

              if (isDesignMode) {
                return (
                  <div
                    key={cat.id}
                    className="group cursor-default relative shrink-0 min-w-[200px] @sm:min-w-[240px] snap-start bg-[var(--brand-surface,#f8fbfd)] rounded-[var(--radius-storefront,24px)] border border-[var(--brand-border,#e5e7eb)] overflow-hidden shadow-sm hover:shadow-xl transition-[transform,box-shadow] duration-300 hover:-translate-y-2 flex flex-col"
                  >
                    {cardInner}
                  </div>
                );
              }

              return (
                <Link
                  key={cat.id}
                  href={resolveStoreHref(`/categories/${cat.slug}`)}
                  className="group cursor-pointer relative shrink-0 min-w-[200px] @sm:min-w-[240px] snap-start bg-[var(--brand-surface,#f8fbfd)] rounded-[var(--radius-storefront,24px)] border border-[var(--brand-border,#e5e7eb)] overflow-hidden shadow-sm hover:shadow-xl transition-[transform,box-shadow] duration-300 hover:-translate-y-2 flex flex-col"
                >
                  {cardInner}
                </Link>
              );
            })}
          </div>
        </div>
      </section>
      )}

      {showRecentlyAdded && resolvedRecent.length > 0 && (
        <section
          className="w-full max-w-[var(--os2-container-max,1200px)] mx-auto px-0 pb-10"
          style={{ fontFamily: "var(--font-body, inherit)" }}
        >
          <div className="mb-6 px-4 @sm:px-6">
            <OS2CanvasText
              id={recentTitleId}
              canvas={canvas}
              as="h2"
              defaultText="Recently Added"
              display="inline-block"
              className="text-sm @md:text-lg font-semibold text-[var(--color-brand-primary,#f97316)] block"
              style={{ fontFamily: "var(--font-heading, inherit)" }}
              defaults={{ fontWeight: "600" }}
              resizable={true}
              minWidth={150}
              maxWidth={400}
            />
          </div>
          <div
            className={`grid ${gridColsClass(columns)} gap-4 @sm:gap-6 px-4 @sm:px-6`}
          >
            {resolvedRecent.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                storeSlug={storeSlug}
                isDesignMode={isDesignMode}
              />
            ))}
          </div>
        </section>
      )}

      {!isDesignMode && (
        <MobileLayoutStyles
          layout={layout}
          ids={[titleId, recentTitleId, itemsNodeId]}
        />
      )}
    </div>
  );
}
