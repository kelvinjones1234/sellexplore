import React from "react";
import { ChevronLeftIcon, ChevronRightIcon, ShoppingBagIcon, ShoppingCartIcon } from "@/src/components/icons";
import { Product } from "../../public/product";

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
    <div className="relative w-full min-h-screen bg-[var(--color-bg-primary)] pb-12 pt-[8rem]">
      <div className="w-full px-4">
        <div className="max-w-[1200px] mx-auto w-full flex flex-col lg:flex-row gap-8 lg:gap-12">
          {/* LEFT – IMAGES */}
          <div className="relative bg-[var(--color-bg-surface)] py-6 flex-1 lg:w-1/2">
            {product.images.length > 1 && (
              <>
                <button
                  aria-label="Previous image"
                  className="absolute left-4 top-1/2 -translate-y-1/2 z-10 bg-[var(--color-bg-surface)] backdrop-blur-sm p-3 rounded-full shadow-md transition-colors cursor-default"
                >
                  <ChevronLeftIcon className="w-5 h-5 text-[var(--color-text-primary)]" />
                </button>
                <button
                  aria-label="Next image"
                  className="absolute right-4 top-1/2 -translate-y-1/2 z-10 bg-[var(--color-bg-surface)] backdrop-blur-sm p-3 rounded-full shadow-md transition-colors cursor-default"
                >
                  <ChevronRightIcon className="w-5 h-5 text-[var(--color-text-primary)]" />
                </button>
              </>
            )}

            <div className="rounded-2xl overflow-hidden shadow-sm bg-[var(--color-bg-secondary)] border border-[var(--color-border-default)]">
              <img
                src={mainImage}
                alt={product.name}
                className="w-full h-[350px] lg:h-[500px] object-cover"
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
                        : "border-[var(--color-border-default)] opacity-70"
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
              {product.colors && product.colors.length > 0 && (
                <div className="text-sm font-medium text-[var(--color-text-primary)]">
                  Color —{" "}
                  <span className="text-[var(--color-text-secondary)]">
                    {product.colors.join(", ")}
                  </span>
                </div>
              )}
              {product.length && (
                <div className="text-sm font-medium text-[var(--color-text-primary)]">
                  Length —{" "}
                  <span className="text-[var(--color-text-secondary)]">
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
                {hasOptions && (
                  <span className="text-[var(--color-brand-primary)] text-xs font-bold cursor-pointer">
                    See Options
                  </span>
                )}
              </div>
              <div className="w-full flex items-center justify-between p-4 bg-[var(--color-bg-surface)] border border-[var(--color-border-strong)] rounded-xl cursor-default">
                <div className="flex items-center gap-3">
                  <div className="w-6 h-6 grid grid-cols-2 gap-0.5">
                    <div className="bg-slate-300 rounded-sm"></div>
                    <div className="bg-slate-400 rounded-sm"></div>
                    <div className="bg-slate-500 rounded-sm"></div>
                    <div className="bg-slate-600 rounded-sm"></div>
                  </div>
                  <span className="text-sm font-semibold text-[var(--color-text-primary)]">
                    {hasOptions ? "Select Variant" : "No Options"}
                  </span>
                </div>
                {hasOptions && (
                  <span className="text-xs font-medium text-[var(--color-text-muted)] bg-[var(--color-bg-secondary)] px-2 py-1 rounded-md">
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
        <div className="max-w-[1200px] mx-auto mt-16 lg:mt-24 mb-8 px-4 border-t border-[var(--color-border-default)] pt-10">
          <h2
            className="text-lg font-bold text-[var(--color-text-primary)] mb-6"
            style={{ fontFamily: "var(--font-heading, inherit)" }}
          >
            Recommended Items
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {recommended.map((rec) => (
              <ProductCardCanvas key={rec.id} product={rec} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* =======================
   SUB-COMPONENT: STATIC PRODUCT CARD
======================= */
const ProductCardCanvas = ({ product }: { product: Product }) => {
  const hasDiscount = !!product.discount_price;
  const displayPrice = hasDiscount ? product.discount_price! : product.price;

  return (
    <div className="group flex flex-col bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] rounded-xl overflow-hidden hover:shadow-md transition-shadow cursor-default">
      <div className="relative aspect-square overflow-hidden bg-[var(--color-bg-secondary)]">
        <img
          src={product.images[0]?.image}
          alt={product.name}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="absolute inset-x-0 bottom-0 p-3 opacity-0 translate-y-4 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300">
          <button
            className="w-full py-2 bg-white/95 backdrop-blur-sm text-black text-xs font-bold rounded-lg shadow-sm flex items-center justify-center gap-2"
            style={{ fontFamily: "var(--font-body, inherit)" }}
          >
            <ShoppingBagIcon className="w-3.5 h-3.5" />
            Quick Add
          </button>
        </div>
      </div>

      <div className="p-4 flex flex-col flex-1 gap-1">
        <h3
          className="text-sm font-medium text-[var(--color-text-primary)] line-clamp-1"
          style={{ fontFamily: "var(--font-heading, inherit)" }}
        >
          {product.name}
        </h3>
        <div className="flex items-center gap-2 mt-auto pt-2">
          {hasDiscount ? (
            <>
              <span className="text-sm font-bold text-[var(--color-brand-primary)]">
                ₦ {displayPrice.toLocaleString()}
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
    </div>
  );
};