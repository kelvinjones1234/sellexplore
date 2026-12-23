"use client";

import React, { useEffect, useRef, useState } from "react";
import { ChevronDownIcon, HeartIcon, PackageOpenIcon } from "@/src/components/icons";
import FloatingLabelSelect from "@/src/components/floating-label-select";
import { categoryFilterOptions } from "@/src/storefront-core/catalog";
import {
  resolveCollectionSource,
  resolveStoreCategories,
} from "@/src/storefront-core/dynamic-sources";
import {
  gridColsClass,
  MobileLayoutStyles,
  paddingYClass,
} from "@/src/storefront-core/layout-utils";
import {
  canvasToLayoutShape,
  OS2CanvasText,
} from "@/src/storefront-core/os2/canvas-primitives";
import { useOS2Editor } from "@/src/storefront-core/os2/editor-context";
import type { OS2SectionRenderProps } from "@/src/templates/os2.types";
import ProductCard, { type ProductCardDisplayOptions } from "./product-card";

export const DESIGN_MODE_FEATURED_PRODUCT_LIMIT = 12;

function CanvasSelect({
  value,
  onChange,
  placeholder,
  options,
}: {
  value: string | number;
  onChange: (value: string | number) => void;
  placeholder: string;
  options: { value: string | number; label: string }[];
}) {
  const [isFocused, setIsFocused] = useState(false);
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const selected = options.find((opt) => opt.value === value);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div ref={wrapperRef} className="relative">
      <div
        className={`relative border rounded-2xl transition-colors ${
          isFocused || open
            ? "border-[var(--color-brand-primary)]"
            : "border-[var(--brand-border-strong,#d1d5db)]"
        }`}
      >
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          className="block w-full h-[3rem] pt-6 pl-4 pr-10 pb-2 bg-[var(--brand-surface,#ffffff)] rounded-2xl text-left text-sm"
        >
          {selected ? (
            <span className="text-[var(--brand-text,#1f2937)]">{selected.label}</span>
          ) : null}
        </button>

        <label
          className={`absolute left-4 transition-[top,font-size,color] duration-200 pointer-events-none ${
            isFocused || selected || open
              ? "text-xs top-1 text-[var(--color-brand-primary)]"
              : "text-sm top-1/2 -translate-y-1/2 text-[var(--brand-text-muted,#6b7280)]"
          }`}
        >
          {placeholder}
        </label>

        <div className="absolute inset-y-0 right-0 flex items-center pr-4 pointer-events-none">
          <ChevronDownIcon
            className={`w-5 h-5 text-[var(--brand-text-muted,#6b7280)] transition-transform ${
              open ? "rotate-180" : ""
            }`}
          />
        </div>

        {open && (
          <ul className="absolute z-20 mt-1 w-full bg-[var(--brand-surface,#ffffff)] border border-[var(--brand-border,#e5e7eb)] rounded-xl shadow-lg max-h-48 overflow-y-auto">
            {options.map((opt) => (
              <li key={String(opt.value)}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`w-full text-left px-4 py-2 text-sm text-[var(--brand-text,#1f2937)] hover:bg-[var(--brand-surface-hover,#f1f5f9)] ${
                    value === opt.value
                      ? "bg-[var(--brand-surface-subtle,#f8fafc)] font-medium"
                      : ""
                  }`}
                >
                  {opt.label}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function FeaturedProductsSection({
  sectionId,
  settings,
  canvas,
  catalog,
  storeSlug,
  isPreview,
  isDesignMode,
}: OS2SectionRenderProps) {
  const editor = useOS2Editor();
  const [selectedCategory, setSelectedCategory] = useState<string | number>("all");

  const isSampleForced = isDesignMode && editor.previewDataMode === "sample";
  const effectiveCatalog = isSampleForced ? null : catalog;
  const useSampleFallback = isDesignMode
    ? isSampleForced || (catalog?.products?.length ?? 0) === 0
    : Boolean(isPreview);
  const hasLiveProducts =
    !isSampleForced && (catalog?.products?.length ?? 0) > 0;

  const collectionSource =
    typeof settings.collectionSource === "string" && settings.collectionSource
      ? settings.collectionSource
      : "featured";
  const maxLimit =
    typeof settings.limit === "number" && settings.limit > 0
      ? settings.limit
      : undefined;
  const resolvedProducts = resolveCollectionSource(collectionSource, effectiveCatalog, {
    limit: maxLimit ?? (hasLiveProducts ? undefined : 5),
    usePreviewFallback: useSampleFallback,
  });
  const resolvedHotDeals = resolveCollectionSource("hot-deals", effectiveCatalog, {
    usePreviewFallback: useSampleFallback,
  });
  const resolvedCategoryOptions = categoryFilterOptions(
    resolveStoreCategories(effectiveCatalog, useSampleFallback),
  );

  const columns = Number(settings.columns ?? 5);
  const paddingY =
    typeof settings.paddingY === "string" ? settings.paddingY : "normal";
  const showFeaturedGrid = settings.showFeaturedGrid !== false;
  const showCategoryFilter = settings.showCategoryFilter !== false;
  const showHotDeals = settings.showHotDeals !== false;
  const bgColor =
    typeof settings.backgroundColor === "string" && settings.backgroundColor
      ? settings.backgroundColor
      : "var(--brand-bg, #ffffff)";
  const filterPlaceholder =
    typeof settings.filterPlaceholder === "string" && settings.filterPlaceholder.trim()
      ? settings.filterPlaceholder.trim()
      : "Filter by category";
  const emptyTitle =
    typeof settings.emptyTitle === "string" && settings.emptyTitle.trim()
      ? settings.emptyTitle.trim()
      : "New products coming soon";
  const emptyBody =
    typeof settings.emptyBody === "string" && settings.emptyBody.trim()
      ? settings.emptyBody.trim()
      : "Check back shortly — this store is stocking its catalog.";
  const emptyFilterResetLabel =
    typeof settings.emptyFilterResetLabel === "string" && settings.emptyFilterResetLabel.trim()
      ? settings.emptyFilterResetLabel.trim()
      : "Show all";
  const hotDealsEmptyText =
    typeof settings.hotDealsEmptyText === "string" && settings.hotDealsEmptyText.trim()
      ? settings.hotDealsEmptyText.trim()
      : "No hot deals available right now.";
  const cardOptions: ProductCardDisplayOptions = {
    showDiscountBadge: settings.showDiscountBadge !== false,
    showCategoryLabel: settings.showCategoryLabel !== false,
    showQuickAdd: settings.showQuickAdd !== false,
    addLabel: typeof settings.addLabel === "string" ? settings.addLabel : undefined,
    selectLabel: typeof settings.selectLabel === "string" ? settings.selectLabel : undefined,
    soldOutLabel: typeof settings.soldOutLabel === "string" ? settings.soldOutLabel : undefined,
    imageAspect:
      settings.cardImageAspect === "square" || settings.cardImageAspect === "portrait"
        ? settings.cardImageAspect
        : "default",
  };

  const filteredProducts = resolvedProducts.filter((product) => {
    if (selectedCategory === "all") return true;
    return product.category === selectedCategory;
  });

  const isFeaturedCapped =
    Boolean(isDesignMode) &&
    filteredProducts.length > DESIGN_MODE_FEATURED_PRODUCT_LIMIT;
  const visibleFeaturedProducts = isFeaturedCapped
    ? filteredProducts.slice(0, DESIGN_MODE_FEATURED_PRODUCT_LIMIT)
    : filteredProducts;

  const isHotDealsCapped =
    Boolean(isDesignMode) &&
    resolvedHotDeals.length > DESIGN_MODE_FEATURED_PRODUCT_LIMIT;
  const visibleHotDeals = isHotDealsCapped
    ? resolvedHotDeals.slice(0, DESIGN_MODE_FEATURED_PRODUCT_LIMIT)
    : resolvedHotDeals;

  const titleNodeId = `${sectionId}-title`;
  const hotDealsTitleNodeId = `${sectionId}-hot-deals-title`;
  const layout = canvasToLayoutShape(canvas);

  if (showFeaturedGrid && resolvedProducts.length === 0) {
    return (
      <div
        className={`w-full max-w-[var(--os2-container-max,1200px)] mx-auto px-4 ${paddingYClass(paddingY)}`}
        style={{
          fontFamily: "var(--font-body, inherit)",
          backgroundColor: bgColor,
        }}
      >
        <div className="text-center py-12 px-4 bg-[var(--brand-surface-subtle,#f8fbfd)] rounded-lg border border-[var(--brand-border,#e5e7eb)] space-y-1.5">
          <div className="text-[var(--brand-text-muted,#9ca3af)] mb-3 flex justify-center">
            <HeartIcon className="w-12 h-12 opacity-50" />
          </div>
          <p className="text-[var(--brand-text,#1f2937)] text-base font-semibold">
            {emptyTitle}
          </p>
          <p className="text-[var(--brand-text-secondary,#4b5563)] text-xs @sm:text-sm max-w-sm mx-auto">
            {emptyBody}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div style={{ backgroundColor: bgColor }}>
      {showFeaturedGrid && (
        <div
          className={`w-full max-w-[var(--os2-container-max,1200px)] mx-auto px-4 ${paddingYClass(paddingY)} relative`}
          style={{ fontFamily: "var(--font-body, inherit)" }}
        >
          <div className="flex flex-col @sm:flex-row justify-between items-start @sm:items-center gap-4 mb-6">
            <OS2CanvasText
              id={titleNodeId}
              canvas={canvas}
              as="h2"
              defaultText="Featured Items"
              display="inline-block"
              className="text-sm @md:text-lg font-semibold text-[var(--color-brand-primary,#f97316)] block"
              style={{ fontFamily: "var(--font-heading, inherit)" }}
              defaults={{ fontWeight: "600" }}
              resizable={true}
              minWidth={120}
              maxWidth={400}
            />

            {showCategoryFilter && (
              <div className="w-full @sm:w-[12rem] @md:w-[20rem]">
                {isDesignMode ? (
                  <CanvasSelect
                    value={selectedCategory}
                    onChange={(value) => setSelectedCategory(value)}
                    placeholder={filterPlaceholder}
                    options={resolvedCategoryOptions}
                  />
                ) : (
                  <FloatingLabelSelect
                    name="categoryFilter"
                    value={selectedCategory}
                    onChange={(value) => setSelectedCategory(value)}
                    placeholder={filterPlaceholder}
                    options={resolvedCategoryOptions}
                  />
                )}
              </div>
            )}
          </div>

          {filteredProducts.length === 0 ? (
            <div className="py-10 px-4 text-center rounded-lg border border-dashed border-[var(--brand-border-strong,#d1d5db)] bg-[var(--brand-surface-subtle,#f8fbfd)] space-y-3">
              <p className="text-sm font-medium text-[var(--brand-text-secondary,#4b5563)]">
                No products in &ldquo;{String(selectedCategory)}&rdquo; yet.
              </p>
              <button
                type="button"
                onClick={() => setSelectedCategory("all")}
                className="min-h-[44px] px-5 rounded-full text-xs font-semibold inline-flex items-center justify-center cursor-pointer"
                style={{
                  backgroundColor: "var(--co-brand, var(--color-brand-primary))",
                  color: "var(--co-brand-fg, var(--color-on-brand, #ffffff))",
                }}
              >
                {emptyFilterResetLabel}
              </button>
            </div>
          ) : (
            <>
              <div className={`grid ${gridColsClass(columns)} gap-3 @sm:gap-6`}>
                {visibleFeaturedProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    storeSlug={storeSlug}
                    isDesignMode={isDesignMode}
                    cardOptions={cardOptions}
                  />
                ))}
              </div>
              {isFeaturedCapped && (
                <div
                  data-builder-ui="true"
                  role="note"
                  className="mt-4 flex items-center justify-center"
                >
                  <span className="inline-flex items-center px-3 py-1 rounded-full bg-[var(--dash-surface-subtle,#f8f9fa)] border border-[var(--dash-border,#e5e7eb)] text-[11px] font-medium tracking-[-0.01em] tabular-nums text-[var(--dash-ink-tertiary,#6e6a68)]">
                    Editor preview: showing {visibleFeaturedProducts.length} of{" "}
                    {filteredProducts.length} products (all{" "}
                    {filteredProducts.length} appear on your live store)
                  </span>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {showHotDeals && resolvedHotDeals.length > 0 ? (
        <section
          className={`w-full max-w-[var(--os2-container-max,1200px)] mx-auto px-4 ${paddingYClass(paddingY)} relative`}
          style={{ fontFamily: "var(--font-body, inherit)" }}
        >
          <OS2CanvasText
            id={hotDealsTitleNodeId}
            canvas={canvas}
            as="h2"
            defaultText="Hot Deals"
            display="inline-block"
            wrapperClassName="mb-6"
            className="text-sm @md:text-lg font-semibold text-[var(--color-brand-primary,#f97316)] block"
            style={{ fontFamily: "var(--font-heading, inherit)" }}
            defaults={{ fontWeight: "600" }}
            resizable={true}
            minWidth={120}
            maxWidth={400}
          />
          <div className={`grid ${gridColsClass(columns)} gap-4 @sm:gap-6`}>
            {visibleHotDeals.map((product) => (
              <ProductCard
                key={`deal-${product.id}`}
                product={product}
                storeSlug={storeSlug}
                isDesignMode={isDesignMode}
                cardOptions={cardOptions}
              />
            ))}
          </div>
          {isHotDealsCapped && (
            <div
              data-builder-ui="true"
              role="note"
              className="mt-4 flex items-center justify-center"
            >
              <span className="inline-flex items-center px-3 py-1 rounded-full bg-[var(--dash-surface-subtle,#f8f9fa)] border border-[var(--dash-border,#e5e7eb)] text-[11px] font-medium tracking-[-0.01em] tabular-nums text-[var(--dash-ink-tertiary,#6e6a68)]">
                Editor preview: showing {visibleHotDeals.length} of{" "}
                {resolvedHotDeals.length} hot deals (all{" "}
                {resolvedHotDeals.length} appear on your live store)
              </span>
            </div>
          )}
        </section>
      ) : !isDesignMode && showHotDeals && resolvedHotDeals.length === 0 ? null : showHotDeals && resolvedHotDeals.length === 0 ? (
        <section
          className="w-full max-w-[var(--os2-container-max,1200px)] mx-auto px-4 pb-8"
          style={{ fontFamily: "var(--font-body, inherit)" }}
        >
          <div className="flex flex-col items-center justify-center py-8 bg-[var(--brand-surface-subtle,#f8fbfd)] rounded-lg border border-[var(--brand-border,#e5e7eb)]">
            <PackageOpenIcon className="w-10 h-10 text-[var(--brand-text-muted,#9ca3af)] mb-2" />
            <p className="text-[var(--brand-text-secondary,#4b5563)] text-xs font-medium">
              {hotDealsEmptyText}
            </p>
          </div>
        </section>
      ) : null}

      {!isDesignMode && (
        <MobileLayoutStyles
          layout={layout}
          ids={[titleNodeId, hotDealsTitleNodeId]}
        />
      )}
    </div>
  );
}
