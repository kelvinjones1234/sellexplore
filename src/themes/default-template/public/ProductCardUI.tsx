"use client";

import React from "react";
import { ImageOff, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { formatPrice, UIProduct } from "./catalog";

interface ProductCardUIProps {
  product: UIProduct;
  storeSlug: string;
  accentColor?: string;
}

export default function ProductCardUI({
  product,
  storeSlug,
  accentColor,
}: ProductCardUIProps) {
  const hasDiscount =
    product.discount_price != null && product.discount_price < product.price;
  const displayPrice = hasDiscount ? product.discount_price! : product.price;

  return (
    <Link
      href={`/${storeSlug}/product/${product.id}`}
      className="group flex flex-col bg-[#f8fbfd] border border-[#e5e7eb] rounded-xl overflow-hidden hover:shadow-md transition-shadow"
    >
      <div className="relative aspect-square overflow-hidden bg-[#f1f5f9]">
        {product.image ? (
          <img
            src={product.image}
            alt={product.name}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-[#cbd5e1]">
            <ImageOff size={32} />
          </div>
        )}

        {!product.available && (
          <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
            <span className="text-white text-xs font-semibold tracking-wide">
              Sold out
            </span>
          </div>
        )}

        {/* Quick add overlay (decorative for now) */}
        <div className="absolute inset-x-0 bottom-0 p-3 opacity-0 translate-y-4 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300">
          <div className="w-full py-2 bg-white/90 backdrop-blur-sm text-black text-xs font-bold rounded-lg shadow-sm flex items-center justify-center gap-2">
            <ShoppingBag size={14} />
            View Item
          </div>
        </div>
      </div>

      <div className="p-4 flex flex-col flex-1 gap-1">
        <h3
          className="text-sm text-[#1f2937] line-clamp-1"
          style={{ fontFamily: "var(--font-heading, inherit)", fontWeight: 500 }}
        >
          {product.name}
        </h3>
        <div className="flex items-baseline gap-2 mt-auto pt-2">
          <span
            className="text-sm font-semibold"
            style={{
              color: hasDiscount
                ? accentColor || "var(--primary-color, #f97316)"
                : "#1f2937",
            }}
          >
            {formatPrice(displayPrice)}
          </span>
          {hasDiscount && (
            <span className="text-xs text-[#9ca3af] line-through">
              {formatPrice(product.price)}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}