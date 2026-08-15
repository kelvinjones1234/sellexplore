"use client";

import React from "react";
import { ArrowRightIcon, Loader2Icon, MinusIcon, PlusIcon, TagIcon, Trash2Icon } from "@/src/components/icons";
import { CalculatedCartItem, CouponData } from "./types";
import { formatNaira } from "../../../shared/product";

interface CartReviewStepProps {
  items: CalculatedCartItem[];
  onUpdateQuantity: (cartItemId: string, newQuantity: number) => void;
  onRemove: (cartItemId: string) => void;
  subtotal: number;
  deliveryFee: number;
  discount: number;
  total: number;
  couponCode: string;
  onCouponCodeChange: (code: string) => void;
  onApplyCoupon: () => void;
  coupon: CouponData | null;
  couponError: string;
  couponLoading: boolean;
  onNext: () => void;
}

export default function CartReviewStep({
  items,
  onUpdateQuantity,
  onRemove,
  subtotal,
  deliveryFee,
  discount,
  total,
  couponCode,
  onCouponCodeChange,
  onApplyCoupon,
  coupon,
  couponError,
  couponLoading,
  onNext,
}: CartReviewStepProps) {
  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <div className="w-16 h-16 bg-[var(--color-bg-secondary)] rounded-full flex items-center justify-center mb-4">
          <TagIcon className="text-[var(--color-text-secondary)] opacity-50 w-8 h-8" />
        </div>
        <h3 className="text-lg font-semibold text-[var(--color-text-primary)]">
          Your cart is empty
        </h3>
        <p className="text-sm text-[var(--color-text-secondary)] mt-1">
          Looks like you haven't added anything yet.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* ─── CART ITEMS LIST ────────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto -mx-5 px-5 space-y-4 pb-4">
        {items.map((item) => (
          <div
            key={item.cartItemId}
            className="flex gap-4 p-3 bg-white border border-[var(--color-border-default)] rounded-xl shadow-sm relative group"
          >
            {/* Image Placeholder (Replace src with item.image if available) */}
            <div className="w-20 h-20 bg-[var(--color-bg-secondary)] rounded-lg overflow-hidden shrink-0">
              {item.image ? (
                <img
                  src={item.image}
                  alt={item.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[var(--color-text-secondary)] text-xs">
                  No Image
                </div>
              )}
            </div>

            {/* Item Details */}
            <div className="flex flex-col flex-1 justify-between py-0.5">
              <div className="flex justify-between items-start gap-2">
                <div>
                  <h4 className="text-sm font-semibold text-[var(--color-text-primary)] line-clamp-1">
                    {item.name}
                  </h4>
                  {item.selectedOption && (
                    <span className="text-xs text-[var(--color-text-secondary)] mt-0.5 block">
                      Option: {item.selectedOption}
                    </span>
                  )}
                </div>
                
                {/* Remove Button */}
                <button
                  onClick={() => onRemove(item.cartItemId)}
                  className="text-[var(--color-text-secondary)] hover:text-red-500 transition-colors p-1 -mr-1 -mt-1"
                  aria-label="Remove item"
                >
                  <Trash2Icon className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center justify-between mt-2">
                {/* Price */}
                <div className="flex flex-col">
                  <span className="text-sm font-bold text-[var(--color-text-primary)]">
                    {formatNaira(item.effectivePrice)}
                  </span>
                  {item.itemDiscount > 0 && (
                    <span className="text-[10px] text-[var(--color-text-secondary)] line-through">
                      {formatNaira(item.price)}
                    </span>
                  )}
                </div>

                {/* QUANTITY SELECTOR (Your Custom Design) */}
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="flex items-center gap-1 bg-[var(--color-brand-primary)] rounded-full px-1.5 py-1 shadow-md"
                >
                  <button
                    onClick={() => onUpdateQuantity(item.cartItemId, Math.max(1, item.quantity - 1))}
                    className="text-[var(--color-on-brand)] hover:bg-white/20 rounded-full p-0.5 transition-colors border-none cursor-pointer flex items-center justify-center"
                    aria-label="Decrease quantity"
                  >
                    <MinusIcon className="w-2.5 h-2.5" />
                  </button>
                  <span className="text-[var(--color-on-brand)] font-semibold text-[10px] min-w-[16px] text-center select-none">
                    {item.quantity}
                  </span>
                  <button
                    onClick={() => onUpdateQuantity(item.cartItemId, item.quantity + 1)}
                    className="text-[var(--color-on-brand)] hover:bg-white/20 rounded-full p-0.5 transition-colors border-none cursor-pointer flex items-center justify-center"
                    aria-label="Increase quantity"
                  >
                    <PlusIcon className="w-2.5 h-2.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* ─── COUPON CODE SECTION ────────────────────────────────── */}
      <div className="py-4 border-t border-[var(--color-border-default)]">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <TagIcon
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-text-secondary)] w-4 h-4"
            />
            <input
              type="text"
              placeholder="Promo code"
              value={couponCode}
              onChange={(e) => onCouponCodeChange(e.target.value.toUpperCase())}
              className="w-full pl-9 pr-3 py-2 bg-[var(--color-bg-secondary)] border border-[var(--color-border-default)] rounded-xl text-sm focus:outline-none focus:border-[var(--color-brand-primary)] transition-colors"
            />
          </div>
          <button
            onClick={onApplyCoupon}
            disabled={!couponCode || couponLoading}
            className="px-4 py-2 bg-[var(--color-text-primary)] text-white text-sm font-semibold rounded-xl hover:opacity-90 disabled:opacity-50 transition-opacity flex items-center"
          >
            {couponLoading ? <Loader2Icon className="animate-spin w-4 h-4" /> : "Apply"}
          </button>
        </div>
        {couponError && <p className="text-xs text-red-500 mt-2">{couponError}</p>}
        {coupon && (
          <p className="text-xs text-green-600 mt-2 font-medium">
            Coupon applied successfully!
          </p>
        )}
      </div>

      {/* ─── TOTALS & NEXT BUTTON ───────────────────────────────── */}
      <div className="bg-[var(--color-bg-secondary)] -mx-5 -mb-4 p-5 rounded-t-2xl">
        <div className="space-y-2 mb-4">
          <div className="flex justify-between text-sm text-[var(--color-text-secondary)]">
            <span>Subtotal</span>
            <span className="font-medium text-[var(--color-text-primary)]">
              {formatNaira(subtotal)}
            </span>
          </div>
          {discount > 0 && (
            <div className="flex justify-between text-sm text-green-600 font-medium">
              <span>Discount</span>
              <span>-{formatNaira(discount)}</span>
            </div>
          )}
          <div className="flex justify-between text-base font-bold text-[var(--color-text-primary)] pt-2 border-t border-[var(--color-border-default)]">
            <span>Total</span>
            <span>{formatNaira(total)}</span>
          </div>
        </div>

        <button
          onClick={onNext}
          className="w-full py-3.5 bg-[var(--color-brand-primary)] text-[var(--color-on-brand)] rounded-xl font-semibold flex items-center justify-center gap-2 hover:opacity-90 transition-opacity shadow-lg"
        >
          Checkout Now
          <ArrowRightIcon className="w-[18px] h-[18px]" />
        </button>
      </div>
    </div>
  );
}