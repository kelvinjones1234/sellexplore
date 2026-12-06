"use client";

import React, { useEffect, useState } from "react";
import { trackStoreEvent } from "@/src/storefront-core/analytics/track";
import Link from "next/link";
import { ArrowUpRightIcon, ChevronLeftIcon, ChevronRightIcon, MinusIcon, PlusIcon, ShoppingCartIcon, XIcon } from "@/src/components/icons";
import { useCart } from "@/src/context/cart-context";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import { buildProductPath } from "@/src/lib/site";
import { formatNaira, Product } from "./product";
import OptionModal from "./option-modal";

interface DetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  product: Product | null;
}

const DetailModal: React.FC<DetailModalProps> = ({
  isOpen,
  onClose,
  product,
}) => {
  const { cart, addToCart, updateQuantity } = useCart();
  const resolveHref = useStorefrontHref();
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [isOptionModalOpen, setIsOptionModalOpen] = useState(false);
  const viewedProductId = isOpen ? product?.id ?? null : null;
  const viewedProductName = isOpen ? product?.name ?? null : null;
  const viewedProductValue = isOpen && product
    ? Number(product.discount_price ?? product.price) || undefined
    : undefined;

  useEffect(() => {
    if (viewedProductId) {
      trackStoreEvent("PRODUCT_VIEW", {
        productId: viewedProductId,
        metadata: { surface: "quick_view" },
        pixel: {
          contentId: viewedProductId,
          contentName: viewedProductName ?? undefined,
          value: viewedProductValue,
          currency: "NGN",
        },
      });
    }
  }, [viewedProductId, viewedProductName, viewedProductValue]);

  if (!isOpen || !product) return null;

  const images =
    product.images.length > 0
      ? product.images
      : [{ image: "/placeholder.png", is_thumbnail: true }];

  const price = Number(product.price) || 0;
  const discountPrice = product.discount_price
    ? Number(product.discount_price)
    : null;

  const hasDiscount =
    price > 0 && discountPrice !== null && discountPrice < price;
  const effectivePrice = hasDiscount ? discountPrice : price;

  const discountPercent = hasDiscount
    ? Math.round(((price - discountPrice) / price) * 100)
    : null;

  const hasOptions = product.options.length > 0;

  const totalQuantity = cart
    .filter((item) => item.id === product.id)
    .reduce((total, item) => total + item.quantity, 0);

  const cartItem = hasOptions
    ? cart.find((item) => item.id === product.id)
    : cart.find(
        (item) => item.id === product.id && item.selectedOption === "default",
      );

  const productImage =
    images.find((img) => img.is_thumbnail)?.image ||
    images[0]?.image ||
    "/placeholder.png";

  const nextImage = () => {
    setCurrentImageIndex((prev) =>
      prev === images.length - 1 ? 0 : prev + 1,
    );
  };

  const prevImage = () => {
    setCurrentImageIndex((prev) =>
      prev === 0 ? images.length - 1 : prev - 1,
    );
  };

  const openOptionModal = () => {
    setIsOptionModalOpen(true);
  };

  const closeOptionModal = () => {
    setIsOptionModalOpen(false);
  };

  const handleAddToCart = () => {
    if (hasOptions) {
      openOptionModal();
    } else {
      addToCart({
        id: product.id,
        name: product.name,
        price: product.price,
        discount_price: product.discount_price,
        selectedOption: "default",
        quantity: 1,
        image: productImage,
      });
    }
  };

  const handleIncrement = () => {
    if (cartItem && !hasOptions) {
      updateQuantity(cartItem.cartItemId, cartItem.quantity + 1);
    } else if (hasOptions) {
      openOptionModal();
    } else {
      handleAddToCart();
    }
  };

  const handleDecrement = () => {
    if (cartItem && !hasOptions) {
      updateQuantity(cartItem.cartItemId, cartItem.quantity - 1);
    } else if (hasOptions) {
      openOptionModal();
    }
  };

  return (
    <div
      className="fixed inset-0 bg-[var(--brand-bg,var(--color-bg-primary,#ffffff))] z-[999] flex flex-col"
      style={{ fontFamily: "var(--font-body, inherit)" }}
    >
      {/* Header */}
      <div className="flex-shrink-0 sticky top-0 bg-[var(--brand-bg,var(--color-bg-primary,#ffffff))]/90 backdrop-blur-md border-b border-[#e5e7eb]">
        <div className="flex items-center justify-between px-4 sm:px-8 py-4 max-w-[var(--layout-frame-width,1168px)] mx-auto">
          <span className="text-sm font-semibold text-[var(--brand-text,var(--color-text-primary,#1f2937))]">
            Quick View
          </span>
          <div className="flex items-center gap-2">
            {product.slug && (
              <Link
                href={resolveHref(buildProductPath(product.slug))}
                onClick={onClose}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full border border-[#d1d5db] bg-[#f8fbfd] text-xs font-medium text-[#1f2937] hover:bg-[#f1f5f9] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
              >
                <span>View full page</span>
                <ArrowUpRightIcon className="w-3.5 h-3.5" strokeWidth={1.6} />
              </Link>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="p-1.5 rounded-full hover:bg-[#f1f5f9] border border-[#d1d5db] active:scale-[0.96] transition-[background-color,transform] duration-150 cursor-pointer"
            >
              <XIcon className="w-4 h-4 text-[#4b5563]" />
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto w-full">
        <div className="max-w-[var(--layout-frame-width,1168px)] mx-auto w-full px-4 sm:px-8 py-6 sm:py-10 flex flex-col lg:flex-row gap-8 lg:gap-12">
          {/* Left: Images */}
          <div className="relative bg-[#f8fbfd] py-6 px-4 lg:px-6 rounded-[var(--radius-storefront,16px)] flex-1 lg:w-1/2 min-w-0">
            {images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={prevImage}
                  aria-label="Previous image"
                  className="absolute left-4 top-1/2 -translate-y-1/2 z-10 bg-[#f8fbfd] backdrop-blur-sm p-3 rounded-full shadow-md active:scale-[0.96] transition-[background-color,transform] duration-150 cursor-pointer"
                >
                  <ChevronLeftIcon className="w-5 h-5 text-[#1f2937]" />
                </button>
                <button
                  type="button"
                  onClick={nextImage}
                  aria-label="Next image"
                  className="absolute right-4 top-1/2 -translate-y-1/2 z-10 bg-[#f8fbfd] backdrop-blur-sm p-3 rounded-full shadow-md active:scale-[0.96] transition-[background-color,transform] duration-150 cursor-pointer"
                >
                  <ChevronRightIcon className="w-5 h-5 text-[#1f2937]" />
                </button>
              </>
            )}

            <div className="rounded-[var(--radius-storefront,16px)] overflow-hidden shadow-sm bg-[#f1f5f9] border border-[#e5e7eb]">
              <img
                src={images[currentImageIndex]?.image || "/placeholder.png"}
                alt={product.name}
                className="w-full h-[350px] lg:h-[500px] object-cover"
              />
            </div>

            {images.length > 1 && (
              <div className="flex gap-2 mt-4 justify-start overflow-x-auto pb-2">
                {images.map((img, index) => (
                  <button
                    key={index}
                    type="button"
                    onClick={() => setCurrentImageIndex(index)}
                    className={`w-16 h-16 rounded-lg overflow-hidden border-2 transition-[border-color,opacity] duration-150 cursor-pointer shrink-0 ${
                      index === currentImageIndex
                        ? "border-[var(--color-brand-primary)] ring-2 ring-[var(--color-brand-primary)]/20"
                        : "border-[#e5e7eb] opacity-70 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={img.image}
                      alt={`Thumbnail ${index + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right: Product Details */}
          <div className="py-2 lg:py-6 space-y-6 flex-1 lg:w-1/2 min-w-0 flex flex-col">
            <div className="space-y-1 lg:space-y-2 text-[var(--brand-text,var(--color-text-primary,#1f2937))]">
              <h1
                className="text-2xl lg:text-3xl font-bold capitalize text-[var(--brand-text,var(--color-text-primary,#1f2937))] tracking-tight"
                style={{ fontFamily: "var(--font-heading, inherit)" }}
              >
                {product.name}
              </h1>
              <div className="flex items-center gap-3 mt-2">
                <span className="text-2xl font-bold tabular-nums text-[var(--color-brand-primary)]">
                  {formatNaira(effectivePrice)}
                </span>
                {hasDiscount && (
                  <>
                    <span className="text-sm text-[var(--color-text-muted,#9ca3af)] line-through tabular-nums">
                      {formatNaira(price)}
                    </span>
                    <span className="bg-[var(--color-brand-primary)] text-white text-[10px] font-bold px-2 py-1 rounded-md uppercase tracking-wider tabular-nums">
                      {discountPercent}% OFF
                    </span>
                  </>
                )}
              </div>
            </div>

            {Boolean(product.colors?.length || product.length) && (
              <div className="space-y-3 pt-4 border-t border-[#e5e7eb]">
                {product.colors && product.colors.length > 0 && (
                  <div className="text-sm font-medium text-[var(--brand-text,var(--color-text-primary,#1f2937))]">
                    Color —{" "}
                    <span className="text-[var(--color-text-secondary,#4b5563)]">
                      {product.colors.join(", ")}
                    </span>
                  </div>
                )}
                {product.length && (
                  <div className="text-sm font-medium text-[var(--brand-text,var(--color-text-primary,#1f2937))]">
                    Length —{" "}
                    <span className="text-[var(--color-text-secondary,#4b5563)]">
                      {product.length}
                    </span>
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap gap-3">
              <span className="bg-green-100 text-green-800 text-[10px] uppercase tracking-wider font-bold px-3 py-1.5 rounded-full tabular-nums">
                {product.quantity ?? 0} IN STOCK
              </span>
              <span className="bg-blue-100 text-blue-800 text-[10px] uppercase tracking-wider font-bold px-3 py-1.5 rounded-full">
                {product.category?.name || "Product"}
              </span>
            </div>

            {product.description && (
              <div className="space-y-2 pt-4">
                <h3
                  className="text-sm font-bold text-[var(--brand-text,var(--color-text-primary,#1f2937))] uppercase tracking-wider"
                  style={{ fontFamily: "var(--font-heading, inherit)" }}
                >
                  Description
                </h3>
                <p className="text-sm text-[var(--color-text-secondary,#4b5563)] leading-relaxed">
                  {product.description}
                </p>
              </div>
            )}

            <div className="space-y-3 pt-4">
              <div className="flex items-center justify-between gap-3">
                <h3
                  className="text-sm font-bold text-[var(--brand-text,var(--color-text-primary,#1f2937))] uppercase tracking-wider"
                  style={{ fontFamily: "var(--font-heading, inherit)" }}
                >
                  Options
                </h3>
                {hasOptions && (
                  <button
                    type="button"
                    onClick={openOptionModal}
                    className="shrink-0 whitespace-nowrap text-[var(--color-brand-primary)] text-xs font-bold hover:opacity-80 transition-opacity cursor-pointer"
                  >
                    See Options
                  </button>
                )}
              </div>
              <div className="w-full flex items-center justify-between p-4 bg-[#f8fbfd] border border-[#d1d5db] rounded-[var(--radius-storefront,12px)] cursor-default">
                <div className="flex items-center gap-3">
                  <div className="w-6 h-6 grid grid-cols-2 gap-0.5">
                    <div className="bg-slate-300 rounded-sm" />
                    <div className="bg-slate-400 rounded-sm" />
                    <div className="bg-slate-500 rounded-sm" />
                    <div className="bg-slate-600 rounded-sm" />
                  </div>
                  <span className="text-sm font-semibold text-[#1f2937]">
                    {hasOptions ? "Select Variant" : "No Options"}
                  </span>
                </div>
                {hasOptions && (
                  <span className="text-xs font-medium text-[#9ca3af] bg-[#f1f5f9] px-2 py-1 rounded-md tabular-nums">
                    {product.options.length} Available
                  </span>
                )}
              </div>
            </div>

            {/* Desktop Add to Cart */}
            <div className="hidden lg:block pt-8 mt-auto w-full">
              {totalQuantity > 0 && !hasOptions ? (
                <div className="w-full flex justify-center">
                  <div className="inline-flex items-center border border-[#d1d5db] rounded-full justify-center">
                    <button
                      type="button"
                      onClick={handleDecrement}
                      className="p-3 text-[var(--color-brand-primary)] hover:bg-[var(--color-brand-primary)] hover:text-white rounded-l-full transition-colors cursor-pointer"
                      aria-label="Decrease quantity"
                    >
                      <MinusIcon className="w-4 h-4" />
                    </button>
                    <span className="px-4 py-2 text-sm text-[var(--color-brand-primary)] font-semibold tabular-nums">
                      {totalQuantity}
                    </span>
                    <button
                      type="button"
                      onClick={handleIncrement}
                      className="p-3 text-[var(--color-brand-primary)] hover:bg-[var(--color-brand-primary)] hover:text-white rounded-r-full transition-colors cursor-pointer"
                      aria-label="Increase quantity"
                    >
                      <PlusIcon className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleAddToCart}
                  className="w-full bg-[var(--color-brand-primary)] hover:bg-[var(--color-brand-hover)] text-white py-4 rounded-[var(--radius-storefront,12px)] text-sm font-semibold shadow-sm active:scale-[0.98] transition-[background-color,transform] duration-150 flex items-center justify-center gap-3 cursor-pointer"
                >
                  <ShoppingCartIcon className="w-5 h-5" />
                  {hasOptions ? "Select Options" : "Add To Cart"}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Add to Cart */}
      <div className="lg:hidden flex-shrink-0 border-t border-[#e5e7eb] bg-[var(--brand-bg,var(--color-bg-primary,#ffffff))]">
        <div className="p-4 sm:p-6">
          {totalQuantity > 0 && !hasOptions ? (
            <div className="flex justify-center w-full">
              <div className="flex items-center border border-[#d1d5db] rounded-full justify-center">
                <button
                  type="button"
                  onClick={handleDecrement}
                  className="p-3 text-[var(--color-brand-primary)] hover:bg-[var(--color-brand-primary)] hover:text-white rounded-l-full transition-colors cursor-pointer"
                  aria-label="Decrease quantity"
                >
                  <MinusIcon className="w-4 h-4" />
                </button>
                <span className="px-4 py-2 text-sm text-[var(--color-brand-primary)] font-semibold tabular-nums">
                  {totalQuantity}
                </span>
                <button
                  type="button"
                  onClick={handleIncrement}
                  className="p-3 text-[var(--color-brand-primary)] hover:bg-[var(--color-brand-primary)] hover:text-white rounded-r-full transition-colors cursor-pointer"
                  aria-label="Increase quantity"
                >
                  <PlusIcon className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleAddToCart}
              className="w-full bg-[var(--color-brand-primary)] hover:bg-[var(--color-brand-hover)] text-white py-4 rounded-[var(--radius-storefront,12px)] text-sm font-semibold shadow-sm active:scale-[0.98] transition-[background-color,transform] duration-150 flex items-center justify-center gap-3 cursor-pointer"
            >
              <ShoppingCartIcon className="w-5 h-5" />
              {hasOptions ? "Select Options" : "Add To Cart"}
            </button>
          )}
        </div>
      </div>

      {/* Option Modal */}
      {isOptionModalOpen && (
        <OptionModal
          onClose={closeOptionModal}
          options={product.options}
          basePrice={effectivePrice}
          product={product}
        />
      )}
    </div>
  );
};

export default DetailModal;