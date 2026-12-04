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

  useEffect(() => {
    if (viewedProductId) {
      trackStoreEvent("PRODUCT_VIEW", {
        productId: viewedProductId,
        metadata: { surface: "quick_view" },
      });
    }
  }, [viewedProductId]);

  if (!isOpen || !product) return null;

  const images =
    product.images.length > 0
      ? product.images
      : [{ image: "/placeholder.png", is_thumbnail: true }];

  const price = Number(product.price) || 0;
  const discountPrice = product.discount_price
    ? Number(product.discount_price)
    : null;

  const effectivePrice = discountPrice ?? price;

  const discountPercent =
    price > 0 && discountPrice !== null && discountPrice < price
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
    <div className="fixed inset-0 bg-[var(--color-bg-primary)] z-[999] flex flex-col">
      {/* Header */}
      <div className="flex-shrink-0 sticky top-0 bg-[var(--color-bg)]/80 backdrop-blur-md border-b border-[var(--color-border-strong)]">
        <div className="flex items-center justify-between p-6 max-w-[1200px] mx-auto">
          <span className="text-sm font-semibold text-[var(--color-text-secondary)]">
            Quick View
          </span>
          <div className="flex items-center gap-2">
            {product.slug && (
              <Link
                href={resolveHref(buildProductPath(product.slug))}
                onClick={onClose}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full border border-[var(--color-border-strong)] text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-secondary)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
              >
                <span>View full page</span>
                <ArrowUpRightIcon className="w-3.5 h-3.5" strokeWidth={1.6} />
              </Link>
            )}
            <button
              onClick={onClose}
              aria-label="Close modal"
              className="p-1 rounded-full hover:bg-[var(--color-bg-secondary)] border border-[var(--color-border-strong)] transition"
            >
              <XIcon className="w-5 h-5 text-[var(--color-text-secondary)]" />
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto w-full">
        <div className="max-w-[1200px] mx-auto w-full flex flex-col lg:flex-row">
          {/* Left: Images */}
          <div className="relative bg-[var(--color-bg)] p-6 flex-1 lg:w-1/2">
            {images.length > 1 && (
              <>
                <button
                  onClick={prevImage}
                  aria-label="Previous image"
                  className="absolute left-6 top-1/2 -translate-y-1/2 z-10 bg-[var(--color-bg)] backdrop-blur-sm p-3 rounded-full shadow-lg transition-colors"
                >
                  <ChevronLeftIcon className="w-5 h-5" />
                </button>
                <button
                  onClick={nextImage}
                  aria-label="Next image"
                  className="absolute right-6 top-1/2 -translate-y-1/2 z-10 bg-[var(--color-bg)] backdrop-blur-sm p-3 rounded-full shadow-lg transition-colors"
                >
                  <ChevronRightIcon className="w-5 h-5" />
                </button>
              </>
            )}

            <div className="rounded-2xl overflow-hidden shadow-sm">
              <img
                src={images[currentImageIndex]?.image || "/placeholder.png"}
                alt={product.name}
                className="w-full h-[350px] lg:h-[500px] object-cover"
              />
            </div>

            {images.length > 1 && (
              <div className="flex gap-2 mt-4 justify-start overflow-x-auto">
                {images.map((img, index) => (
                  <button
                    key={index}
                    onClick={() => setCurrentImageIndex(index)}
                    className={`w-16 h-16 rounded-lg overflow-hidden border-2 transition-all ${
                      index === currentImageIndex
                        ? "border-[var(--color-primary)]"
                        : "border-[var(--color-border-default)]"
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
          <div className="py-6 px-6 space-y-6 flex-1 lg:w-1/2">
            <div className="space-y-1 lg:space-y-2 text-[var(--color-text)]">
              <h1 className="text-lg font-semibold capitalize text-[var(--color-text-secondary)]">
                {product.name}
              </h1>
              <div className="flex items-center gap-3">
                <span className="text-lg font-semibold text-[var(--color-brand-primary)]">
                  {formatNaira(effectivePrice)}
                </span>
                {discountPrice !== null && (
                  <>
                    <span className="text-base text-[var(--color-text-secondary)] line-through">
                      {formatNaira(price)}
                    </span>
                    <span className="bg-[var(--color-brand-primary)] text-[var(--color-on-brand)] text-xs px-2 py-1 rounded-lg">
                      {discountPercent}% OFF
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="space-y-4">
              {product.colors && product.colors.length > 0 && (
                <div className="text-sm font-medium text-[var(--color-text)]">
                  Color - {product.colors.join(", ")}
                </div>
              )}
              {product.length && (
                <div className="text-sm font-medium text-[var(--color-text)]">
                  Length - {product.length}
                </div>
              )}
            </div>

            <div className="flex gap-3">
              <span className="bg-green-100 text-green-800 text-xs font-medium px-3 py-1 rounded-full">
                {product.quantity ?? 0} IN STOCK
              </span>
              <span className="bg-purple-100 text-purple-800 capitalize text-xs font-medium px-3 py-1 rounded-full">
                {product.category?.name || "Product"}
              </span>
            </div>

            {product.description && (
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-[var(--color-text-primary)]">
                  Description
                </h3>
                <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
                  {product.description}
                </p>
              </div>
            )}

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[var(--color-text)]">
                  Options
                </h3>
                <button
                  onClick={openOptionModal}
                  className="text-[var(--color-brand-primary)] text-xs font-medium hover:text-[var(--color-brand-hover)] transition"
                >
                  See Options →
                </button>
              </div>
              <div className="flex items-center justify-between p-4 border border-[var(--color-border-default)] rounded-xl">
                <div className="flex items-center gap-3">
                  <div className="w-6 h-6 grid grid-cols-2 gap-0.5">
                    <div className="bg-gray-300 rounded-sm"></div>
                    <div className="bg-gray-400 rounded-sm"></div>
                    <div className="bg-gray-500 rounded-sm"></div>
                    <div className="bg-gray-600 rounded-sm"></div>
                  </div>
                  <span className="text-sm font-medium text-[var(--color-text)]">
                    Options
                  </span>
                </div>
                <span className="text-xs text-[var(--color-text-secondary)]">
                  {product.options.length} Options
                </span>
              </div>
            </div>

            {/* Desktop Add to Cart */}
            <div className="hidden lg:block pt-6">
              {totalQuantity > 0 && !hasOptions ? (
                <div className="w-full flex justify-center">
                  <div className="inline-flex items-center border border-[var(--color-border-strong)] rounded-full justify-center">
                    <button
                      onClick={handleDecrement}
                      className="p-3 text-[var(--color-text-primary)] hover:bg-[var(--color-brand-primary)] hover:text-[var(--color-on-brand)] rounded-l-full transition"
                      aria-label="Decrease quantity"
                    >
                      <MinusIcon className="w-4 h-4" />
                    </button>
                    <span className="px-4 py-2 text-sm text-[var(--color-brand-primary)] font-semibold">
                      {totalQuantity}
                    </span>
                    <button
                      onClick={handleIncrement}
                      className="p-3 text-[var(--color-text-primary)] hover:bg-[var(--color-brand-primary)] hover:text-[var(--color-on-brand)] rounded-r-full transition"
                      aria-label="Increase quantity"
                    >
                      <PlusIcon className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={handleAddToCart}
                  className="w-full bg-[var(--color-brand-primary)] hover:bg-[var(--color-brand-hover)] text-[var(--color-on-brand)] py-4 rounded-xl text-sm font-semibold transition flex items-center justify-center gap-3"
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
      <div className="lg:hidden flex-shrink-0 border-t border-[var(--color-border-default)]">
        <div className="p-6">
          {totalQuantity > 0 && !hasOptions ? (
            <div className="flex justify-center w-full">
              <div className="flex items-center border border-[var(--color-brand-primary)] rounded-full justify-center">
                <button
                  onClick={handleDecrement}
                  className="p-3 text-[var(--color-brand-primary)] hover:bg-[var(--color-brand-primary)] hover:text-[var(--color-on-brand)] rounded-l-full transition"
                  aria-label="Decrease quantity"
                >
                  <MinusIcon className="w-4 h-4" />
                </button>
                <span className="px-4 py-2 text-sm text-[var(--color-brand-primary)] font-semibold">
                  {totalQuantity}
                </span>
                <button
                  onClick={handleIncrement}
                  className="p-3 text-[var(--color-brand-primary)] hover:bg-[var(--color-brand-primary)] hover:text-[var(--color-on-brand)] rounded-r-full transition"
                  aria-label="Increase quantity"
                >
                  <PlusIcon className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={handleAddToCart}
              className="w-full bg-[var(--color-brand-primary)] hover:bg-[var(--color-brand-hover)] text-[var(--color-on-brand)] py-4 rounded-xl text-sm font-semibold transition flex items-center justify-center gap-3"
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