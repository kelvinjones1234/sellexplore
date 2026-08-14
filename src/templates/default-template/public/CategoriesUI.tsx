"use client";

import React, { useRef } from "react";
import { ArrowRightIcon, ChevronLeftIcon, ChevronRightIcon, LayersIcon } from "@/src/components/icons";

/* =======================
   TYPES & MOCK DATA
======================= */
export interface CategoryItem {
  id: string | number;
  name: string;
  image?: string | null;
  slug: string;
}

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
  title?: string;
  categories?: CategoryItem[];
  
  // Brand Customization Props
  titleTextColor?: string;
  titleFontFamily?: string;
  titleFormats?: string[];
  
  itemTextColor?: string;
  itemFontFamily?: string;
  itemFormats?: string[];
  
  accentColor?: string; // Maps to brand primary color
}

// Helper function to map format arrays (bold, italic, underline)
const getFormatStyles = (formats?: string[], defaultWeight: "normal" | "bold" | "600" = "normal") => {
  if (!formats) return { fontWeight: defaultWeight, fontStyle: "normal", textDecoration: "none" };
  return {
    fontWeight: formats.includes("bold") ? "bold" : defaultWeight,
    fontStyle: formats.includes("italic") ? "italic" : "normal",
    textDecoration: formats.includes("underline") ? "underline" : "none",
  };
};

/* =======================
   MAIN PUBLIC COMPONENT
======================= */
export default function CategoriesUI({
  title = "Browse Categories",
  categories = MOCK_CATEGORIES,
  
  titleTextColor,
  titleFontFamily,
  titleFormats,
  
  itemTextColor,
  itemFontFamily,
  itemFormats,
  
  accentColor
}: CategoriesUIProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);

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
      className="w-full max-w-[1200px] mx-auto mt-12 mb-12 bg-white"
      // Scope the accent color as a CSS variable for Tailwind hover states
      style={{ 
        fontFamily: "var(--font-body, inherit)",
        "--categories-accent": accentColor || "var(--primary-color, #f97316)"
      } as React.CSSProperties}
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-8 px-4 sm:px-6">
        <h2
          className="text-sm md:text-lg flex items-center gap-2"
          style={{ 
            color: titleTextColor || "var(--categories-accent)",
            fontFamily: titleFontFamily || "var(--font-heading, inherit)",
            ...getFormatStyles(titleFormats, "600")
          }}
        >
          {title}
        </h2>

        {/* Functional Navigation Buttons */}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => handleScroll("left")}
            className="w-8 h-8 md:w-10 md:h-10 flex items-center justify-center rounded-full bg-[#f8fbfd] border border-[#e5e7eb] hover:border-[var(--categories-accent)] text-[#1f2937] hover:text-[var(--categories-accent)] active:scale-95 transition-all shadow-sm cursor-pointer"
            aria-label="Scroll left"
          >
            <ChevronLeftIcon className="w-4 h-4 md:w-5 md:h-5" />
          </button>
          <button
            type="button"
            onClick={() => handleScroll("right")}
            className="w-8 h-8 md:w-10 md:h-10 flex items-center justify-center rounded-full bg-[#f8fbfd] border border-[#e5e7eb] hover:border-[var(--categories-accent)] text-[#1f2937] hover:text-[var(--categories-accent)] active:scale-95 transition-all shadow-sm cursor-pointer"
            aria-label="Scroll right"
          >
            <ChevronRightIcon className="w-4 h-4 md:w-5 md:h-5" />
          </button>
        </div>
      </div>

      {/* Scrollable Container */}
      <div className="w-full">
        <div
          ref={scrollContainerRef}
          className="flex overflow-x-auto gap-4 sm:gap-6 px-4 sm:px-6 pb-8 pt-2 scrollbar-hide snap-x snap-mandatory scroll-pl-4 sm:scroll-pl-6 w-full"
        >
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="group cursor-pointer relative shrink-0 min-w-[200px] sm:min-w-[240px] snap-start bg-[#f8fbfd] rounded-3xl border border-[#e5e7eb] overflow-hidden shadow-sm hover:shadow-xl transition-[transform,box-shadow] duration-300 hover:-translate-y-2 flex flex-col"
            >
              {/* Image Container */}
              <div className="h-32 sm:h-40 relative bg-[#f8fbfd]">
                {/* Accent Color Tint Layer */}
                <div 
                  className="absolute inset-0 opacity-10" 
                  style={{ backgroundColor: "var(--categories-accent)" }} 
                />

                {cat.image ? (
                  <img
                    src={cat.image}
                    alt={cat.name}
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                  />
                ) : (
                  <div 
                    className="absolute inset-0 w-full h-full flex items-center justify-center opacity-40"
                    style={{ color: "var(--categories-accent)" }}
                  >
                    <LayersIcon className="w-12 h-12" />
                  </div>
                )}

                <div className="absolute inset-0 bg-gradient-to-t from-black/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>

              {/* Content */}
              <div className="p-4 sm:p-5 flex flex-col flex-1 justify-between">
                <div>
                  <h3
                    className="text-sm sm:text-base line-clamp-1 mb-1"
                    style={{ 
                      color: itemTextColor || "#1f2937",
                      fontFamily: itemFontFamily || "var(--font-heading, inherit)",
                      ...getFormatStyles(itemFormats, "600") // Maps to Tailwind font-semibold equivalent
                    }}
                  >
                    {cat.name}
                  </h3>
                </div>

                <div className="flex items-center justify-between mt-4 pt-4 border-t border-[#e5e7eb]">
                  <span
                    className="text-xs font-semibold text-[#9ca3af] group-hover:text-[var(--categories-accent)] transition-colors"
                    style={{ fontFamily: "var(--font-body, inherit)" }}
                  >
                    Explore
                  </span>
                  
                  <div className="w-6 h-6 rounded-full bg-[#f1f5f9] flex items-center justify-center text-[var(--categories-accent)] group-hover:bg-[var(--categories-accent)] group-hover:text-white transition-all duration-300">
                    <ArrowRightIcon className="-ml-0.5 w-3 h-3" />
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}