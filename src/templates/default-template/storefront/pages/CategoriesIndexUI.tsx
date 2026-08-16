// src/templates/default-template/storefront/pages/CategoriesIndexUI.tsx
//
// Public renderer for the Categories page. Mirrors the structure of the
// builder's CategoryPageCanvas (hero banner, sticky filter bar, product grid,
// empty state) but reads every text/theme customization from the saved
// StorePage layout and renders the store's real catalog, so the storefront
// looks exactly like the canvas.

"use client";

import React, { useMemo, useState } from "react";
import { PackageOpenIcon, SearchIcon, XIcon } from "@/src/components/icons";
import {
  buildCatalogFromStore,
  categoryFilterOptions,
  mapCategory,
  mapProduct,
  UIProduct,
} from "../../shared/catalog";
import ProductCardUI from "../sections/ProductCardUI";
import FloatingLabelSelect from "@/src/components/FloatingLabelSelect";
import FloatingLabelInput from "@/src/components/FloatingLabelInput";
import {
  resolveSpatialStyles,
  resolveTextStyles,
  MobileLayoutStyles,
} from "../../shared/layoutUtils";
import { useScaledTextStyle } from "../../shared/useScaledTextStyle";

interface CategoriesIndexUIProps {
  storeData?: any;
  customLayout?: any;
  storeSlug?: string;
}

const OVERLAY_PRESETS: Record<string, React.ReactNode> = {
  "frosted-glass": (
    <>
      <div className="absolute inset-0 bg-black/20 backdrop-blur-[8px] z-10 pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/10 z-10 pointer-events-none" />
    </>
  ),
  "classic-noir": (
    <>
      <div className="absolute inset-0 bg-black/40 z-10 pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent z-10 pointer-events-none" />
    </>
  ),
  "warm-cinematic": (
    <>
      <div className="absolute inset-0 bg-amber-950/30 mix-blend-multiply z-10 pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent z-10 pointer-events-none" />
    </>
  ),
  "accent-glow": (
    <>
      <div className="absolute inset-0 bg-black/40 z-10 pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-t from-orange-500 to-orange-600 opacity-20 mix-blend-overlay z-10 pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/20 z-10 pointer-events-none" />
    </>
  ),
  subtle: (
    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent z-10 pointer-events-none" />
  ),
};

const DEFAULT_BANNER_IMAGE =
  "https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&q=80&w=1600";

export default function CategoriesIndexUI({
  storeData,
  customLayout,
  storeSlug = storeData?.slug || "store",
}: CategoriesIndexUIProps) {
  const layout = customLayout || {};
  const content = layout.content || {};
  const sectionProps = layout.sectionProps || {};
  const sectionId = "categories-page-1";

  const { ref: titleRef, style: titleStyle } = useScaledTextStyle(
    layout,
    `${sectionId}-title`,
    {
      fontFamily: "var(--font-heading, inherit)",
      ...resolveTextStyles(layout, `${sectionId}-title`),
      ...resolveSpatialStyles(layout, `${sectionId}-title`),
    },
  );
  const { ref: subtitleRef, style: subtitleStyle } = useScaledTextStyle(
    layout,
    `${sectionId}-subtitle`,
    {
      fontFamily: "var(--font-body, inherit)",
      ...resolveTextStyles(layout, `${sectionId}-subtitle`),
      ...resolveSpatialStyles(layout, `${sectionId}-subtitle`),
    },
  );

  const heroProps = sectionProps[sectionId] || {};
  const heroImages =
    heroProps.backgroundImages ||
    (heroProps.backgroundImage ? [heroProps.backgroundImage] : null);
  const activeHeroImage = (heroImages && heroImages[0]) || DEFAULT_BANNER_IMAGE;
  const activeOverlay =
    (heroProps.overlayStyle as keyof typeof OVERLAY_PRESETS) || "frosted-glass";

  const globalTemplate = (storeData?.configuration?.globalTemplate as any) || {};
  const primaryColor = globalTemplate.primaryColor || "#f97316";
  const accent = primaryColor;

  // Build the catalog client-side from the already-fetched store row so this
  // page always reflects the same live data as the home page.
  const catalog = useMemo(() => buildCatalogFromStore(storeData), [storeData]);

  const products: UIProduct[] = useMemo(
    () => (catalog?.products ?? []).map(mapProduct),
    [catalog],
  );
  const categories = useMemo(
    () => (catalog?.categories ?? []).map(mapCategory),
    [catalog],
  );

  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | number>(
    () => (categories.length > 0 ? categories[0].name : "all"),
  );

  const normalizedQuery = query.trim().toLowerCase();

  const filterOptions = [
    { value: "all", label: "All Categories" },
    ...categories.map((c) => ({
      value: c.name,
      label: c.name,
    })),
  ];

  // Filter products: by the selected category, then by a free-text match
  // against the category name or the product name.
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchesCategory =
        selectedCategory === "all" || p.category === selectedCategory;
      if (!matchesCategory) return false;
      if (!normalizedQuery) return true;
      const haystack =
        `${p.name} ${p.category ?? ""} ${p.categoryId}`.toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [products, selectedCategory, normalizedQuery]);

  const selectedCategoryName =
    selectedCategory === "all"
      ? "All Products"
      : categories.find((c) => c.name === selectedCategory)?.name ?? "Products";

  const title = content["categories-page-1-title"] || "Browse Categories";

  return (
    <div className="@container w-full h-full min-h-screen bg-[var(--color-bg-primary)] pb-24 text-[var(--color-text-primary)]">
      {/* Header / Hero Banner (matches CategoryPageCanvas) */}
      <div className="relative w-full min-h-[240px] @md:min-h-[320px] lg:min-h-[35vh] overflow-hidden bg-[var(--color-bg-secondary)]">
        {activeHeroImage && (
          <div className="absolute inset-0">
            <img
              src={activeHeroImage}
              alt="Categories banner"
              className="w-full h-full object-cover pointer-events-none"
            />
            {OVERLAY_PRESETS[activeOverlay] ?? OVERLAY_PRESETS["frosted-glass"]}
          </div>
        )}

        <div className="relative z-20 max-w-[1200px] w-full mx-auto px-4 @sm:px-6 py-10 @md:py-14 flex flex-col items-start justify-center h-full">
          <nav
            aria-label="Breadcrumb"
            className="text-xs mb-4 flex items-center gap-1.5 text-white/70 uppercase tracking-wider font-semibold"
          >
            <span className="hover:text-white transition-colors">Home</span>
            <span aria-hidden className="text-white/40">/</span>
            <span className="text-white">Categories</span>
          </nav>

          <h1
            data-layout-node={`${sectionId}-title`}
            ref={titleRef}
            className="text-3xl @sm:text-4xl @md:text-5xl font-extrabold text-white tracking-tight drop-shadow-sm mb-3 block"
            style={titleStyle}
          >
            {title}
          </h1>

          <p
            data-layout-node={`${sectionId}-subtitle`}
            ref={subtitleRef}
            className="max-w-2xl text-sm @sm:text-base @md:text-lg text-white/90 drop-shadow-sm leading-relaxed block"
            style={subtitleStyle}
          >
            {content[`${sectionId}-subtitle`] ||
              "Explore every category and find exactly what you're looking for."}
          </p>
        </div>
      </div>

      {/* Sticky Filter Bar */}
      <div className="sticky top-0 z-30 border-b border-[var(--color-border-default)] bg-[var(--color-bg-primary)]/90 backdrop-blur-lg shadow-sm">
        <div className="max-w-[1200px] mx-auto px-4 @sm:px-6 py-3.5 flex flex-col gap-3 @md:flex-row @md:items-center @md:gap-5">
          <div className="relative flex-1 min-w-0">
            <FloatingLabelInput
              type="text"
              name="productSearch"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search products…"
              aria-label="Search products"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full hover:bg-[var(--color-bg-secondary)] text-[var(--color-text-muted)] transition-colors"
              >
                <XIcon className="w-3.5 h-3.5" strokeWidth={2.5} />
              </button>
            ) : (
              <SearchIcon
                className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-text-muted)]"
                strokeWidth={2}
              />
            )}
          </div>

          {/* Category dropdown */}
          <div className="w-full @md:w-[16rem] flex-none">
            <FloatingLabelSelect
              name="categoryFilter"
              value={selectedCategory}
              onChange={(value) => setSelectedCategory(value)}
              placeholder="Filter by category"
              options={filterOptions}
            />
          </div>
        </div>
      </div>

      <div className="max-w-[1200px] mx-auto px-4 @sm:px-6 py-8 @md:py-10">
        {/* Filtered product grid */}
        <div>
          <div className="flex flex-col @sm:flex-row @sm:items-end justify-between mb-6 gap-2">
            <h2
              className="text-xl @md:text-2xl font-bold text-[var(--color-text-primary)] tracking-tight"
              style={{
                fontFamily: "var(--font-heading, inherit)",
                ...resolveTextStyles(layout, `${sectionId}-heading`),
              }}
            >
              {selectedCategoryName}
            </h2>
            <span
              className="text-sm font-medium text-[var(--color-text-secondary)]"
              style={{
                fontFamily: "var(--font-body, inherit)",
                ...resolveTextStyles(layout, `${sectionId}-results`),
              }}
            >
              Showing {filteredProducts.length} {filteredProducts.length === 1 ? "result" : "results"}
            </span>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 bg-[var(--color-bg-surface)] rounded-2xl border border-[var(--color-border-default)] shadow-sm">
              <div className="p-4 bg-[var(--color-bg-primary)] rounded-full shadow-sm mb-4">
                <PackageOpenIcon className="w-10 h-10 text-[var(--color-text-muted)]" />
              </div>
              <p
                className="text-[var(--color-text-secondary)] text-base font-medium block"
                style={{
                  fontFamily: "var(--font-body, inherit)",
                  ...resolveTextStyles(layout, `${sectionId}-empty`),
                }}
              >
                {content["categories-page-1-empty"] ||
                  "No products match your filter."}
              </p>
              {(query || selectedCategory !== "all") && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setSelectedCategory("all");
                  }}
                  className="mt-5 px-5 py-2 text-sm font-semibold text-[var(--color-bg-primary)] bg-[var(--color-brand-primary)] rounded-full hover:opacity-90 transition-opacity shadow-sm"
                >
                  Clear all filters
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 @sm:grid-cols-3 @md:grid-cols-4 @lg:grid-cols-5 gap-4 @sm:gap-6">
              {filteredProducts.map((product) => (
                <ProductCardUI
                  key={product.id}
                  product={product}
                  storeSlug={storeSlug}
                  accentColor={accent}
                />
              ))}
            </div>
          )}
        </div>
      </div>
      <MobileLayoutStyles
        layout={layout}
        ids={[`${sectionId}-title`, `${sectionId}-subtitle`, `${sectionId}-empty`]}
      />
    </div>
  );
}
