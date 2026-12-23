"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CopyIcon,
  MessageCircleIcon,
  MinusIcon,
  PackageOpenIcon,
  PlusIcon,
  SearchIcon,
  ShoppingCartIcon,
  XIcon,
} from "@/src/components/icons";
import FloatingLabelInput from "@/src/components/floating-label-input";
import FloatingLabelSelect from "@/src/components/floating-label-select";
import { useOptionalStorefrontCheckout } from "@/src/components/checkout/StorefrontCheckoutProvider";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import {
  buildCartItemFromProduct,
  type CheckoutProductInput,
} from "@/src/lib/checkout/cart-engine";
import { getProductUrl } from "@/src/lib/site";
import { buildProductWhatsAppShareUrl } from "@/src/lib/whatsapp";
import { formatNaira } from "@/src/storefront-core/product";
import { mapProduct, type UIProduct } from "@/src/storefront-core/catalog";
import {
  catalogProductToDetailProduct,
  resolveCollectionSource,
  resolveStoreCategories,
} from "@/src/storefront-core/dynamic-sources";
import {
  gridColsClass,
  MobileLayoutStyles,
  normalizeBackgroundAnimation,
  paddingYClass,
} from "@/src/storefront-core/layout-utils";
import {
  extractOverlayProps,
  renderOverlay,
} from "@/src/storefront-core/overlay-presets";
import {
  canvasToLayoutShape,
  OS2CanvasButton,
  OS2CanvasText,
} from "@/src/storefront-core/os2/canvas-primitives";
import {
  OS2ImageEditBadge,
  useOS2ImageEditTrigger,
} from "@/src/storefront-core/os2/editable-image";
import { useOS2Editor } from "@/src/storefront-core/os2/editor-context";
import type { Product } from "@/src/storefront-core/product";
import type { OS2SectionRenderProps } from "@/src/templates/os2.types";
import {
  DEFAULT_CATEGORY,
  DEFAULT_CATEGORY_PRODUCTS,
} from "../shared/category-detail-defaults";
import ProductCard, { type ProductCardDisplayOptions } from "./product-card";

const DEFAULT_BANNER_IMAGE =
  "https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&q=80&w=1600";

const BANNER_ALIGN_MAP = {
  left: {
    mobile: "items-start text-left",
    desktop: "@md:items-start @md:text-left",
  },
  center: {
    mobile: "items-center text-center",
    desktop: "@md:items-center @md:text-center",
  },
  right: {
    mobile: "items-end text-right",
    desktop: "@md:items-end @md:text-right",
  },
} as const;

export function CategoriesPageSection({
  sectionId,
  scope,
  settings,
  canvas,
  catalog,
  storeSlug,
  isPreview,
  isDesignMode,
}: OS2SectionRenderProps) {
  const editor = useOS2Editor();
  const { invScale, isActiveImageTarget, openImageEditor } =
    useOS2ImageEditTrigger({
      scope,
      sectionId,
      settingKey: "backgroundImages",
      label: "Categories Banner",
      mode: "multi",
      maxImages: 3,
      allowAnimation: true,
      fallbackUrl: DEFAULT_BANNER_IMAGE,
    });
  const resolveStoreHref = useStorefrontHref(storeSlug);
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | number>("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [heroIndex, setHeroIndex] = useState(0);

  useEffect(() => {
    if (isDesignMode || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const initialQ = params.get("q");
    if (!initialQ) return;
    const rafId = window.requestAnimationFrame(() => setQuery(initialQ));
    return () => window.cancelAnimationFrame(rafId);
  }, [isDesignMode]);

  const isSampleForced = isDesignMode && editor.previewDataMode === "sample";
  const effectiveCatalog = isSampleForced ? null : catalog;
  const useSampleFallback = isDesignMode ? true : Boolean(isPreview);

  const resolvedCategories = useMemo(
    () => resolveStoreCategories(effectiveCatalog, useSampleFallback),
    [effectiveCatalog, useSampleFallback],
  );

  const resolvedProducts: UIProduct[] = useMemo(
    () =>
      resolveCollectionSource("all", effectiveCatalog, {
        usePreviewFallback: useSampleFallback,
      }),
    [effectiveCatalog, useSampleFallback],
  );

  const heroImages =
    Array.isArray(settings.backgroundImages) &&
    settings.backgroundImages.length > 0
      ? (settings.backgroundImages as string[])
      : typeof settings.backgroundImage === "string" && settings.backgroundImage
        ? [settings.backgroundImage]
        : [DEFAULT_BANNER_IMAGE];

  const animationStyle = normalizeBackgroundAnimation(
    settings.backgroundAnimation,
    "crossfade",
  );
  const bannerOverlay = extractOverlayProps(settings, {
    defaultStyle: "scrim",
    defaultOpacity: 75,
  });
  const bannerHeight =
    (settings.height as string | undefined) ||
    "min-h-[240px] @md:min-h-[320px] @lg:min-h-[35vh]";
  const columns = Number(settings.columns ?? 5);
  const showSearchBar = settings.showSearchBar !== false;
  const bgColor =
    typeof settings.backgroundColor === "string" && settings.backgroundColor
      ? settings.backgroundColor
      : "var(--color-bg-primary)";
  const paddingY =
    typeof settings.paddingY === "string" ? settings.paddingY : "normal";
  const showBreadcrumb = settings.showBreadcrumb !== false;
  const showSubtitle = settings.showSubtitle !== false;
  const showResultsCount = settings.showResultsCount !== false;
  const searchPlaceholder =
    typeof settings.searchPlaceholder === "string" && settings.searchPlaceholder.trim()
      ? settings.searchPlaceholder.trim()
      : "Search products...";
  const filterPlaceholder =
    typeof settings.filterPlaceholder === "string" && settings.filterPlaceholder.trim()
      ? settings.filterPlaceholder.trim()
      : "Filter by category";
  const allCategoriesLabel =
    typeof settings.allCategoriesLabel === "string" && settings.allCategoriesLabel.trim()
      ? settings.allCategoriesLabel.trim()
      : "All Categories";
  const clearFiltersLabel =
    typeof settings.clearFiltersLabel === "string" && settings.clearFiltersLabel.trim()
      ? settings.clearFiltersLabel.trim()
      : "Clear all filters";
  const emptyCatalogTitle =
    typeof settings.emptyCatalogTitle === "string" && settings.emptyCatalogTitle.trim()
      ? settings.emptyCatalogTitle.trim()
      : "Catalog is being stocked";
  const emptyCatalogBody =
    typeof settings.emptyCatalogBody === "string" && settings.emptyCatalogBody.trim()
      ? settings.emptyCatalogBody.trim()
      : "This store hasn't added products yet. Check back soon.";
  const itemsPerPage =
    typeof settings.itemsPerPage === "number" && settings.itemsPerPage > 0
      ? Math.round(settings.itemsPerPage)
      : 0;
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

  const rawPos = settings.position;
  const posCfg: { desktop?: string; mobile?: string } =
    typeof rawPos === "string"
      ? { desktop: rawPos }
      : typeof rawPos === "object" && rawPos !== null
        ? (rawPos as { desktop?: string; mobile?: string })
        : {};
  const dKey = (
    posCfg.desktop === "center" || posCfg.desktop === "right"
      ? posCfg.desktop
      : "left"
  ) as keyof typeof BANNER_ALIGN_MAP;
  const mKey = (
    posCfg.mobile === "center" || posCfg.mobile === "right"
      ? posCfg.mobile
      : dKey
  ) as keyof typeof BANNER_ALIGN_MAP;
  const bannerAlign = `${BANNER_ALIGN_MAP[mKey].mobile} ${BANNER_ALIGN_MAP[dKey].desktop}`;

  const safeHeroIndex = heroImages.length > 0 ? heroIndex % heroImages.length : 0;

  useEffect(() => {
    if (heroImages.length <= 1 || animationStyle === "none") return;
    const timer = setInterval(
      () => setHeroIndex((prev) => (prev + 1) % heroImages.length),
      5000,
    );
    return () => clearInterval(timer);
  }, [heroImages.length, animationStyle]);

  const filterOptions = useMemo(
    () => [
      { value: "all", label: allCategoriesLabel },
      ...resolvedCategories.map((c) => ({ value: c.name, label: c.name })),
    ],
    [resolvedCategories, allCategoriesLabel],
  );

  const effectiveCategory =
    selectedCategory === "all" ||
    filterOptions.some((opt) => opt.value === selectedCategory)
      ? selectedCategory
      : "all";

  const normalizedQuery = query.trim().toLowerCase();

  const filteredProducts = useMemo(() => {
    return resolvedProducts.filter((p) => {
      const matchesCategory =
        effectiveCategory === "all" || p.category === effectiveCategory;
      if (!matchesCategory) return false;
      if (!normalizedQuery) return true;
      const haystack = `${p.name} ${p.category ?? ""} ${p.categoryId}`.toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [resolvedProducts, effectiveCategory, normalizedQuery]);

  const selectedCategoryName =
    effectiveCategory === "all"
      ? "All Products"
      : resolvedCategories.find((c) => c.name === effectiveCategory)?.name ??
        "Products";

  const totalPages =
    itemsPerPage > 0 ? Math.max(1, Math.ceil(filteredProducts.length / itemsPerPage)) : 1;
  const safePage = Math.min(currentPage, totalPages);
  const displayedProducts =
    itemsPerPage > 0
      ? filteredProducts.slice((safePage - 1) * itemsPerPage, safePage * itemsPerPage)
      : filteredProducts;

  const breadcrumbId = `${sectionId}-breadcrumb`;
  const titleId = `${sectionId}-title`;
  const subtitleId = `${sectionId}-subtitle`;
  const activeCatId = `${sectionId}-active-category`;
  const resultsCountId = `${sectionId}-results-count`;
  const emptyId = `${sectionId}-empty`;
  const layout = canvasToLayoutShape(canvas);

  return (
    <div
      className={`@container w-full h-full ${
        isDesignMode ? "min-h-full" : "min-h-screen"
      } pb-24 text-[var(--color-text-primary)]`}
      style={{ backgroundColor: bgColor }}
    >
      {/* Header / Hero Banner */}
      <div
        data-os2-image-trigger={isDesignMode ? "true" : undefined}
        onClick={isDesignMode ? (e) => openImageEditor(e, true) : undefined}
        className={`group/os2img relative w-full ${bannerHeight} overflow-hidden bg-[var(--color-bg-secondary)] flex items-center ${
          isDesignMode ? "cursor-pointer" : ""
        } ${isActiveImageTarget ? "ring-2 ring-[#BC5633] ring-inset" : ""}`}
      >
        {isDesignMode && (
          <OS2ImageEditBadge
            position="top-right"
            hasImage={heroImages.length > 0}
            isActive={isActiveImageTarget}
            invScale={invScale}
            onClick={(e) => openImageEditor(e, false)}
          />
        )}
        <div className="absolute inset-0">
          {heroImages.map((img, idx) => {
            const isActive = idx === safeHeroIndex;
            const isKenBurns = animationStyle === "ken-burns";
            return (
              <img
                key={`${img}-${idx}`}
                src={img}
                alt={`Categories banner ${idx + 1}`}
                decoding="async"
                className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                style={{
                  opacity: isActive ? 1 : 0,
                  ...(isKenBurns
                    ? {
                        transform: isActive ? "scale(1.1)" : "scale(1)",
                        transition: "opacity 1s ease-in-out, transform 6s ease-out",
                      }
                    : {
                        transition: "opacity 1s ease-in-out",
                      }),
                  zIndex: isActive ? 1 : 0,
                }}
              />
            );
          })}
          {renderOverlay(bannerOverlay, {
            brandColor: "var(--color-brand-primary, #BC5633)",
          })}
        </div>

        <div
          className={`relative z-20 max-w-[var(--os2-container-max,1200px)] w-full mx-auto px-4 @sm:px-6 py-10 @md:py-14 flex flex-col justify-center ${bannerAlign}`}
        >
          {showBreadcrumb && (
            <OS2CanvasText
              id={breadcrumbId}
              canvas={canvas}
              as="nav"
              ariaLabel="Breadcrumb"
              label="Breadcrumb"
              readOnly={true}
              defaultText="Home / Categories"
              display="inline-block"
              wrapperClassName="mb-4 max-w-full"
              className="text-xs uppercase tracking-wider font-semibold block"
              style={{ color: "rgba(255, 255, 255, 0.75)" }}
              defaults={{ fontWeight: "600" }}
              resizable={false}
              movable={false}
              renderLiveContent={() => (
                <span className="inline-flex items-center gap-1.5">
                  <Link
                    href={resolveStoreHref("/")}
                    className="hover:opacity-100 opacity-85 transition-opacity"
                  >
                    Home
                  </Link>
                  <span aria-hidden className="opacity-55">
                    /
                  </span>
                  <span>Categories</span>
                </span>
              )}
            />
          )}

          <OS2CanvasText
            id={titleId}
            canvas={canvas}
            as="h1"
            defaultText="Browse Categories"
            wrapperClassName="mb-3"
            className="text-3xl @sm:text-4xl @md:text-5xl font-extrabold text-white tracking-tight drop-shadow-sm block"
            resizable={true}
            minWidth={200}
            maxWidth={800}
          />

          {showSubtitle && (
            <OS2CanvasText
              id={subtitleId}
              canvas={canvas}
              as="p"
              defaultText="Explore every category and find exactly what you're looking for."
              className="max-w-2xl text-sm @sm:text-base @md:text-lg text-white/90 drop-shadow-sm leading-relaxed block"
              resizable={true}
              minWidth={200}
              maxWidth={700}
            />
          )}
        </div>
      </div>

      {/* Sticky Filter Bar (relative in design mode to avoid sticky compositing inside transformed canvas) */}
      {showSearchBar && (
        <div
          className={`${
            isDesignMode ? "relative" : "sticky top-0"
          } z-30 border-b border-[var(--brand-border,var(--color-border-default,#e5e7eb))] bg-[var(--brand-bg,#ffffff)] shadow-sm`}
        >
          <div className="max-w-[var(--os2-container-max,1200px)] mx-auto px-4 @sm:px-6 py-3.5 flex flex-col gap-3 @md:flex-row @md:items-center @md:gap-5">
            <div className="relative flex-1 min-w-0">
              <FloatingLabelInput
                type="text"
                name="productSearch"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setCurrentPage(1);
                  }}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full hover:bg-[var(--brand-surface-hover,#f1f5f9)] text-[var(--brand-text-muted,#9ca3af)] transition-colors"
                >
                  <XIcon className="w-3.5 h-3.5" strokeWidth={2.5} />
                </button>
              ) : (
                <SearchIcon
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--brand-text-muted,#9ca3af)]"
                  strokeWidth={2}
                />
              )}
            </div>

            <div className="w-full @md:w-[16rem] flex-none">
              <FloatingLabelSelect
                name="categoryFilter"
                value={effectiveCategory}
                onChange={(value) => {
                  setSelectedCategory(value);
                  setCurrentPage(1);
                }}
                placeholder={filterPlaceholder}
                options={filterOptions}
              />
            </div>
          </div>
        </div>
      )}

      <div className={`max-w-[var(--os2-container-max,1200px)] mx-auto px-4 @sm:px-6 ${paddingYClass(paddingY)}`}>
        <div>
          <div className="flex flex-col @sm:flex-row @sm:items-end justify-between mb-6 gap-2">
            <OS2CanvasText
              id={activeCatId}
              canvas={canvas}
              as="h2"
              label="Collection Heading"
              readOnly={true}
              defaultText={selectedCategoryName}
              display="inline-block"
              className="text-xl @md:text-2xl font-semibold text-[var(--brand-text,#1f2937)] tracking-tight block"
              defaults={{ fontWeight: "600" }}
              resizable={false}
              movable={false}
            />
            {showResultsCount && (
              <OS2CanvasText
                id={resultsCountId}
                canvas={canvas}
                as="span"
                label="Results Count"
                readOnly={true}
                defaultText={`Showing ${filteredProducts.length} ${
                  filteredProducts.length === 1 ? "result" : "results"
                }`}
                display="inline-block"
                className="text-sm font-medium text-[var(--brand-text-muted,#6b7280)] tabular-nums shrink-0"
                defaults={{ fontWeight: "500" }}
                resizable={false}
                movable={false}
              />
            )}
          </div>

          {resolvedProducts.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 px-4 text-center bg-[var(--brand-surface-subtle,#f8fbfd)] rounded-2xl border border-[var(--brand-border,#e5e7eb)] shadow-sm">
              <div className="p-4 bg-[var(--brand-surface,#ffffff)] rounded-full shadow-sm mb-4">
                <PackageOpenIcon className="w-10 h-10 text-[var(--brand-text-muted,#9ca3af)]" />
              </div>
              <p className="text-[var(--brand-text,#1f2937)] text-base font-semibold">
                {emptyCatalogTitle}
              </p>
              <p className="text-[var(--brand-text-secondary,#4b5563)] text-xs @sm:text-sm mt-1 max-w-sm">
                {emptyCatalogBody}
              </p>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 px-4 text-center bg-[var(--brand-surface-subtle,#f8fbfd)] rounded-2xl border border-[var(--brand-border,#e5e7eb)] shadow-sm">
              <div className="p-4 bg-[var(--brand-surface,#ffffff)] rounded-full shadow-sm mb-4">
                <PackageOpenIcon className="w-10 h-10 text-[var(--brand-text-muted,#9ca3af)]" />
              </div>
              <OS2CanvasText
                id={emptyId}
                canvas={canvas}
                as="p"
                defaultText="No products match your filter."
                display="inline-block"
                className="text-[var(--brand-text-secondary,#4b5563)] text-base font-medium block"
                resizable={false}
              />
              {(query || effectiveCategory !== "all") && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setSelectedCategory("all");
                    setCurrentPage(1);
                  }}
                  className="mt-5 min-h-[44px] px-5 py-2 text-sm font-semibold rounded-full hover:opacity-90 transition-opacity shadow-sm cursor-pointer"
                  style={{
                    backgroundColor: "var(--co-brand, var(--color-brand-primary))",
                    color: "var(--co-brand-fg, var(--color-on-brand, #ffffff))",
                  }}
                >
                  {clearFiltersLabel}
                </button>
              )}
            </div>
          ) : (
            <>
              <div className={`grid ${gridColsClass(columns)} gap-3 @sm:gap-6`}>
                {displayedProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    storeSlug={storeSlug}
                    isDesignMode={isDesignMode}
                    cardOptions={cardOptions}
                  />
                ))}
              </div>
              {itemsPerPage > 0 && totalPages > 1 && (
                <div className="mt-10 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => {
                      setCurrentPage((p) => Math.max(1, p - 1));
                      if (typeof window !== "undefined") {
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }
                    }}
                    className="min-h-[40px] px-4 rounded-full border border-[var(--brand-border-strong,#d1d5db)] bg-[var(--brand-surface,#ffffff)] text-xs font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    Prev
                  </button>
                  <span className="px-3 text-xs font-medium text-[var(--brand-text-secondary,#4b5563)] tabular-nums">
                    Page {safePage} of {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => {
                      setCurrentPage((p) => Math.min(totalPages, p + 1));
                      if (typeof window !== "undefined") {
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }
                    }}
                    className="min-h-[40px] px-4 rounded-full border border-[var(--brand-border-strong,#d1d5db)] bg-[var(--brand-surface,#ffffff)] text-xs font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {!isDesignMode && (
        <MobileLayoutStyles
          layout={layout}
          ids={[
            breadcrumbId,
            titleId,
            subtitleId,
            activeCatId,
            resultsCountId,
            emptyId,
          ]}
        />
      )}
    </div>
  );
}

export function MainCategorySection({
  sectionId,
  scope,
  settings,
  canvas,
  catalog,
  storeSlug,
  routeEntity,
  isDesignMode,
}: OS2SectionRenderProps) {
  const editor = useOS2Editor();
  const resolveStoreHref = useStorefrontHref(storeSlug);
  const [categoryQuery, setCategoryQuery] = useState("");

  const columns = Number(settings.columns ?? 5);
  const showBreadcrumb = settings.showBreadcrumb !== false;
  const showItemCount = settings.showItemCount !== false;
  const showDescription = settings.showDescription !== false;
  const showSearchBar = settings.showSearchBar === true;
  const searchPlaceholder =
    typeof settings.searchPlaceholder === "string" && settings.searchPlaceholder.trim()
      ? settings.searchPlaceholder.trim()
      : "Search category...";
  const emptyMessage =
    typeof settings.emptyMessage === "string" && settings.emptyMessage.trim()
      ? settings.emptyMessage.trim()
      : "No items in this category yet.";
  const emptyBackLabel =
    typeof settings.emptyBackLabel === "string" && settings.emptyBackLabel.trim()
      ? settings.emptyBackLabel.trim()
      : "Back to home";
  const emptyBackHref =
    typeof settings.emptyBackHref === "string" && settings.emptyBackHref.trim()
      ? settings.emptyBackHref.trim()
      : "/";
  const bgColor =
    typeof settings.backgroundColor === "string" && settings.backgroundColor
      ? settings.backgroundColor
      : "var(--color-bg-primary)";
  const paddingY =
    typeof settings.paddingY === "string" ? settings.paddingY : "normal";
  const bannerPadClass =
    settings.bannerHeight === "compact"
      ? "py-10 @sm:py-12"
      : settings.bannerHeight === "tall"
        ? "py-20 @sm:py-28"
        : "py-14 @sm:py-20";
  const categoryOverlay = extractOverlayProps(settings, {
    defaultStyle: "scrim",
    defaultOpacity: 75,
  });

  let catName = DEFAULT_CATEGORY.name;
  let catDescription: string | null = DEFAULT_CATEGORY.description;
  let catImage: string | null = DEFAULT_CATEGORY.image;
  let gridProducts: UIProduct[] = DEFAULT_CATEGORY_PRODUCTS;

  if (!isDesignMode && routeEntity.kind === "category") {
    catName = routeEntity.category.name;
    catDescription = routeEntity.category.description ?? null;
    catImage = routeEntity.category.image ?? null;
    gridProducts = routeEntity.products;
  } else if (
    isDesignMode &&
    editor.previewDataMode !== "sample" &&
    catalog?.categories?.length
  ) {
    const firstCat = catalog.categories[0];
    catName = firstCat.name;
    catDescription = firstCat.description ?? null;
    catImage = firstCat.image;
    const catProducts = catalog.products.filter((p) => p.categoryId === firstCat.id);
    gridProducts = (catProducts.length > 0 ? catProducts : catalog.products.slice(0, 5)).map(
      mapProduct,
    );
  }

  const visibleGridProducts = categoryQuery.trim()
    ? gridProducts.filter((p) =>
        p.name.toLowerCase().includes(categoryQuery.trim().toLowerCase()),
      )
    : gridProducts;

  const fallbackBanner =
    (Array.isArray(settings.backgroundImages) &&
      (settings.backgroundImages[0] as string)) ||
    (typeof settings.backgroundImage === "string" && settings.backgroundImage) ||
    null;
  const activeImage = fallbackBanner || catImage || DEFAULT_CATEGORY.image;

  const { invScale, isActiveImageTarget, openImageEditor } =
    useOS2ImageEditTrigger({
      scope,
      sectionId,
      settingKey: "backgroundImages",
      label: "Category Banner",
      mode: "multi",
      maxImages: 1,
      allowAnimation: false,
      fallbackUrl: catImage || DEFAULT_CATEGORY.image || undefined,
    });

  const layout = canvasToLayoutShape(canvas);
  const breadcrumbId = `${sectionId}-breadcrumb`;
  const titleId = `${sectionId}-title`;
  const descId = `${sectionId}-description`;
  const itemCountId = `${sectionId}-item-count`;

  return (
    <div
      className="w-full min-h-[60vh] @container"
      style={{
        backgroundColor: bgColor,
        paddingTop: "calc(var(--navbar-height, 64px) + 4rem)",
      }}
    >
      {/* Category header / banner */}
      <div
        data-os2-image-trigger={isDesignMode ? "true" : undefined}
        onClick={isDesignMode ? (e) => openImageEditor(e, true) : undefined}
        className={`group/os2img relative w-full overflow-hidden ${
          isDesignMode ? "cursor-pointer" : ""
        } ${isActiveImageTarget ? "ring-2 ring-[#BC5633] ring-inset" : ""}`}
      >
        {isDesignMode && (
          <OS2ImageEditBadge
            position="top-right"
            hasImage={Boolean(activeImage)}
            isActive={isActiveImageTarget}
            invScale={invScale}
            onClick={(e) => openImageEditor(e, false)}
          />
        )}
        {activeImage && (
          <div className="absolute inset-0">
            <img
              src={activeImage}
              alt={catName}
              className="w-full h-full object-cover pointer-events-none"
            />
            {renderOverlay(categoryOverlay, {
              brandColor: "var(--color-brand-primary, #BC5633)",
            })}
          </div>
        )}
        <div
          className="relative z-20 w-full px-4 @md:px-8"
          style={{
            color: activeImage ? "#ffffff" : "var(--color-text-primary)",
            backgroundColor: activeImage ? undefined : "#f8fbfd",
          }}
        >
          <div
            className={`max-w-[var(--layout-frame-width,1200px)] mx-auto ${bannerPadClass}`}
          >
          {showBreadcrumb && (
            <OS2CanvasText
              id={breadcrumbId}
              canvas={canvas}
              as="nav"
              ariaLabel="Breadcrumb"
              label="Breadcrumb"
              readOnly={true}
              defaultText={`Home › Categories › ${catName}`}
              display="inline-block"
              wrapperClassName="mb-3 block max-w-full"
              className="text-xs min-w-0 block"
              style={{
                color: activeImage ? "#e5e7eb" : "var(--color-text-muted)",
              }}
              resizable={true}
              minWidth={140}
              maxWidth={600}
              renderLiveContent={() => (
                <span className="inline-flex flex-wrap items-center gap-1 min-w-0">
                  <Link
                    href={resolveStoreHref("/")}
                    className="hover:opacity-80"
                  >
                    Home
                  </Link>
                  <span aria-hidden>›</span>
                  <Link
                    href={resolveStoreHref("/categories")}
                    className="hover:opacity-80"
                  >
                    Categories
                  </Link>
                  <span aria-hidden>›</span>
                  <span className="font-medium break-words min-w-0">
                    {catName}
                  </span>
                </span>
              )}
            />
          )}
          <OS2CanvasText
            id={titleId}
            canvas={canvas}
            as="h1"
            label="Category Title"
            readOnly={true}
            defaultText={catName}
            display="inline-block"
            wrapperClassName="mb-2 block @md:inline-block align-top max-w-full min-w-0"
            className="text-2xl @sm:text-4xl font-semibold block break-words"
            resizable={true}
            minWidth={160}
            maxWidth={700}
          />
          {showDescription && catDescription && (
            <OS2CanvasText
              id={descId}
              canvas={canvas}
              as="p"
              label="Category Description"
              readOnly={true}
              defaultText={catDescription}
              className="max-w-xl text-sm @sm:text-base opacity-90 block break-words"
              resizable={true}
              minWidth={200}
              maxWidth={600}
            />
          )}
          {showItemCount && (
            <OS2CanvasText
              id={itemCountId}
              canvas={canvas}
              as="p"
              label="Item Count"
              readOnly={true}
              defaultText={`${visibleGridProducts.length} ${
                visibleGridProducts.length === 1 ? "item" : "items"
              }`}
              display="inline-block"
              wrapperClassName="mt-2 block max-w-full"
              className="text-sm tabular-nums block"
              style={{ opacity: 0.85 }}
              resizable={true}
              minWidth={80}
              maxWidth={300}
            />
          )}
          </div>
        </div>
      </div>

      {/* Product grid */}
      <section className={`w-full px-4 @md:px-8 ${paddingYClass(paddingY)}`}>
        <div className="max-w-[var(--layout-frame-width,1200px)] mx-auto space-y-6">
        {showSearchBar && (
          <div className="relative max-w-sm">
            <FloatingLabelInput
              type="text"
              name="categorySearch"
              value={categoryQuery}
              onChange={(e) => setCategoryQuery(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
            />
            {categoryQuery ? (
              <button
                type="button"
                onClick={() => setCategoryQuery("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full hover:bg-[var(--brand-surface-hover,#f1f5f9)] text-[var(--brand-text-muted,#9ca3af)]"
              >
                <XIcon className="w-3.5 h-3.5" />
              </button>
            ) : (
              <SearchIcon className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--brand-text-muted,#9ca3af)]" />
            )}
          </div>
        )}
        {visibleGridProducts.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 bg-[var(--brand-surface-subtle,#f8fbfd)] rounded-lg border border-[var(--brand-border,#e5e7eb)]">
            <PackageOpenIcon className="w-12 h-12 text-[var(--brand-text-muted,#9ca3af)] mb-3" />
            <p className="text-[var(--brand-text-secondary,#4b5563)] text-sm font-medium">
              {emptyMessage}
            </p>
            {!isDesignMode && (
              <Link
                href={resolveStoreHref(emptyBackHref)}
                className="mt-4 text-sm font-semibold hover:opacity-80 transition-opacity"
                style={{ color: "var(--color-brand-primary)" }}
              >
                {emptyBackLabel}
              </Link>
            )}
          </div>
        ) : (
          <div className={`grid ${gridColsClass(columns)} gap-4 @sm:gap-6`}>
            {visibleGridProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                storeSlug={storeSlug}
                isDesignMode={isDesignMode}
              />
            ))}
          </div>
        )}
        </div>
      </section>

      {!isDesignMode && (
        <MobileLayoutStyles
          layout={layout}
          ids={[breadcrumbId, titleId, descId, itemCountId]}
        />
      )}
    </div>
  );
}

const MOCK_PRODUCT: Product = {
  id: "1",
  name: "Premium Linen Blend Shirt",
  price: 45000,
  discount_price: 38500,
  quantity: 12,
  category: { name: "Apparel" },
  colors: ["Beige", "Charcoal"],
  length: "Regular",
  description:
    "Experience unparalleled comfort with our breathable linen-blend shirt. Perfect for warm climates, featuring a relaxed fit, reinforced stitching, and eco-friendly dye.",
  images: [
    {
      image:
        "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800&q=80",
      is_thumbnail: true,
    },
    {
      image:
        "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800&q=80&sat=-100",
      is_thumbnail: false,
    },
    {
      image:
        "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800&q=80&hue=90",
      is_thumbnail: false,
    },
  ],
  options: [
    { id: "o1", name: "Beige", price: 45000 },
    { id: "o2", name: "Charcoal", price: 47000 },
  ],
};

const MOCK_RECOMMENDED: Product[] = [
  {
    id: "2",
    name: "Classic Chino Pants",
    price: 32000,
    discount_price: null,
    quantity: 8,
    images: [
      {
        image:
          "https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?w=800&q=80",
        is_thumbnail: true,
      },
    ],
    options: [],
  },
  {
    id: "3",
    name: "Minimalist Leather Belt",
    price: 15000,
    discount_price: 12000,
    quantity: 15,
    images: [
      {
        image:
          "https://images.unsplash.com/photo-1624222247344-550fb60583dc?w=800&q=80",
        is_thumbnail: true,
      },
    ],
    options: [],
  },
  {
    id: "4",
    name: "Canvas Weekender Bag",
    price: 65000,
    discount_price: null,
    quantity: 5,
    images: [
      {
        image:
          "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800&q=80",
        is_thumbnail: true,
      },
    ],
    options: [],
  },
  {
    id: "5",
    name: "Polarized Sunglasses",
    price: 24000,
    discount_price: null,
    quantity: 20,
    images: [
      {
        image:
          "https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=800&q=80",
        is_thumbnail: true,
      },
    ],
    options: [],
  },
];

export function MainProductSection({
  sectionId,
  settings,
  canvas,
  storeData,
  catalog,
  storeSlug,
  routeEntity,
  isDesignMode,
}: OS2SectionRenderProps) {
  const editor = useOS2Editor();
  const resolveHref = useStorefrontHref(storeSlug);
  const checkout = useOptionalStorefrontCheckout();
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [copiedShareLink, setCopiedShareLink] = useState(false);

  const routeProduct =
    !isDesignMode && routeEntity.kind === "product" ? routeEntity.product : null;
  const routeRecommended =
    !isDesignMode && routeEntity.kind === "product"
      ? routeEntity.recommended
      : null;
  const catalogProducts = catalog?.products;
  const isSampleMode = editor.previewDataMode === "sample";

  const { activeProduct, activeRecommended } = useMemo(() => {
    if (routeProduct) {
      return {
        activeProduct: routeProduct,
        activeRecommended: routeRecommended ?? MOCK_RECOMMENDED,
      };
    }
    if (isDesignMode && !isSampleMode && catalogProducts && catalogProducts.length > 0) {
      return {
        activeProduct: catalogProductToDetailProduct(catalogProducts[0]),
        activeRecommended: catalogProducts
          .slice(1, 5)
          .map(catalogProductToDetailProduct),
      };
    }
    return {
      activeProduct: MOCK_PRODUCT,
      activeRecommended: MOCK_RECOMMENDED,
    };
  }, [routeProduct, routeRecommended, isDesignMode, isSampleMode, catalogProducts]);

  const images =
    activeProduct.images.length > 0
      ? activeProduct.images
      : [{ image: "/placeholder.png", is_thumbnail: true }];
  const safeIndex =
    currentImageIndex >= images.length ? 0 : currentImageIndex;
  const mainImage = images[safeIndex]?.image || "/placeholder.png";

  const price = activeProduct.price || 0;
  const discountPrice = activeProduct.discount_price ?? null;
  const hasDiscount =
    discountPrice !== null && price > 0 && discountPrice < price;
  const effectivePrice = hasDiscount ? discountPrice : price;
  const discountPercent = hasDiscount
    ? Math.round(((price - discountPrice) / price) * 100)
    : 0;
  const hasOptions = Boolean(
    activeProduct.options && activeProduct.options.length > 0,
  );
  const outOfStock = activeProduct.quantity <= 0;

  const checkoutProduct: CheckoutProductInput = useMemo(
    () => ({
      id: activeProduct.id,
      slug: activeProduct.slug,
      name: activeProduct.name,
      price: activeProduct.price,
      discount_price: activeProduct.discount_price,
      quantity: activeProduct.quantity,
      image:
        activeProduct.images.find((img) => img.is_thumbnail)?.image ||
        activeProduct.images[0]?.image ||
        null,
      images: activeProduct.images,
      options: activeProduct.options,
    }),
    [activeProduct],
  );

  const cartItems = checkout?.items ?? [];
  const productCartLines = cartItems.filter(
    (item) => item.productId === activeProduct.id,
  );
  const totalQuantity = productCartLines.reduce(
    (sum, item) => sum + item.quantity,
    0,
  );
  const cartItem = !hasOptions ? productCartLines[0] : undefined;

  const handleOpenOptions = useCallback(() => {
    if (isDesignMode || !checkout) return;
    checkout.openQuickVariant(checkoutProduct, "add_to_cart");
  }, [isDesignMode, checkout, checkoutProduct]);

  const handleAddToCart = useCallback(() => {
    if (isDesignMode || !checkout || outOfStock) return;
    if (hasOptions) {
      checkout.openQuickVariant(checkoutProduct, "add_to_cart");
      return;
    }
    if (activeProduct.price <= 0) return;
    checkout.addItem(buildCartItemFromProduct(checkoutProduct, null, 1));
  }, [isDesignMode, checkout, outOfStock, hasOptions, checkoutProduct, activeProduct.price]);

  const handleBuyNow = useCallback(() => {
    if (isDesignMode || !checkout || outOfStock) return;
    checkout.buyNow(checkoutProduct);
  }, [isDesignMode, checkout, outOfStock, checkoutProduct]);

  const handleIncrement = useCallback(() => {
    if (isDesignMode || !checkout) return;
    if (cartItem && !hasOptions) {
      checkout.updateQty(cartItem.lineKey, cartItem.quantity + 1);
    } else if (hasOptions) {
      checkout.openQuickVariant(checkoutProduct, "add_to_cart");
    } else {
      handleAddToCart();
    }
  }, [isDesignMode, checkout, cartItem, hasOptions, checkoutProduct, handleAddToCart]);

  const handleDecrement = useCallback(() => {
    if (isDesignMode || !checkout) return;
    if (cartItem && !hasOptions) {
      checkout.updateQty(cartItem.lineKey, cartItem.quantity - 1);
    } else if (hasOptions) {
      checkout.openQuickVariant(checkoutProduct, "add_to_cart");
    }
  }, [isDesignMode, checkout, cartItem, hasOptions, checkoutProduct]);

  const slug = storeSlug || storeData.slug || "store";
  const canonicalShareUrl = activeProduct.slug
    ? getProductUrl(slug, activeProduct.slug)
    : null;
  const whatsappShareHref = canonicalShareUrl
    ? buildProductWhatsAppShareUrl({
        productName: activeProduct.name,
        storeName: storeData.store_name || slug,
        productUrl: canonicalShareUrl,
        priceFormatted: formatNaira(effectivePrice),
      })
    : null;

  const handleCopyShareLink = async () => {
    if (!canonicalShareUrl) return;
    try {
      await navigator.clipboard.writeText(canonicalShareUrl);
      setCopiedShareLink(true);
      window.setTimeout(() => setCopiedShareLink(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const galleryLayout =
    (settings.galleryLayout as string | undefined) || "split-50";
  const recommendedColumns = Number(settings.recommendedColumns ?? 4);
  const paddingY =
    typeof settings.paddingY === "string" ? settings.paddingY : "normal";
  const showStockBadge = settings.showStockBadge !== false;
  const showCategoryBadge = settings.showCategoryBadge !== false;
  const showDescription = settings.showDescription !== false;
  const showRecommended = settings.showRecommended !== false;
  const showBreadcrumb = settings.showBreadcrumb === true;
  const showOptions = settings.showOptions !== false;
  const showBuyNow = settings.showBuyNow !== false;
  const showShareButtons = settings.showShareButtons !== false;
  const showDiscountBadge = settings.showDiscountBadge !== false;
  const buyNowLabel =
    typeof settings.buyNowLabel === "string" && settings.buyNowLabel.trim()
      ? settings.buyNowLabel.trim()
      : "Buy Now";
  const stockBadgeSuffix =
    typeof settings.stockBadgeSuffix === "string" && settings.stockBadgeSuffix.trim()
      ? settings.stockBadgeSuffix.trim()
      : "IN STOCK";
  const soldOutLabel =
    typeof settings.soldOutLabel === "string" && settings.soldOutLabel.trim()
      ? settings.soldOutLabel.trim()
      : "Sold Out";
  const optionsButtonLabel =
    typeof settings.optionsButtonLabel === "string" && settings.optionsButtonLabel.trim()
      ? settings.optionsButtonLabel.trim()
      : "Select Variant";
  const copyLinkLabel =
    typeof settings.copyLinkLabel === "string" && settings.copyLinkLabel.trim()
      ? settings.copyLinkLabel.trim()
      : "Copy link";
  const whatsappShareLabel =
    typeof settings.whatsappShareLabel === "string" && settings.whatsappShareLabel.trim()
      ? settings.whatsappShareLabel.trim()
      : "Share on WhatsApp";
  const recommendedLimit =
    typeof settings.recommendedLimit === "number" && settings.recommendedLimit > 0
      ? Math.round(settings.recommendedLimit)
      : 4;
  const galleryImgHeightClass =
    settings.galleryAspect === "square"
      ? "aspect-square"
      : settings.galleryAspect === "portrait"
        ? "aspect-[4/5]"
        : "h-[350px] @lg:h-[500px]";
  const bgColor =
    typeof settings.backgroundColor === "string" && settings.backgroundColor
      ? settings.backgroundColor
      : "var(--brand-bg, #ffffff)";

  const leftColClass =
    galleryLayout === "wide-60"
      ? "w-full @lg:w-[60%] @lg:shrink-0 min-w-0"
      : "w-full @lg:flex-1 min-w-0";
  const rightColClass =
    galleryLayout === "wide-60"
      ? "w-full @lg:flex-1 min-w-0"
      : "w-full @lg:flex-1 min-w-0";
  const bottomPaddingClass =
    paddingY === "compact"
      ? "pb-8 @md:pb-10"
      : paddingY === "spacious"
        ? "pb-16 @md:pb-24"
        : "pb-12 @md:pb-16";

  const productTitleId = `${sectionId}-product-title`;
  const productPriceId = `${sectionId}-product-price`;
  const productDescId = `${sectionId}-product-description`;
  const descHeadingId = `${sectionId}-desc-heading`;
  const optionsHeadingId = `${sectionId}-options-heading`;
  const ctaId = `${sectionId}-cta`;
  const buyNowId = `${sectionId}-buy-now`;
  const recommendedHeadingId = `${sectionId}-recommended-heading`;
  const layout = canvasToLayoutShape(canvas);

  return (
    <div
      className={`${isDesignMode ? "min-h-full" : "min-h-screen"} ${bottomPaddingClass} @container`}
      style={{
        backgroundColor: bgColor,
        fontFamily: "var(--font-body, inherit)",
        // Clear the fixed floating navbar (mt-4 / @md:mt-6 + navbar height).
        // Inline so section spacing cannot collapse below the navbar.
        paddingTop: "calc(var(--navbar-height, 64px) + 3rem)",
      }}
    >
      {/* ────── MAIN PRODUCT ────── */}
      {/* Same frame + gutters as the floating navbar so both edges line up. */}
      <div className="w-full px-4 @md:px-8">
        {showBreadcrumb && (
          <nav
            aria-label="Breadcrumb"
            className="max-w-[var(--layout-frame-width,1200px)] mx-auto mb-5 flex flex-wrap items-center gap-1.5 text-xs text-[var(--brand-text-muted,#6b7280)]"
          >
            <Link href={resolveHref("/")} className="hover:text-[var(--brand-text,#1f2937)]">
              Home
            </Link>
            <span aria-hidden="true">/</span>
            <Link href={resolveHref("/categories")} className="hover:text-[var(--brand-text,#1f2937)]">
              {activeProduct.category?.name || "Catalog"}
            </Link>
            <span aria-hidden="true">/</span>
            <span className="text-[var(--brand-text,#1f2937)] font-medium truncate">
              {activeProduct.name}
            </span>
          </nav>
        )}
        <div className="max-w-[var(--layout-frame-width,1200px)] mx-auto w-full flex flex-col @lg:flex-row gap-8 @lg:gap-12">
          {/* LEFT – IMAGES */}
          <div
            className={`relative bg-[var(--brand-surface-subtle,#f8fbfd)] py-6 px-4 @lg:px-6 rounded-[var(--radius-storefront,16px)] ${leftColClass}`}
          >
            {images.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Previous image"
                  onClick={(e) => {
                    e.stopPropagation();
                    setCurrentImageIndex((i) =>
                      i === 0 ? images.length - 1 : i - 1,
                    );
                  }}
                  className="absolute left-4 top-1/2 -translate-y-1/2 z-10 bg-[var(--brand-surface,#f8fbfd)] border border-[var(--brand-border,#e5e7eb)] p-3 rounded-full shadow-md active:scale-[0.96] transition-[background-color,transform] duration-150 cursor-pointer"
                >
                  <ChevronLeftIcon className="w-5 h-5 text-[var(--brand-text,#1f2937)]" />
                </button>
                <button
                  type="button"
                  aria-label="Next image"
                  onClick={(e) => {
                    e.stopPropagation();
                    setCurrentImageIndex((i) =>
                      i === images.length - 1 ? 0 : i + 1,
                    );
                  }}
                  className="absolute right-4 top-1/2 -translate-y-1/2 z-10 bg-[var(--brand-surface,#f8fbfd)] border border-[var(--brand-border,#e5e7eb)] p-3 rounded-full shadow-md active:scale-[0.96] transition-[background-color,transform] duration-150 cursor-pointer"
                >
                  <ChevronRightIcon className="w-5 h-5 text-[var(--brand-text,#1f2937)]" />
                </button>
              </>
            )}

            <div className="rounded-[var(--radius-storefront,16px)] overflow-hidden shadow-sm bg-[var(--brand-surface-subtle,#f1f5f9)] border border-[var(--brand-border,#e5e7eb)]">
              <img
                src={mainImage}
                alt={activeProduct.name}
                className={`w-full ${galleryImgHeightClass} object-cover`}
              />
            </div>

            {images.length > 1 && (
              <div className="flex gap-2 mt-4 justify-start overflow-x-auto scrollbar-hide pb-2">
                {images.map((img, idx) => (
                  <button
                    key={`${img.image}-${idx}`}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setCurrentImageIndex(idx);
                    }}
                    className={`w-16 h-16 rounded-lg overflow-hidden border-2 transition-[border-color,opacity] duration-150 cursor-pointer shrink-0 ${
                      idx === safeIndex
                        ? "border-[var(--co-brand,var(--color-brand-primary))] ring-2 ring-[var(--co-brand-border,var(--color-brand-primary))]"
                        : "border-[var(--brand-border,#e5e7eb)] opacity-70 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={img.image}
                      alt={`Thumbnail ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* RIGHT – DETAILS */}
          <div className={`py-2 @lg:py-6 space-y-6 ${rightColClass} flex flex-col`}>
            <div className="space-y-1 @lg:space-y-2 text-[var(--brand-text,#1f2937)] min-w-0">
              <OS2CanvasText
                id={productTitleId}
                canvas={canvas}
                as="h1"
                label="Product Title"
                readOnly={true}
                defaultText={activeProduct.name}
                className="text-2xl @lg:text-3xl font-semibold capitalize text-[var(--brand-text,#1f2937)] tracking-tight break-words block"
                style={{ fontFamily: "var(--font-heading, inherit)", fontWeight: "600" }}
                defaults={{ fontWeight: "600" }}
                resizable={true}
                minWidth={160}
                maxWidth={640}
              />
              <div className="flex items-center gap-3 mt-2">
                <OS2CanvasText
                  id={productPriceId}
                  canvas={canvas}
                  as="span"
                  label="Product Price"
                  readOnly={true}
                  defaultText={`₦ ${effectivePrice.toLocaleString()}`}
                  display="inline-block"
                  className="text-2xl font-semibold tabular-nums text-[var(--co-brand,var(--color-brand-primary))] whitespace-nowrap"
                  style={{ fontWeight: "600" }}
                  defaults={{ fontWeight: "600" }}
                  resizable={false}
                  movable={false}
                />
                {hasDiscount && showDiscountBadge && (
                  <>
                    <span className="text-sm text-[var(--color-text-muted,#9ca3af)] line-through tabular-nums">
                      ₦ {price.toLocaleString()}
                    </span>
                    <span
                      className="text-[10px] font-semibold px-2 py-1 rounded-md uppercase tracking-wider tabular-nums"
                      style={{
                        backgroundColor: "var(--co-brand, var(--color-brand-primary))",
                        color: "var(--co-brand-fg, #ffffff)",
                      }}
                    >
                      {discountPercent}% OFF
                    </span>
                  </>
                )}
              </div>
            </div>

            {Boolean(activeProduct.colors?.length || activeProduct.length) && (
              <div className="space-y-3 pt-4 border-t border-[var(--brand-border,#e5e7eb)]">
                {activeProduct.colors && activeProduct.colors.length > 0 && (
                  <div className="text-sm font-medium text-[var(--brand-text,#1f2937)]">
                    Color —{" "}
                    <span className="text-[var(--color-text-secondary,#4b5563)]">
                      {activeProduct.colors.join(", ")}
                    </span>
                  </div>
                )}
                {activeProduct.length && (
                  <div className="text-sm font-medium text-[var(--brand-text,#1f2937)]">
                    Length —{" "}
                    <span className="text-[var(--color-text-secondary,#4b5563)]">
                      {activeProduct.length}
                    </span>
                  </div>
                )}
              </div>
            )}

            {(showStockBadge || showCategoryBadge) && (
              <div className="flex flex-wrap gap-3">
                {showStockBadge && (
                  <span className="bg-[var(--brand-surface-subtle,#f2f4f5)] text-[var(--brand-text,#1f2937)] border border-[var(--brand-border-strong,#d1d5db)] text-[10px] uppercase tracking-wider font-semibold px-3 py-1.5 rounded-full tabular-nums">
                    {activeProduct.quantity ?? 0} {stockBadgeSuffix}
                  </span>
                )}
                {showCategoryBadge && (
                  <span
                    className="text-[10px] uppercase tracking-wider font-semibold px-3 py-1.5 rounded-full"
                    style={{
                      backgroundColor: "var(--co-brand, var(--color-brand-primary))",
                      color: "var(--co-brand-fg, #ffffff)",
                    }}
                  >
                    {activeProduct.category?.name ?? "Product"}
                  </span>
                )}
              </div>
            )}

            {showDescription && activeProduct.description && (
              <div className="space-y-2 pt-4">
                <OS2CanvasText
                  id={descHeadingId}
                  canvas={canvas}
                  as="h3"
                  defaultText="Description"
                  className="text-sm font-semibold text-[var(--brand-text,#1f2937)] uppercase tracking-wider block"
                  style={{ fontFamily: "var(--font-heading, inherit)" }}
                  resizable={true}
                  minWidth={100}
                  maxWidth={400}
                />
                <OS2CanvasText
                  id={productDescId}
                  canvas={canvas}
                  as="p"
                  label="Product Description"
                  readOnly={true}
                  defaultText={activeProduct.description}
                  className="text-sm text-[var(--color-text-secondary,#4b5563)] leading-relaxed break-words block"
                  resizable={true}
                  minWidth={160}
                  maxWidth={680}
                />
              </div>
            )}

            {showOptions && (
            <div className="space-y-3 pt-4">
              <div className="flex items-center justify-between gap-3">
                <OS2CanvasText
                  id={optionsHeadingId}
                  canvas={canvas}
                  as="h3"
                  defaultText="Options"
                  display="inline-block"
                  className="text-sm font-semibold text-[var(--brand-text,#1f2937)] uppercase tracking-wider inline-block"
                  style={{ fontFamily: "var(--font-heading, inherit)" }}
                  resizable={true}
                  minWidth={80}
                  maxWidth={300}
                />
                {hasOptions && (
                  <button
                    type="button"
                    onClick={handleOpenOptions}
                    className="shrink-0 whitespace-nowrap text-[var(--co-brand,var(--color-brand-primary))] text-xs font-semibold hover:opacity-80 transition-opacity cursor-pointer"
                  >
                    See Options
                  </button>
                )}
              </div>
              {hasOptions && !isDesignMode ? (
                <button
                  type="button"
                  onClick={handleOpenOptions}
                  className="w-full flex items-center justify-between p-4 bg-[var(--brand-surface,#f8fbfd)] border border-[var(--brand-border-strong,#d1d5db)] hover:border-[var(--co-brand-border,var(--color-brand-primary))] rounded-[var(--radius-storefront,12px)] transition-colors cursor-pointer text-left"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-6 h-6 grid grid-cols-2 gap-0.5">
                      <div className="bg-slate-300 rounded-sm" />
                      <div className="bg-slate-400 rounded-sm" />
                      <div className="bg-slate-500 rounded-sm" />
                      <div className="bg-slate-600 rounded-sm" />
                    </div>
                    <span className="text-sm font-semibold text-[var(--brand-text,#1f2937)]">
                      {optionsButtonLabel}
                    </span>
                  </div>
                  <span className="text-xs font-medium text-[var(--brand-text-secondary,#6b7280)] bg-[var(--brand-surface-subtle,#f1f5f9)] px-2 py-1 rounded-md tabular-nums">
                    {activeProduct.options.length} Available
                  </span>
                </button>
              ) : (
                <div className="w-full flex items-center justify-between p-4 bg-[var(--brand-surface,#f8fbfd)] border border-[var(--brand-border-strong,#d1d5db)] rounded-[var(--radius-storefront,12px)] cursor-default">
                  <div className="flex items-center gap-3">
                    <div className="w-6 h-6 grid grid-cols-2 gap-0.5">
                      <div className="bg-slate-300 rounded-sm" />
                      <div className="bg-slate-400 rounded-sm" />
                      <div className="bg-slate-500 rounded-sm" />
                      <div className="bg-slate-600 rounded-sm" />
                    </div>
                    <span className="text-sm font-semibold text-[var(--brand-text,#1f2937)]">
                      {hasOptions ? optionsButtonLabel : "No Options"}
                    </span>
                  </div>
                  {hasOptions && (
                    <span className="text-xs font-medium text-[var(--brand-text-muted,#9ca3af)] bg-[var(--brand-surface-subtle,#f1f5f9)] px-2 py-1 rounded-md tabular-nums">
                      {activeProduct.options.length} Available
                    </span>
                  )}
                </div>
              )}
            </div>
            )}

            {/* UNIFIED CALL TO ACTION */}
            <div className="pt-8 mt-auto w-full space-y-2.5">
              {!isDesignMode && outOfStock ? (
                <button
                  type="button"
                  disabled
                  className="w-full min-h-[44px] py-4 rounded-[var(--co-radius,var(--radius-storefront,12px))] text-sm font-semibold bg-[var(--brand-surface-subtle,#f2f4f5)] text-[var(--brand-text-muted,#787574)] border border-[var(--brand-border,#ebebeb)] cursor-not-allowed"
                >
                  {soldOutLabel}
                </button>
              ) : !isDesignMode && totalQuantity > 0 && !hasOptions ? (
                <div className="w-full flex justify-center">
                  <div className="inline-flex items-center border border-[var(--brand-border-strong,#d1d5db)] rounded-full justify-center">
                    <button
                      type="button"
                      onClick={handleDecrement}
                      className="p-3 text-[var(--co-brand,var(--color-brand-primary))] hover:bg-[var(--co-brand,var(--color-brand-primary))] hover:text-[var(--co-brand-fg,#ffffff)] rounded-l-full transition-colors cursor-pointer"
                      aria-label="Decrease quantity"
                    >
                      <MinusIcon className="w-4 h-4" />
                    </button>
                    <span className="px-4 py-2 text-sm text-[var(--co-brand,var(--color-brand-primary))] font-semibold tabular-nums">
                      {totalQuantity}
                    </span>
                    <button
                      type="button"
                      onClick={handleIncrement}
                      className="p-3 text-[var(--co-brand,var(--color-brand-primary))] hover:bg-[var(--co-brand,var(--color-brand-primary))] hover:text-[var(--co-brand-fg,#ffffff)] rounded-r-full transition-colors cursor-pointer"
                      aria-label="Increase quantity"
                    >
                      <PlusIcon className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ) : (
                <OS2CanvasButton
                  id={ctaId}
                  canvas={canvas}
                  defaultText={hasOptions ? "Select Options" : "Add to Bag"}
                  supportsLink={false}
                  defaultIconName="shopping-cart"
                  icon={<ShoppingCartIcon className="w-5 h-5 shrink-0" />}
                  iconPosition="left"
                  onLiveClick={handleAddToCart}
                  className="w-full py-4 rounded-[var(--co-radius,var(--radius-storefront,12px))] text-sm flex items-center justify-center gap-3 shadow-sm transition-[opacity,transform] duration-150"
                  style={{
                    display: "block",
                    width: "100%",
                    backgroundColor: "var(--co-brand, var(--color-brand-primary))",
                    color: "var(--co-brand-fg, #ffffff)",
                    fontFamily: "var(--font-body, inherit)",
                    fontWeight: "600",
                  }}
                  resizable={true}
                  minWidth={140}
                  maxWidth={600}
                />
              )}

              {showBuyNow && (!outOfStock || isDesignMode) && (
                <OS2CanvasButton
                  id={buyNowId}
                  canvas={canvas}
                  label="Buy Now Button"
                  defaultText={buyNowLabel}
                  supportsLink={false}
                  disabled={!isDesignMode && outOfStock}
                  onLiveClick={handleBuyNow}
                  className="w-full min-h-[44px] py-3.5 px-5 rounded-[var(--co-radius,var(--radius-storefront,12px))] border border-[var(--co-brand-border,var(--color-brand-primary))] bg-[var(--brand-surface,#ffffff)] text-[var(--brand-text,#0f0e0d)] hover:bg-[var(--brand-surface-hover,#f8fafc)] text-sm font-semibold active:scale-[0.96] transition-[background-color,border-color,color,transform] duration-150 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer flex items-center justify-center"
                  style={{
                    display: "block",
                    width: "100%",
                    color: "var(--brand-text, #0f0e0d)",
                    borderColor: "var(--co-brand-border, var(--color-brand-primary))",
                    borderWidth: "1px",
                    borderStyle: "solid",
                    fontFamily: "var(--font-body, inherit)",
                    fontWeight: "600",
                  }}
                  resizable={false}
                  movable={false}
                />
              )}
            </div>

            {/* Share actions (live + design preview) */}
            {showShareButtons && (canonicalShareUrl || isDesignMode) && (
              <div className="flex flex-wrap items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={isDesignMode ? undefined : handleCopyShareLink}
                  aria-label="Copy product link"
                  className="inline-flex items-center gap-1.5 min-h-[44px] @md:min-h-0 @md:h-9 px-3.5 rounded-full border border-[var(--brand-border-strong,#d1d5db)] bg-[var(--brand-surface,#f8fbfd)] text-xs font-medium text-[var(--brand-text,#1f2937)] hover:bg-[var(--brand-surface-hover,#f1f5f9)] active:scale-[0.96] transition-[background-color,transform] duration-150 cursor-pointer"
                >
                  {copiedShareLink ? (
                    <>
                      <CheckIcon
                        className="w-3.5 h-3.5 text-[var(--color-brand-primary)]"
                        strokeWidth={1.75}
                      />
                      <span>Link copied</span>
                    </>
                  ) : (
                    <>
                      <CopyIcon className="w-3.5 h-3.5" strokeWidth={1.6} />
                      <span>{copyLinkLabel}</span>
                    </>
                  )}
                </button>
                {(whatsappShareHref || isDesignMode) && (
                  <a
                    href={whatsappShareHref || "#"}
                    data-analytics-product-id={activeProduct.id}
                    target={isDesignMode ? undefined : "_blank"}
                    rel={isDesignMode ? undefined : "noopener noreferrer"}
                    onClick={isDesignMode ? (e) => e.preventDefault() : undefined}
                    aria-label={whatsappShareLabel}
                    className="inline-flex items-center gap-1.5 min-h-[44px] @md:min-h-0 @md:h-9 px-3.5 rounded-full border border-[var(--brand-border-strong,#d1d5db)] bg-[var(--brand-surface,#f8fbfd)] text-xs font-medium text-[var(--brand-text,#1f2937)] hover:bg-[var(--brand-surface-hover,#f1f5f9)] active:scale-[0.96] transition-[background-color,transform] duration-150"
                  >
                    <MessageCircleIcon className="w-3.5 h-3.5" strokeWidth={1.6} />
                    <span>{whatsappShareLabel}</span>
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* RECOMMENDED PRODUCTS */}
      {showRecommended && activeRecommended.length > 0 && (
        <div className="w-full px-4 @md:px-8">
          <div className="max-w-[var(--layout-frame-width,1200px)] mx-auto mt-16 @lg:mt-24 mb-8 border-t border-[var(--brand-border,#e5e7eb)] pt-10 @container">
            <OS2CanvasText
              id={recommendedHeadingId}
              canvas={canvas}
              as="h2"
              defaultText="Recommended Items"
              wrapperClassName="mb-6"
              className="text-lg font-semibold text-[var(--brand-text,#1f2937)] block"
              style={{ fontFamily: "var(--font-heading, inherit)" }}
              resizable={true}
              minWidth={150}
              maxWidth={500}
            />
            <div
              className={`grid ${gridColsClass(recommendedColumns)} gap-4 @sm:gap-6`}
            >
              {activeRecommended.slice(0, recommendedLimit).map((rec) => (
                <ProductCard
                  key={rec.id}
                  product={rec}
                  storeSlug={storeSlug}
                  isDesignMode={isDesignMode}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {!isDesignMode && (
        <MobileLayoutStyles
          layout={layout}
          ids={[
            productTitleId,
            productPriceId,
            productDescId,
            descHeadingId,
            optionsHeadingId,
            ctaId,
            buyNowId,
            recommendedHeadingId,
          ]}
        />
      )}
    </div>
  );
}

export function RichTextSection({
  sectionId,
  settings,
  canvas,
  storeData,
  storeSlug,
  routeEntity,
  isDesignMode,
}: OS2SectionRenderProps) {
  const paddingY =
    typeof settings.paddingY === "string" ? settings.paddingY : "normal";
  const bgColor =
    typeof settings.backgroundColor === "string" && settings.backgroundColor
      ? settings.backgroundColor
      : "var(--brand-bg, #ffffff)";
  const showCta = settings.showCta !== false;
  const alignment =
    settings.alignment === "center"
      ? "items-center text-center"
      : settings.alignment === "right"
        ? "items-end text-right"
        : "items-start text-left";
  const maxWidthClass =
    settings.maxWidth === "narrow"
      ? "max-w-[680px]"
      : settings.maxWidth === "wide"
        ? "max-w-[1200px]"
        : "max-w-[900px]";

  const headingDefault =
    routeEntity.kind === "custom-page" && routeEntity.title
      ? routeEntity.title
      : "Curated With Purpose";
  const bodyDefault = `Welcome to ${storeData.store_name || "our store"}. Use this section to share brand stories, policies, shipping information, or special announcements.`;

  const headingId = `${sectionId}-heading`;
  const bodyId = `${sectionId}-body`;
  const ctaId = `${sectionId}-cta`;
  const layout = canvasToLayoutShape(canvas);

  return (
    <section
      className={`w-full ${paddingYClass(paddingY)}`}
      style={{
        backgroundColor: bgColor,
        fontFamily: "var(--font-body, inherit)",
      }}
    >
      <div className={`${maxWidthClass} mx-auto px-4 @sm:px-6 flex flex-col gap-5 min-w-0 ${alignment}`}>
        <OS2CanvasText
          id={headingId}
          canvas={canvas}
          as="h2"
          defaultText={headingDefault}
          className="text-2xl @md:text-3xl font-semibold text-[var(--brand-text,#1f2937)] tracking-tight block break-words w-full"
          style={{ fontFamily: "var(--font-heading, inherit)" }}
          resizable={true}
          minWidth={160}
          maxWidth={720}
        />
        <OS2CanvasText
          id={bodyId}
          canvas={canvas}
          as="p"
          defaultText={bodyDefault}
          className="text-sm @md:text-base text-[var(--color-text-secondary,#4b5563)] leading-relaxed block break-words w-full"
          style={{ fontFamily: "var(--font-body, inherit)" }}
          resizable={true}
          minWidth={200}
          maxWidth={820}
        />
        {showCta && (
          <div className="pt-2">
            <OS2CanvasButton
              id={ctaId}
              canvas={canvas}
              defaultText="Browse Catalog"
              defaultHref="/categories"
              storeSlug={storeSlug}
              defaultIconName="arrow-right"
              iconPosition="right"
              className="flex items-center justify-center gap-2 px-8 py-3.5 rounded-full shadow-sm"
              style={{
                color: "var(--co-brand-fg, #ffffff)",
                backgroundColor: "var(--co-brand, var(--brand-primary, #f97316))",
                fontFamily: "var(--font-body, inherit)",
                fontWeight: "600",
              }}
              resizable={true}
              minWidth={120}
              maxWidth={360}
            />
          </div>
        )}
      </div>

      {!isDesignMode && (
        <MobileLayoutStyles layout={layout} ids={[headingId, bodyId, ctaId]} />
      )}
    </section>
  );
}
