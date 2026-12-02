"use client";

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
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
import { useOptionalCart } from "@/src/context/cart-context";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import { getProductUrl } from "@/src/lib/site";
import { buildProductWhatsAppShareUrl } from "@/src/lib/whatsapp";
import { formatNaira } from "@/src/storefront-core/product";
import { mapCategory, mapProduct, type UIProduct } from "@/src/storefront-core/catalog";
import { BUILDER_CANVAS_WIDTH, DESIGN_WIDTH } from "@/src/storefront-core/design-constants";
import {
  gridColsClass,
  MobileLayoutStyles,
  normalizeBackgroundAnimation,
  paddingYClass,
} from "@/src/storefront-core/layout-utils";
import OptionModal from "@/src/storefront-core/option-modal";
import { renderOverlay } from "@/src/storefront-core/overlay-presets";
import {
  canvasToLayoutShape,
  OS2CanvasButton,
  OS2CanvasText,
} from "@/src/storefront-core/os2/canvas-primitives";
import { useOS2Editor } from "@/src/storefront-core/os2/editor-context";
import {
  PREVIEW_SAMPLE_CATEGORIES,
  PREVIEW_SAMPLE_PRODUCTS,
} from "@/src/storefront-core/preview-sample-catalog";
import type { Product } from "@/src/storefront-core/product";
import { useMediaQuery } from "@/src/storefront-core/use-scaled-text-style";
import type { OS2SectionRenderProps } from "@/src/templates/os2.types";
import {
  DEFAULT_CATEGORY,
  DEFAULT_CATEGORY_PRODUCTS,
} from "../shared/category-detail-defaults";
import ProductCard from "./product-card";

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

const MOCK_CATEGORIES_INDEX = [
  { id: "1", name: "Electronics", slug: "electronics" },
  { id: "2", name: "Apparel & Fashion", slug: "apparel" },
  { id: "3", name: "Home & Living", slug: "home-living" },
  { id: "4", name: "Sports & Outdoors", slug: "sports" },
  { id: "5", name: "Beauty & Health", slug: "beauty" },
];

const MOCK_CATEGORIES_PRODUCTS: UIProduct[] = [
  {
    id: "r1",
    name: "Premium Wireless Headphones",
    price: 299.99,
    discount_price: 249.99,
    image: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&q=80",
    category: "Electronics",
    categoryId: "1",
    quantity: 10,
    available: true,
    incoming: null,
  },
  {
    id: "r2",
    name: "Minimalist Watch",
    price: 145,
    discount_price: null,
    image: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&q=80",
    category: "Apparel & Fashion",
    categoryId: "2",
    quantity: 10,
    available: true,
    incoming: null,
  },
  {
    id: "r3",
    name: "Smart Fitness Tracker",
    price: 89.99,
    discount_price: null,
    image: "https://images.unsplash.com/photo-1575311373937-040b8e1fd5b0?w=800&q=80",
    category: "Electronics",
    categoryId: "1",
    quantity: 10,
    available: true,
    incoming: null,
  },
  {
    id: "r4",
    name: "Leather Crossbody Bag",
    price: 195,
    discount_price: null,
    image: "https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=800&q=80",
    category: "Apparel & Fashion",
    categoryId: "2",
    quantity: 10,
    available: true,
    incoming: null,
  },
  {
    id: "r5",
    name: "Polarized Sunglasses",
    price: 120,
    discount_price: 96,
    image: "https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=800&q=80",
    category: "Apparel & Fashion",
    categoryId: "2",
    quantity: 10,
    available: true,
    incoming: null,
  },
  {
    id: "r6",
    name: "Ceramic Table Lamp",
    price: 68,
    discount_price: null,
    image: "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=800&q=80",
    category: "Home & Living",
    categoryId: "3",
    quantity: 10,
    available: true,
    incoming: null,
  },
  {
    id: "r7",
    name: "Yoga Mat",
    price: 45,
    discount_price: null,
    image: "https://images.unsplash.com/photo-1601925260368-ae2f83cf8b7f?w=800&q=80",
    category: "Sports & Outdoors",
    categoryId: "4",
    quantity: 10,
    available: true,
    incoming: null,
  },
  {
    id: "r8",
    name: "Vitamin C Serum",
    price: 32,
    discount_price: null,
    image: "https://images.unsplash.com/photo-1556228720-195a672e8a03?w=800&q=80",
    category: "Beauty & Health",
    categoryId: "5",
    quantity: 10,
    available: true,
    incoming: null,
  },
];

export function CategoriesPageSection({
  sectionId,
  settings,
  canvas,
  catalog,
  storeSlug,
  isPreview,
  isDesignMode,
}: OS2SectionRenderProps) {
  const editor = useOS2Editor();
  const resolveStoreHref = useStorefrontHref(storeSlug);
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | number>("all");
  const [heroIndex, setHeroIndex] = useState(0);

  const catalogProductsList = catalog?.products;
  const catalogCategoriesList = catalog?.categories;
  const editorPreviewDataMode = editor.previewDataMode;

  const resolvedCategories = useMemo(() => {
    const raw = (catalogCategoriesList ?? []).map(mapCategory);
    if (isDesignMode) {
      return editorPreviewDataMode !== "sample" && raw.length > 0
        ? raw
        : MOCK_CATEGORIES_INDEX;
    }
    return isPreview && raw.length === 0 ? PREVIEW_SAMPLE_CATEGORIES : raw;
  }, [catalogCategoriesList, editorPreviewDataMode, isDesignMode, isPreview]);

  const resolvedProducts: UIProduct[] = useMemo(() => {
    const raw = (catalogProductsList ?? []).map(mapProduct);
    if (isDesignMode) {
      return editorPreviewDataMode !== "sample" && raw.length > 0
        ? raw
        : MOCK_CATEGORIES_PRODUCTS;
    }
    return isPreview && raw.length === 0 ? PREVIEW_SAMPLE_PRODUCTS : raw;
  }, [catalogProductsList, editorPreviewDataMode, isDesignMode, isPreview]);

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
  const activeOverlay =
    (settings.overlayStyle as string | undefined) || "classic-noir";
  const activeOverlayOpacity =
    typeof settings.overlayOpacity === "number"
      ? settings.overlayOpacity
      : undefined;
  const bannerHeight =
    (settings.height as string | undefined) ||
    "min-h-[240px] @md:min-h-[320px] lg:min-h-[35vh]";
  const columns = Number(settings.columns ?? 5);
  const showSearchBar = settings.showSearchBar !== false;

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
      { value: "all", label: "All Categories" },
      ...resolvedCategories.map((c) => ({ value: c.name, label: c.name })),
    ],
    [resolvedCategories],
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

  const titleId = `${sectionId}-title`;
  const subtitleId = `${sectionId}-subtitle`;
  const emptyId = `${sectionId}-empty`;
  const layout = canvasToLayoutShape(canvas);

  return (
    <div className="@container w-full h-full min-h-screen bg-[var(--color-bg-primary)] pb-24 text-[var(--color-text-primary)]">
      {/* Header / Hero Banner */}
      <div
        className={`relative w-full ${bannerHeight} overflow-hidden bg-[var(--color-bg-secondary)] flex items-center`}
      >
        <div className="absolute inset-0">
          {heroImages.map((img, idx) => {
            const isActive = idx === safeHeroIndex;
            const isKenBurns = animationStyle === "ken-burns";
            return (
              <img
                key={`${img}-${idx}`}
                src={img}
                alt={`Categories banner ${idx + 1}`}
                className="absolute inset-0 w-full h-full object-cover pointer-events-none transform-gpu"
                style={{
                  opacity: isActive ? 1 : 0,
                  transform: isActive && isKenBurns ? "scale(1.1)" : "scale(1)",
                  transition: `opacity 1s ease-in-out, transform ${
                    isKenBurns ? "6s ease-out" : "0s"
                  }`,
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
            {isDesignMode ? (
              <span>Home</span>
            ) : (
              <Link
                href={resolveStoreHref("/")}
                className="hover:text-white transition-colors"
              >
                Home
              </Link>
            )}
            <span aria-hidden className="text-white/40">
              /
            </span>
            <span className="text-white">Categories</span>
          </nav>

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
              <OS2CanvasText
                id={emptyId}
                canvas={canvas}
                as="p"
                defaultText="No products match your filter."
                display="inline-block"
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
                  className="mt-5 px-5 py-2 text-sm font-semibold text-white bg-[var(--color-brand-primary)] rounded-full hover:opacity-90 transition-opacity shadow-sm cursor-pointer"
                >
                  Clear all filters
                </button>
              )}
            </div>
          ) : (
            <div className={`grid ${gridColsClass(columns)} gap-4 @sm:gap-6`}>
              {filteredProducts.map((product) => (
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
      </div>

      {!isDesignMode && (
        <MobileLayoutStyles layout={layout} ids={[titleId, subtitleId, emptyId]} />
      )}
    </div>
  );
}

export function MainCategorySection({
  sectionId,
  settings,
  canvas,
  catalog,
  storeSlug,
  routeEntity,
  isDesignMode,
}: OS2SectionRenderProps) {
  const editor = useOS2Editor();
  const resolveStoreHref = useStorefrontHref(storeSlug);
  const isMobile = useMediaQuery("(max-width: 767.98px)");

  const columns = Number(settings.columns ?? 5);
  const showBreadcrumb = settings.showBreadcrumb !== false;
  const showItemCount = settings.showItemCount !== false;
  const activeOverlayStyle =
    (settings.overlayStyle as string | undefined) || "classic-noir";
  const activeOverlayOpacity =
    typeof settings.overlayOpacity === "number"
      ? settings.overlayOpacity
      : undefined;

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
    catImage = firstCat.image;
    const catProducts = catalog.products.filter((p) => p.categoryId === firstCat.id);
    gridProducts = (catProducts.length > 0 ? catProducts : catalog.products.slice(0, 5)).map(
      mapProduct,
    );
  }

  const activeImage =
    (Array.isArray(settings.backgroundImages) &&
      (settings.backgroundImages[0] as string)) ||
    (typeof settings.backgroundImage === "string" && settings.backgroundImage) ||
    catImage ||
    null;

  const layout = canvasToLayoutShape(canvas);
  const titleId = `${sectionId}-title`;
  const descId = `${sectionId}-description`;

  const descPosY = canvas?.positions?.[descId]?.desktop?.y;
  const heroContentRef = useRef<HTMLDivElement | null>(null);
  const descNodeRef = useRef<HTMLParagraphElement | null>(null);
  const [descOffset, setDescOffset] = useState<{ x: number; y: number } | null>(null);
  const descOffsetRef = useRef({ x: 0, y: 0 });

  useLayoutEffect(() => {
    if (isDesignMode || isMobile) return;
    if (!descPosY) return;
    const container = heroContentRef.current;
    const el = descNodeRef.current;
    if (!container || !el) return;
    const apply = () => {
      if (window.matchMedia("(max-width: 767.98px)").matches) return;
      const cr = container.getBoundingClientRect();
      const er = el.getBoundingClientRect();
      const rawLeft = er.left - descOffsetRef.current.x;
      const next = {
        x: Math.max(0, cr.left + 16 - rawLeft) * 0,
        y: descPosY,
      };
      descOffsetRef.current = next;
      setDescOffset(next);
    };
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(container);
    return () => ro.disconnect();
  }, [isDesignMode, isMobile, descPosY]);

  void BUILDER_CANVAS_WIDTH;
  void DESIGN_WIDTH;

  return (
    <div className="w-full min-h-[60vh] bg-[var(--color-bg-primary)] pt-[8rem] @container">
      {/* Category header / banner */}
      <div className="relative w-full overflow-hidden">
        {activeImage && (
          <div className="absolute inset-0">
            <img
              src={activeImage}
              alt={catName}
              className="w-full h-full object-cover pointer-events-none"
            />
            {renderOverlay(activeOverlayStyle, {
              accentGradient:
                "from-[var(--color-brand-primary)] to-[var(--color-brand-dark)]",
              opacity: activeOverlayOpacity,
            })}
          </div>
        )}
        <div
          ref={heroContentRef}
          className="relative z-20 max-w-[var(--layout-frame-width)] mx-auto px-4 @sm:px-6 py-14 @sm:py-20"
          style={{
            color: activeImage ? "#ffffff" : "var(--color-text-primary)",
            backgroundColor: activeImage ? undefined : "#f8fbfd",
          }}
        >
          {showBreadcrumb && (
            <nav
              aria-label="Breadcrumb"
              className="text-xs mb-3 flex items-center gap-1"
              style={{
                color: activeImage
                  ? "rgba(255,255,255,0.8)"
                  : "var(--color-text-muted)",
              }}
            >
              {isDesignMode ? (
                <span>Home</span>
              ) : (
                <Link href={resolveStoreHref("/")} className="hover:opacity-80">
                  Home
                </Link>
              )}
              <span aria-hidden>›</span>
              {isDesignMode ? (
                <span>Categories</span>
              ) : (
                <Link
                  href={resolveStoreHref("/categories")}
                  className="hover:opacity-80"
                >
                  Categories
                </Link>
              )}
              <span aria-hidden>›</span>
              <span className="font-medium">{catName}</span>
            </nav>
          )}
          <OS2CanvasText
            id={titleId}
            canvas={canvas}
            as="h1"
            defaultText={catName}
            display="inline-block"
            wrapperClassName="mb-2 block @md:inline-block align-top"
            className="text-2xl @sm:text-4xl font-bold block"
            resizable={true}
            minWidth={160}
            maxWidth={700}
          />
          {catDescription && (
            <div
              ref={descNodeRef}
              style={
                !isMobile && descOffset
                  ? { transform: `translate(${descOffset.x}px, ${descOffset.y}px)` }
                  : undefined
              }
            >
              <OS2CanvasText
                id={descId}
                canvas={canvas}
                as="p"
                defaultText={catDescription}
                className="max-w-xl text-sm @sm:text-base opacity-90 block"
                resizable={true}
                minWidth={200}
                maxWidth={600}
              />
            </div>
          )}
          {showItemCount && (
            <p className="mt-2 text-sm tabular-nums" style={{ opacity: 0.85 }}>
              {gridProducts.length} {gridProducts.length === 1 ? "item" : "items"}
            </p>
          )}
        </div>
      </div>

      {/* Product grid */}
      <section className="max-w-[var(--layout-frame-width)] mx-auto px-4 @sm:px-6 py-8">
        {gridProducts.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 bg-[#f8fbfd] rounded-lg border border-[#e5e7eb]">
            <PackageOpenIcon className="w-12 h-12 text-[#9ca3af] mb-3" />
            <p className="text-[#4b5563] text-sm font-medium">
              No items in this category yet.
            </p>
            {!isDesignMode && (
              <Link
                href={resolveStoreHref("/")}
                className="mt-4 text-sm font-semibold hover:opacity-80 transition-opacity"
                style={{ color: "var(--color-brand-primary)" }}
              >
                Back to home
              </Link>
            )}
          </div>
        ) : (
          <div className={`grid ${gridColsClass(columns)} gap-4 @sm:gap-6`}>
            {gridProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                storeSlug={storeSlug}
                isDesignMode={isDesignMode}
              />
            ))}
          </div>
        )}
      </section>

      {!isDesignMode && <MobileLayoutStyles layout={layout} ids={[titleId, descId]} />}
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

function catalogToDetail(p: {
  id: string;
  name: string;
  price: string;
  discountPrice: string | null;
  quantity: number;
  description?: string | null;
  categoryName?: string | null;
  image?: string | null;
}): Product {
  return {
    id: p.id,
    name: p.name,
    price: Number(p.price) || 0,
    discount_price: p.discountPrice != null ? Number(p.discountPrice) : null,
    quantity: p.quantity,
    description: p.description ?? undefined,
    category: p.categoryName ? { name: p.categoryName } : null,
    images: p.image ? [{ image: p.image, is_thumbnail: true }] : [],
    options: [],
  };
}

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
  const cartCtx = useOptionalCart();
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [copiedShareLink, setCopiedShareLink] = useState(false);
  const [optionModalProduct, setOptionModalProduct] = useState<Product | null>(
    null,
  );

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
        activeProduct: catalogToDetail(catalogProducts[0]),
        activeRecommended: catalogProducts.slice(1, 5).map(catalogToDetail),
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
  const effectivePrice = discountPrice ?? price;
  const discountPercent =
    discountPrice !== null && price > 0
      ? Math.round(((price - discountPrice) / price) * 100)
      : 0;
  const hasOptions = Boolean(
    activeProduct.options && activeProduct.options.length > 0,
  );

  const cartItems = cartCtx?.cart ?? [];
  const totalQuantity = cartItems
    .filter((item) => item.id === activeProduct.id)
    .reduce((sum, item) => sum + item.quantity, 0);
  const cartItem = hasOptions
    ? cartItems.find((item) => item.id === activeProduct.id)
    : cartItems.find(
        (item) =>
          item.id === activeProduct.id && item.selectedOption === "default",
      );

  const handleAddToCart = useCallback(() => {
    if (isDesignMode || !cartCtx) return;
    if (hasOptions) {
      setOptionModalProduct(activeProduct);
      return;
    }
    if (activeProduct.price <= 0) return;
    cartCtx.addToCart({
      id: activeProduct.id,
      name: activeProduct.name,
      price: activeProduct.price,
      discount_price: activeProduct.discount_price,
      selectedOption: "default",
      quantity: 1,
      image:
        activeProduct.images.find((img) => img.is_thumbnail)?.image ||
        activeProduct.images[0]?.image ||
        "/placeholder.png",
    });
  }, [isDesignMode, cartCtx, hasOptions, activeProduct]);

  const handleIncrement = useCallback(() => {
    if (isDesignMode || !cartCtx) return;
    if (cartItem && !hasOptions) {
      cartCtx.updateQuantity(cartItem.cartItemId, cartItem.quantity + 1);
    } else if (hasOptions) {
      setOptionModalProduct(activeProduct);
    } else {
      handleAddToCart();
    }
  }, [isDesignMode, cartCtx, cartItem, hasOptions, activeProduct, handleAddToCart]);

  const handleDecrement = useCallback(() => {
    if (isDesignMode || !cartCtx) return;
    if (cartItem && !hasOptions) {
      cartCtx.updateQuantity(cartItem.cartItemId, cartItem.quantity - 1);
    } else if (hasOptions) {
      setOptionModalProduct(activeProduct);
    }
  }, [isDesignMode, cartCtx, cartItem, hasOptions, activeProduct]);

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
  const bgColor =
    typeof settings.backgroundColor === "string" && settings.backgroundColor
      ? settings.backgroundColor
      : "#ffffff";

  const leftColClass =
    galleryLayout === "wide-60" ? "flex-1 @lg:w-[60%]" : "flex-1 @lg:w-1/2";
  const rightColClass =
    galleryLayout === "wide-60" ? "flex-1 @lg:w-[40%]" : "flex-1 @lg:w-1/2";

  const descHeadingId = `${sectionId}-desc-heading`;
  const optionsHeadingId = `${sectionId}-options-heading`;
  const ctaId = `${sectionId}-cta`;
  const recommendedHeadingId = `${sectionId}-recommended-heading`;
  const layout = canvasToLayoutShape(canvas);

  return (
    <div
      className={`min-h-screen pt-[8rem] pb-16 @container ${paddingYClass(paddingY)}`}
      style={{
        backgroundColor: bgColor,
        fontFamily: "var(--font-body, inherit)",
      }}
    >
      {/* ────── MAIN PRODUCT ────── */}
      <div className="w-full px-4">
        <div className="max-w-[1200px] mx-auto w-full flex flex-col @lg:flex-row gap-8 @lg:gap-12">
          {/* LEFT – IMAGES */}
          <div
            className={`relative bg-[#f8fbfd] py-6 px-4 @lg:px-6 rounded-[var(--radius-storefront,16px)] ${leftColClass}`}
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
                  className="absolute left-4 top-1/2 -translate-y-1/2 z-10 bg-[#f8fbfd] backdrop-blur-sm p-3 rounded-full shadow-md transition-colors cursor-pointer"
                >
                  <ChevronLeftIcon className="w-5 h-5 text-[#1f2937]" />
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
                  className="absolute right-4 top-1/2 -translate-y-1/2 z-10 bg-[#f8fbfd] backdrop-blur-sm p-3 rounded-full shadow-md transition-colors cursor-pointer"
                >
                  <ChevronRightIcon className="w-5 h-5 text-[#1f2937]" />
                </button>
              </>
            )}

            <div className="rounded-[var(--radius-storefront,16px)] overflow-hidden shadow-sm bg-[#f1f5f9] border border-[#e5e7eb]">
              <img
                src={mainImage}
                alt={activeProduct.name}
                className="w-full h-[350px] @lg:h-[500px] object-cover"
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
                        ? "border-[var(--color-brand-primary)] ring-2 ring-[var(--color-brand-primary)]/20"
                        : "border-[#e5e7eb] opacity-70 hover:opacity-100"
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
            <div className="space-y-1 @lg:space-y-2 text-[#1f2937]">
              <h1
                className="text-2xl @lg:text-3xl font-bold capitalize text-[#1f2937] tracking-tight"
                style={{ fontFamily: "var(--font-heading, inherit)" }}
              >
                {activeProduct.name}
              </h1>
              <div className="flex items-center gap-3 mt-2">
                <span className="text-2xl font-bold tabular-nums text-[var(--color-brand-primary)]">
                  ₦ {effectivePrice.toLocaleString()}
                </span>
                {discountPrice !== null && (
                  <>
                    <span className="text-sm text-[#9ca3af] line-through tabular-nums">
                      ₦ {price.toLocaleString()}
                    </span>
                    <span className="bg-[var(--color-brand-primary)] text-white text-[10px] font-bold px-2 py-1 rounded-md uppercase tracking-wider tabular-nums">
                      {discountPercent}% OFF
                    </span>
                  </>
                )}
              </div>
            </div>

            {(activeProduct.colors?.length || activeProduct.length) && (
              <div className="space-y-3 pt-4 border-t border-[#e5e7eb]">
                {activeProduct.colors && activeProduct.colors.length > 0 && (
                  <div className="text-sm font-medium text-[#1f2937]">
                    Color —{" "}
                    <span className="text-[#4b5563]">
                      {activeProduct.colors.join(", ")}
                    </span>
                  </div>
                )}
                {activeProduct.length && (
                  <div className="text-sm font-medium text-[#1f2937]">
                    Length —{" "}
                    <span className="text-[#4b5563]">{activeProduct.length}</span>
                  </div>
                )}
              </div>
            )}

            {(showStockBadge || showCategoryBadge) && (
              <div className="flex flex-wrap gap-3">
                {showStockBadge && (
                  <span className="bg-green-100 text-green-800 text-[10px] uppercase tracking-wider font-bold px-3 py-1.5 rounded-full tabular-nums">
                    {activeProduct.quantity ?? 0} IN STOCK
                  </span>
                )}
                {showCategoryBadge && (
                  <span className="bg-blue-100 text-blue-800 text-[10px] uppercase tracking-wider font-bold px-3 py-1.5 rounded-full">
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
                  className="text-sm font-bold text-[#1f2937] uppercase tracking-wider block"
                  style={{ fontFamily: "var(--font-heading, inherit)" }}
                  resizable={true}
                  minWidth={100}
                  maxWidth={400}
                />
                <p className="text-sm text-[#4b5563] leading-relaxed">
                  {activeProduct.description}
                </p>
              </div>
            )}

            <div className="space-y-3 pt-4">
              <div className="flex items-center justify-between">
                <OS2CanvasText
                  id={optionsHeadingId}
                  canvas={canvas}
                  as="h3"
                  defaultText="Options"
                  className="text-sm font-bold text-[#1f2937] uppercase tracking-wider block"
                  style={{ fontFamily: "var(--font-heading, inherit)" }}
                  resizable={true}
                  minWidth={80}
                  maxWidth={300}
                />
                {hasOptions && (
                  <button
                    type="button"
                    onClick={() =>
                      !isDesignMode && setOptionModalProduct(activeProduct)
                    }
                    className="text-[var(--color-brand-primary)] text-xs font-bold hover:opacity-80 transition-opacity cursor-pointer"
                  >
                    See Options
                  </button>
                )}
              </div>
              <div className="w-full flex items-center justify-between p-4 bg-[#f8fbfd] border border-[#d1d5db] rounded-[var(--radius-storefront,12px)] cursor-default">
                <div className="flex items-center gap-3">
                  <div className="w-6 h-6 grid grid-cols-2 gap-0.5">
                    <div className="bg-slate-300 rounded-sm" />
                    <div className="bg-slate-400 rounded-sm" />
                    <div className="bg-slate-500 rounded-sm" />
                    <div className="bg-slate-600 rounded-sm" />
                  </div>
                  <span className="text-sm font-semibold text-[#1f2937]">
                    {hasOptions ? "Select Variant" : "No Options"}
                  </span>
                </div>
                {hasOptions && (
                  <span className="text-xs font-medium text-[#9ca3af] bg-[#f1f5f9] px-2 py-1 rounded-md tabular-nums">
                    {activeProduct.options.length} Available
                  </span>
                )}
              </div>
            </div>

            {/* UNIFIED CALL TO ACTION */}
            <div className="pt-8 mt-auto w-full">
              {!isDesignMode && totalQuantity > 0 && !hasOptions ? (
                <div className="w-full flex justify-center">
                  <div className="inline-flex items-center border border-[#d1d5db] rounded-full justify-center">
                    <button
                      type="button"
                      onClick={handleDecrement}
                      className="p-3 text-[var(--color-brand-primary)] hover:bg-[var(--color-brand-primary)] hover:text-white rounded-l-full transition-colors cursor-pointer"
                      aria-label="Decrease quantity"
                    >
                      <MinusIcon className="w-4 h-4" />
                    </button>
                    <span className="px-4 py-2 text-sm text-[var(--color-brand-primary)] font-semibold tabular-nums">
                      {totalQuantity}
                    </span>
                    <button
                      type="button"
                      onClick={handleIncrement}
                      className="p-3 text-[var(--color-brand-primary)] hover:bg-[var(--color-brand-primary)] hover:text-white rounded-r-full transition-colors cursor-pointer"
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
                  defaultText={hasOptions ? "Select Options" : "Add To Cart"}
                  supportsLink={false}
                  defaultIconName="shopping-cart"
                  icon={<ShoppingCartIcon className="w-5 h-5 shrink-0" />}
                  iconPosition="left"
                  onLiveClick={handleAddToCart}
                  className="w-full py-4 rounded-[var(--radius-storefront,12px)] text-sm flex items-center justify-center gap-3 shadow-sm transition-[opacity,transform] duration-150"
                  style={{
                    display: "block",
                    width: "100%",
                    backgroundColor: "var(--color-brand-primary)",
                    color: "#ffffff",
                    fontFamily: "var(--font-body, inherit)",
                    fontWeight: "600",
                  }}
                  resizable={true}
                  minWidth={140}
                  maxWidth={600}
                />
              )}
            </div>

            {/* Share actions (live storefront) */}
            {!isDesignMode && canonicalShareUrl && (
              <div className="flex flex-wrap items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleCopyShareLink}
                  aria-label="Copy product link"
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-[#d1d5db] bg-[#f8fbfd] text-xs font-medium text-[#1f2937] hover:bg-[#f1f5f9] active:scale-[0.96] transition-[background-color,transform] duration-150 cursor-pointer"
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
                      <span>Copy link</span>
                    </>
                  )}
                </button>
                {whatsappShareHref && (
                  <a
                    href={whatsappShareHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Share product on WhatsApp"
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-[#d1d5db] bg-[#f8fbfd] text-xs font-medium text-[#1f2937] hover:bg-[#f1f5f9] active:scale-[0.96] transition-[background-color,transform] duration-150"
                  >
                    <MessageCircleIcon className="w-3.5 h-3.5" strokeWidth={1.6} />
                    <span>Share on WhatsApp</span>
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* RECOMMENDED PRODUCTS */}
      {showRecommended && activeRecommended.length > 0 && (
        <div className="max-w-[1200px] mx-auto mt-16 @lg:mt-24 mb-8 px-4 border-t border-[#e5e7eb] pt-10 @container">
          <OS2CanvasText
            id={recommendedHeadingId}
            canvas={canvas}
            as="h2"
            defaultText="Recommended Items"
            wrapperClassName="mb-6"
            className="text-lg font-bold text-[#1f2937] block"
            style={{ fontFamily: "var(--font-heading, inherit)" }}
            resizable={true}
            minWidth={150}
            maxWidth={500}
          />
          <div
            className={`grid ${gridColsClass(recommendedColumns)} gap-4 @sm:gap-6`}
          >
            {activeRecommended.map((rec) => (
              <ProductCard
                key={rec.id}
                product={rec}
                storeSlug={storeSlug}
                isDesignMode={isDesignMode}
                onOpenOptions={
                  !isDesignMode ? (p) => setOptionModalProduct(p) : undefined
                }
              />
            ))}
          </div>
        </div>
      )}

      {!isDesignMode && optionModalProduct && (
        <OptionModal
          onClose={() => setOptionModalProduct(null)}
          options={optionModalProduct.options}
          basePrice={
            Number(
              optionModalProduct.discount_price ?? optionModalProduct.price,
            ) || effectivePrice
          }
          product={optionModalProduct}
        />
      )}

      {!isDesignMode && (
        <MobileLayoutStyles
          layout={layout}
          ids={[descHeadingId, optionsHeadingId, ctaId, recommendedHeadingId]}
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
      : "#ffffff";
  const showCta = settings.showCta !== false;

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
      <div className="max-w-[900px] mx-auto px-4 @sm:px-6 flex flex-col items-start gap-5">
        <OS2CanvasText
          id={headingId}
          canvas={canvas}
          as="h2"
          defaultText={headingDefault}
          className="text-2xl @md:text-3xl font-bold text-[#1f2937] tracking-tight block"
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
          className="text-sm @md:text-base text-[#4b5563] leading-relaxed block"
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
              gradientClassName="bg-gradient-to-r from-[#f97316] to-[#ea580c]"
              className="flex items-center justify-center gap-2 px-8 py-3.5 rounded-full text-white shadow-sm"
              style={{
                color: "#ffffff",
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
