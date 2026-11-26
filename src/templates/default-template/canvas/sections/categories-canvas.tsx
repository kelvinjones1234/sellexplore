"use client";

import { useRef } from "react";
import { ArrowRightIcon, ChevronLeftIcon, ChevronRightIcon, LayersIcon } from "@/src/components/icons";
import ProductCardCanvas, { CanvasCardProduct } from "./product-card-canvas";
import EditableText from "@/src/builder/editable-text";
import CanvasSectionWrapper from "@/src/builder/canvas-section-wrapper";
import { useBuilderStore } from "@/src/builder/store/use-builder-store";
import { gridColsClass, paddingYClass } from "@/src/storefront-core/layout-utils";
import { mapCategory, mapProduct } from "@/src/storefront-core/catalog";

// --- TYPES & MOCK DATA ---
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

// Mock "recently added" products rendered below the categories row, mirroring
// the public home page's Recently Added grid.
const MOCK_RECENT_PRODUCTS: CanvasCardProduct[] = [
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
    category: "Accessories",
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
    category: "Apparel",
  },
  {
    id: "r5",
    name: "Polarized Sunglasses",
    price: 120,
    discount_price: 96,
    image:
      "https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=800&q=80",
    category: "Accessories",
  },
];

interface CategoriesCanvasProps {
  categories?: MockCategory[];
}

const EMPTY_CAT_PROPS: Record<string, unknown> = {};

/* =======================
   MAIN CANVAS COMPONENT
======================= */
export default function CategoriesCanvas({
  categories = MOCK_CATEGORIES,
}: CategoriesCanvasProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const sectionProps = useBuilderStore(
    (s) => s.sectionProps["categories-1"] || EMPTY_CAT_PROPS,
  );
  const storeCatalog = useBuilderStore((s) => s.storeCatalog);
  const previewDataMode = useBuilderStore((s) => s.previewDataMode);

  const isLive =
    previewDataMode === "live" && Boolean(storeCatalog?.categories?.length);

  const resolvedCategories = isLive
    ? storeCatalog!.categories.map(mapCategory)
    : categories;

  const resolvedRecent: CanvasCardProduct[] =
    previewDataMode === "live" && storeCatalog?.products?.length
      ? (storeCatalog.recentProducts.length > 0
          ? storeCatalog.recentProducts
          : storeCatalog.products.slice(0, 5)
        )
          .map(mapProduct)
          .map((p) => ({
            id: p.id,
            name: p.name,
            price: p.price,
            discount_price: p.discount_price,
            image: p.image,
            category: p.category,
          }))
      : MOCK_RECENT_PRODUCTS;

  const columns = Number(sectionProps.columns ?? 5);
  const paddingY = (sectionProps.paddingY as string | undefined) || "normal";
  const showRecentlyAdded = sectionProps.showRecentlyAdded !== false;
  const bgColor = (sectionProps.backgroundColor as string | undefined) || "#ffffff";

  if (!resolvedCategories?.length) return null;

  // Handle smooth horizontal scrolling
  const handleScroll = (direction: "left" | "right") => {
    if (!scrollContainerRef.current) return;
    const container = scrollContainerRef.current;
    const scrollAmount = container.clientWidth * 0.75; // Scroll 75% of container width

    container.scrollBy({
      left: direction === "left" ? -scrollAmount : scrollAmount,
      behavior: "smooth",
    });
  };

  return (
    <CanvasSectionWrapper sectionId="categories-1" pageId="home">
      <div style={{ backgroundColor: bgColor }}>
        <section
          className={`w-full max-w-[1200px] mx-auto ${paddingYClass(paddingY)}`}
          style={{ fontFamily: "var(--font-body, inherit)" }}
        >
          {/* Header */}
          <div className="flex items-center justify-between mb-8 px-4 @sm:px-6">
            <EditableText
              id="categories-1-title"
              as="h2"
              defaultText="Browse Categories"
              className="text-sm @md:text-lg font-semibold text-[var(--color-brand-primary,#f97316)] flex items-center gap-2 block"
              style={{ fontFamily: "var(--font-heading, inherit)" }}
              resizable={true}
              minWidth={150}
              maxWidth={500}
            />

            {/* Functional Navigation Buttons */}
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

          {/* Scrollable Container */}
          <div className="w-full">
            <div
              ref={scrollContainerRef}
              className="flex overflow-x-auto gap-4 @sm:gap-6 px-4 @sm:px-6 pb-8 pt-2 scrollbar-hide snap-x snap-mandatory scroll-pl-4 @sm:scroll-pl-6 w-full"
            >
              {resolvedCategories.map((cat) => (
            <div
              key={cat.id}
              className="group cursor-default relative shrink-0 min-w-[200px] @sm:min-w-[240px] snap-start bg-[#f8fbfd] rounded-[var(--radius-storefront,24px)] border border-[#e5e7eb] overflow-hidden shadow-sm hover:shadow-xl transition-[transform,box-shadow] duration-300 hover:-translate-y-2 flex flex-col"
            >
              {/* Image Container */}
              <div className="h-32 @sm:h-40 relative bg-[#f8fbfd]">
                {/* 
                  Updated: Safely inject variable color as background layer with opacity 
                  instead of relying on Tailwind's /20 syntax which breaks on hex variables 
                */}
                <div className="absolute inset-0 bg-[var(--color-brand-primary,#f97316)] opacity-10" />

                {cat.image ? (
                  <img
                    src={cat.image}
                    alt={cat.name}
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                  />
                ) : (
                  // Updated fallback icon styling to use brand primary with explicit opacity class
                  <div className="absolute inset-0 w-full h-full flex items-center justify-center text-[var(--color-brand-primary,#f97316)] opacity-40">
                    <LayersIcon className="w-12 h-12" />
                  </div>
                )}

                <div className="absolute inset-0 bg-gradient-to-t from-black/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>

              {/* Content */}
              <div className="p-4 @sm:p-5 flex flex-col flex-1 justify-between">
                <div>
                  <h3
                    className="font-medium text-[#1f2937] text-sm @sm:text-base line-clamp-1 mb-1"
                    // Apply heading font to category names
                    style={{ fontFamily: "var(--font-heading, inherit)" }}
                  >
                    {cat.name}
                  </h3>
                </div>

                <div className="flex items-center justify-between mt-4 pt-4 border-t border-[#e5e7eb]">
                  <span
                    // Updated to brand primary on hover
                    className="text-xs font-semibold text-[#9ca3af] group-hover:text-[var(--color-brand-primary,#f97316)] transition-colors"
                    style={{ fontFamily: "var(--font-body, inherit)" }}
                  >
                    Explore
                  </span>
                  {/* Updated icon circle to use brand primary for text and background hover */}
                  <div className="w-6 h-6 rounded-full bg-[#f1f5f9] flex items-center justify-center text-[var(--color-brand-primary,#f97316)] group-hover:bg-[var(--color-brand-primary,#f97316)] group-hover:text-white transition-[background-color,color] duration-300">
                    <ArrowRightIcon className="-ml-0.5 w-3 h-3" />
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>

        {/* ────── RECENTLY ADDED ────── */}
        {showRecentlyAdded && (
          <section
            className={`w-full max-w-[1200px] mx-auto px-0 pb-10`}
            style={{ fontFamily: "var(--font-body, inherit)" }}
          >
            <div className="mb-6 px-4 @sm:px-6">
              <EditableText
                id="categories-1-recent-title"
                as="h2"
                defaultText="Recently Added"
                className="text-sm @md:text-lg font-semibold text-[var(--color-brand-primary,#f97316)] block"
                style={{ fontFamily: "var(--font-heading, inherit)" }}
                resizable={true}
                minWidth={150}
                maxWidth={400}
              />
            </div>
            <div
              className={`grid ${gridColsClass(columns)} gap-4 @sm:gap-6 px-4 @sm:px-6`}
            >
              {resolvedRecent.map((product) => (
                <ProductCardCanvas key={product.id} product={product} />
              ))}
            </div>
          </section>
        )}
      </div>
    </CanvasSectionWrapper>
  );
}
