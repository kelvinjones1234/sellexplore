"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangleIcon,
  MinusIcon,
  PlusIcon,
  ShoppingBagIcon,
  Trash2Icon,
  TruckIcon,
  XIcon,
} from "@/src/components/icons";
import type { CheckoutCartItem } from "@/src/lib/checkout/cart-engine";
import { useStorefrontCheckout } from "@/src/components/checkout/StorefrontCheckoutProvider";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import type { StorefrontSurfaceCopy } from "@/src/templates/storefront-surface-settings";
import {
  acquireBodyScrollLock,
  CHECKOUT_FONT_FAMILY,
  CHECKOUT_MOTION_EASE,
  formatCheckoutNaira,
  getFocusableElements,
  handleDialogTabTrap,
} from "@/src/components/checkout/checkout-ui-utils";

export interface UnifiedCartDrawerProps {
  checkoutHref?: string;
}

interface UnifiedCartDrawerPanelProps {
  items: CheckoutCartItem[];
  itemCount: number;
  subtotal: number;
  checkoutHref: string;
  surfaceCopy: StorefrontSurfaceCopy;
  onClose: () => void;
  onUpdateQty: (lineKey: string, qty: number) => void;
  onRemoveItem: (lineKey: string) => void;
}

function normalizePathname(href: string): string {
  const withoutHash = href.split("#")[0] ?? "";
  const withoutQuery = withoutHash.split("?")[0] ?? "";
  const trimmed = withoutQuery.replace(/\/+$/, "");
  return trimmed || "/";
}

function UnifiedCartDrawerPanel({
  items,
  itemCount,
  subtotal,
  checkoutHref,
  surfaceCopy,
  onClose,
  onUpdateQty,
  onRemoveItem,
}: UnifiedCartDrawerPanelProps) {
  const router = useRouter();
  const pathname = usePathname();
  const headingId = useId();
  const drawerRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const navigationOriginPathRef = useRef<string | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const [isNavigating, setIsNavigating] = useState(false);
  const targetCheckoutPath = normalizePathname(checkoutHref);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (items.length > 0) {
      router.prefetch(checkoutHref);
    }
  }, [checkoutHref, items.length, router]);

  useEffect(() => {
    if (!isNavigating) return;
    if (
      pathname !== navigationOriginPathRef.current ||
      normalizePathname(pathname ?? "") === targetCheckoutPath
    ) {
      onCloseRef.current();
    }
  }, [isNavigating, pathname, targetCheckoutPath]);

  const handleProceedToCheckout = () => {
    if (isNavigating) return;
    if (normalizePathname(pathname ?? "") === targetCheckoutPath) {
      onClose();
      return;
    }
    navigationOriginPathRef.current = pathname;
    setIsNavigating(true);
    router.push(checkoutHref);
  };

  useEffect(() => {
    const releaseScrollLock = acquireBodyScrollLock();
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const drawerEl = drawerRef.current;

    const focusTimer = window.setTimeout(() => {
      if (!drawerEl) return;
      const focusable = getFocusableElements(drawerEl);
      if (focusable.length > 0) {
        focusable[0].focus();
      } else {
        drawerEl.focus();
      }
    }, 30);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current();
        return;
      }

      if (event.key === "Tab" && drawerEl) {
        handleDialogTabTrap(drawerEl, event);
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

  const panelInitial = prefersReducedMotion ? { opacity: 0 } : { x: "100%" };
  const panelAnimate = prefersReducedMotion
    ? { opacity: 1, transition: { duration: 0.16 } }
    : {
        x: 0,
        transition: { duration: 0.24, ease: CHECKOUT_MOTION_EASE },
      };
  const panelExit = prefersReducedMotion
    ? { opacity: 0, transition: { duration: 0.12 } }
    : {
        x: "100%",
        transition: { duration: 0.18, ease: CHECKOUT_MOTION_EASE },
      };

  return (
    <motion.div
      key="unified-cart-drawer-layer"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18, ease: CHECKOUT_MOTION_EASE }}
      className="fixed inset-0 z-[70] flex justify-end"
    >
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-black/40 backdrop-blur-[6px]"
        onMouseDown={onClose}
      />

      <motion.div
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        tabIndex={-1}
        initial={panelInitial}
        animate={panelAnimate}
        exit={panelExit}
        style={{ fontFamily: CHECKOUT_FONT_FAMILY }}
        className="relative z-10 h-full w-full max-w-[420px] flex flex-col bg-[#FFFFFF] text-[#111827] border-l border-[#E5E7EB] antialiased focus-visible:outline-none"
      >
        {/* Solid Top Bar */}
        <div className="shrink-0 flex items-center justify-between gap-3 px-5 py-4 border-b border-[#EBEBEB] bg-[#FFFFFF]">
          <div className="flex items-center gap-2.5 min-w-0">
            <ShoppingBagIcon className="w-5 h-5 shrink-0 text-[#111827]" />
            <h2
              id={headingId}
              className="text-[16px] font-semibold tracking-[-0.025em] text-[#111827] truncate"
            >
              {surfaceCopy.cartHeading}
            </h2>
            <span className="px-2 py-0.5 rounded-full bg-[#F4F5F7] text-[#111827] text-[12px] font-semibold tabular-nums shrink-0">
              {itemCount}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close bag"
            className="h-9 w-9 shrink-0 -mr-1 inline-flex items-center justify-center rounded-full bg-[#F4F5F7] text-[#52525B] hover:text-[#111827] hover:bg-[#E5E7EB] active:scale-[0.96] motion-reduce:active:scale-100 transition-[background-color,color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--co-brand-border)] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFFFFF]"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        {/* Cart Content or Empty State */}
        <div className="flex-1 overflow-y-auto overscroll-contain">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center px-6 py-12 text-center">
              <div className="w-14 h-14 rounded-2xl bg-[#F4F5F7] border border-[#E5E7EB] flex items-center justify-center text-[#71717A] mb-4">
                <ShoppingBagIcon className="w-6 h-6" />
              </div>
              <p className="text-[16px] font-semibold tracking-[-0.02em] text-[#111827]">
                {surfaceCopy.cartEmptyTitle}
              </p>
              <p className="mt-1 text-[13px] text-[#71717A] max-w-[26ch]">
                {surfaceCopy.cartEmptyBody}
              </p>
              <button
                type="button"
                onClick={onClose}
                style={{ borderRadius: "var(--co-radius, 12px)" }}
                className="mt-5 h-11 px-6 inline-flex items-center justify-center bg-[var(--co-brand)] text-[var(--co-brand-fg)] border border-[var(--co-brand-border)] hover:bg-[var(--co-brand-hover)] text-[14px] font-semibold active:scale-[0.96] motion-reduce:active:scale-100 transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--co-brand-border)] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFFFFF]"
              >
                {surfaceCopy.cartEmptyCta}
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#EBEBEB] px-5">
              {items.map((item) => {
                const lineTotal =
                  (Math.round(item.unitPrice * 100) * item.quantity) / 100;
                const hasCompareAt = item.originalPrice > item.unitPrice;
                const isAtMaxStock = item.quantity >= item.maxStock;

                return (
                  <li
                    key={item.lineKey}
                    className="py-3 flex items-stretch gap-3"
                  >
                    <div className="relative w-[64px] min-h-[60px] shrink-0 rounded-lg overflow-hidden bg-[#F4F5F7] border border-[#EBEBEB] flex items-center justify-center">
                      {item.image ? (
                        <img
                          src={item.image}
                          alt={item.name}
                          className="absolute inset-0 w-full h-full object-cover"
                        />
                      ) : (
                        <ShoppingBagIcon className="w-5 h-5 text-[#71717A]" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0 flex flex-col justify-between gap-1.5">
                      {/* Top Band: Title + Variant Pill on left, Line Price on right */}
                      <div className="flex items-start justify-between gap-2.5 min-w-0">
                        <div className="min-w-0 flex-1">
                          <p className="text-[13px] font-medium text-[#111827] leading-tight line-clamp-2 break-words">
                            {item.name}
                          </p>
                          {item.variantName && (
                            <span className="mt-1 inline-block px-1.5 py-0.5 rounded bg-[#F4F5F7] text-[#52525B] text-[10.5px] leading-none font-medium max-w-full truncate">
                              {item.variantName}
                            </span>
                          )}
                        </div>

                        <div className="text-right shrink-0">
                          <span className="block text-[13px] font-semibold text-[#111827] leading-tight tabular-nums">
                            {formatCheckoutNaira(lineTotal)}
                          </span>
                          {hasCompareAt ? (
                            <span className="block mt-0.5 text-[10.5px] text-[#71717A] line-through tabular-nums">
                              {formatCheckoutNaira(item.originalPrice)}
                            </span>
                          ) : item.quantity > 1 ? (
                            <span className="block mt-0.5 text-[10.5px] text-[#71717A] tabular-nums">
                              {formatCheckoutNaira(item.unitPrice)} each
                            </span>
                          ) : null}
                        </div>
                      </div>

                      {/* Bottom Band: Compact Stepper + Stock Pill on left, Remove on right */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0 flex-wrap">
                          <div className="inline-flex items-center rounded-md border border-[#D4D4D8] bg-[#FFFFFF] overflow-hidden shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateQty(item.lineKey, item.quantity - 1)
                              }
                              aria-label={`Decrease quantity of ${item.name}`}
                              className="h-6 w-6 inline-flex items-center justify-center text-[#111827] hover:bg-[#F4F5F7] active:scale-[0.96] motion-reduce:active:scale-100 transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--co-brand-border)]"
                            >
                              <MinusIcon className="w-3 h-3" />
                            </button>

                            <span
                              aria-live="polite"
                              className="min-w-[24px] px-1 text-center text-[12px] font-semibold text-[#111827] tabular-nums"
                            >
                              {item.quantity}
                            </span>

                            <button
                              type="button"
                              disabled={isAtMaxStock}
                              onClick={() =>
                                onUpdateQty(item.lineKey, item.quantity + 1)
                              }
                              aria-label={`Increase quantity of ${item.name}`}
                              className="h-6 w-6 inline-flex items-center justify-center text-[#111827] hover:bg-[#F4F5F7] disabled:bg-[#F4F5F7] disabled:text-[#A1A1AA] disabled:cursor-not-allowed active:scale-[0.96] motion-reduce:active:scale-100 transition-[background-color,color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--co-brand-border)]"
                            >
                              <PlusIcon className="w-3 h-3" />
                            </button>
                          </div>

                          {isAtMaxStock && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#FEF3C7] border border-[#FDE68A] text-[#92400E] text-[10px] font-medium tabular-nums shrink-0">
                              <AlertTriangleIcon className="w-2.5 h-2.5 shrink-0" />
                              <span>Max {item.maxStock} left</span>
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.lineKey)}
                          aria-label={`Remove ${item.name} from bag`}
                          className="h-6 w-6 shrink-0 inline-flex items-center justify-center rounded-md text-[#71717A] hover:text-[#DC2626] hover:bg-[#FEF2F2] active:scale-[0.96] motion-reduce:active:scale-100 transition-[background-color,color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--co-brand-border)] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFFFFF]"
                        >
                          <Trash2Icon className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Sticky Bottom Footer */}
        {items.length > 0 && (
          <div className="shrink-0 border-t border-[#EBEBEB] bg-[#F9FAFB] px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[13px] font-medium text-[#52525B]">
                Subtotal
              </span>
              <span className="text-[18px] font-semibold tracking-[-0.02em] text-[#111827] tabular-nums">
                {formatCheckoutNaira(subtotal)}
              </span>
            </div>

            <div className="mt-1 flex items-center gap-1.5 text-[12px] text-[#71717A] min-w-0">
              <TruckIcon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{surfaceCopy.cartDeliveryNote}</span>
            </div>

            <button
              type="button"
              disabled={isNavigating}
              aria-busy={isNavigating}
              onClick={handleProceedToCheckout}
              style={{ borderRadius: "var(--co-radius, 12px)" }}
              className="mt-4 w-full h-12 px-5 inline-flex items-center justify-center gap-2 bg-[var(--co-brand)] text-[var(--co-brand-fg)] border border-[var(--co-brand-border)] hover:bg-[var(--co-brand-hover)] disabled:opacity-70 disabled:cursor-not-allowed disabled:hover:bg-[var(--co-brand)] text-[14px] font-semibold active:scale-[0.96] disabled:active:scale-100 motion-reduce:active:scale-100 transition-[background-color,opacity,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--co-brand-border)] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F9FAFB]"
            >
              <span>
                {isNavigating ? "Opening checkout..." : surfaceCopy.cartCheckoutCta}
              </span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="mt-2 w-full h-9 rounded-lg text-[13px] font-medium text-[#52525B] hover:text-[#111827] hover:bg-[#EBEBEB] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--co-brand-border)]"
            >
              {surfaceCopy.cartContinueLabel}
            </button>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}

export function UnifiedCartDrawer({ checkoutHref }: UnifiedCartDrawerProps) {
  const {
    storeSlug,
    items,
    itemCount,
    subtotal,
    isCartOpen,
    surfaceCopy,
    closeCart,
    updateQty,
    removeItem,
  } = useStorefrontCheckout();

  const resolveHref = useStorefrontHref(storeSlug);
  const resolvedCheckoutHref = checkoutHref ?? resolveHref("/checkout");

  return (
    <AnimatePresence initial={false}>
      {isCartOpen && (
        <UnifiedCartDrawerPanel
          items={items}
          itemCount={itemCount}
          subtotal={subtotal}
          checkoutHref={resolvedCheckoutHref}
          surfaceCopy={surfaceCopy}
          onClose={closeCart}
          onUpdateQty={updateQty}
          onRemoveItem={removeItem}
        />
      )}
    </AnimatePresence>
  );
}
