"use client";

import React, { useState } from "react";
import { HeartIcon } from "@/src/components/icons";
import FloatingLabelSelect from "@/src/components/floating-label-select";
import ProductCardUI from "./product-card-ui";
import { categoryFilterOptions, UIProduct, UICategory } from "@/src/storefront-core/catalog";
import {
  resolveSpatialStyles,
  resolveTextStyles,
  gridColsClass,
  paddingYClass,
  MobileLayoutStyles,
} from "@/src/storefront-core/layout-utils";
import { DecoupledNode } from "@/src/storefront-core/decoupled-node";
import {
  useResolvedContent,
  useScaledTextStyle,
} from "@/src/storefront-core/use-scaled-text-style";

const DEFAULT_CATEGORIES = [{ value: "all", label: "All Categories" }];

export interface FeaturedUIProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  layout?: any;
  title?: string;
  products?: UIProduct[];
  categories?: UICategory[];
  storeSlug: string;
  columns?: number;
  paddingY?: string;
  showCategoryFilter?: boolean;
  backgroundColor?: string;

  // Customization Props
  titleFontFamily?: string;

  accentColor?: string; // Maps to brand primary
}

/* =======================
   MAIN PUBLIC COMPONENT
======================= */
export default function FeaturedUI({
  layout,
  title = "Featured Items",
  products = [],
  categories = [],
  storeSlug,
  columns = 5,
  paddingY = "normal",
  showCategoryFilter = true,
  backgroundColor = "#ffffff",

  titleFontFamily,

  accentColor,
}: FeaturedUIProps) {
  const [selectedCategory, setSelectedCategory] = useState<string | number>(
    "all",
  );
  const resolvedTitle = useResolvedContent(layout, "featured-1-title", title);

  const filterOptions =
    categories.length > 0 ? categoryFilterOptions(categories) : DEFAULT_CATEGORIES;

  const filteredProducts = products.filter((product) => {
    if (selectedCategory === "all") return true;
    return product.category === selectedCategory;
  });

  const { ref: titleRef, style: titleStyle } = useScaledTextStyle(
    layout,
    "featured-1-title",
    {
      fontFamily: titleFontFamily || "var(--font-heading, inherit)",
      ...resolveTextStyles(layout, "featured-1-title", undefined, {
        fontWeight: "600",
      }),
      ...resolveSpatialStyles(layout, "featured-1-title"),
    },
  );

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
      className={`w-full max-w-[1200px] mx-auto px-4 ${paddingYClass(paddingY)} relative`}
      style={
        {
          fontFamily: "var(--font-body, inherit)",
          backgroundColor,
        } as React.CSSProperties
      }
    >
      {/* Header */}
      <div className="flex flex-col @sm:flex-row justify-between items-start @sm:items-center gap-4 mb-6">
        <DecoupledNode
          hidden={Boolean(layout?.isHidden?.["featured-1-title"])}
          display="inline-block"
          placeholder={
            <h2
              className="text-sm @md:text-lg font-semibold text-[var(--color-brand-primary,#f97316)] whitespace-nowrap"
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
            data-layout-node="featured-1-title"
            ref={titleRef}
            className="text-sm @md:text-lg font-semibold text-[var(--color-brand-primary,#f97316)]"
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

        {showCategoryFilter && (
          <div className="w-full @sm:w-[12rem] @md:w-[20rem]">
            <FloatingLabelSelect
              name="categoryFilter"
              value={selectedCategory}
              onChange={(value) => setSelectedCategory(value)}
              placeholder="Filter by category"
              options={filterOptions}
            />
          </div>
        )}
      </div>

      {/* Product Grid */}
      <div className={`grid ${gridColsClass(columns)} gap-4 @sm:gap-6`}>
        {filteredProducts.map((product) => (
          <ProductCardUI
            key={product.id}
            product={product}
            storeSlug={storeSlug}
            accentColor={accentColor}
          />
        ))}
      </div>
      <MobileLayoutStyles layout={layout} ids={["featured-1-title"]} />
    </div>
  );
}

/* =======================
   SUB-COMPONENT: STATIC PRODUCT CARD
   (extracted to shared ProductCardUI for links + reuse)
======================= */
