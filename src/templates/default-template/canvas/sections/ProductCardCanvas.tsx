"use client";

import React from "react";
import { ShoppingBagIcon, ShoppingCartIcon } from "@/src/components/icons";

/* =======================
   SHARED CANVAS PRODUCT CARD
   Single source of truth for the product card used by both the home
   (Featured / Recently Added) and detail (Recommended Items) canvases.
   Light-only surfaces; brand accents follow the selected primary color
   (var(--color-brand-primary)).
======================= */
export interface CanvasCardProduct {
  id: string | number;
  name: string;
  price: number;
  discount_price?: number | null;
  image?: string | null;
  category?: string | null;
}

const ProductCardCanvas = ({ product }: { product: CanvasCardProduct }) => {
  const price = Number(product.price) || 0;
  const discount =
    product.discount_price != null ? Number(product.discount_price) : null;
  const hasDiscount = discount !== null && discount < price;
  const discountPercent = hasDiscount
    ? ((price - (discount as number)) / price) * 100
    : 0;
  const finalPrice = discount ?? price;

  return (
    <div className="group bg-white rounded-[var(--radius-storefront,24px)] border border-[#e5e7eb] overflow-hidden shadow-sm hover:shadow-xl transition-[transform,box-shadow] duration-300 hover:-translate-y-2 relative">
      {/* Discount Badge */}
      {hasDiscount && (
        <div className="absolute top-2 left-2 z-10 bg-[#ef4444] text-white text-[10px] font-bold px-2 py-1 rounded-full shadow-sm">
          -{discountPercent.toFixed(0)}%
        </div>
      )}

      {/* Image */}
      <div className="block w-full relative h-32 @sm:h-40 bg-gradient-to-br from-[var(--color-brand-primary)]/20 to-[var(--color-brand-primary)]/5 cursor-default overflow-hidden">
        <img
          src={product.image || "/placeholder.png"}
          alt={product.name}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
        />
      </div>

      {/* Content */}
      <div className="py-3 @sm:py-5 px-2 @sm:px-4">
        <h3 className="block w-full text-left font-bold text-[#1f2937] text-xs @sm:text-sm mb-2 line-clamp-1 cursor-default transition-colors group-hover:text-[var(--color-brand-primary)]">
          {product.name}
        </h3>

        <div className="space-y-1 @sm:space-y-2 mb-3">
          <div className="flex items-center gap-1">
            <ShoppingBagIcon
              className="w-2.5 h-2.5"
              style={{ color: "var(--color-brand-primary)" }}
            />
            <span className="font-bold text-xs truncate text-[var(--color-brand-primary)]">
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

          <div className="flex items-center gap-1 bg-[var(--color-brand-primary)] rounded-full px-2 py-1 shadow-md cursor-default transition-transform group-hover:translate-x-1">
            <span className="text-white font-medium text-[10px]">Add</span>
            <ShoppingCartIcon className="text-white w-3 h-3" />
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProductCardCanvas;
