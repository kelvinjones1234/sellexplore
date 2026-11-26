"use client";

import { useRef } from "react";
import Link from "next/link";
import { ArrowRightIcon, ChevronLeftIcon, ChevronRightIcon, LayersIcon } from "@/src/components/icons";
import {
  resolveSpatialStyles,
  resolveTextStyles,
  paddingYClass,
  MobileLayoutStyles,
} from "@/src/storefront-core/layout-utils";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import { DecoupledNode } from "@/src/storefront-core/decoupled-node";
import {
  useResolvedContent,
  useScaledTextStyle,
} from "@/src/storefront-core/use-scaled-text-style";
import type { CategoryItem } from "@/src/storefront-core/storefront.types";

/* =======================
   TYPES & MOCK DATA
======================= */
const MOCK_CATEGORIES: CategoryItem[] = [
  {
    id: 1,
    name: "Electronics",
    slug: "electronics",
    image: "https://images.unsplash.com/photo-1498049794561-7780e7231661?w=800&q=80",
  },
  {
    id: 2,
    name: "Apparel & Fashion",
    slug: "apparel",
    image: "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=800&q=80",
  },
  {
    id: 3,
    name: "Home & Living",
    slug: "home-living",
    image: "https://images.unsplash.com/photo-1484154218962-a197022b5858?w=800&q=80",
  },
  {
    id: 4,
    name: "Sports & Outdoors",
    slug: "sports",
    image: "https://images.unsplash.com/photo-1517649763962-0c623066013b?w=800&q=80",
  },
  {
    id: 5,
    name: "Beauty & Health",
    slug: "beauty",
    image: "https://images.unsplash.com/photo-1522335789203-aabd1fc54c28?w=800&q=80",
  },
];

export interface CategoriesUIProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  layout?: any;
  title?: string;
  categories?: CategoryItem[];
  storeSlug?: string;
  paddingY?: string;
  backgroundColor?: string;

  // Brand Customization Props
  titleFontFamily?: string;

  itemTextColor?: string;
  itemFontFamily?: string;

  accentColor?: string; // Maps to brand primary color
}

/* =======================
   MAIN PUBLIC COMPONENT
======================= */
export default function CategoriesUI({
  layout,
  title = "Browse Categories",
  categories = MOCK_CATEGORIES,
  storeSlug,
  paddingY = "normal",
  backgroundColor = "#ffffff",

  titleFontFamily,

  itemFontFamily,
}: CategoriesUIProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const resolveStoreHref = useStorefrontHref(storeSlug);
  const resolvedTitle = useResolvedContent(layout, "categories-1-title", title);

  const { ref: titleRef, style: titleStyle } = useScaledTextStyle(
    layout,
    "categories-1-title",
    {
      fontFamily: titleFontFamily || "var(--font-heading, inherit)",
      ...resolveTextStyles(layout, "categories-1-title", undefined, {
        fontWeight: "600",
      }),
      ...resolveSpatialStyles(layout, "categories-1-title"),
    },
  );

  if (!categories?.length) return null;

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
    <section
      className={`w-full max-w-[1200px] mx-auto ${paddingYClass(paddingY)}`}
      style={{
        fontFamily: "var(--font-body, inherit)",
        backgroundColor,
      }}
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-8 px-4 @sm:px-6">
        <DecoupledNode
          hidden={Boolean(layout?.isHidden?.["categories-1-title"])}
          display="inline-block"
          placeholder={
            <h2
              className="text-sm @md:text-lg font-semibold text-[var(--color-brand-primary,#f97316)] flex items-center gap-2 whitespace-nowrap"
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
              {resolvedTitle || "\u00A0"}
            </h2>
          }
        >
          <h2
            data-layout-node="categories-1-title"
            ref={titleRef}
            className="text-sm @md:text-lg font-semibold text-[var(--color-brand-primary,#f97316)] flex items-center gap-2"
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
            {resolvedTitle}
          </h2>
        </DecoupledNode>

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
          {categories.map((cat) => (
            <Link
              key={cat.id}
              href={resolveStoreHref(
                `/categories/${cat.slug}`,
                `/categories/${cat.slug}`,
              )}
              className="group cursor-pointer relative shrink-0 min-w-[200px] @sm:min-w-[240px] snap-start bg-[#f8fbfd] rounded-[var(--radius-storefront,24px)] border border-[#e5e7eb] overflow-hidden shadow-sm hover:shadow-xl transition-[transform,box-shadow] duration-300 hover:-translate-y-2 flex flex-col"
            >
              {/* Image Container */}
              <div className="h-32 @sm:h-40 relative bg-[#f8fbfd]">
                {/* Accent Color Tint Layer */}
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

                <div className="absolute inset-0 bg-gradient-to-t from-black/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>

              {/* Content */}
              <div className="p-4 @sm:p-5 flex flex-col flex-1 justify-between">
                <div>
                  <h3
                    data-layout-node="categories-1-items"
                    className="font-medium text-[#1f2937] text-sm @sm:text-base line-clamp-1 mb-1"
                    style={{
                      fontFamily:
                        itemFontFamily || "var(--font-heading, inherit)",
                      ...resolveTextStyles(layout, "categories-1-items", undefined, {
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
            </Link>
          ))}
        </div>
      </div>
      <MobileLayoutStyles
        layout={layout}
        ids={["categories-1-title", "categories-1-items"]}
      />
    </section>
  );
}