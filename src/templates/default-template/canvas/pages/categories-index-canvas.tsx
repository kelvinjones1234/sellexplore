"use client";

import { useEffect, useState } from "react";
import { PackageOpenIcon, SearchIcon, XIcon } from "@/src/components/icons";
import ProductCardCanvas, {
  CanvasCardProduct,
} from "../sections/product-card-canvas";
import { useBuilderStore } from "@/src/builder/store/use-builder-store";
import CanvasSectionWrapper from "@/src/builder/canvas-section-wrapper";
import FloatingLabelInput from "@/src/components/floating-label-input";
import FloatingLabelSelect from "@/src/components/floating-label-select";
import EditableText from "@/src/builder/editable-text";
import { renderOverlay } from "@/src/storefront-core/overlay-presets";
import {
  gridColsClass,
  normalizeBackgroundAnimation,
} from "@/src/storefront-core/layout-utils";
import { mapCategory, mapProduct } from "@/src/storefront-core/catalog";

interface MockCategory {
  id: string | number;
  name: string;
  image?: string | null;
  slug: string;
}

const MOCK_CATEGORIES: MockCategory[] = [
  {
    id: 1,
    name: "Electronics",
    slug: "electronics",
    image:
      "https://images.unsplash.com/photo-1498049794561-7780e7231661?w=800&q=80",
  },
  {
    id: 2,
    name: "Apparel & Fashion",
    slug: "apparel",
    image:
      "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=800&q=80",
  },
  {
    id: 3,
    name: "Home & Living",
    slug: "home-living",
    image:
      "https://images.unsplash.com/photo-1484154218962-a197022b5858?w=800&q=80",
  },
  {
    id: 4,
    name: "Sports & Outdoors",
    slug: "sports",
    image:
      "https://images.unsplash.com/photo-1517649763962-0c623066013b?w=800&q=80",
  },
  {
    id: 5,
    name: "Beauty & Health",
    slug: "beauty",
    image:
      "https://images.unsplash.com/photo-1522335789203-aabd1fc54c28?w=800&q=80",
  },
];

const MOCK_PRODUCTS: CanvasCardProduct[] = [
  {
    id: "r1",
    name: "Premium Wireless Headphones",
    price: 299.99,
    discount_price: 249.99,
    image:
      "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&q=80",
    category: "Electronics",
  },
  {
    id: "r2",
    name: "Minimalist Watch",
    price: 145,
    image:
      "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&q=80",
    category: "Apparel & Fashion",
  },
  {
    id: "r3",
    name: "Smart Fitness Tracker",
    price: 89.99,
    image:
      "https://images.unsplash.com/photo-1575311373937-040b8e1fd5b0?w=800&q=80",
    category: "Electronics",
  },
  {
    id: "r4",
    name: "Leather Crossbody Bag",
    price: 195,
    image:
      "https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=800&q=80",
    category: "Apparel & Fashion",
  },
  {
    id: "r5",
    name: "Polarized Sunglasses",
    price: 120,
    discount_price: 96,
    image:
      "https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=800&q=80",
    category: "Apparel & Fashion",
  },
  {
    id: "r6",
    name: "Ceramic Table Lamp",
    price: 68,
    image:
      "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=800&q=80",
    category: "Home & Living",
  },
  {
    id: "r7",
    name: "Yoga Mat",
    price: 45,
    image:
      "https://images.unsplash.com/photo-1601925260368-ae2f83cf8b7f?w=800&q=80",
    category: "Sports & Outdoors",
  },
  {
    id: "r8",
    name: "Vitamin C Serum",
    price: 32,
    image:
      "https://images.unsplash.com/photo-1556228720-195a672e8a03?w=800&q=80",
    category: "Beauty & Health",
  },
];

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

const EMPTY_PROPS: Record<string, unknown> = {};

export default function CategoriesIndexCanvas() {
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | number>(
    "all",
  );
  const [heroIndex, setHeroIndex] = useState(0);

  const sectionId = "categories-page-1";
  const heroProps = useBuilderStore(
    (state) => state.sectionProps[sectionId] || EMPTY_PROPS,
  );
  const storeCatalog = useBuilderStore((s) => s.storeCatalog);
  const previewDataMode = useBuilderStore((s) => s.previewDataMode);

  const isLive =
    previewDataMode === "live" && Boolean(storeCatalog?.products?.length);

  const resolvedCategories = isLive
    ? storeCatalog!.categories.map(mapCategory)
    : MOCK_CATEGORIES;

  const resolvedProducts: CanvasCardProduct[] = isLive
    ? storeCatalog!.products.map(mapProduct).map((p) => ({
        id: p.id,
        name: p.name,
        price: p.price,
        discount_price: p.discount_price,
        image: p.image,
        category: p.category,
      }))
    : MOCK_PRODUCTS;

  const heroImages =
    Array.isArray(heroProps.backgroundImages) &&
    heroProps.backgroundImages.length > 0
      ? (heroProps.backgroundImages as string[])
      : heroProps.backgroundImage
        ? [heroProps.backgroundImage as string]
        : [DEFAULT_BANNER_IMAGE];

  const animationStyle = normalizeBackgroundAnimation(
    heroProps.backgroundAnimation,
    "crossfade",
  );
  const activeOverlayStyle =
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

  useEffect(() => {
    if (heroImages.length <= 1 || animationStyle === "none") return;
    const timer = setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % heroImages.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [heroImages.length, animationStyle]);

  const effectiveCategory =
    selectedCategory === "all" ||
    resolvedCategories.some((c) => c.name === selectedCategory)
      ? selectedCategory
      : "all";

  const normalizedQuery = query.trim().toLowerCase();

  const filterOptions = [
    { value: "all", label: "All Categories" },
    ...resolvedCategories.map((c) => ({
      value: c.name,
      label: c.name,
    })),
  ];

  const selectedCategoryName =
    effectiveCategory === "all"
      ? "All Products"
      : (resolvedCategories.find((c) => c.name === effectiveCategory)?.name ??
        "Products");

  const filteredProducts = resolvedProducts.filter((p) => {
    if (effectiveCategory !== "all" && p.category !== effectiveCategory) {
      return false;
    }
    if (!normalizedQuery) return true;
    return `${p.name} ${p.category ?? ""}`
      .toLowerCase()
      .includes(normalizedQuery);
  });

  return (
    <CanvasSectionWrapper sectionId={sectionId} pageId="categories-index">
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
            {renderOverlay(activeOverlayStyle, {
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
              <span className="cursor-default">Home</span>
              <span aria-hidden className="text-white/40">
                /
              </span>
              <span className="text-white">Categories</span>
            </nav>

            <EditableText
              id={`${sectionId}-title`}
              as="h1"
              defaultText="Browse Categories"
              className="text-3xl @sm:text-4xl @md:text-5xl font-extrabold text-white tracking-tight drop-shadow-sm mb-3 block"
              resizable={true}
              minWidth={200}
              maxWidth={800}
            />

            <EditableText
              id={`${sectionId}-subtitle`}
              as="p"
              defaultText="Explore every category and find exactly what you're looking for."
              className="max-w-2xl text-sm @sm:text-base @md:text-lg text-white/90 drop-shadow-sm leading-relaxed block"
              resizable={true}
              minWidth={200}
              maxWidth={700}
            />
          </div>
        </div>

        {/* Sticky Filter Bar */}
        {showSearchBar && (
          <div className="sticky top-0 z-30 border-b border-[var(--color-border-default)] bg-white/90 backdrop-blur-lg shadow-sm">
            <div className="max-w-[1200px] mx-auto px-4 @sm:px-6 py-3.5 flex flex-col gap-3 @md:flex-row @md:items-center @md:gap-5">
              <div className="relative flex-1 min-w-0">
                <FloatingLabelInput
                  type="text"
                  name="productSearch"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search products..."
                  aria-label="Search products"
                />
                {query ? (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full hover:bg-[#f1f5f9] text-[#9ca3af] transition-colors"
                  >
                    <XIcon className="w-3.5 h-3.5" strokeWidth={2.5} />
                  </button>
                ) : (
                  <SearchIcon
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#9ca3af]"
                    strokeWidth={2}
                  />
                )}
              </div>

              <div className="w-full @md:w-[16rem] flex-none">
                <FloatingLabelSelect
                  name="categoryFilter"
                  value={effectiveCategory}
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
              <h2 className="text-xl @md:text-2xl font-bold text-[#1f2937] tracking-tight">
                {selectedCategoryName}
              </h2>
              <span className="text-sm font-medium text-[#6b7280] tabular-nums">
                Showing {filteredProducts.length}{" "}
                {filteredProducts.length === 1 ? "result" : "results"}
              </span>
            </div>

            {filteredProducts.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 bg-[#f8fbfd] rounded-2xl border border-[#e5e7eb] shadow-sm">
                <div className="p-4 bg-white rounded-full shadow-sm mb-4">
                  <PackageOpenIcon className="w-10 h-10 text-[#9ca3af]" />
                </div>
                <EditableText
                  id={`${sectionId}-empty`}
                  as="p"
                  defaultText="No products match your filter."
                  className="text-[#4b5563] text-base font-medium block"
                  resizable={false}
                />
                {(query || effectiveCategory !== "all") && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      setSelectedCategory("all");
                    }}
                    className="mt-5 px-5 py-2 text-sm font-semibold text-white bg-[var(--color-brand-primary)] rounded-full hover:bg-[var(--color-brand-hover)] transition-colors shadow-sm"
                  >
                    Clear all filters
                  </button>
                )}
              </div>
            ) : (
              <div className={`grid ${gridColsClass(columns)} gap-4 @sm:gap-6`}>
                {filteredProducts.map((product) => (
                  <ProductCardCanvas key={product.id} product={product} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </CanvasSectionWrapper>
  );
}
