"use client";

import React from "react";
import { PackageOpenIcon } from "@/src/components/icons";
import { UIProduct } from "../../shared/catalog";
import ProductCardUI from "./ProductCardUI";

interface ProductGridUIProps {
  title: string;
  storeSlug: string;
  products?: UIProduct[];
  accentColor?: string;
  titleTextColor?: string;
  emptyText?: string;
}

export default function ProductGridUI({
  title,
  storeSlug,
  products = [],
  accentColor,
  titleTextColor,
  emptyText = "No items available yet.",
}: ProductGridUIProps) {
  const sectionAccent = accentColor || "var(--primary-color, #f97316)";

  return (
    <section
      className="w-full max-w-[1200px] mx-auto p-4 relative bg-white"
      style={
        {
          fontFamily: "var(--font-body, inherit)",
          "--accent-color": sectionAccent,
        } as React.CSSProperties
      }
    >
      <h2
        className="text-sm md:text-lg mb-6"
        style={{
          color: titleTextColor || "var(--accent-color)",
          fontFamily: "var(--font-heading, inherit)",
          fontWeight: 600,
        }}
      >
        {title}
      </h2>

      {products.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 bg-[#f8fbfd] rounded-lg border border-[#e5e7eb]">
          <PackageOpenIcon className="w-12 h-12 text-[#9ca3af] mb-3" />
          <p className="text-[#4b5563] text-sm font-medium">{emptyText}</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-6">
          {products.map((product) => (
            <ProductCardUI
              key={product.id}
              product={product}
              storeSlug={storeSlug}
              accentColor={accentColor}
            />
          ))}
        </div>
      )}
    </section>
  );
}