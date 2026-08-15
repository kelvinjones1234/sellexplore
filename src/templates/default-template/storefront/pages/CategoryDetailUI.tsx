"use client";

import React from "react";
import Link from "next/link";
import { PackageOpenIcon } from "@/src/components/icons";
import { UIProduct, formatPrice } from "../../shared/catalog";
import ProductCardUI from "../sections/ProductCardUI";

interface CategoryDetailUIProps {
  storeData: any;
  customLayout?: any;
  storeSlug?: string;
  categoryName: string;
  categoryDescription?: string | null;
  categoryImage?: string | null;
  products: UIProduct[];
}

export default function CategoryDetailUI({
  storeData,
  customLayout,
  storeSlug = storeData?.slug || "store",
  categoryName,
  categoryDescription,
  categoryImage,
  products = [],
}: CategoryDetailUIProps) {
  const globalTemplate = (storeData?.configuration?.globalTemplate as any) || {};
  const primaryColor = globalTemplate.primaryColor || "#f97316";

  const accent = primaryColor;

  return (
    <div className="w-full min-h-[60vh] bg-[var(--color-bg-primary)] pt-[8rem]">
      {/* Category header / banner */}
      <section className="relative w-full overflow-hidden">
        {categoryImage && (
          <div className="absolute inset-0">
            <img
              src={categoryImage}
              alt={categoryName}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-black/40" />
          </div>
        )}
        <div
          className="relative max-w-[1200px] mx-auto px-4 sm:px-6 py-14 sm:py-20"
          style={{
            color: categoryImage ? "#ffffff" : "var(--color-text-primary)",
            backgroundColor: categoryImage ? undefined : "#f8fbfd",
          }}
        >
          <nav
            aria-label="Breadcrumb"
            className="text-xs mb-3 flex items-center gap-1"
            style={{
              color: categoryImage
                ? "rgba(255,255,255,0.8)"
                : "var(--color-text-muted)",
            }}
          >
            <Link
              href={`/${storeSlug}`}
              className="hover:opacity-80 transition-opacity"
            >
              Home
            </Link>
            <span aria-hidden>›</span>
            <span className="font-medium">{categoryName}</span>
          </nav>
          <h1
            className="text-2xl sm:text-4xl font-bold mb-2"
            style={{ fontFamily: "var(--font-heading, inherit)" }}
          >
            {categoryName}
          </h1>
          {categoryDescription && (
            <p className="max-w-xl text-sm sm:text-base opacity-90">
              {categoryDescription}
            </p>
          )}
          <p className="mt-2 text-sm" style={{ opacity: 0.85 }}>
            {products.length} {products.length === 1 ? "item" : "items"}
          </p>
        </div>
      </section>

      {/* Product grid */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8">
        {products.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 bg-[#f8fbfd] rounded-lg border border-[#e5e7eb]">
            <PackageOpenIcon className="w-12 h-12 text-[#9ca3af] mb-3" />
            <p className="text-[#4b5563] text-sm font-medium">
              No items in this category yet.
            </p>
            <Link
              href={`/${storeSlug}`}
              className="mt-4 text-sm font-semibold hover:opacity-80 transition-opacity"
              style={{ color: accent }}
            >
              Back to home
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-6">
            {products.map((product) => (
              <ProductCardUI
                key={product.id}
                product={product}
                storeSlug={storeSlug}
                accentColor={accent}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
