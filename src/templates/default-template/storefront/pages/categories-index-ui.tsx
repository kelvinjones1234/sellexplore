"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { PackageOpenIcon, SearchIcon, XIcon } from "@/src/components/icons";
import {
  buildCatalogFromStore,
  mapCategory,
  mapProduct,
  UIProduct,
} from "@/src/storefront-core/catalog";
import {
  PREVIEW_SAMPLE_CATEGORIES,
  PREVIEW_SAMPLE_PRODUCTS,
} from "@/src/storefront-core/preview-sample-catalog";
import ProductCardUI from "../sections/product-card-ui";
import FloatingLabelSelect from "@/src/components/floating-label-select";
import FloatingLabelInput from "@/src/components/floating-label-input";
import {
  gridColsClass,
  MobileLayoutStyles,
  normalizeBackgroundAnimation,
  resolveSpatialStyles,
  resolveTextStyles,
} from "@/src/storefront-core/layout-utils";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import { DecoupledNode } from "@/src/storefront-core/decoupled-node";
import {
  useResolvedContent,
  useScaledTextStyle,
} from "@/src/storefront-core/use-scaled-text-style";
import { renderOverlay } from "@/src/storefront-core/overlay-presets";

interface CategoriesIndexUIProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  storeData?: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  customLayout?: any;
  storeSlug?: string;
  isPreview?: boolean;
}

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

export default function CategoriesIndexUI({
  storeData,
  customLayout,
  storeSlug = storeData?.slug || "store",
  isPreview = false,
}: CategoriesIndexUIProps) {
  const resolveStoreHref = useStorefrontHref(storeSlug);
  const layout = customLayout || {};
  const sectionProps = layout.sectionProps || {};
  const sectionId = "categories-page-1";
  const heroProps = sectionProps[sectionId] || {};

  const title = useResolvedContent(
    layout,
    `${sectionId}-title`,
    "Browse Categories",
  );
  const subtitle = useResolvedContent(
    layout,
    `${sectionId}-subtitle`,
    "Explore every category and find exactly what you're looking for.",
  );
  const emptyLabel = useResolvedContent(
    layout,
    `${sectionId}-empty`,
    "No products match your filter.",
  );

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
  const { ref: emptyRef, style: emptyStyle } = useScaledTextStyle(
    layout,
    `${sectionId}-empty`,
    {
      fontFamily: "var(--font-body, inherit)",
      ...resolveTextStyles(layout, `${sectionId}-empty`),
      ...resolveSpatialStyles(layout, `${sectionId}-empty`),
    },
  );

  const heroImages: string[] =
    Array.isArray(heroProps.backgroundImages) &&
    heroProps.backgroundImages.length > 0
      ? heroProps.backgroundImages
      : heroProps.backgroundImage
        ? [heroProps.backgroundImage]
        : [DEFAULT_BANNER_IMAGE];
  const animationStyle = normalizeBackgroundAnimation(
    heroProps.backgroundAnimation,
    "crossfade",
  );
  const activeOverlay =
    (heroProps.overlayStyle as string | undefined) || "frosted-glass";
  const activeOverlayOpacity =
    typeof heroProps.overlayOpacity === "number"
      ? heroProps.overlayOpacity
      : undefined;
  const bannerHeight =
    (heroProps.height as string | undefined) ||
    "min-h-[240px] @md:min-h-[320px] lg:min-h-[35vh]";
  const columns = Number(heroProps.columns ?? 5);
  const showSearchBar = heroProps.showSearchBar !== false;

  const rawPos = heroProps.position || "left";
  const posCfg =
    typeof rawPos === "string"
      ? { desktop: rawPos, mobile: rawPos }
      : (rawPos as { desktop?: string; mobile?: string });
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

  const [heroIndex, setHeroIndex] = useState(0);

  useEffect(() => {
    if (heroImages.length <= 1 || animationStyle === "none") return;
    const timer = setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % heroImages.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [heroImages.length, animationStyle]);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const globalTemplate = (storeData?.configuration?.globalTemplate as any) || {};
  const accent = globalTemplate.primaryColor || "#f97316";

  const catalog = useMemo(() => buildCatalogFromStore(storeData), [storeData]);

  const products: UIProduct[] = useMemo(() => {
    const mapped = (catalog?.products ?? []).map(mapProduct);
    return isPreview && mapped.length === 0 ? PREVIEW_SAMPLE_PRODUCTS : mapped;
  }, [catalog, isPreview]);
  const categories = useMemo(() => {
    const mapped = (catalog?.categories ?? []).map(mapCategory);
    return isPreview && mapped.length === 0 ? PREVIEW_SAMPLE_CATEGORIES : mapped;
  }, [catalog, isPreview]);

  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | number>(
    "all",
  );

  const normalizedQuery = query.trim().toLowerCase();

  const filterOptions = [
    { value: "all", label: "All Categories" },
    ...categories.map((c) => ({
      value: c.name,
      label: c.name,
    })),
  ];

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

  if (heroProps.hidden) return null;

  return (
    <div className="@container w-full h-full min-h-screen bg-[var(--color-bg-primary)] pb-24 text-[var(--color-text-primary)]">
      {/* Header / Hero Banner */}
      <div
        className={`relative w-full ${bannerHeight} overflow-hidden bg-[var(--color-bg-secondary)] flex items-center`}
      >
        <div className="absolute inset-0">
          {heroImages.map((img, idx) => {
            const isActive = idx === heroIndex;
            const isKenBurns = animationStyle === "ken-burns";
            return (
              <img
                key={idx}
                src={img}
                alt={`Categories banner ${idx + 1}`}
                className="absolute inset-0 w-full h-full object-cover pointer-events-none transform-gpu"
                style={{
                  opacity: isActive ? 1 : 0,
                  transform:
                    isActive && isKenBurns ? "scale(1.1)" : "scale(1)",
                  transition: `opacity 1s ease-in-out, transform ${isKenBurns ? "6s ease-out" : "0s"}`,
                  zIndex: isActive ? 1 : 0,
                }}
              />
            );
          })}
          {renderOverlay(activeOverlay, {
            accentGradient:
              "from-[var(--color-brand-primary)] to-[var(--color-brand-dark)]",
            opacity: activeOverlayOpacity,
          })}
        </div>

        <div
          className={`relative z-20 max-w-[1200px] w-full mx-auto px-4 @sm:px-6 py-10 @md:py-14 flex flex-col justify-center ${bannerAlign}`}
        >
          <nav
            aria-label="Breadcrumb"
            className="text-xs mb-4 flex items-center gap-1.5 text-white/70 uppercase tracking-wider font-semibold"
          >
            <Link
              href={resolveStoreHref("/")}
              className="hover:text-white transition-colors"
            >
              Home
            </Link>
            <span aria-hidden className="text-white/40">
              /
            </span>
            <span className="text-white">Categories</span>
          </nav>

          <DecoupledNode
            hidden={Boolean(layout?.isHidden?.[`${sectionId}-title`])}
            display="block"
            wrapperClassName="mb-3"
            placeholder={
              <h1
                className="text-3xl @sm:text-4xl @md:text-5xl font-extrabold text-white tracking-tight drop-shadow-sm block"
                style={{
                  fontFamily: titleStyle.fontFamily,
                  fontWeight: titleStyle.fontWeight,
                  fontStyle: titleStyle.fontStyle,
                  textTransform: titleStyle.textTransform,
                  lineHeight: titleStyle.lineHeight,
                  letterSpacing: titleStyle.letterSpacing,
                  fontSize: titleStyle.fontSize,
                }}
              >
                {title || "\u00A0"}
              </h1>
            }
          >
            <h1
              data-layout-node={`${sectionId}-title`}
              ref={titleRef}
              className="text-3xl @sm:text-4xl @md:text-5xl font-extrabold text-white tracking-tight drop-shadow-sm block"
              style={{
                ...titleStyle,
                position: "absolute",
                top: 0,
                left: 0,
                width: titleStyle.width ?? "100%",
                minHeight: titleStyle.height,
                margin: 0,
              }}
            >
              {title}
            </h1>
          </DecoupledNode>

          <DecoupledNode
            hidden={Boolean(layout?.isHidden?.[`${sectionId}-subtitle`])}
            display="block"
            wrapperClassName="max-w-2xl"
            placeholder={
              <p
                className="text-sm @sm:text-base @md:text-lg text-white/90 drop-shadow-sm leading-relaxed block"
                style={{
                  fontFamily: subtitleStyle.fontFamily,
                  fontWeight: subtitleStyle.fontWeight,
                  fontStyle: subtitleStyle.fontStyle,
                  textTransform: subtitleStyle.textTransform,
                  lineHeight: subtitleStyle.lineHeight,
                  letterSpacing: subtitleStyle.letterSpacing,
                  fontSize: subtitleStyle.fontSize,
                }}
              >
                {subtitle || "\u00A0"}
              </p>
            }
          >
            <p
              data-layout-node={`${sectionId}-subtitle`}
              ref={subtitleRef}
              className="text-sm @sm:text-base @md:text-lg text-white/90 drop-shadow-sm leading-relaxed block"
              style={{
                ...subtitleStyle,
                position: "absolute",
                top: 0,
                left: 0,
                width: subtitleStyle.width ?? "100%",
                minHeight: subtitleStyle.height,
                margin: 0,
              }}
            >
              {subtitle}
            </p>
          </DecoupledNode>
        </div>
      </div>

      {/* Sticky Filter Bar */}
      {showSearchBar && (
        <div
          className="sticky z-30 border-b border-[var(--color-border-default)] bg-[var(--color-bg-primary)]/90 backdrop-blur-lg shadow-sm"
          style={{ top: "var(--preview-banner-height, 0px)" }}
        >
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
      )}

      <div className="max-w-[1200px] mx-auto px-4 @sm:px-6 py-8 @md:py-10">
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
              className="text-sm font-medium text-[#6b7280] tabular-nums"
              style={{
                fontFamily: "var(--font-body, inherit)",
                ...resolveTextStyles(layout, `${sectionId}-results`),
              }}
            >
              Showing {filteredProducts.length}{" "}
              {filteredProducts.length === 1 ? "result" : "results"}
            </span>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 bg-[var(--color-bg-surface)] rounded-2xl border border-[var(--color-border-default)] shadow-sm">
              <div className="p-4 bg-[var(--color-bg-primary)] rounded-full shadow-sm mb-4">
                <PackageOpenIcon className="w-10 h-10 text-[var(--color-text-muted)]" />
              </div>
              <DecoupledNode
                hidden={Boolean(layout?.isHidden?.[`${sectionId}-empty`])}
                display="inline-block"
                placeholder={
                  <p
                    className="text-[var(--color-text-secondary)] text-base font-medium block whitespace-nowrap"
                    style={{
                      fontFamily: emptyStyle.fontFamily,
                      fontWeight: emptyStyle.fontWeight,
                      fontStyle: emptyStyle.fontStyle,
                      textTransform: emptyStyle.textTransform,
                      lineHeight: emptyStyle.lineHeight,
                      letterSpacing: emptyStyle.letterSpacing,
                      fontSize: emptyStyle.fontSize,
                    }}
                  >
                    {emptyLabel || "\u00A0"}
                  </p>
                }
              >
                <p
                  data-layout-node={`${sectionId}-empty`}
                  ref={emptyRef}
                  className="text-[var(--color-text-secondary)] text-base font-medium block"
                  style={{
                    ...emptyStyle,
                    position: "absolute",
                    top: 0,
                    left: 0,
                    width: emptyStyle.width ?? "100%",
                    minHeight: emptyStyle.height,
                    margin: 0,
                  }}
                >
                  {emptyLabel}
                </p>
              </DecoupledNode>
              {(query || selectedCategory !== "all") && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setSelectedCategory("all");
                  }}
                  className="mt-5 px-5 py-2 text-sm font-semibold text-[var(--color-on-brand)] bg-[var(--color-brand-primary)] rounded-full hover:bg-[var(--color-brand-hover)] transition-colors shadow-sm"
                >
                  Clear all filters
                </button>
              )}
            </div>
          ) : (
            <div className={`grid ${gridColsClass(columns)} gap-4 @sm:gap-6`}>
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
        ids={[
          `${sectionId}-title`,
          `${sectionId}-subtitle`,
          `${sectionId}-empty`,
        ]}
      />
    </div>
  );
}
