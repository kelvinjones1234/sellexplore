"use client";

import { useState } from "react";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ShoppingCartIcon,
} from "@/src/components/icons";
import { Product } from "@/src/storefront-core/product";
import ProductCardCanvas from "../sections/product-card-canvas";
import CanvasSectionWrapper from "@/src/builder/canvas-section-wrapper";
import EditableText from "@/src/builder/editable-text";
import EditableButton from "@/src/builder/utils/editable-button";
import { useBuilderStore } from "@/src/builder/store/use-builder-store";
import { gridColsClass, paddingYClass } from "@/src/storefront-core/layout-utils";
import type { StoreCatalogProduct } from "@/src/actions/store-catalog.actions";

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

const EMPTY_PROPS: Record<string, unknown> = {};

function toPreviewProduct(p: StoreCatalogProduct): Product {
  return {
    id: p.id,
    name: p.name,
    price: Number(p.price) || 0,
    discount_price: p.discountPrice != null ? Number(p.discountPrice) : null,
    quantity: p.quantity,
    description: p.description ?? undefined,
    category: p.categoryName ? { name: p.categoryName } : null,
    images: p.image ? [{ image: p.image, is_thumbnail: true }] : [],
    options: [],
  };
}

interface ProductDetailCanvasProps {
  product?: Product;
  recommended?: Product[];
}

export default function ProductDetailCanvas({
  product = MOCK_PRODUCT,
  recommended = MOCK_RECOMMENDED,
}: ProductDetailCanvasProps) {
  const sectionId = "product-detail-1";
  const secProps = useBuilderStore(
    (s) => s.sectionProps[sectionId] || EMPTY_PROPS,
  );
  const storeCatalog = useBuilderStore((s) => s.storeCatalog);
  const previewDataMode = useBuilderStore((s) => s.previewDataMode);

  const isLive =
    previewDataMode === "live" && Boolean(storeCatalog?.products?.length);

  const activeProduct: Product = isLive
    ? toPreviewProduct(storeCatalog!.products[0])
    : product;

  const activeRecommended: Product[] = isLive
    ? storeCatalog!.products.slice(1, 5).map(toPreviewProduct)
    : recommended;

  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  const images =
    activeProduct.images.length > 0
      ? activeProduct.images
      : [{ image: "/placeholder.png", is_thumbnail: true }];
  const safeIndex =
    currentImageIndex >= images.length ? 0 : currentImageIndex;

  const price = activeProduct.price || 0;
  const discountPrice = activeProduct.discount_price ?? null;
  const effectivePrice = discountPrice ?? price;
  const discountPercent =
    price > 0 && discountPrice !== null && discountPrice < price
      ? Math.round(((price - discountPrice) / price) * 100)
      : null;

  const hasOptions = activeProduct.options.length > 0;
  const mainImage = images[safeIndex]?.image || "/placeholder.png";

  const galleryLayout = (secProps.galleryLayout as string) || "split-50";
  const recommendedColumns = Number(secProps.recommendedColumns ?? 4);
  const paddingY = (secProps.paddingY as string | undefined) || "normal";
  const showStockBadge = secProps.showStockBadge !== false;
  const showCategoryBadge = secProps.showCategoryBadge !== false;
  const showDescription = secProps.showDescription !== false;
  const showRecommended = secProps.showRecommended !== false;
  const bgColor =
    (secProps.backgroundColor as string | undefined) ||
    "var(--color-bg-primary, #ffffff)";

  const leftColClass =
    galleryLayout === "wide-60" ? "flex-1 @lg:w-[60%]" : "flex-1 @lg:w-1/2";
  const rightColClass =
    galleryLayout === "wide-60" ? "flex-1 @lg:w-[40%]" : "flex-1 @lg:w-1/2";

  return (
    <CanvasSectionWrapper sectionId={sectionId} pageId="product-detail">
      <div
        className={`relative w-full pb-10 pt-[8rem] @container ${paddingYClass(paddingY)}`}
        style={{
          backgroundColor: bgColor,
          fontFamily: "var(--font-body, inherit)",
        }}
      >
        <div className="w-full px-4">
          <div className="max-w-[1200px] mx-auto w-full flex flex-col @lg:flex-row gap-8 @lg:gap-12">
            {/* LEFT – IMAGES */}
            <div className={`relative bg-[#f8fbfd] py-6 ${leftColClass}`}>
              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous image"
                    onClick={(e) => {
                      e.stopPropagation();
                      setCurrentImageIndex((i) =>
                        i === 0 ? images.length - 1 : i - 1,
                      );
                    }}
                    className="absolute left-4 top-1/2 -translate-y-1/2 z-10 bg-[#f8fbfd] backdrop-blur-sm p-3 rounded-full shadow-md transition-colors cursor-pointer"
                  >
                    <ChevronLeftIcon className="w-5 h-5 text-[#1f2937]" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next image"
                    onClick={(e) => {
                      e.stopPropagation();
                      setCurrentImageIndex((i) =>
                        i === images.length - 1 ? 0 : i + 1,
                      );
                    }}
                    className="absolute right-4 top-1/2 -translate-y-1/2 z-10 bg-[#f8fbfd] backdrop-blur-sm p-3 rounded-full shadow-md transition-colors cursor-pointer"
                  >
                    <ChevronRightIcon className="w-5 h-5 text-[#1f2937]" />
                  </button>
                </>
              )}

              <div className="rounded-[var(--radius-storefront,16px)] overflow-hidden shadow-sm bg-[#f1f5f9] border border-[#e5e7eb]">
                <img
                  src={mainImage}
                  alt={activeProduct.name}
                  className="w-full h-[350px] @lg:h-[500px] object-cover"
                />
              </div>

              {images.length > 1 && (
                <div className="flex gap-2 mt-4 justify-start overflow-x-auto scrollbar-hide pb-2">
                  {images.map((img, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setCurrentImageIndex(idx);
                      }}
                      className={`w-16 h-16 rounded-lg overflow-hidden border-2 transition-[border-color,opacity] duration-150 cursor-pointer shrink-0 ${
                        idx === safeIndex
                          ? "border-[var(--color-brand-primary)] ring-2 ring-[var(--color-brand-primary)]/20"
                          : "border-[#e5e7eb] opacity-70 hover:opacity-100"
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
            <div className={`py-2 @lg:py-6 space-y-6 ${rightColClass} flex flex-col`}>
              <div className="space-y-1 @lg:space-y-2 text-[#1f2937]">
                <h1
                  className="text-2xl @lg:text-3xl font-bold capitalize text-[#1f2937] tracking-tight"
                  style={{ fontFamily: "var(--font-heading, inherit)" }}
                >
                  {activeProduct.name}
                </h1>
                <div className="flex items-center gap-3 mt-2">
                  <span className="text-2xl font-bold tabular-nums text-[var(--color-brand-primary)]">
                    ₦ {effectivePrice.toLocaleString()}
                  </span>
                  {discountPrice !== null && (
                    <>
                      <span className="text-sm text-[#9ca3af] line-through tabular-nums">
                        ₦ {price.toLocaleString()}
                      </span>
                      <span className="bg-[var(--color-brand-primary)] text-white text-[10px] font-bold px-2 py-1 rounded-md uppercase tracking-wider tabular-nums">
                        {discountPercent}% OFF
                      </span>
                    </>
                  )}
                </div>
              </div>

              {(activeProduct.colors?.length || activeProduct.length) && (
                <div className="space-y-3 pt-4 border-t border-[#e5e7eb]">
                  {activeProduct.colors && activeProduct.colors.length > 0 && (
                    <div className="text-sm font-medium text-[#1f2937]">
                      Color —{" "}
                      <span className="text-[#4b5563]">
                        {activeProduct.colors.join(", ")}
                      </span>
                    </div>
                  )}
                  {activeProduct.length && (
                    <div className="text-sm font-medium text-[#1f2937]">
                      Length —{" "}
                      <span className="text-[#4b5563]">
                        {activeProduct.length}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {(showStockBadge || showCategoryBadge) && (
                <div className="flex flex-wrap gap-3">
                  {showStockBadge && (
                    <span className="bg-green-100 text-green-800 text-[10px] uppercase tracking-wider font-bold px-3 py-1.5 rounded-full tabular-nums">
                      {activeProduct.quantity ?? 0} IN STOCK
                    </span>
                  )}
                  {showCategoryBadge && (
                    <span className="bg-blue-100 text-blue-800 text-[10px] uppercase tracking-wider font-bold px-3 py-1.5 rounded-full">
                      {activeProduct.category?.name ?? "Product"}
                    </span>
                  )}
                </div>
              )}

              {showDescription && activeProduct.description && (
                <div className="space-y-2 pt-4">
                  <EditableText
                    id={`${sectionId}-desc-heading`}
                    as="h3"
                    defaultText="Description"
                    className="text-sm font-bold text-[#1f2937] uppercase tracking-wider block"
                    style={{ fontFamily: "var(--font-heading, inherit)" }}
                    resizable={true}
                    minWidth={100}
                    maxWidth={400}
                  />
                  <p className="text-sm text-[#4b5563] leading-relaxed">
                    {activeProduct.description}
                  </p>
                </div>
              )}

              <div className="space-y-3 pt-4">
                <div className="flex items-center justify-between">
                  <EditableText
                    id={`${sectionId}-options-heading`}
                    as="h3"
                    defaultText="Options"
                    className="text-sm font-bold text-[#1f2937] uppercase tracking-wider block"
                    style={{ fontFamily: "var(--font-heading, inherit)" }}
                    resizable={true}
                    minWidth={80}
                    maxWidth={300}
                  />
                  {hasOptions && (
                    <span className="text-[var(--color-brand-primary)] text-xs font-bold cursor-default">
                      See Options
                    </span>
                  )}
                </div>
                <div className="w-full flex items-center justify-between p-4 bg-[#f8fbfd] border border-[#d1d5db] rounded-[var(--radius-storefront,12px)] cursor-default">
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
                    <span className="text-xs font-medium text-[#9ca3af] bg-[#f1f5f9] px-2 py-1 rounded-md tabular-nums">
                      {activeProduct.options.length} Available
                    </span>
                  )}
                </div>
              </div>

              {/* ────── UNIFIED CALL TO ACTION ────── */}
              <div className="pt-8 mt-auto w-full">
                <EditableButton
                  id={`${sectionId}-cta`}
                  defaultText={hasOptions ? "Select Options" : "Add To Cart"}
                  supportsLink={false}
                  defaultIconName="shopping-cart"
                  icon={<ShoppingCartIcon className="w-5 h-5 shrink-0" />}
                  iconPosition="left"
                  className="w-full py-4 rounded-[var(--radius-storefront,12px)] text-sm flex items-center justify-center gap-3 shadow-sm transition-[opacity,transform] duration-150"
                  style={{
                    display: "block",
                    width: "100%",
                    backgroundColor: "var(--color-brand-primary)",
                    color: "#ffffff",
                    fontFamily: "var(--font-body, inherit)",
                    fontWeight: "600",
                  }}
                  resizable={true}
                  minWidth={140}
                  maxWidth={600}
                />
              </div>
            </div>
          </div>
        </div>

        {/* ────── RECOMMENDED PRODUCTS ────── */}
        {showRecommended && activeRecommended.length > 0 && (
          <div className="max-w-[1200px] mx-auto mt-16 @lg:mt-24 mb-8 px-4 border-t border-[#e5e7eb] pt-10 @container">
            <EditableText
              id={`${sectionId}-recommended-heading`}
              as="h2"
              defaultText="Recommended Items"
              className="text-lg font-bold text-[#1f2937] mb-6 block"
              style={{ fontFamily: "var(--font-heading, inherit)" }}
              resizable={true}
              minWidth={150}
              maxWidth={500}
            />
            <div
              className={`grid ${gridColsClass(recommendedColumns)} gap-4 @sm:gap-6`}
            >
              {activeRecommended.map((rec) => (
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
    </CanvasSectionWrapper>
  );
}
