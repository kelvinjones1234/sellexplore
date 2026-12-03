"use client";

import React, { useRef } from "react";
import Link from "next/link";
import {
  ArrowRightIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  LayersIcon,
} from "@/src/components/icons";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import { mapCategory, mapProduct } from "@/src/storefront-core/catalog";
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
import {
  PREVIEW_SAMPLE_CATEGORIES,
  PREVIEW_SAMPLE_RECENT,
} from "@/src/storefront-core/preview-sample-catalog";
import type { CategoryItem } from "@/src/storefront-core/storefront.types";
import type { UIProduct } from "@/src/storefront-core/catalog";
import type { OS2SectionRenderProps } from "@/src/templates/os2.types";
import ProductCard from "./product-card";

const MOCK_CATEGORIES: CategoryItem[] = [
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

const MOCK_RECENT_PRODUCTS: UIProduct[] = [
  {
    id: "r1",
    name: "Premium Wireless Headphones",
    price: 299.99,
    discount_price: 249.99,
    image:
      "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&q=80",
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
    image:
      "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&q=80",
    category: "Accessories",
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
    image:
      "https://images.unsplash.com/photo-1575311373937-040b8e1fd5b0?w=800&q=80",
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
    image:
      "https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=800&q=80",
    category: "Apparel",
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
    image:
      "https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=800&q=80",
    category: "Accessories",
    categoryId: "4",
    quantity: 10,
    available: true,
    incoming: null,
  },
];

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

  const rawCategories = (catalog?.categories ?? []).map(mapCategory);
  const rawProducts = (catalog?.products ?? []).map(mapProduct);
  const rawRecent = (catalog?.recentProducts ?? []).map(mapProduct);

  let resolvedCategories: CategoryItem[];
  let resolvedRecent: UIProduct[];

  if (isDesignMode) {
    const useLiveCats =
      editor.previewDataMode !== "sample" && rawCategories.length > 0;
    const useLiveProds =
      editor.previewDataMode !== "sample" && rawProducts.length > 0;
    resolvedCategories = useLiveCats ? rawCategories : MOCK_CATEGORIES;
    resolvedRecent = useLiveProds
      ? rawRecent.length > 0
        ? rawRecent
        : rawProducts.slice(0, 5)
      : MOCK_RECENT_PRODUCTS;
  } else {
    const useSampleCats = Boolean(isPreview && rawCategories.length === 0);
    const useSampleProds = Boolean(isPreview && rawProducts.length === 0);
    resolvedCategories = useSampleCats
      ? PREVIEW_SAMPLE_CATEGORIES
      : rawCategories;
    resolvedRecent = useSampleProds
      ? PREVIEW_SAMPLE_RECENT
      : rawRecent.length > 0
        ? rawRecent
        : rawProducts.slice(0, 5);
  }

  const columns = Number(settings.columns ?? 5);
  const paddingY =
    typeof settings.paddingY === "string" ? settings.paddingY : "normal";
  const showRecentlyAdded = settings.showRecentlyAdded !== false;
  const catOverlay = extractOverlayProps(settings, {
    defaultStyle: "none",
    defaultOpacity: 40,
    defaultHoverEffect: "reveal",
  });
  const bgColor =
    typeof settings.backgroundColor === "string" && settings.backgroundColor
      ? settings.backgroundColor
      : "#ffffff";

  if (!resolvedCategories.length) return null;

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
      <section
        className={`w-full max-w-[1200px] mx-auto ${paddingYClass(paddingY)}`}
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

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => handleScroll("left")}
              className="w-8 h-8 @md:w-10 @md:h-10 flex items-center justify-center rounded-full bg-[#f8fbfd] border border-[#e5e7eb] hover:border-[var(--color-brand-primary,#f97316)] text-[#1f2937] hover:text-[var(--color-brand-primary,#f97316)] active:scale-95 transition-[border-color,color,transform] duration-150 shadow-sm cursor-pointer"
              aria-label="Scroll left"
              style={{ fontFamily: "var(--font-body, inherit)" }}
            >
              <ChevronLeftIcon className="w-4 h-4 @md:w-5 @md:h-5" />
            </button>
            <button
              type="button"
              onClick={() => handleScroll("right")}
              className="w-8 h-8 @md:w-10 @md:h-10 flex items-center justify-center rounded-full bg-[#f8fbfd] border border-[#e5e7eb] hover:border-[var(--color-brand-primary,#f97316)] text-[#1f2937] hover:text-[var(--color-brand-primary,#f97316)] active:scale-95 transition-[border-color,color,transform] duration-150 shadow-sm cursor-pointer"
              aria-label="Scroll right"
              style={{ fontFamily: "var(--font-body, inherit)" }}
            >
              <ChevronRightIcon className="w-4 h-4 @md:w-5 @md:h-5" />
            </button>
          </div>
        </div>

        <div className="w-full">
          <div
            ref={scrollContainerRef}
            className="flex overflow-x-auto gap-4 @sm:gap-6 px-4 @sm:px-6 pb-8 pt-2 scrollbar-hide snap-x snap-mandatory scroll-pl-4 @sm:scroll-pl-6 w-full"
          >
            {resolvedCategories.map((cat) => {
              const cardInner = (
                <>
                  <div className="h-32 @sm:h-40 relative bg-[#f8fbfd]">
                    <div className="absolute inset-0 bg-[var(--color-brand-primary,#f97316)] opacity-10" />
                    {cat.image ? (
                      <img
                        src={cat.image}
                        alt={cat.name}
                        className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                      />
                    ) : (
                      <div className="absolute inset-0 w-full h-full flex items-center justify-center text-[var(--color-brand-primary,#f97316)] opacity-40">
                        <LayersIcon className="w-12 h-12" />
                      </div>
                    )}
                    {catOverlay.style !== "none" ? (
                      renderOverlay(catOverlay, {
                        brandColor: "var(--color-brand-primary, #BC5633)",
                      })
                    ) : (
                      <div className="absolute inset-0 bg-gradient-to-t from-black/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                    )}
                  </div>

                  <div className="p-4 @sm:p-5 flex flex-col flex-1 justify-between">
                    <div>
                      <h3
                        data-layout-node={itemsNodeId}
                        className="font-medium text-[#1f2937] text-sm @sm:text-base line-clamp-1 mb-1"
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

                    <div className="flex items-center justify-between mt-4 pt-4 border-t border-[#e5e7eb]">
                      <span
                        className="text-xs font-semibold text-[#9ca3af] group-hover:text-[var(--color-brand-primary,#f97316)] transition-colors"
                        style={{ fontFamily: "var(--font-body, inherit)" }}
                      >
                        Explore
                      </span>
                      <div className="w-6 h-6 rounded-full bg-[#f1f5f9] flex items-center justify-center text-[var(--color-brand-primary,#f97316)] group-hover:bg-[var(--color-brand-primary,#f97316)] group-hover:text-white transition-[background-color,color] duration-300">
                        <ArrowRightIcon className="-ml-0.5 w-3 h-3" />
                      </div>
                    </div>
                  </div>
                </>
              );

              if (isDesignMode) {
                return (
                  <div
                    key={cat.id}
                    className="group cursor-default relative shrink-0 min-w-[200px] @sm:min-w-[240px] snap-start bg-[#f8fbfd] rounded-[var(--radius-storefront,24px)] border border-[#e5e7eb] overflow-hidden shadow-sm hover:shadow-xl transition-[transform,box-shadow] duration-300 hover:-translate-y-2 flex flex-col"
                  >
                    {cardInner}
                  </div>
                );
              }

              return (
                <Link
                  key={cat.id}
                  href={resolveStoreHref(`/categories/${cat.slug}`)}
                  className="group cursor-pointer relative shrink-0 min-w-[200px] @sm:min-w-[240px] snap-start bg-[#f8fbfd] rounded-[var(--radius-storefront,24px)] border border-[#e5e7eb] overflow-hidden shadow-sm hover:shadow-xl transition-[transform,box-shadow] duration-300 hover:-translate-y-2 flex flex-col"
                >
                  {cardInner}
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {showRecentlyAdded && resolvedRecent.length > 0 && (
        <section
          className="w-full max-w-[1200px] mx-auto px-0 pb-10"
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
