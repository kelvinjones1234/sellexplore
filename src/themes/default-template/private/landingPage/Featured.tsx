"use client";

import React, { useState, useRef, useEffect } from "react";
import { ChevronDownIcon, HeartIcon, ShoppingBagIcon, ShoppingCartIcon } from "@/src/components/icons";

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

  // Optional: Filter products based on selected category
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
      // Apply the global body font to the main wrapper so children inherit it
      style={{ fontFamily: "var(--font-body, inherit)" }}
    >
      {/* Header */}
      <div className="flex flex-col @sm:flex-row justify-between items-start @sm:items-center gap-4 mb-6">
        <h2
          // Updated: Replaced hardcoded text-[#f97316] with the dynamic brand CSS variable
          className="text-sm @md:text-lg font-semibold text-[var(--color-brand-primary,#f97316)]"
          // Override with the global heading font specifically for titles
          style={{ fontFamily: "var(--font-heading, inherit)" }}
        >
          Featured Items
        </h2>

        {/* Canvas Category Filter (light-only, does NOT follow theme) */}
        <div className="w-full @sm:w-[12rem] @md:w-[20rem]">
          <CanvasSelect
            value={selectedCategory}
            onChange={(value) => setSelectedCategory(value)}
            placeholder="Filter by category"
            options={categories}
          />
        </div>
      </div>

      {/* Product Grid */}
      <div className="grid grid-cols-2 @sm:grid-cols-2 @md:grid-cols-3 @lg:grid-cols-5 gap-4 @sm:gap-6">
        {filteredProducts.map((product) => (
          <ProductCardCanvas key={product.id} product={product} />
        ))}
      </div>
    </div>
  );
};

/* =======================
   SUB-COMPONENT: LIGHT-ONLY CATEGORY SELECT
   Hardcoded light colors so the canvas preview does NOT respond to the
   active theme (dark/light). Mirrors FloatingLabelSelect styling.
======================= */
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
          isFocused || open ? "border-[#f97316]" : "border-[#d1d5db]"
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
              ? "text-xs top-1 text-[#f97316]"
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

/* =======================
   SUB-COMPONENT: STATIC PRODUCT CARD
   Mirrors ProductCardUI's design (rounded-3xl, hover lift, discount badge,
   category row, ₦ prices, Add button) with hardcoded light colors so the
   canvas preview does NOT respond to the active theme.
======================= */
const ProductCardCanvas = ({ product }: { product: MockProduct }) => {
  const price = Number(product.price) || 0;
  const discount =
    product.discount_price != null ? Number(product.discount_price) : null;
  const hasDiscount = discount !== null && discount < price;
  const discountPercent = hasDiscount
    ? ((price - (discount as number)) / price) * 100
    : 0;
  const finalPrice = discount ?? price;

  return (
    <div className="group bg-white rounded-3xl border border-[#e5e7eb] overflow-hidden shadow-sm hover:shadow-xl transition-[transform,box-shadow] duration-300 hover:-translate-y-2 relative">
      {/* Discount Badge */}
      {hasDiscount && (
        <div className="absolute top-2 left-2 z-10 bg-[#ef4444] text-white text-[10px] font-bold px-2 py-1 rounded-full shadow-sm">
          -{discountPercent.toFixed(0)}%
        </div>
      )}

      {/* Image */}
      <div className="block w-full relative h-32 sm:h-40 bg-gradient-to-br from-[#f97316]/20 to-[#f97316]/5 cursor-pointer">
        <img
          src={product.image}
          alt={product.name}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110 rounded-t-3xl"
        />
      </div>

      {/* Content */}
      <div className="py-3 sm:py-5 px-2 sm:px-4">
        <h3 className="block w-full text-left font-bold text-[#1f2937] text-xs sm:text-sm mb-2 line-clamp-1 cursor-pointer transition-colors group-hover:text-[#f97316]">
          {product.name}
        </h3>

        <div className="space-y-1 sm:space-y-2 mb-3">
          <div className="flex items-center gap-1">
            <ShoppingBagIcon className="w-2.5 h-2.5" style={{ color: "#f97316" }} />
            <span className="font-bold text-xs truncate text-[#f97316]">
              {product.category || "Collection"}
            </span>
          </div>
        </div>

        <div className="flex text-xs items-end justify-between">
          <div className="flex flex-col">
            {hasDiscount ? (
              <>
                <span className="text-[10px] text-[#9ca3af] line-through">
                  ₦{price.toLocaleString()}
                </span>
                <span className="font-bold text-[#1f2937] text-xs">
                  ₦{finalPrice.toLocaleString()}
                </span>
              </>
            ) : (
              <span className="font-bold text-[#1f2937] text-xs">
                ₦{price.toLocaleString()}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 bg-[#f97316] rounded-full px-2 py-1 shadow-md cursor-pointer transition-transform group-hover:translate-x-1">
            <span className="text-white font-medium text-[10px]">Add</span>
            <ShoppingCartIcon className="text-white w-3 h-3" />
          </div>
        </div>
      </div>
    </div>
  );
};

export default FeaturedCanvas;