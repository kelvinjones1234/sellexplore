"use client";

import React, { useEffect, useRef, useState } from "react";
import { ChevronDownIcon, HeartIcon, PackageOpenIcon } from "@/src/components/icons";
import FloatingLabelSelect from "@/src/components/floating-label-select";
import {
  categoryFilterOptions,
  mapCategory,
  mapProduct,
} from "@/src/storefront-core/catalog";
import { gridColsClass, paddingYClass } from "@/src/storefront-core/layout-utils";
import {
  canvasToLayoutShape,
  OS2CanvasText,
} from "@/src/storefront-core/os2/canvas-primitives";
import { useOS2Editor } from "@/src/storefront-core/os2/editor-context";
import {
  PREVIEW_SAMPLE_CATEGORIES,
  PREVIEW_SAMPLE_HOT_DEALS,
  PREVIEW_SAMPLE_PRODUCTS,
} from "@/src/storefront-core/preview-sample-catalog";
import type { UIProduct } from "@/src/storefront-core/storefront.types";
import type { OS2SectionRenderProps } from "@/src/templates/os2.types";
import ProductCard from "./product-card";
import { MobileLayoutStyles } from "@/src/storefront-core/layout-utils";

const MOCK_CATEGORIES = [
  { value: "all", label: "All Categories" },
  { value: "electronics", label: "Electronics" },
  { value: "apparel", label: "Apparel" },
  { value: "accessories", label: "Accessories" },
];

const MOCK_PRODUCTS: UIProduct[] = [
  {
    id: "1",
    name: "Premium Wireless Headphones",
    price: 299.99,
    discount_price: 249.99,
    image:
      "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&q=80",
    category: "electronics",
    categoryId: "electronics",
    quantity: 10,
    available: true,
    incoming: null,
  },
  {
    id: "2",
    name: "Minimalist Watch",
    price: 145.0,
    discount_price: null,
    image:
      "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&q=80",
    category: "accessories",
    categoryId: "accessories",
    quantity: 10,
    available: true,
    incoming: null,
  },
  {
    id: "3",
    name: "Smart Fitness Tracker",
    price: 89.99,
    discount_price: null,
    image:
      "https://images.unsplash.com/photo-1575311373937-040b8e1fd5b0?w=800&q=80",
    category: "electronics",
    categoryId: "electronics",
    quantity: 10,
    available: true,
    incoming: null,
  },
  {
    id: "4",
    name: "Polarized Sunglasses",
    price: 120.0,
    discount_price: null,
    image:
      "https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=800&q=80",
    category: "accessories",
    categoryId: "accessories",
    quantity: 10,
    available: true,
    incoming: null,
  },
  {
    id: "5",
    name: "Leather Crossbody Bag",
    price: 195.0,
    discount_price: null,
    image:
      "https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=800&q=80",
    category: "apparel",
    categoryId: "apparel",
    quantity: 10,
    available: true,
    incoming: null,
  },
];

function CanvasSelect({
  value,
  onChange,
  placeholder,
  options,
}: {
  value: string | number;
  onChange: (value: string | number) => void;
  placeholder: string;
  options: { value: string | number; label: string }[];
}) {
  const [isFocused, setIsFocused] = useState(false);
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const selected = options.find((opt) => opt.value === value);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div ref={wrapperRef} className="relative">
      <div
        className={`relative border rounded-2xl transition-colors ${
          isFocused || open ? "border-[var(--color-brand-primary)]" : "border-[#d1d5db]"
        }`}
      >
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          className="block w-full h-[3rem] pt-6 pl-4 pr-10 pb-2 bg-white rounded-2xl text-left text-sm"
        >
          {selected ? (
            <span className="text-[#1f2937]">{selected.label}</span>
          ) : null}
        </button>

        <label
          className={`absolute left-4 transition-all duration-200 pointer-events-none ${
            isFocused || selected || open
              ? "text-xs top-1 text-[var(--color-brand-primary)]"
              : "text-sm top-1/2 -translate-y-1/2 text-[#6b7280]"
          }`}
        >
          {placeholder}
        </label>

        <div className="absolute inset-y-0 right-0 flex items-center pr-4 pointer-events-none">
          <ChevronDownIcon
            className={`w-5 h-5 text-[#6b7280] transition-transform ${
              open ? "rotate-180" : ""
            }`}
          />
        </div>

        {open && (
          <ul className="absolute z-20 mt-1 w-full bg-white border border-[#e5e7eb] rounded-xl shadow-lg max-h-48 overflow-y-auto">
            {options.map((opt) => (
              <li key={String(opt.value)}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`w-full text-left px-4 py-2 text-sm text-[#1f2937] hover:bg-[#f1f5f9] ${
                    value === opt.value ? "bg-[#f8fafc] font-medium" : ""
                  }`}
                >
                  {opt.label}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function FeaturedProductsSection({
  sectionId,
  settings,
  canvas,
  catalog,
  storeSlug,
  isPreview,
  isDesignMode,
}: OS2SectionRenderProps) {
  const editor = useOS2Editor();
  const [selectedCategory, setSelectedCategory] = useState<string | number>("all");

  const rawProducts: UIProduct[] = (catalog?.products ?? []).map(mapProduct);
  const rawCategories = (catalog?.categories ?? []).map(mapCategory);
  const rawFeatured = (catalog?.featuredProducts ?? []).map(mapProduct);
  const rawHotDeals = (catalog?.hotDeals ?? []).map(mapProduct);

  let resolvedProducts: UIProduct[];
  let resolvedHotDeals: UIProduct[];
  let resolvedCategoryOptions: { value: string | number; label: string }[];

  if (isDesignMode) {
    const isLive =
      editor.previewDataMode !== "sample" && rawProducts.length > 0;
    resolvedProducts = isLive
      ? rawFeatured.length > 0
        ? rawFeatured
        : rawProducts
      : MOCK_PRODUCTS;
    resolvedHotDeals = isLive
      ? rawHotDeals
      : MOCK_PRODUCTS.filter((p) => p.discount_price != null);
    resolvedCategoryOptions = isLive
      ? categoryFilterOptions(rawCategories)
      : MOCK_CATEGORIES;
  } else {
    const useSample = Boolean(isPreview && rawProducts.length === 0);
    const liveCats = useSample ? PREVIEW_SAMPLE_CATEGORIES : rawCategories;
    const baseProducts = useSample ? PREVIEW_SAMPLE_PRODUCTS : rawProducts;
    const featuredList = useSample
      ? PREVIEW_SAMPLE_PRODUCTS.slice(0, 5)
      : rawFeatured;
    resolvedProducts = featuredList.length > 0 ? featuredList : baseProducts;
    resolvedHotDeals = useSample ? PREVIEW_SAMPLE_HOT_DEALS : rawHotDeals;
    resolvedCategoryOptions = categoryFilterOptions(liveCats);
  }

  const columns = Number(settings.columns ?? 5);
  const paddingY =
    typeof settings.paddingY === "string" ? settings.paddingY : "normal";
  const showCategoryFilter = settings.showCategoryFilter !== false;
  const showHotDeals = settings.showHotDeals !== false;
  const bgColor =
    typeof settings.backgroundColor === "string" && settings.backgroundColor
      ? settings.backgroundColor
      : "#ffffff";

  const filteredProducts = resolvedProducts.filter((product) => {
    if (selectedCategory === "all") return true;
    return product.category === selectedCategory;
  });

  const titleNodeId = `${sectionId}-title`;
  const hotDealsTitleNodeId = `${sectionId}-hot-deals-title`;
  const layout = canvasToLayoutShape(canvas);

  if (resolvedProducts.length === 0) {
    return (
      <div
        className={`w-full max-w-[1200px] mx-auto px-4 ${paddingYClass(paddingY)}`}
        style={{
          fontFamily: "var(--font-body, inherit)",
          backgroundColor: bgColor,
        }}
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
    <div style={{ backgroundColor: bgColor }}>
      <div
        className={`w-full max-w-[1200px] mx-auto px-4 ${paddingYClass(paddingY)} relative`}
        style={{ fontFamily: "var(--font-body, inherit)" }}
      >
        <div className="flex flex-col @sm:flex-row justify-between items-start @sm:items-center gap-4 mb-6">
          <OS2CanvasText
            id={titleNodeId}
            canvas={canvas}
            as="h2"
            defaultText="Featured Items"
            display="inline-block"
            className="text-sm @md:text-lg font-semibold text-[var(--color-brand-primary,#f97316)] block"
            style={{ fontFamily: "var(--font-heading, inherit)" }}
            defaults={{ fontWeight: "600" }}
            resizable={true}
            minWidth={120}
            maxWidth={400}
          />

          {showCategoryFilter && (
            <div className="w-full @sm:w-[12rem] @md:w-[20rem]">
              {isDesignMode ? (
                <CanvasSelect
                  value={selectedCategory}
                  onChange={(value) => setSelectedCategory(value)}
                  placeholder="Filter by category"
                  options={resolvedCategoryOptions}
                />
              ) : (
                <FloatingLabelSelect
                  name="categoryFilter"
                  value={selectedCategory}
                  onChange={(value) => setSelectedCategory(value)}
                  placeholder="Filter by category"
                  options={resolvedCategoryOptions}
                />
              )}
            </div>
          )}
        </div>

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
      </div>

      {showHotDeals && resolvedHotDeals.length > 0 ? (
        <section
          className={`w-full max-w-[1200px] mx-auto px-4 ${paddingYClass(paddingY)} relative`}
          style={{ fontFamily: "var(--font-body, inherit)" }}
        >
          <OS2CanvasText
            id={hotDealsTitleNodeId}
            canvas={canvas}
            as="h2"
            defaultText="Hot Deals"
            display="inline-block"
            wrapperClassName="mb-6"
            className="text-sm @md:text-lg font-semibold text-[var(--color-brand-primary,#f97316)] block"
            style={{ fontFamily: "var(--font-heading, inherit)" }}
            defaults={{ fontWeight: "600" }}
            resizable={true}
            minWidth={120}
            maxWidth={400}
          />
          <div className={`grid ${gridColsClass(columns)} gap-4 @sm:gap-6`}>
            {resolvedHotDeals.map((product) => (
              <ProductCard
                key={`deal-${product.id}`}
                product={product}
                storeSlug={storeSlug}
                isDesignMode={isDesignMode}
              />
            ))}
          </div>
        </section>
      ) : !isDesignMode && showHotDeals && resolvedHotDeals.length === 0 ? null : showHotDeals && resolvedHotDeals.length === 0 ? (
        <section
          className={`w-full max-w-[1200px] mx-auto px-4 pb-8`}
          style={{ fontFamily: "var(--font-body, inherit)" }}
        >
          <div className="flex flex-col items-center justify-center py-8 bg-[#f8fbfd] rounded-lg border border-[#e5e7eb]">
            <PackageOpenIcon className="w-10 h-10 text-[#9ca3af] mb-2" />
            <p className="text-[#4b5563] text-xs font-medium">
              No hot deals available right now.
            </p>
          </div>
        </section>
      ) : null}

      {!isDesignMode && (
        <MobileLayoutStyles
          layout={layout}
          ids={[titleNodeId, hotDealsTitleNodeId]}
        />
      )}
    </div>
  );
}
