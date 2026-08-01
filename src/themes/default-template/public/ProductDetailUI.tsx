"use client";

import React, { useState } from "react";
import {
  ShoppingCart,
  ChevronLeft,
  ChevronRight,
  ShoppingBag,
} from "lucide-react";

// --- TYPES & MOCK DATA ---
interface ProductImage {
  image: string;
}

interface Product {
  id: number;
  name: string;
  price: number;
  discount_price?: number | null;
  images: ProductImage[];
  colors?: string[];
  size?: string;
  quantity?: number;
  category?: { name: string };
  description?: string;
  options: any[];
}

const MOCK_PRODUCT: Product = {
  id: 1,
  name: "The Essential Men's Grooming Kit",
  price: 65000,
  discount_price: 52000,
  images: [
    {
      image:
        "https://images.unsplash.com/photo-1621607512214-68297480165e?w=800&q=80",
    },
    {
      image:
        "https://images.unsplash.com/photo-1599305090598-fe179d501227?w=800&q=80",
    },
    {
      image:
        "https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?w=800&q=80",
    },
  ],
  colors: ["Matte Black", "Gunmetal"],
  size: "Travel Size",
  quantity: 24,
  category: { name: "Grooming & Care" },
  description:
    "Upgrade your daily routine. This comprehensive kit includes our signature matte styling clay, charcoal face wash, and a precision steel comb. Formulated for the modern man, everything is paraben-free and perfectly sized for your everyday carry.",
  options: [1, 2],
};

const MOCK_RECOMMENDED: Product[] = [
  {
    id: 2,
    name: "Minimalist Leather Cardholder",
    price: 28000,
    images: [
      {
        image:
          "https://images.unsplash.com/photo-1627123424574-724758594e93?w=800&q=80",
      },
    ],
    options: [],
  },
  {
    id: 3,
    name: "Matte Finish Hair Clay",
    price: 15000,
    discount_price: 12500,
    images: [
      {
        image:
          "https://images.unsplash.com/photo-1597854710119-a0a4bf8529f5?w=800&q=80",
      },
    ],
    options: [],
  },
  {
    id: 4,
    name: "Everyday Carry Watch",
    price: 120000,
    images: [
      {
        image:
          "https://images.unsplash.com/photo-1524805444758-089113d48a6d?w=800&q=80",
      },
    ],
    options: [],
  },
  {
    id: 5,
    name: "Hydrating Facial Moisturizer",
    price: 18000,
    images: [
      {
        image:
          "https://images.unsplash.com/photo-1556228578-0d85b1a4d571?w=800&q=80",
      },
    ],
    options: [],
  },
];

interface ProductDetailUIProps {
  storeData?: any;
  customLayout?: any;
  productData?: Product;
  recommendedData?: Product[];
}

export default function ProductDetailUI({
  storeData = {},
  customLayout = {},
  productData: product = MOCK_PRODUCT,
  recommendedData: recommended = MOCK_RECOMMENDED,
}: ProductDetailUIProps) {
  // State for image gallery functionality
  const [activeImageIdx, setActiveImageIdx] = useState(0);

  // Extract Global Store Configurations from the database payload
  const config = storeData?.configuration || {};
  const bodyFont = config.bodyFont || "inherit";
  const headingFont = config.headingFont || "inherit";
  // Fallback to a default hex if the database hasn't set one yet
  const primaryColor = config.primaryColor || "#000000";

  // Parse Custom Layout (for overriding specific detail page structure later if needed)
  const parsedLayout =
    typeof customLayout === "string"
      ? JSON.parse(customLayout)
      : customLayout || {};

  const price = product.price || 0;
  const discountPrice = product.discount_price ?? null;
  const effectivePrice = discountPrice ?? price;
  const discountPercent =
    price > 0 && discountPrice !== null && discountPrice < price
      ? Math.round(((price - discountPrice) / price) * 100)
      : null;

  const handlePrevImage = () => {
    setActiveImageIdx((prev) =>
      prev === 0 ? product.images.length - 1 : prev - 1,
    );
  };

  const handleNextImage = () => {
    setActiveImageIdx((prev) =>
      prev === product.images.length - 1 ? 0 : prev + 1,
    );
  };

  return (
    <div
      className="relative w-full min-h-screen bg-[var(--color-bg-primary)] pb-12 pt-[8rem]"
      style={
        {
          "--font-body": bodyFont,
          "--font-heading": headingFont,
          "--color-brand-primary": primaryColor,
          fontFamily: "var(--font-body, inherit)",
        } as React.CSSProperties
      }
    >
      <div className="w-full px-4">
        <div className="max-w-[1200px] mx-auto w-full flex flex-col lg:flex-row gap-8 lg:gap-12">
          {/* LEFT – IMAGES */}
          <div className="relative bg-[var(--color-bg-surface)] py-6 flex-1 lg:w-1/2">
            {product.images.length > 1 && (
              <>
                <button
                  onClick={handlePrevImage}
                  aria-label="Previous image"
                  className="absolute left-4 top-1/2 -translate-y-1/2 z-10 bg-[var(--color-bg-surface)] backdrop-blur-sm p-3 rounded-full shadow-md hover:bg-gray-100 transition-colors"
                >
                  <ChevronLeft className="w-5 h-5 text-[var(--color-text-primary)]" />
                </button>
                <button
                  onClick={handleNextImage}
                  aria-label="Next image"
                  className="absolute right-4 top-1/2 -translate-y-1/2 z-10 bg-[var(--color-bg-surface)] backdrop-blur-sm p-3 rounded-full shadow-md hover:bg-gray-100 transition-colors"
                >
                  <ChevronRight className="w-5 h-5 text-[var(--color-text-primary)]" />
                </button>
              </>
            )}

            <div className="rounded-2xl overflow-hidden shadow-sm bg-[var(--color-bg-secondary)] border border-[var(--color-border-default)]">
              <img
                src={
                  product.images[activeImageIdx]?.image || "/placeholder.png"
                }
                alt={product.name}
                className="w-full h-[350px] lg:h-[500px] object-cover transition-opacity duration-300"
              />
            </div>

            {/* Thumbnails */}
            {product.images.length > 1 && (
              <div className="flex gap-2 mt-4 justify-start overflow-x-auto scrollbar-hide pb-2">
                {product.images.map((img, idx) => (
                  <button
                    key={idx}
                    onClick={() => setActiveImageIdx(idx)}
                    className={`w-16 h-16 rounded-lg overflow-hidden border-2 transition-all shrink-0 ${
                      idx === activeImageIdx
                        ? "border-[var(--color-brand-primary)] ring-2 ring-[var(--color-brand-primary)]/20"
                        : "border-[var(--color-border-default)] opacity-70 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={img.image}
                      alt={`Thumbnail ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* RIGHT – DETAILS */}
          <div className="py-2 lg:py-6 space-y-6 flex-1 lg:w-1/2 flex flex-col">
            <div className="space-y-1 lg:space-y-2 text-[var(--color-text-primary)]">
              <h1
                className="text-2xl lg:text-3xl font-bold capitalize text-[var(--color-text-primary)] tracking-tight"
                style={{ fontFamily: "var(--font-heading, inherit)" }}
              >
                {product.name}
              </h1>
              <div className="flex items-center gap-3 mt-2">
                <span className="text-2xl font-bold text-[var(--color-brand-primary)]">
                  ₦ {effectivePrice.toLocaleString()}
                </span>
                {discountPrice !== null && (
                  <>
                    <span className="text-sm text-[var(--color-text-muted)] line-through">
                      ₦ {price.toLocaleString()}
                    </span>
                    <span className="bg-[var(--color-brand-primary)] text-[var(--color-on-brand)] text-[10px] font-bold px-2 py-1 rounded-md uppercase tracking-wider">
                      {discountPercent}% OFF
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="space-y-3 pt-4 border-t border-[var(--color-border-default)]">
              {product.colors && (
                <div className="text-sm font-medium text-[var(--color-text-primary)]">
                  Color —{" "}
                  <span className="text-[var(--color-text-secondary)]">
                    {product.colors.join(", ")}
                  </span>
                </div>
              )}
              {product.size && (
                <div className="text-sm font-medium text-[var(--color-text-primary)]">
                  Size —{" "}
                  <span className="text-[var(--color-text-secondary)]">
                    {product.size}
                  </span>
                </div>
              )}
            </div>

            <div className="flex gap-3">
              <span className="bg-green-100 text-green-800 text-[10px] uppercase tracking-wider font-bold px-3 py-1.5 rounded-full">
                {product.quantity ?? 0} IN STOCK
              </span>
              <span className="bg-blue-100 text-blue-800 text-[10px] uppercase tracking-wider font-bold px-3 py-1.5 rounded-full">
                {product.category?.name ?? "Category"}
              </span>
            </div>

            {product.description && (
              <div className="space-y-2 pt-4">
                <h3
                  className="text-sm font-bold text-[var(--color-text-primary)] uppercase tracking-wider"
                  style={{ fontFamily: "var(--font-heading, inherit)" }}
                >
                  Description
                </h3>
                <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">
                  {product.description}
                </p>
              </div>
            )}

            <div className="space-y-3 pt-4">
              <div className="flex items-center justify-between">
                <h3
                  className="text-sm font-bold text-[var(--color-text-primary)] uppercase tracking-wider"
                  style={{ fontFamily: "var(--font-heading, inherit)" }}
                >
                  Options
                </h3>
              </div>
              <button className="w-full flex items-center justify-between p-4 bg-[var(--color-bg-surface)] border border-[var(--color-border-strong)] rounded-xl hover:border-[var(--color-brand-primary)] transition-colors text-left">
                <div className="flex items-center gap-3">
                  <div className="w-6 h-6 grid grid-cols-2 gap-0.5">
                    <div className="bg-slate-300 rounded-sm"></div>
                    <div className="bg-slate-400 rounded-sm"></div>
                    <div className="bg-slate-500 rounded-sm"></div>
                    <div className="bg-slate-600 rounded-sm"></div>
                  </div>
                  <span className="text-sm font-semibold text-[var(--color-text-primary)]">
                    Select Variant
                  </span>
                </div>
                <span className="text-xs font-medium text-[var(--color-text-muted)] bg-[var(--color-bg-secondary)] px-2 py-1 rounded-md">
                  {product.options.length} Available
                </span>
              </button>
            </div>

            {/* ────── UNIFIED CALL TO ACTION ────── */}
            <div className="pt-8 mt-auto">
              <button
                className="w-full bg-[var(--color-brand-primary)] hover:opacity-90 active:scale-[0.98] text-white py-4 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-3 shadow-sm"
                style={{ fontFamily: "var(--font-body, inherit)" }}
              >
                <ShoppingCart className="w-5 h-5" />
                Add To Cart
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ────── RECOMMENDED PRODUCTS ────── */}
      {recommended.length > 0 && (
        <div className="max-w-[1200px] mx-auto mt-16 lg:mt-24 mb-8 px-4 border-t border-[var(--color-border-default)] pt-10">
          <h2
            className="text-lg font-bold text-[var(--color-text-primary)] mb-6"
            style={{ fontFamily: "var(--font-heading, inherit)" }}
          >
            Recommended Items
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {recommended.map((rec) => (
              <ProductCardUI key={rec.id} product={rec} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* =======================
   SUB-COMPONENT: DYNAMIC PRODUCT CARD
======================= */
const ProductCardUI = ({ product }: { product: Product }) => {
  const hasDiscount = !!product.discount_price;

  return (
    <a
      href={`/product/${product.id}`}
      className="group flex flex-col bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] rounded-xl overflow-hidden hover:shadow-lg transition-all cursor-pointer"
    >
      <div className="relative aspect-square overflow-hidden bg-[var(--color-bg-secondary)]">
        <img
          src={product.images[0]?.image}
          alt={product.name}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="absolute inset-x-0 bottom-0 p-3 opacity-0 translate-y-4 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300">
          <button
            className="w-full py-2 bg-white/95 backdrop-blur-sm text-black text-xs font-bold rounded-lg shadow-sm flex items-center justify-center gap-2 hover:bg-white transition-colors"
            style={{ fontFamily: "var(--font-body, inherit)" }}
            onClick={(e) => {
              e.preventDefault(); // Prevents navigating to product page when clicking quick add
              console.log(`Added ${product.name} to cart`);
            }}
          >
            <ShoppingBag size={14} />
            Quick Add
          </button>
        </div>
      </div>

      <div className="p-4 flex flex-col flex-1 gap-1">
        <h3
          className="text-sm font-medium text-[var(--color-text-primary)] line-clamp-1 group-hover:text-[var(--color-brand-primary)] transition-colors"
          style={{ fontFamily: "var(--font-heading, inherit)" }}
        >
          {product.name}
        </h3>
        <div className="flex items-center gap-2 mt-auto pt-2">
          {hasDiscount ? (
            <>
              <span className="text-sm font-bold text-[var(--color-brand-primary)]">
                ₦ {product.discount_price?.toLocaleString()}
              </span>
              <span className="text-[10px] text-[var(--color-text-muted)] line-through">
                {product.price.toLocaleString()}
              </span>
            </>
          ) : (
            <span className="text-sm font-bold text-[var(--color-text-primary)]">
              ₦ {product.price.toLocaleString()}
            </span>
          )}
        </div>
      </div>
    </a>
  );
};
