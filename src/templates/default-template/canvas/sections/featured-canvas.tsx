"use client";

import { useState, useRef, useEffect } from "react";
import { ChevronDownIcon, HeartIcon } from "@/src/components/icons";
import ProductCardCanvas, { type CanvasCardProduct } from "./product-card-canvas";
import EditableText from "@/src/builder/editable-text";
import CanvasSectionWrapper from "@/src/builder/canvas-section-wrapper";
import { useBuilderStore } from "@/src/builder/store/use-builder-store";
import { gridColsClass, paddingYClass } from "@/src/storefront-core/layout-utils";
import { mapCategory, mapProduct, categoryFilterOptions } from "@/src/storefront-core/catalog";

// --- TYPES & MOCK DATA ---
interface MockProduct {
  id: string | number;
  name: string;
  price: number;
  image: string;
  discount_price?: number;
  category?: string;
}

const MOCK_CATEGORIES = [
  { value: "all", label: "All Categories" },
  { value: "electronics", label: "Electronics" },
  { value: "apparel", label: "Apparel" },
  { value: "accessories", label: "Accessories" },
];

const MOCK_PRODUCTS: MockProduct[] = [
  {
    id: 1,
    name: "Premium Wireless Headphones",
    price: 299.99,
    discount_price: 249.99,
    image:
      "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&q=80",
    category: "electronics",
  },
  {
    id: 2,
    name: "Minimalist Watch",
    price: 145.0,
    image:
      "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&q=80",
    category: "accessories",
  },
  {
    id: 3,
    name: "Smart Fitness Tracker",
    price: 89.99,
    image:
      "https://images.unsplash.com/photo-1575311373937-040b8e1fd5b0?w=800&q=80",
    category: "electronics",
  },
  {
    id: 4,
    name: "Polarized Sunglasses",
    price: 120.0,
    image:
      "https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=800&q=80",
    category: "accessories",
  },
  {
    id: 5,
    name: "Leather Crossbody Bag",
    price: 195.0,
    image:
      "https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=800&q=80",
    category: "apparel",
  },
];

interface FeaturedCanvasProps {
  products?: MockProduct[];
  categories?: typeof MOCK_CATEGORIES;
}

const EMPTY_SEC_PROPS: Record<string, unknown> = {};

/* =======================
   MAIN CANVAS COMPONENT
======================= */
const FeaturedCanvas = ({
  products = MOCK_PRODUCTS,
  categories = MOCK_CATEGORIES,
}: FeaturedCanvasProps) => {
  const [selectedCategory, setSelectedCategory] = useState<string | number>(
    "all",
  );
  const sectionProps = useBuilderStore(
    (s) => s.sectionProps["featured-1"] || EMPTY_SEC_PROPS,
  );
  const storeCatalog = useBuilderStore((s) => s.storeCatalog);
  const previewDataMode = useBuilderStore((s) => s.previewDataMode);

  const isLive =
    previewDataMode === "live" && Boolean(storeCatalog?.products?.length);

  const resolvedProducts: CanvasCardProduct[] = isLive
    ? (storeCatalog!.featuredProducts.length > 0
        ? storeCatalog!.featuredProducts
        : storeCatalog!.products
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
    : products;

  const resolvedHotDeals: CanvasCardProduct[] = isLive
    ? storeCatalog!.hotDeals.map(mapProduct).map((p) => ({
        id: p.id,
        name: p.name,
        price: p.price,
        discount_price: p.discount_price,
        image: p.image,
        category: p.category,
      }))
    : MOCK_PRODUCTS.filter((p) => p.discount_price != null);

  const resolvedCategories = isLive
    ? categoryFilterOptions(storeCatalog!.categories.map(mapCategory))
    : categories;

  const columns = Number(sectionProps.columns ?? 5);
  const paddingY = (sectionProps.paddingY as string | undefined) || "normal";
  const showCategoryFilter = sectionProps.showCategoryFilter !== false;
  const showHotDeals = sectionProps.showHotDeals !== false;
  const bgColor = (sectionProps.backgroundColor as string | undefined) || "#ffffff";

  // Optional: Filter products based on selected category
  const filteredProducts = resolvedProducts.filter((product) => {
    if (selectedCategory === "all") return true;
    return product.category === selectedCategory;
  });

  // Empty State
  if (!resolvedProducts || resolvedProducts.length === 0) {
    return (
      <CanvasSectionWrapper sectionId="featured-1" pageId="home">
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
      </CanvasSectionWrapper>
    );
  }

  return (
    <CanvasSectionWrapper sectionId="featured-1" pageId="home">
      <div
        className={`w-full max-w-[1200px] mx-auto px-4 relative ${paddingYClass(paddingY)} space-y-12`}
        style={{
          fontFamily: "var(--font-body, inherit)",
          backgroundColor: bgColor,
        }}
      >
        <div>
          {/* Header */}
          <div className="flex flex-col @sm:flex-row justify-between items-start @sm:items-center gap-4 mb-6">
            <EditableText
              id="featured-1-title"
              as="h2"
              defaultText="Featured Items"
              className="text-sm @md:text-lg font-semibold text-[var(--color-brand-primary,#f97316)] block"
              style={{ fontFamily: "var(--font-heading, inherit)" }}
              resizable={true}
              minWidth={120}
              maxWidth={400}
            />

            {showCategoryFilter && (
              <div className="w-full @sm:w-[12rem] @md:w-[20rem]">
                <CanvasSelect
                  value={selectedCategory}
                  onChange={(value) => setSelectedCategory(value)}
                  placeholder="Filter by category"
                  options={resolvedCategories}
                />
              </div>
            )}
          </div>

          {/* Product Grid */}
          <div className={`grid ${gridColsClass(columns)} gap-4 @sm:gap-6`}>
            {filteredProducts.map((product) => (
              <ProductCardCanvas key={product.id} product={product} />
            ))}
          </div>
        </div>

        {/* Hot Deals Strip (matches HomeUI ProductGridUI) */}
        {showHotDeals && resolvedHotDeals.length > 0 && (
          <div>
            <EditableText
              id="featured-1-hot-deals-title"
              as="h2"
              defaultText="Hot Deals"
              className="text-sm @md:text-lg font-semibold text-[var(--color-brand-primary,#f97316)] mb-6 block"
              style={{ fontFamily: "var(--font-heading, inherit)" }}
              resizable={true}
              minWidth={120}
              maxWidth={400}
            />
            <div className={`grid ${gridColsClass(columns)} gap-4 @sm:gap-6`}>
              {resolvedHotDeals.map((product) => (
                <ProductCardCanvas key={`deal-${product.id}`} product={product} />
              ))}
            </div>
          </div>
        )}
      </div>
    </CanvasSectionWrapper>
  );
};

const CanvasSelect = ({
  value,
  onChange,
  placeholder,
  options,
}: {
  value: string | number;
  onChange: (value: string | number) => void;
  placeholder: string;
  options: { value: string | number; label: string }[];
}) => {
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
          onClick={() => setOpen(!open)}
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
              <li key={opt.value}>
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
};

export default FeaturedCanvas;