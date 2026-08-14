"use client";

import React, { useState } from "react";
import { HeartIcon } from "@/src/components/icons";
import FloatingLabelSelect from "@/src/components/FloatingLabelSelect";
import ProductCardUI from "./ProductCardUI";
import { categoryFilterOptions, UIProduct, UICategory } from "./catalog";

const DEFAULT_CATEGORIES = [{ value: "all", label: "All Categories" }];

export interface FeaturedUIProps {
  title?: string;
  products?: UIProduct[];
  categories?: UICategory[];
  storeSlug: string;

  // Customization Props
  titleTextColor?: string;
  titleFontFamily?: string;
  titleFormats?: string[];

  accentColor?: string; // Maps to brand primary
}

// Helper function to map format arrays (bold, italic, underline)
const getFormatStyles = (
  formats?: string[],
  defaultWeight: "normal" | "bold" | "600" = "normal",
) => {
  if (!formats)
    return {
      fontWeight: defaultWeight,
      fontStyle: "normal",
      textDecoration: "none",
    };
  return {
    fontWeight: formats.includes("bold") ? "bold" : defaultWeight,
    fontStyle: formats.includes("italic") ? "italic" : "normal",
    textDecoration: formats.includes("underline") ? "underline" : "none",
  };
};

/* =======================
   MAIN PUBLIC COMPONENT
======================= */
export default function FeaturedUI({
  title = "Featured Items",
  products = [],
  categories = [],
  storeSlug,

  titleTextColor,
  titleFontFamily,
  titleFormats,

  accentColor,
}: FeaturedUIProps) {
  const [selectedCategory, setSelectedCategory] = useState<string | number>(
    "all",
  );

  const filterOptions =
    categories.length > 0 ? categoryFilterOptions(categories) : DEFAULT_CATEGORIES;

  const filteredProducts = products.filter((product) => {
    if (selectedCategory === "all") return true;
    return product.category === selectedCategory;
  });

  // Empty State
  if (!products || products.length === 0) {
    return (
      <div
        className="w-full max-w-[1200px] mx-auto p-4"
        style={{ fontFamily: "var(--font-body, inherit)" }}
      >
        <div className="text-center py-12 bg-[#f8fbfd] rounded-lg border border-[#e5e7eb]">
          <div className="text-[#9ca3af] mb-3 flex justify-center">
            <HeartIcon className="w-16 h-16 opacity-50" />
          </div>
          <p className="text-[#4b5563] text-lg font-medium">
            No featured products available
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      className="w-full max-w-[1200px] mx-auto p-4 relative bg-white"
      style={
        {
          fontFamily: "var(--font-body, inherit)",
          "--accent-color": accentColor || "var(--primary-color, #f97316)",
        } as React.CSSProperties
      }
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
        <h2
          className="text-sm md:text-lg"
          style={{
            color: titleTextColor || "var(--accent-color)", // Fallback to brand color
            fontFamily: titleFontFamily || "var(--font-heading, inherit)",
            ...getFormatStyles(titleFormats, "600"), // 600 = font-semibold equivalent
          }}
        >
          {title}
        </h2>

        {/* Category Filter */}
        <div className="w-full sm:w-[12rem] md:w-[20rem]">
          <FloatingLabelSelect
            name="categoryFilter"
            value={selectedCategory}
            onChange={(value) => setSelectedCategory(value)}
            placeholder="Filter by category"
            options={filterOptions}
          />
        </div>
      </div>

      {/* Product Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-6">
        {filteredProducts.map((product) => (
          <ProductCardUI
            key={product.id}
            product={product}
            storeSlug={storeSlug}
            accentColor={accentColor}
          />
        ))}
      </div>
    </div>
  );
}

/* =======================
   SUB-COMPONENT: STATIC PRODUCT CARD
   (extracted to shared ProductCardUI for links + reuse)
======================= */
