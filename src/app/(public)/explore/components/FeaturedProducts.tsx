"use client";

import React from "react";
import { ArrowRightIcon, ShoppingBagIcon } from "@/src/components/icons";
import { getProductUrl } from "@/src/lib/site";
import Link from "next/link";

// --- Types (Matched to server actions) ---
export interface FeaturedProduct {
  id: string;
  slug: string;
  name: string;
  store_name: string;
  store_slug: string;
  thumbnail: string;
  price: string;
  discount_price?: string | null;
  has_discount?: boolean;
  discount_percentage?: number;
}

interface FeaturedProductsProps {
  products: FeaturedProduct[];
}

// --- Fallback data when no real products exist yet ---
const FALLBACK_PRODUCTS: FeaturedProduct[] = [
  {
    id: "fallback-camera",
    slug: "vintage-camera-collection",
    name: "Vintage Camera Collection",
    price: "245000.00",
    thumbnail:
      "https://images.unsplash.com/photo-1502920917128-1aa500764cbd?w=300&h=300&fit=crop",
    store_name: "nuvance",
    store_slug: "nuvance",
    has_discount: false,
  },
  {
    id: "fallback-gaming",
    slug: "gaming-setup",
    name: "Gaming Setup",
    price: "78900.00",
    discount_price: "75000.00",
    has_discount: true,
    discount_percentage: 5,
    thumbnail:
      "https://images.unsplash.com/photo-1593640408182-31c70c8268f5?w=300&h=300&fit=crop",
    store_name: "nuvance",
    store_slug: "nuvance",
  },
  {
    id: "fallback-watch",
    slug: "luxury-watch",
    name: "Luxury Watch",
    price: "342000.00",
    thumbnail:
      "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=300&h=300&fit=crop",
    store_name: "nuvance",
    store_slug: "nuvance",
    has_discount: false,
  },
  {
    id: "fallback-furniture",
    slug: "antique-furniture",
    name: "Antique Furniture",
    price: "198700.00",
    thumbnail:
      "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=300&h=300&fit=crop",
    store_name: "nuvance",
    store_slug: "nuvance",
    has_discount: false,
  },
];

const FeaturedProducts = ({ products }: FeaturedProductsProps) => {
  const displayProducts =
    products && products.length > 0 ? products : FALLBACK_PRODUCTS;

  return (
    <section className="mt-24">
      <div className="flex items-center justify-between mb-8">
        <h2 className="text-sm md:text-lg font-semibold text-[var(--color-brand-primary)]">
          Featured Products
        </h2>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4 sm:gap-6">
        {displayProducts.map((product, index) => (
          <div
            key={index}
            className="group bg-[var(--color-bg-surface)] rounded-3xl border border-[var(--color-border-default)] overflow-hidden shadow-sm hover:shadow-xl transition-[transform,box-shadow] duration-300 hover:-translate-y-2 relative"
          >
            {/* Discount Badge */} 
            {product.has_discount && product.discount_percentage ? (
              <div className="absolute top-2 left-2 z-10 bg-[var(--color-danger)] text-white text-[10px] font-bold px-2 py-1 rounded-full shadow-sm">
                -{product.discount_percentage.toFixed(0)}%
              </div>
            ) : null}

            {/* Image Container */}
            <div className="h-32 relative bg-gradient-to-br from-[var(--color-brand-primary)]/20 to-[var(--color-brand-primary)]/5">
              <img
                src={product.thumbnail}
                alt={product.name}
                className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-110 rounded-t-3xl"
              />
            </div>

            {/* Content */}
            <div className="py-3 sm:py-5 px-2 sm:px-4">
              <h3 className="font-bold text-[var(--color-text-primary)] text-xs sm:text-sm mb-2 line-clamp-1">
                {product.name}
              </h3>

              {/* Store Name */}
              <div className="space-y-1 sm:space-y-2 mb-3">
                <div className="flex items-center gap-1">
                  <ShoppingBagIcon
                    className="text-[var(--color-brand-primary)] w-2.5 h-2.5"
                  />
                  <span className="font-bold text-[var(--color-brand-primary)] text-xs truncate">
                    {product.store_name}
                  </span>
                </div>
              </div>

              {/* Price and CTA */}
              <div className="flex text-xs items-end justify-between">
                <div className="flex flex-col">
                  {product.has_discount && product.discount_price ? (
                    <>
                      <span className="text-[10px] text-[var(--color-text-muted)] line-through">
                        ₦{parseFloat(product.price).toLocaleString()}
                      </span>
                      <span className="font-bold text-[var(--color-text-primary)] text-xs">
                        ₦{parseFloat(product.discount_price).toLocaleString()}
                      </span>
                    </>
                  ) : (
                    <span className="font-bold text-[var(--color-text-primary)] text-xs">
                      ₦{parseFloat(product.price).toLocaleString()}
                    </span>
                  )}
                </div>

                <Link
                  href={getProductUrl(product.store_slug, product.slug)}
                  className="text-[var(--color-on-brand)] bg-[var(--color-brand-primary)] rounded-full md:rounded-2xl p-2 md:px-2 md:py-1  transition-transform group-hover:translate-x-1 cursor-pointer flex items-center gap-1"
                >
                  <span className="hidden md:inline">View</span>
                  <ArrowRightIcon className="md:hidden w-3 h-3" />
                </Link>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};

export default FeaturedProducts;
