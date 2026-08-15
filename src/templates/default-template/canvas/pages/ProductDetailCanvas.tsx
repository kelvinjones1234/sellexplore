"use client";
import React from "react";
import { ChevronLeftIcon, ChevronRightIcon, ShoppingCartIcon } from "@/src/components/icons";
import { Product } from "../../shared/product";
import ProductCardCanvas from "../sections/ProductCardCanvas";

// --- MOCK DATA (builder preview only) ---
const MOCK_PRODUCT: Product = {
  id: "1",
  name: "Premium Linen Blend Shirt",
  price: 45000,
  discount_price: 38500,
  quantity: 12,
  category: { name: "Apparel" },
  colors: ["Beige", "Charcoal"],
  length: "Regular",
  description:
    "Experience unparalleled comfort with our breathable linen-blend shirt. Perfect for warm climates, featuring a relaxed fit, reinforced stitching, and eco-friendly dye.",
  images: [
    {
      image:
        "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800&q=80",
      is_thumbnail: true,
    },
    {
      image:
        "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800&q=80&sat=-100",
      is_thumbnail: false,
    },
    {
      image:
        "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800&q=80&hue=90",
      is_thumbnail: false,
    },
  ],
  options: [
    { id: "o1", name: "Beige", price: 45000 },
    { id: "o2", name: "Charcoal", price: 47000 },
  ],
};

const MOCK_RECOMMENDED: Product[] = [
  {
    id: "2",
    name: "Classic Chino Pants",
    price: 32000,
    discount_price: null,
    quantity: 8,
    images: [
      {
        image:
          "https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?w=800&q=80",
        is_thumbnail: true,
      },
    ],
    options: [],
  },
  {
    id: "3",
    name: "Minimalist Leather Belt",
    price: 15000,
    discount_price: 12000,
    quantity: 15,
    images: [
      {
        image:
          "https://images.unsplash.com/photo-1624222247344-550fb60583dc?w=800&q=80",
        is_thumbnail: true,
      },
    ],
    options: [],
  },
  {
    id: "4",
    name: "Canvas Weekender Bag",
    price: 65000,
    discount_price: null,
    quantity: 5,
    images: [
      {
        image:
          "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800&q=80",
        is_thumbnail: true,
      },
    ],
    options: [],
  },
  {
    id: "5",
    name: "Polarized Sunglasses",
    price: 24000,
    discount_price: null,
    quantity: 20,
    images: [
      {
        image:
          "https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=800&q=80",
        is_thumbnail: true,
      },
    ],
    options: [],
  },
];

interface ProductDetailCanvasProps {
  product?: Product;
  recommended?: Product[];
}

/* =======================
   MAIN CANVAS COMPONENT
======================= */
export default function ProductDetailCanvas({
  product = MOCK_PRODUCT,
  recommended = MOCK_RECOMMENDED,
}: ProductDetailCanvasProps) {
  const price = product.price || 0;
  const discountPrice = product.discount_price ?? null;
  const effectivePrice = discountPrice ?? price;
  const discountPercent =
    price > 0 && discountPrice !== null && discountPrice < price
      ? Math.round(((price - discountPrice) / price) * 100)
      : null;

  const hasOptions = product.options.length > 0;
  const mainImage = product.images[0]?.image || "/placeholder.png";

  return (
    <div className="relative w-full bg-white pb-10 pt-[8rem]">
      <div className="w-full px-4">
        <div className="max-w-[1200px] mx-auto w-full flex flex-col @lg:flex-row gap-8 @lg:gap-12">
          {/* LEFT – IMAGES */}
          <div className="relative bg-[#f8fbfd] py-6 flex-1 @lg:w-1/2">
            {product.images.length > 1 && (
              <>
                <button
                  aria-label="Previous image"
                  className="absolute left-4 top-1/2 -translate-y-1/2 z-10 bg-[#f8fbfd] backdrop-blur-sm p-3 rounded-full shadow-md transition-colors cursor-default"
                >
                  <ChevronLeftIcon className="w-5 h-5 text-[#1f2937]" />
                </button>
                <button
                  aria-label="Next image"
                  className="absolute right-4 top-1/2 -translate-y-1/2 z-10 bg-[#f8fbfd] backdrop-blur-sm p-3 rounded-full shadow-md transition-colors cursor-default"
                >
                  <ChevronRightIcon className="w-5 h-5 text-[#1f2937]" />
                </button>
              </>
            )}

            <div className="rounded-2xl overflow-hidden shadow-sm bg-[#f1f5f9] border border-[#e5e7eb]">
              <img
                src={mainImage}
                alt={product.name}
                className="w-full h-[350px] @lg:h-[500px] object-cover"
              />
            </div>

            {product.images.length > 1 && (
              <div className="flex gap-2 mt-4 justify-start overflow-x-auto scrollbar-hide pb-2">
                {product.images.map((img, idx) => (
                  <button
                    key={idx}
                    className={`w-16 h-16 rounded-lg overflow-hidden border-2 transition-all cursor-default shrink-0 ${
                      idx === 0
                        ? "border-[var(--color-brand-primary)] ring-2 ring-[var(--color-brand-primary)]/20"
                        : "border-[#e5e7eb] opacity-70"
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
          <div className="py-2 @lg:py-6 space-y-6 flex-1 @lg:w-1/2 flex flex-col">
            <div className="space-y-1 @lg:space-y-2 text-[#1f2937]">
              <h1
                className="text-2xl @lg:text-3xl font-bold capitalize text-[#1f2937] tracking-tight"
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
                    <span className="text-sm text-[#9ca3af] line-through">
                      ₦ {price.toLocaleString()}
                    </span>
                    <span className="bg-[var(--color-brand-primary)] text-white text-[10px] font-bold px-2 py-1 rounded-md uppercase tracking-wider">
                      {discountPercent}% OFF
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="space-y-3 pt-4 border-t border-[#e5e7eb]">
              {product.colors && product.colors.length > 0 && (
                <div className="text-sm font-medium text-[#1f2937]">
                  Color —{" "}
                  <span className="text-[#4b5563]">
                    {product.colors.join(", ")}
                  </span>
                </div>
              )}
              {product.length && (
                <div className="text-sm font-medium text-[#1f2937]">
                  Length —{" "}
                  <span className="text-[#4b5563]">
                    {product.length}
                  </span>
                </div>
              )}
            </div>

            <div className="flex gap-3">
              <span className="bg-green-100 text-green-800 text-[10px] uppercase tracking-wider font-bold px-3 py-1.5 rounded-full">
                {product.quantity ?? 0} IN STOCK
              </span>
              <span className="bg-blue-100 text-blue-800 text-[10px] uppercase tracking-wider font-bold px-3 py-1.5 rounded-full">
                {product.category?.name ?? "Product"}
              </span>
            </div>

            {product.description && (
              <div className="space-y-2 pt-4">
                <h3
                  className="text-sm font-bold text-[#1f2937] uppercase tracking-wider"
                  style={{ fontFamily: "var(--font-heading, inherit)" }}
                >
                  Description
                </h3>
                <p className="text-sm text-[#4b5563] leading-relaxed">
                  {product.description}
                </p>
              </div>
            )}

            <div className="space-y-3 pt-4">
              <div className="flex items-center justify-between">
                <h3
                  className="text-sm font-bold text-[#1f2937] uppercase tracking-wider"
                  style={{ fontFamily: "var(--font-heading, inherit)" }}
                >
                  Options
                </h3>
                {hasOptions && (
                  <span className="text-[var(--color-brand-primary)] text-xs font-bold cursor-pointer">
                    See Options
                  </span>
                )}
              </div>
              <div className="w-full flex items-center justify-between p-4 bg-[#f8fbfd] border border-[#d1d5db] rounded-xl cursor-default">
                <div className="flex items-center gap-3">
                  <div className="w-6 h-6 grid grid-cols-2 gap-0.5">
                    <div className="bg-slate-300 rounded-sm"></div>
                    <div className="bg-slate-400 rounded-sm"></div>
                    <div className="bg-slate-500 rounded-sm"></div>
                    <div className="bg-slate-600 rounded-sm"></div>
                  </div>
                  <span className="text-sm font-semibold text-[#1f2937]">
                    {hasOptions ? "Select Variant" : "No Options"}
                  </span>
                </div>
                {hasOptions && (
                  <span className="text-xs font-medium text-[#9ca3af] bg-[#f1f5f9] px-2 py-1 rounded-md">
                    {product.options.length} Available
                  </span>
                )}
              </div>
            </div>

            {/* ────── UNIFIED CALL TO ACTION ────── */}
            <div className="pt-8 mt-auto">
              <button
                className="w-full bg-[var(--color-brand-primary)] hover:opacity-90 text-white py-4 rounded-xl text-sm font-bold transition flex items-center justify-center gap-3 shadow-sm cursor-default"
                style={{ fontFamily: "var(--font-body, inherit)" }}
              >
                <ShoppingCartIcon className="w-5 h-5" />
                {hasOptions ? "Select Options" : "Add To Cart"}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ────── RECOMMENDED PRODUCTS ────── */}
      {recommended.length > 0 && (
        <div className="max-w-[1200px] mx-auto mt-16 @lg:mt-24 mb-8 px-4 border-t border-[#e5e7eb] pt-10 @container">
          <h2
            className="text-lg font-bold text-[#1f2937] mb-6"
            style={{ fontFamily: "var(--font-heading, inherit)" }}
          >
            Recommended Items
          </h2>
          <div className="grid grid-cols-2 @sm:grid-cols-2 @md:grid-cols-3 @lg:grid-cols-4 gap-4 @sm:gap-6">
            {recommended.map((rec) => (
              <ProductCardCanvas
                key={rec.id}
                product={{
                  id: rec.id,
                  name: rec.name,
                  price: rec.price,
                  discount_price: rec.discount_price,
                  image: rec.images[0]?.image,
                  category: rec.category?.name,
                }}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}