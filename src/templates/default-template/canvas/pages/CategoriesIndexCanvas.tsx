"use client";

import React, { useState } from "react";
import { PackageOpenIcon, SearchIcon, XIcon } from "@/src/components/icons";
import ProductCardCanvas, {
  CanvasCardProduct,
} from "../sections/ProductCardCanvas";
import { useBuilderStore } from "@/src/builder/store/useBuilderStore";
import FloatingLabelInput from "@/src/components/FloatingLabelInput";
import FloatingLabelSelect from "@/src/components/FloatingLabelSelect";
import EditableText from "@/src/builder/EditableText";

// --- Types & Mock Data ---
interface MockCategory {
  id: string | number;
  name: string;
  image?: string | null;
  slug: string;
}

const MOCK_CATEGORIES: MockCategory[] = [
  {
    id: 1,
    name: "Electronics",
    slug: "electronics",
    image:
      "https://images.unsplash.com/photo-1498049794561-7780e7231661?w=800&q=80",
  },
  {
    id: 2,
    name: "Apparel & Fashion",
    slug: "apparel",
    image:
      "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=800&q=80",
  },
  {
    id: 3,
    name: "Home & Living",
    slug: "home-living",
    image:
      "https://images.unsplash.com/photo-1484154218962-a197022b5858?w=800&q=80",
  },
  {
    id: 4,
    name: "Sports & Outdoors",
    slug: "sports",
    image:
      "https://images.unsplash.com/photo-1517649763962-0c623066013b?w=800&q=80",
  },
  {
    id: 5,
    name: "Beauty & Health",
    slug: "beauty",
    image:
      "https://images.unsplash.com/photo-1522335789203-aabd1fc54c28?w=800&q=80",
  },
];

const MOCK_PRODUCTS: CanvasCardProduct[] = [
  {
    id: "r1",
    name: "Premium Wireless Headphones",
    price: 299.99,
    discount_price: 249.99,
    image:
      "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&q=80",
    category: "Electronics",
  },
  {
    id: "r2",
    name: "Minimalist Watch",
    price: 145,
    image:
      "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&q=80",
    category: "Apparel & Fashion",
  },
  {
    id: "r3",
    name: "Smart Fitness Tracker",
    price: 89.99,
    image:
      "https://images.unsplash.com/photo-1575311373937-040b8e1fd5b0?w=800&q=80",
    category: "Electronics",
  },
  {
    id: "r4",
    name: "Leather Crossbody Bag",
    price: 195,
    image:
      "https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=800&q=80",
    category: "Apparel & Fashion",
  },
  {
    id: "r5",
    name: "Polarized Sunglasses",
    price: 120,
    discount_price: 96,
    image:
      "https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=800&q=80",
    category: "Apparel & Fashion",
  },
  {
    id: "r6",
    name: "Ceramic Table Lamp",
    price: 68,
    image:
      "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=800&q=80",
    category: "Home & Living",
  },
  {
    id: "r7",
    name: "Yoga Mat",
    price: 45,
    image:
      "https://images.unsplash.com/photo-1601925260368-ae2f83cf8b7f?w=800&q=80",
    category: "Sports & Outdoors",
  },
  {
    id: "r8",
    name: "Vitamin C Serum",
    price: 32,
    image:
      "https://images.unsplash.com/photo-1556228720-195a672e8a03?w=800&q=80",
    category: "Beauty & Health",
  },
];

/* --- Banner overlay presets --- */
const OVERLAY_PRESETS = {
  "frosted-glass": (
    <>
      <div className="absolute inset-0 bg-black/20 backdrop-blur-[8px] z-10 pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/10 z-10 pointer-events-none" />
    </>
  ),
  "classic-noir": (
    <>
      <div className="absolute inset-0 bg-black/40 z-10 pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent z-10 pointer-events-none" />
    </>
  ),
  "warm-cinematic": (
    <>
      <div className="absolute inset-0 bg-amber-950/30 mix-blend-multiply z-10 pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent z-10 pointer-events-none" />
    </>
  ),
  "accent-glow": (
    <>
      <div className="absolute inset-0 bg-black/40 z-10 pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-t from-orange-500 to-orange-600 opacity-20 mix-blend-overlay z-10 pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/20 z-10 pointer-events-none" />
    </>
  ),
  subtle: (
    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent z-10 pointer-events-none" />
  ),
};

const DEFAULT_BANNER_IMAGE =
  "https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&q=80&w=1600";

/* =======================
   MAIN CANVAS COMPONENT
======================== */
export default function CategoriesIndexCanvas() {
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | number>(
    () => MOCK_CATEGORIES[0]?.name ?? "all",
  );

  const selectedSectionId = useBuilderStore((state) => state.selectedSectionId);
  const setSelectedSectionId = useBuilderStore(
    (state) => state.setSelectedSectionId,
  );
  const setSelectedBlockId = useBuilderStore(
    (state) => state.setSelectedBlockId,
  );
  const setIsEditingText = useBuilderStore((state) => state.setIsEditingText);
  const sectionProps = useBuilderStore((state) => state.sectionProps);

  const sectionId = "categories-page-1";
  const isSelected = selectedSectionId === sectionId;
  const heroProps = sectionProps[sectionId] || {};

  const heroImages =
    heroProps.backgroundImages ||
    (heroProps.backgroundImage
      ? [heroProps.backgroundImage]
      : [DEFAULT_BANNER_IMAGE]);
  const currentHeroImage = heroImages[0];
  const activeOverlayStyle =
    (heroProps.overlayStyle as keyof typeof OVERLAY_PRESETS) || "frosted-glass";

  const handleSelect = () => {
    setSelectedSectionId(sectionId);
    setSelectedBlockId(null);
    setIsEditingText(false);
  };

  const normalizedQuery = query.trim().toLowerCase();

  const filterOptions = [
    { value: "all", label: "All Categories" },
    ...MOCK_CATEGORIES.map((c) => ({
      value: c.name,
      label: c.name,
    })),
  ];

  const selectedCategoryName =
    selectedCategory === "all"
      ? "All Products"
      : (MOCK_CATEGORIES.find((c) => c.name === selectedCategory)?.name ??
        "Products");

  const filteredProducts = MOCK_PRODUCTS.filter((p) => {
    if (selectedCategory !== "all" && p.category !== selectedCategory) {
      return false;
    }
    if (!normalizedQuery) return true;
    return `${p.name} ${p.category ?? ""}`
      .toLowerCase()
      .includes(normalizedQuery);
  });

  return (
    <div
      className="@container w-full h-full min-h-screen bg-white pb-24"
      style={
        {
          color: "#1f2937",
          "--color-border-default": "#e5e7eb",
          "--color-border-strong": "#d1d5db",
          "--color-bg-primary": "#ffffff",
          "--color-bg-secondary": "#f1f5f9",
          "--color-bg-surface": "#f8fbfd",
          "--color-text-primary": "#1f2937",
          "--color-text-secondary": "#4b5563",
          "--color-text-muted": "#9ca3af",
        } as React.CSSProperties
      }
    >
      {/* Header / Hero Banner (Reduced Height, Improved Alignment) */}
      <div
        onClick={handleSelect}
        className={`relative w-full min-h-[240px] @md:min-h-[320px] lg:min-h-[35vh] overflow-hidden bg-[#f1f5f9] cursor-pointer transition-all ${
          isSelected
            ? "ring-2 ring-[var(--color-brand-primary)] ring-inset"
            : ""
        }`}
      >
        {currentHeroImage && (
          <div className="absolute inset-0">
            <img
              src={currentHeroImage}
              alt="Categories banner"
              className="w-full h-full object-cover pointer-events-none"
            />
            {OVERLAY_PRESETS[activeOverlayStyle] ??
              OVERLAY_PRESETS["frosted-glass"]}
          </div>
        )}

        <div className="relative z-20 max-w-[1200px] w-full mx-auto px-4 @sm:px-6 py-10 @md:py-14 flex flex-col items-start justify-center h-full">
          <nav
            aria-label="Breadcrumb"
            className="text-xs mb-4 flex items-center gap-1.5 text-white/70 uppercase tracking-wider font-semibold"
          >
            <span className="hover:text-white transition-colors">Home</span>
            <span aria-hidden className="text-white/40">
              /
            </span>
            <span className="text-white">Categories</span>
          </nav>

          <EditableText
            id={`${sectionId}-title`}
            as="h1"
            defaultText="Browse Categories"
            className="text-3xl @sm:text-4xl @md:text-5xl font-extrabold text-white tracking-tight drop-shadow-sm mb-3 block"
            resizable={true}
            minWidth={200}
            maxWidth={800}
          />

          <EditableText
            id={`${sectionId}-subtitle`}
            as="p"
            defaultText="Explore every category and find exactly what you're looking for."
            className="max-w-2xl text-sm @sm:text-base @md:text-lg text-white/90 drop-shadow-sm leading-relaxed block"
            resizable={true}
            minWidth={200}
            maxWidth={700}
          />
        </div>
      </div>

      {/* Sticky Filter Bar */}
      <div className="sticky top-0 z-30 border-b border-[#e5e7eb] bg-white/90 backdrop-blur-lg shadow-sm">
        <div className="max-w-[1200px] mx-auto px-4 @sm:px-6 py-3.5 flex flex-col gap-3 @md:flex-row @md:items-center @md:gap-5">
          <div className="relative flex-1 min-w-0">
            <FloatingLabelInput
              type="text"
              name="productSearch"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search products..."
              aria-label="Search products"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full hover:bg-[#f1f5f9] text-[#9ca3af] transition-colors"
              >
                <XIcon className="w-3.5 h-3.5" strokeWidth={2.5} />
              </button>
            ) : (
              <SearchIcon
                className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#9ca3af]"
                strokeWidth={2}
              />
            )}
          </div>

          {/* Category dropdown */}
          <div className="w-full @md:w-[16rem] flex-none">
            <FloatingLabelSelect
              name="categoryFilter"
              value={selectedCategory}
              onChange={(value) => setSelectedCategory(value)}
              placeholder="Filter by category"
              options={filterOptions}
            />
          </div>
        </div>
      </div>

      <div className="max-w-[1200px] mx-auto px-4 @sm:px-6 py-8 @md:py-10">
        {/* Filtered product grid */}
        <div>
          <div className="flex flex-col @sm:flex-row @sm:items-end justify-between mb-6 gap-2">
            <h2 className="text-xl @md:text-2xl font-bold text-[#1f2937] tracking-tight">
              {selectedCategoryName}
            </h2>
            <span className="text-sm font-medium text-[#6b7280]">
              Showing {filteredProducts.length}{" "}
              {filteredProducts.length === 1 ? "result" : "results"}
            </span>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 bg-[#f8fbfd] rounded-2xl border border-[#e5e7eb] shadow-sm">
              <div className="p-4 bg-white rounded-full shadow-sm mb-4">
                <PackageOpenIcon className="w-10 h-10 text-[#9ca3af]" />
              </div>
              <EditableText
                id={`${sectionId}-empty`}
                as="p"
                defaultText="No products match your filter."
                className="text-[#4b5563] text-base font-medium block"
                resizable={false}
              />
              {(query || selectedCategory !== "all") && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setSelectedCategory("all");
                  }}
                  className="mt-5 px-5 py-2 text-sm font-semibold text-white bg-[var(--color-brand-primary)] rounded-full hover:bg-[var(--color-brand-light)] transition-colors shadow-sm"
                >
                  Clear all filters
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 @sm:grid-cols-3 @md:grid-cols-4 @lg:grid-cols-5 gap-4 @sm:gap-6">
              {filteredProducts.map((product) => (
                <ProductCardCanvas key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
