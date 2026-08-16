"use client";

import React from "react";
import { PackageOpenIcon } from "@/src/components/icons";
import ProductCardCanvas, {
  CanvasCardProduct,
} from "../sections/ProductCardCanvas";
import EditableText from "@/src/builder/EditableText";
import { useBuilderStore } from "@/src/builder/store/useBuilderStore";

// --- Mock Data (builder preview only) ---
const MOCK_CATEGORY: { name: string; description: string; image: string | null } = {
  name: "Electronics",
  description:
    "Explore our curated collection of gadgets, audio, and smart devices.",
  image: "https://images.unsplash.com/photo-1498049794561-7780e7231661?w=800&q=80",
};

const MOCK_PRODUCTS: CanvasCardProduct[] = [
  {
    id: "d1",
    name: "Premium Wireless Headphones",
    price: 299.99,
    discount_price: 249.99,
    image:
      "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&q=80",
    category: "Electronics",
  },
  {
    id: "d2",
    name: "Smart Fitness Tracker",
    price: 89.99,
    image:
      "https://images.unsplash.com/photo-1575311373937-040b8e1fd5b0?w=800&q=80",
    category: "Electronics",
  },
  {
    id: "d3",
    name: "Portable Bluetooth Speaker",
    price: 129,
    discount_price: 99,
    image:
      "https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=800&q=80",
    category: "Electronics",
  },
  {
    id: "d4",
    name: "4K Action Camera",
    price: 349,
    image:
      "https://images.unsplash.com/photo-1502920917128-1aa500764cbd?w=800&q=80",
    category: "Electronics",
  },
  {
    id: "d5",
    name: "Mechanical Keyboard",
    price: 149,
    image:
      "https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=800&q=80",
    category: "Electronics",
  },
];

const EMPTY_PROPS = {};

export default function CategoryDetailCanvas({
  category = MOCK_CATEGORY,
  products = MOCK_PRODUCTS,
}: {
  category?: { name: string; description: string; image: string | null };
  products?: CanvasCardProduct[];
}) {
  const sectionId = "category-detail-1";

  const setSelectedSectionId = useBuilderStore(
    (state) => state.setSelectedSectionId,
  );
  const selectedSectionId = useBuilderStore((state) => state.selectedSectionId);
  const setSelectedBlockId = useBuilderStore(
    (state) => state.setSelectedBlockId,
  );
  const setIsEditingText = useBuilderStore((state) => state.setIsEditingText);
  const sectionProps = useBuilderStore((state) => state.sectionProps);

  const isSelected = selectedSectionId === sectionId;
  const props = sectionProps[sectionId] || EMPTY_PROPS;

  const activeImage = (props.backgroundImage as string) || category.image || null;

  return (
    <div className="w-full min-h-[60vh] bg-[var(--color-bg-primary)] pt-[8rem] @container">
      {/* Category header / banner */}
      <div
        onClick={(e) => {
          e.stopPropagation();
          setSelectedSectionId(sectionId);
          setSelectedBlockId(null);
          setIsEditingText(false);
        }}
        className={`relative w-full overflow-hidden cursor-pointer transition-all ${
          isSelected ? "ring-2 ring-[var(--color-brand-primary)] ring-inset" : ""
        }`}
      >
        {activeImage && (
          <div className="absolute inset-0">
            <img
              src={activeImage}
              alt={category.name}
              className="w-full h-full object-cover pointer-events-none"
            />
            <div className="absolute inset-0 bg-black/40" />
          </div>
        )}
        <div
          className="relative max-w-[1200px] mx-auto px-4 @sm:px-6 py-14 @sm:py-20"
          style={{
            color: activeImage ? "#ffffff" : "var(--color-text-primary)",
            backgroundColor: activeImage ? undefined : "#f8fbfd",
          }}
        >
          <nav
            aria-label="Breadcrumb"
            className="text-xs mb-3 flex items-center gap-1"
            style={{
              color: activeImage
                ? "rgba(255,255,255,0.8)"
                : "var(--color-text-muted)",
            }}
          >
            <span>Home</span>
            <span aria-hidden>›</span>
            <span>Categories</span>
            <span aria-hidden>›</span>
            <span className="font-medium">{category.name}</span>
          </nav>
          <EditableText
            id={`${sectionId}-title`}
            as="h1"
            defaultText={category.name}
            className="text-2xl @sm:text-4xl font-bold mb-2 block"
            resizable={true}
            minWidth={150}
            maxWidth={600}
          />
          <EditableText
            id={`${sectionId}-description`}
            as="p"
            defaultText={category.description}
            className="max-w-xl text-sm @sm:text-base opacity-90 block"
            resizable={true}
            minWidth={150}
            maxWidth={700}
          />
          <p className="mt-2 text-sm" style={{ opacity: 0.85 }}>
            {products.length} {products.length === 1 ? "item" : "items"}
          </p>
        </div>
      </div>

      {/* Product grid */}
      <div className="max-w-[1200px] mx-auto px-4 @sm:px-6 py-8">
        {products.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 bg-[#f8fbfd] rounded-lg border border-[#e5e7eb]">
            <PackageOpenIcon className="w-12 h-12 text-[#9ca3af] mb-3" />
            <p className="text-[#4b5563] text-sm font-medium">
              No items in this category yet.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 @sm:grid-cols-2 @md:grid-cols-3 @lg:grid-cols-5 gap-4 @sm:gap-6">
            {products.map((product) => (
              <ProductCardCanvas key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}