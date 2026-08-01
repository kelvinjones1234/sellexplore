"use client";

import React, { useState } from "react";
import { Heart, ShoppingBag } from "lucide-react";
import FloatingLabelSelect from "@/src/components/FloatingLabelSelect";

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
            <Heart className="w-16 h-16 opacity-50" />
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

        {/* FloatingLabelSelect Integration */}
        {/* Note: If FloatingLabelSelect uses CSS variables internally, you may need to update it separately to accept hardcoded hex overrides as well. */}
        <div className="w-full @sm:w-[12rem] @md:w-[20rem]">
          <FloatingLabelSelect
            name="categoryFilter"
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
   SUB-COMPONENT: STATIC PRODUCT CARD
======================= */
const ProductCardCanvas = ({ product }: { product: MockProduct }) => {
  const hasDiscount = !!product.discount_price;

  return (
    <div className="group flex flex-col bg-[#f8fbfd] border border-[#e5e7eb] rounded-xl overflow-hidden hover:shadow-md transition-shadow cursor-pointer">
      {/* Image Wrapper */}
      <div className="relative aspect-square overflow-hidden bg-[#f1f5f9]">
        <img
          src={product.image}
          alt={product.name}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        {/* Quick Add Button Overlay */}
        <div className="absolute inset-x-0 bottom-0 p-3 opacity-0 translate-y-4 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300">
          <button
            className="w-full py-2 bg-white/90 backdrop-blur-sm text-black text-xs font-bold rounded-lg shadow-sm flex items-center justify-center gap-2 hover:bg-white"
            // Ensure buttons don't revert to system fonts
            style={{ fontFamily: "var(--font-body, inherit)" }}
          >
            <ShoppingBag size={14} />
            Quick Add
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="p-4 flex flex-col flex-1 gap-1">
        <h3
          className="text-sm font-medium text-[#1f2937] line-clamp-1"
          // Apply heading font to product names
          style={{ fontFamily: "var(--font-heading, inherit)" }}
        >
          {product.name}
        </h3>
        <div className="flex items-center gap-2 mt-auto pt-2">
          {hasDiscount ? (
            <>
              {/* Updated: Replaced hardcoded text-[#f97316] with the dynamic brand CSS variable */}
              <span className="text-sm font-bold text-[var(--color-brand-primary,#f97316)]">
                ${product.discount_price?.toFixed(2)}
              </span>
              <span className="text-xs text-[#9ca3af] line-through">
                ${product.price.toFixed(2)}
              </span>
            </>
          ) : (
            <span className="text-sm font-bold text-[#1f2937]">
              ${product.price.toFixed(2)}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

export default FeaturedCanvas;