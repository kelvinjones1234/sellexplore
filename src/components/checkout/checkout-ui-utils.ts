// src/components/checkout/checkout-ui-utils.ts
//
// Shared formatting, scroll-lock, and keyboard focus-trap helpers for
// unified storefront checkout overlays.

import type React from "react";

export const CHECKOUT_MOTION_EASE = [0.23, 1, 0.32, 1] as const;

export const CHECKOUT_FONT_FAMILY =
  "var(--font-inter), 'Inter', ui-sans-serif, system-ui, -apple-system, sans-serif";

export const CHECKOUT_FLOATING_FIELD_STYLE: React.CSSProperties = {
  fontFamily: CHECKOUT_FONT_FAMILY,
  "--color-bg-primary": "#FFFFFF",
  "--color-bg-secondary": "#F4F5F7",
  "--color-bg-surface": "#F8FAFC",
  "--color-text-primary": "#111827",
  "--color-text-secondary": "#52525B",
  "--color-text-muted": "#71717A",
  "--color-border-default": "#E5E7EB",
  "--color-border-strong": "#D4D4D8",
  "--color-brand-primary": "var(--co-brand-ink)",
  "--color-brand-light": "#F4F5F7",
  "--color-danger": "#DC2626",
} as React.CSSProperties;

/**
 * Formats a Naira numeric value with clean Nigerian locale grouping and
 * optional kobo decimals only when fractional kobo are present.
 */
export function formatCheckoutNaira(amount: number): string {
  const safe =
    typeof amount === "number" && Number.isFinite(amount) && amount >= 0
      ? amount
      : 0;
  const rounded = Math.round(safe * 100) / 100;
  const hasKobo = Math.round(rounded * 100) % 100 !== 0;

  return `₦${new Intl.NumberFormat("en-NG", {
    minimumFractionDigits: hasKobo ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(rounded)}`;
}

let bodyLockCount = 0;
let previousBodyOverflow = "";

/**
 * Reference-counted `document.body` scroll lock so overlapping or sequential
 * overlays (e.g. closing QuickVariantModal while opening UnifiedCartDrawer)
 * never prematurely restore scrolling.
 */
export function acquireBodyScrollLock(): () => void {
  if (typeof document === "undefined") {
    return () => {};
  }

  if (bodyLockCount === 0) {
    previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
  }
  bodyLockCount += 1;

  let released = false;
  return () => {
    if (released) return;
    released = true;
    bodyLockCount = Math.max(0, bodyLockCount - 1);
    if (bodyLockCount === 0) {
      document.body.style.overflow = previousBodyOverflow;
    }
  };
}

const FOCUSABLE_SELECTOR = [
  "button:not(:disabled)",
  "[href]",
  "input:not(:disabled)",
  "select:not(:disabled)",
  "textarea:not(:disabled)",
  "[tabindex]:not([tabindex='-1'])",
].join(", ");

/**
 * Returns visible, keyboard-focusable descendants inside `container`.
 */
export function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
}

/**
 * Traps `Tab` and `Shift+Tab` navigation within an active dialog container.
 */
export function handleDialogTabTrap(
  container: HTMLElement,
  event: KeyboardEvent,
): void {
  if (event.key !== "Tab") return;

  const focusable = getFocusableElements(container);
  if (focusable.length === 0) {
    event.preventDefault();
    container.focus();
    return;
  }

  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  const active = document.activeElement;

  if (event.shiftKey) {
    if (active === first || !container.contains(active)) {
      event.preventDefault();
      last.focus();
    }
    return;
  }

  if (active === last || !container.contains(active)) {
    event.preventDefault();
    first.focus();
  }
}
