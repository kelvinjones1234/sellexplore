"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  MinusIcon,
  PlusIcon,
  ShoppingBagIcon,
  XIcon,
} from "@/src/components/icons";
import {
  buildCartItemFromProduct,
  buildCartLineKey,
  resolveCheckoutProductImage,
  resolveCheckoutUnitPrice,
  type CheckoutCartItem,
  type CheckoutProductInput,
  type CheckoutVariant,
} from "@/src/lib/checkout/cart-engine";
import {
  useStorefrontCheckout,
  type QuickVariantIntent,
} from "@/src/components/checkout/StorefrontCheckoutProvider";
import type { StorefrontSurfaceCopy } from "@/src/templates/storefront-surface-settings";
import {
  acquireBodyScrollLock,
  CHECKOUT_FONT_FAMILY,
  CHECKOUT_MOTION_EASE,
  formatCheckoutNaira,
  getFocusableElements,
  handleDialogTabTrap,
} from "@/src/components/checkout/checkout-ui-utils";

export interface QuickVariantModalProps {
  onBuyNowNavigate?: () => void;
}

type VariantWithOptionalStock = CheckoutVariant & {
  stock?: number | null;
  quantity?: number | null;
  available?: boolean;
};

function getVariantStock(
  product: CheckoutProductInput,
  variant: CheckoutVariant | null,
): number {
  const baseStock =
    typeof product.quantity === "number" && Number.isFinite(product.quantity)
      ? Math.max(0, Math.floor(product.quantity))
      : 0;

  if (!variant) return baseStock;

  const v = variant as VariantWithOptionalStock;
  if (v.available === false) return 0;
  if (typeof v.stock === "number" && Number.isFinite(v.stock)) {
    return Math.max(0, Math.floor(v.stock));
  }
  if (typeof v.quantity === "number" && Number.isFinite(v.quantity)) {
    return Math.max(0, Math.floor(v.quantity));
  }
  return baseStock;
}

function getDefaultVariantId(product: CheckoutProductInput): string | null {
  const options = Array.isArray(product.options) ? product.options : [];
  if (options.length === 0) return null;
  const firstAvailable = options.find(
    (option) => getVariantStock(product, option) > 0,
  );
  return (firstAvailable ?? options[0]).id;
}

interface QuickVariantModalDialogProps {
  product: CheckoutProductInput;
  intent: QuickVariantIntent;
  cartItems: CheckoutCartItem[];
  surfaceCopy: StorefrontSurfaceCopy;
  onClose: () => void;
  onAddToBag: (variant: CheckoutVariant | null, qty: number) => void;
  onBuyNow: (variant: CheckoutVariant | null, qty: number) => void;
}

function QuickVariantModalDialog({
  product,
  intent,
  cartItems,
  surfaceCopy,
  onClose,
  onAddToBag,
  onBuyNow,
}: QuickVariantModalDialogProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const prefersReducedMotion = useReducedMotion();

  const options = useMemo(
    () => (Array.isArray(product.options) ? product.options : []),
    [product.options],
  );

  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    () => getDefaultVariantId(product),
  );
  const [quantity, setQuantity] = useState<number>(1);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const releaseScrollLock = acquireBodyScrollLock();
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const dialogEl = dialogRef.current;

    const focusTimer = window.setTimeout(() => {
      if (!dialogEl) return;
      const focusable = getFocusableElements(dialogEl);
      if (focusable.length > 0) {
        focusable[0].focus();
      } else {
        dialogEl.focus();
      }
    }, 30);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current();
        return;
      }

      if (event.key === "Tab" && dialogEl) {
        handleDialogTabTrap(dialogEl, event);
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener("keydown", handleKeyDown);
      releaseScrollLock();
      previouslyFocused?.focus?.();
    };
  }, []);

  const selectedVariant = useMemo(() => {
    if (options.length === 0) return null;
    return options.find((opt) => opt.id === selectedVariantId) ?? options[0];
  }, [options, selectedVariantId]);

  const effectiveStock = getVariantStock(product, selectedVariant);
  const isSoldOut = effectiveStock <= 0;
  const clampedQty = isSoldOut
    ? 1
    : Math.min(Math.max(1, quantity), effectiveStock);

  const unitPrice = resolveCheckoutUnitPrice(product, selectedVariant);
  const hasVariantPriceOverride = Boolean(
    selectedVariant &&
    typeof selectedVariant.price === "number" &&
    Number.isFinite(selectedVariant.price) &&
    selectedVariant.price > 0,
  );
  const basePrice =
    typeof product.price === "number" && Number.isFinite(product.price)
      ? Math.max(0, product.price)
      : 0;
  const showCompareAtPrice =
    !hasVariantPriceOverride && basePrice > unitPrice && unitPrice > 0;

  const lineTotal = (Math.round(unitPrice * 100) * clampedQty) / 100;
  const thumbnailUrl = resolveCheckoutProductImage(product, selectedVariant);

  const activeLineKey = buildCartLineKey(
    product.id,
    selectedVariant?.id ?? null,
    selectedVariant?.name ?? null,
  );
  const quantityInBag =
    cartItems.find((item) => item.lineKey === activeLineKey)?.quantity ?? 0;

  const hasAnyVariantPrice = options.some(
    (variant) =>
      typeof variant.price === "number" &&
      Number.isFinite(variant.price) &&
      variant.price > 0,
  );
  const maxVariantLabelLength = options.reduce(
    (max, variant) => Math.max(max, variant.name.trim().length),
    0,
  );
  const optionGridClass =
    hasAnyVariantPrice && maxVariantLabelLength > 14
      ? "grid grid-cols-1 xs:grid-cols-2 gap-2"
      : hasAnyVariantPrice || maxVariantLabelLength > 10
        ? "grid grid-cols-2 gap-2"
        : maxVariantLabelLength > 4
          ? "grid grid-cols-2 xs:grid-cols-3 gap-2"
          : "grid grid-cols-[repeat(auto-fill,minmax(56px,1fr))] gap-2";

  const stockPill =
    effectiveStock <= 0
      ? {
          label: surfaceCopy.variantSoldOutLabel,
          className: "bg-[#DC2626] text-[#FFFFFF] border-[#DC2626]",
        }
      : effectiveStock <= 5
        ? {
            label: `Only ${effectiveStock} left`,
            className: "bg-[#B45309] text-[#FFFFFF] border-[#B45309]",
          }
        : {
            label: "In Stock",
            className: "bg-[#047857] text-[#FFFFFF] border-[#047857]",
          };

  const handleSelectVariant = (variant: CheckoutVariant) => {
    const nextStock = getVariantStock(product, variant);
    if (nextStock <= 0) return;
    setSelectedVariantId(variant.id);
    setQuantity((prev) => Math.min(Math.max(1, prev), nextStock));
  };

  const handleSubmit = () => {
    if (isSoldOut) return;
    if (options.length > 0 && !selectedVariant) return;

    if (intent === "buy_now") {
      onBuyNow(selectedVariant, clampedQty);
      return;
    }
    onAddToBag(selectedVariant, clampedQty);
  };

  const ctaLabel = isSoldOut
    ? surfaceCopy.variantSoldOutLabel
    : intent === "buy_now"
      ? `${surfaceCopy.variantBuyNowCta} ${formatCheckoutNaira(lineTotal)}`
      : `${surfaceCopy.variantAddCta} ${formatCheckoutNaira(lineTotal)}`;

  const panelInitial = prefersReducedMotion
    ? { opacity: 0 }
    : { opacity: 0, y: 20, scale: 0.98 };
  const panelAnimate = prefersReducedMotion
    ? { opacity: 1, transition: { duration: 0.14 } }
    : {
        opacity: 1,
        y: 0,
        scale: 1,
        transition: { duration: 0.22, ease: CHECKOUT_MOTION_EASE },
      };
  const panelExit = prefersReducedMotion
    ? { opacity: 0, transition: { duration: 0.12 } }
    : {
        opacity: 0,
        y: 12,
        scale: 0.98,
        transition: { duration: 0.16, ease: CHECKOUT_MOTION_EASE },
      };

  return (
    <motion.div
      key="quick-variant-modal-layer"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18, ease: CHECKOUT_MOTION_EASE }}
      className="fixed inset-0 z-[70] flex items-end justify-center md:items-center md:p-4"
    >
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-[#0F0E0D] opacity-55"
        onMouseDown={onClose}
      />

      <motion.div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        initial={panelInitial}
        animate={panelAnimate}
        exit={panelExit}
        style={{ fontFamily: CHECKOUT_FONT_FAMILY }}
        className="relative z-10 w-full md:max-w-[400px] max-h-[88dvh] flex flex-col overflow-hidden bg-[#FFFFFF] text-[#111827] border-t md:border border-[#E5E7EB] rounded-t-[20px] md:rounded-[20px] shadow-lg antialiased focus-visible:outline-none"
      >
        <div
          aria-hidden="true"
          className="md:hidden pt-2 pb-1 flex justify-center shrink-0 bg-[#FFFFFF]"
        >
          <span className="w-9 h-1 rounded-full bg-[#D4D4D8]" />
        </div>

        {/* Header */}
        <div className="shrink-0 px-4 pt-2.5 pb-3.5 sm:px-5 sm:pt-4 sm:pb-4 border-b border-[#EBEBEB] bg-[#FFFFFF] flex items-start gap-3">
          <div className="w-16 h-16 sm:w-[72px] sm:h-[72px] shrink-0 rounded-[12px] overflow-hidden bg-[#F4F5F7] border border-[#EBEBEB] flex items-center justify-center">
            {thumbnailUrl ? (
              <img
                src={thumbnailUrl}
                alt={product.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <ShoppingBagIcon className="w-5 h-5 text-[#71717A]" />
            )}
          </div>

          <div className="flex-1 min-w-0 h-16 sm:h-[72px] bg-[#FFFFFF] flex flex-col justify-between overflow-hidden">
            <h2
              id={titleId}
              title={product.name}
              className="text-[13px] sm:text-[14px] font-semibold tracking-[-0.02em] leading-[1.2] text-[#111827] truncate"
            >
              {product.name}
            </h2>

            <div className="flex items-baseline gap-1.5 min-w-0 bg-[#FFFFFF]">
              <span className="text-[14px] sm:text-[15px] font-semibold tracking-[-0.02em] leading-[1.15] text-[#111827] tabular-nums truncate">
                {formatCheckoutNaira(unitPrice)}
              </span>
              {showCompareAtPrice && (
                <span className="text-[11px] sm:text-[12px] leading-none text-[#71717A] line-through tabular-nums shrink-0">
                  {formatCheckoutNaira(basePrice)}
                </span>
              )}
            </div>

            <div className="flex items-center bg-[#FFFFFF]">
              <span
                className={`inline-flex items-center px-2 py-[3px] rounded-[6px] text-[10px] leading-none font-medium border tabular-nums ${stockPill.className}`}
              >
                {stockPill.label}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close product options"
            className="relative h-8 w-8 sm:h-9 sm:w-9 shrink-0 -mr-0.5 inline-flex items-center justify-center rounded-full bg-[#F4F5F7] text-[#52525B] hover:text-[#111827] hover:bg-[#E5E7EB] active:scale-[0.96] motion-reduce:active:scale-100 transition-[background-color,color,transform] duration-150 after:content-[''] after:absolute after:-inset-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--co-brand-border)] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFFFFF]"
          >
            <XIcon className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-3.5 sm:px-5 sm:py-4 space-y-3.5 sm:space-y-4 bg-[#FFFFFF]">
          {options.length > 0 && (
            <div>
              <div className="flex items-center justify-between gap-2 mb-2.5 min-w-0">
                <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#71717A] shrink-0">
                  {surfaceCopy.variantOptionLabel}
                </span>
                {selectedVariant && (
                  <span className="text-[12px] font-semibold text-[#111827] truncate">
                    {selectedVariant.name}
                  </span>
                )}
              </div>

              <div
                role="radiogroup"
                aria-label="Product options"
                className={optionGridClass}
              >
                {options.map((variant) => {
                  const variantStock = getVariantStock(product, variant);
                  const isVariantSoldOut = variantStock <= 0;
                  const isSelected = selectedVariant?.id === variant.id;
                  const variantPrice = resolveCheckoutUnitPrice(
                    product,
                    variant,
                  );
                  const showVariantPrice =
                    typeof variant.price === "number" &&
                    Number.isFinite(variant.price) &&
                    variant.price > 0;

                  return (
                    <button
                      key={variant.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      disabled={isVariantSoldOut}
                      onClick={() => handleSelectVariant(variant)}
                      style={{ borderRadius: "var(--co-radius, 10px)" }}
                      className={
                        isVariantSoldOut
                          ? "min-h-[38px] sm:min-h-[40px] w-full min-w-0 px-2.5 py-1.5 inline-flex items-center justify-center gap-1 text-[12px] font-medium border touch-manipulation bg-[#F4F5F7] text-[#9CA3AF] border-[#E5E7EB] line-through cursor-not-allowed"
                          : isSelected
                            ? "min-h-[38px] sm:min-h-[40px] w-full min-w-0 px-2.5 py-1.5 inline-flex items-center justify-center gap-1 text-[12px] font-semibold border touch-manipulation bg-[var(--co-brand)] text-[var(--co-brand-fg)] border-[var(--co-brand-border)] active:scale-[0.96] motion-reduce:active:scale-100 transition-[background-color,border-color,color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--co-brand-border)] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFFFFF]"
                            : "min-h-[38px] sm:min-h-[40px] w-full min-w-0 px-2.5 py-1.5 inline-flex items-center justify-center gap-1 text-[12px] font-medium border touch-manipulation bg-[#FFFFFF] text-[#111827] border-[#D4D4D8] hover:bg-[#F4F5F7] hover:border-[#A1A1AA] active:scale-[0.96] motion-reduce:active:scale-100 transition-[background-color,border-color,color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--co-brand-border)] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFFFFF]"
                      }
                    >
                      <span className="truncate">{variant.name}</span>
                      {showVariantPrice && (
                        <span
                          className={`text-[11px] tabular-nums shrink-0 ${
                            isSelected ? "text-[var(--co-brand-fg)]" : "text-[#71717A]"
                          }`}
                        >
                          {formatCheckoutNaira(variantPrice)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="rounded-[12px] bg-[#F7F8FA] border border-[#E5E7EB] px-3.5 py-2.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="block text-[12px] font-semibold text-[#111827]">
                {surfaceCopy.variantQuantityLabel}
              </span>
              {quantityInBag > 0 && (
                <span className="block text-[11px] text-[#71717A] tabular-nums truncate">
                  {quantityInBag} in bag
                </span>
              )}
            </div>

            <div className="inline-flex items-center rounded-[8px] border border-[#D4D4D8] bg-[#FFFFFF] overflow-hidden shrink-0">
              <button
                type="button"
                aria-label="Decrease quantity"
                disabled={isSoldOut || clampedQty <= 1}
                onClick={() => setQuantity((prev) => Math.max(1, prev - 1))}
                className="h-9 w-9 inline-flex items-center justify-center bg-[#FFFFFF] text-[#111827] hover:bg-[#F4F5F7] disabled:bg-[#F4F5F7] disabled:text-[#A1A1AA] disabled:cursor-not-allowed active:scale-[0.96] motion-reduce:active:scale-100 transition-[background-color,color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--co-brand-border)]"
              >
                <MinusIcon className="w-3 h-3" />
              </button>

              <span
                aria-live="polite"
                className="min-w-[32px] px-1.5 text-center text-[12px] font-semibold text-[#111827] bg-[#FFFFFF] tabular-nums"
              >
                {isSoldOut ? 0 : clampedQty}
              </span>

              <button
                type="button"
                aria-label="Increase quantity"
                disabled={isSoldOut || clampedQty >= effectiveStock}
                onClick={() =>
                  setQuantity((prev) => Math.min(effectiveStock, prev + 1))
                }
                className="h-9 w-9 inline-flex items-center justify-center bg-[#FFFFFF] text-[#111827] hover:bg-[#F4F5F7] disabled:bg-[#F4F5F7] disabled:text-[#A1A1AA] disabled:cursor-not-allowed active:scale-[0.96] motion-reduce:active:scale-100 transition-[background-color,color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--co-brand-border)]"
              >
                <PlusIcon className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>

        {/* Sticky Footer CTA */}
        <div className="shrink-0 px-4 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:px-5 sm:pt-3.5 sm:pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[#EBEBEB] bg-[#FFFFFF] space-y-2">
          <button
            type="button"
            disabled={isSoldOut || (options.length > 0 && !selectedVariant)}
            onClick={handleSubmit}
            style={{ borderRadius: "var(--co-radius, 12px)" }}
            className={
              isSoldOut
                ? "w-full h-11 px-4 inline-flex items-center justify-center gap-2 text-[13px] font-semibold tabular-nums border bg-[#F4F5F7] text-[#9CA3AF] border-[#E5E7EB] cursor-not-allowed"
                : "w-full h-11 px-4 inline-flex items-center justify-center gap-2 text-[13px] font-semibold tabular-nums border bg-[var(--co-brand)] text-[var(--co-brand-fg)] border-[var(--co-brand-border)] hover:bg-[var(--co-brand-hover)] active:scale-[0.96] motion-reduce:active:scale-100 transition-[background-color,border-color,color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--co-brand-border)] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFFFFF]"
            }
          >
            {ctaLabel}
          </button>

          {intent === "add_to_cart" && !isSoldOut && (
            <button
              type="button"
              disabled={options.length > 0 && !selectedVariant}
              onClick={() => onBuyNow(selectedVariant, clampedQty)}
              style={{ borderRadius: "var(--co-radius, 12px)" }}
              className="w-full h-10 px-4 inline-flex items-center justify-center text-[12px] font-semibold border border-[#D4D4D8] bg-[#FFFFFF] text-[#111827] hover:bg-[#F4F5F7] active:scale-[0.96] motion-reduce:active:scale-100 transition-[background-color,border-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--co-brand-border)] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFFFFF]"
            >
              {surfaceCopy.variantBuyNowCta}
            </button>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}

export function QuickVariantModal({
  onBuyNowNavigate,
}: QuickVariantModalProps) {
  const {
    quickVariantProduct,
    quickVariantIntent,
    items,
    surfaceCopy,
    addItem,
    buyNow,
    openCart,
    closeQuickVariant,
  } = useStorefrontCheckout();

  const handleAddToBag = (variant: CheckoutVariant | null, qty: number) => {
    if (!quickVariantProduct) return;
    addItem(buildCartItemFromProduct(quickVariantProduct, variant, qty));
    closeQuickVariant();
  };

  const handleBuyNow = (variant: CheckoutVariant | null, qty: number) => {
    if (!quickVariantProduct) return;
    if (qty === 1) {
      buyNow(quickVariantProduct, variant);
      return;
    }

    const result = addItem(
      buildCartItemFromProduct(quickVariantProduct, variant, qty),
    );
    if (result.resultingQuantity <= 0) return;

    closeQuickVariant();
    if (onBuyNowNavigate) {
      onBuyNowNavigate();
    } else {
      openCart();
    }
  };

  return (
    <AnimatePresence initial={false}>
      {quickVariantProduct && (
        <QuickVariantModalDialog
          key={quickVariantProduct.id}
          product={quickVariantProduct}
          intent={quickVariantIntent}
          cartItems={items}
          surfaceCopy={surfaceCopy}
          onClose={closeQuickVariant}
          onAddToBag={handleAddToBag}
          onBuyNow={handleBuyNow}
        />
      )}
    </AnimatePresence>
  );
}
