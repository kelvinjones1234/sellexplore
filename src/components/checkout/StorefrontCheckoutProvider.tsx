"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  addCartItem,
  buildCartItemFromProduct,
  calculateCartItemCount,
  calculateCartSubtotal,
  calculateCartSubtotalKobo,
  getCheckoutCartStorageKey,
  parseStoredCart,
  removeCartItem,
  updateCartItemQty,
  type AddCartItemInput,
  type CartMutationResult,
  type CheckoutCartItem,
  type CheckoutProductInput,
  type CheckoutVariant,
} from "@/src/lib/checkout/cart-engine";
import {
  buildCheckoutThemeTokens,
  type CheckoutThemeTokens,
} from "@/src/lib/checkout/theme-tokens";
import {
  DEFAULT_STOREFRONT_SURFACE_COPY,
  extractStorefrontSurfaceCopy,
  type StorefrontSurfaceCopy,
} from "@/src/templates/storefront-surface-settings";
import { trackStoreEvent } from "@/src/storefront-core/analytics/track";

export type {
  AddCartItemInput,
  CartMutationResult,
  CheckoutCartItem,
  CheckoutProductInput,
  CheckoutVariant,
};

export type CheckoutToastVariant = "success" | "warning" | "error";

export interface CheckoutToastAction {
  label: string;
  onClick: () => void;
}

export interface CheckoutToast {
  id: string;
  variant: CheckoutToastVariant;
  message: string;
  action?: CheckoutToastAction;
}

export type QuickVariantIntent = "add_to_cart" | "buy_now";

export interface StorefrontCheckoutContextValue {
  storeId: string;
  storeSlug?: string;
  items: CheckoutCartItem[];
  itemCount: number;
  /** Exact cart subtotal in Naira. */
  subtotal: number;
  /** Exact cart subtotal in integer kobo (minor units). */
  subtotalKobo: number;
  isCartOpen: boolean;
  quickVariantProduct: CheckoutProductInput | null;
  quickVariantIntent: QuickVariantIntent;
  toasts: CheckoutToast[];
  themeTokens: CheckoutThemeTokens;
  surfaceCopy: StorefrontSurfaceCopy;
  addItem: (item: AddCartItemInput) => CartMutationResult;
  updateQty: (lineKey: string, qty: number) => CartMutationResult;
  removeItem: (lineKey: string) => void;
  clearCart: () => void;
  openCart: () => void;
  closeCart: () => void;
  openQuickVariant: (
    product: CheckoutProductInput,
    intent?: QuickVariantIntent,
  ) => void;
  closeQuickVariant: () => void;
  buyNow: (
    product: CheckoutProductInput,
    variant?: CheckoutVariant | null,
    quantity?: number,
  ) => CartMutationResult | null;
  dismissToast: (id: string) => void;
}

export interface StorefrontCheckoutProviderProps {
  storeId: string;
  storeSlug?: string;
  primaryColor?: string | null;
  accentColor?: string | null;
  borderRadius?: string | null;
  surfaceCopy?: Partial<StorefrontSurfaceCopy>;
  /** Optional navigation hook invoked by `buyNow` once the item is ready. */
  onNavigateToCheckout?: () => void;
  children: React.ReactNode;
}

const EMPTY_CART: CheckoutCartItem[] = [];
const TOAST_AUTO_DISMISS_MS = 3500;
const MAX_VISIBLE_TOASTS = 3;

interface StoreCartChannel {
  storageKey: string;
  items: CheckoutCartItem[];
  initialized: boolean;
  listeners: Set<() => void>;
}

const storeChannels = new Map<string, StoreCartChannel>();

function getStoreChannel(storeId: string): StoreCartChannel {
  const storageKey = getCheckoutCartStorageKey(storeId);
  let channel = storeChannels.get(storageKey);
  if (!channel) {
    channel = {
      storageKey,
      items: EMPTY_CART,
      initialized: false,
      listeners: new Set<() => void>(),
    };
    storeChannels.set(storageKey, channel);
  }
  return channel;
}

function readChannelSnapshot(channel: StoreCartChannel): CheckoutCartItem[] {
  if (typeof window === "undefined") return EMPTY_CART;
  if (!channel.initialized) {
    channel.initialized = true;
    try {
      channel.items = parseStoredCart(window.localStorage.getItem(channel.storageKey));
    } catch {
      channel.items = EMPTY_CART;
    }
  }
  return channel.items;
}

function writeChannelSnapshot(
  channel: StoreCartChannel,
  nextItems: CheckoutCartItem[],
): void {
  channel.initialized = true;
  channel.items = nextItems;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(channel.storageKey, JSON.stringify(nextItems));
    } catch {
      // Ignore storage quota / private-browsing failures.
    }
  }
  channel.listeners.forEach((listener) => listener());
}

function getServerCartSnapshot(): CheckoutCartItem[] {
  return EMPTY_CART;
}

const StorefrontCheckoutContext = createContext<
  StorefrontCheckoutContextValue | undefined
>(undefined);

let toastCounter = 0;
function createToastId(): string {
  toastCounter += 1;
  return `co-toast-${Date.now().toString(36)}-${toastCounter}`;
}

export function StorefrontCheckoutProvider({
  storeId,
  storeSlug,
  primaryColor,
  accentColor,
  borderRadius,
  surfaceCopy: surfaceCopyProp,
  onNavigateToCheckout,
  children,
}: StorefrontCheckoutProviderProps) {
  const channel = useMemo(() => getStoreChannel(storeId), [storeId]);

  const subscribe = useCallback(
    (listener: () => void) => {
      channel.listeners.add(listener);

      const handleStorage = (event: StorageEvent) => {
        if (event.key !== channel.storageKey) return;
        channel.initialized = true;
        channel.items = parseStoredCart(event.newValue);
        channel.listeners.forEach((cb) => cb());
      };

      if (typeof window !== "undefined") {
        window.addEventListener("storage", handleStorage);
      }

      return () => {
        channel.listeners.delete(listener);
        if (typeof window !== "undefined") {
          window.removeEventListener("storage", handleStorage);
        }
      };
    },
    [channel],
  );

  const getSnapshot = useCallback(
    () => readChannelSnapshot(channel),
    [channel],
  );

  // useSyncExternalStore guarantees zero SSR hydration mismatch because React
  // uses `getServerCartSnapshot` during SSR + initial hydration, then syncs
  // with `localStorage` on the client without triggering setState-in-effect.
  const items = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerCartSnapshot,
  );

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [quickVariantProduct, setQuickVariantProduct] =
    useState<CheckoutProductInput | null>(null);
  const [quickVariantIntent, setQuickVariantIntent] =
    useState<QuickVariantIntent>("add_to_cart");
  const [toasts, setToasts] = useState<CheckoutToast[]>([]);
  const toastTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map(),
  );

  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      timers.forEach((timerId) => clearTimeout(timerId));
      timers.clear();
    };
  }, []);

  const dismissToast = useCallback((id: string) => {
    const timer = toastTimersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      toastTimersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<CheckoutToast, "id">) => {
      const id = createToastId();
      setToasts((prev) => {
        const next = [...prev, { ...toast, id }];
        if (next.length <= MAX_VISIBLE_TOASTS) return next;
        const dropped = next.slice(0, next.length - MAX_VISIBLE_TOASTS);
        for (const item of dropped) {
          const existingTimer = toastTimersRef.current.get(item.id);
          if (existingTimer) {
            clearTimeout(existingTimer);
            toastTimersRef.current.delete(item.id);
          }
        }
        return next.slice(-MAX_VISIBLE_TOASTS);
      });

      const timer = setTimeout(() => {
        toastTimersRef.current.delete(id);
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, TOAST_AUTO_DISMISS_MS);
      toastTimersRef.current.set(id, timer);
    },
    [],
  );

  const openCart = useCallback(() => {
    setQuickVariantProduct(null);
    setIsCartOpen(true);
  }, []);

  const closeCart = useCallback(() => {
    setIsCartOpen(false);
  }, []);

  const openQuickVariant = useCallback(
    (product: CheckoutProductInput, intent: QuickVariantIntent = "add_to_cart") => {
      setQuickVariantIntent(intent);
      setQuickVariantProduct(product);
    },
    [],
  );

  const closeQuickVariant = useCallback(() => {
    setQuickVariantProduct(null);
    setQuickVariantIntent("add_to_cart");
  }, []);

  const addItem = useCallback(
    (item: AddCartItemInput): CartMutationResult => {
      const current = readChannelSnapshot(channel);
      const result = addCartItem(current, item);

      if (result.items !== current) {
        writeChannelSnapshot(channel, result.items);
      }

      if (result.addedQuantity > 0) {
        trackStoreEvent("ADD_TO_CART", {
          productId: item.productId,
          metadata: { quantity: result.addedQuantity },
          pixel: {
            contentId: item.productId,
            contentName: item.name,
            value:
              Number.isFinite(item.unitPrice)
                ? item.unitPrice * result.addedQuantity
                : undefined,
            quantity: result.addedQuantity,
            currency: "NGN",
          },
        });
      }

      if (result.warningMessage) {
        pushToast({
          variant: "warning",
          message: result.warningMessage,
        });
      } else if (result.status === "added") {
        pushToast({
          variant: "success",
          message: "Added to bag",
          action: {
            label: "View Bag",
            onClick: openCart,
          },
        });
      }

      return result;
    },
    [channel, openCart, pushToast],
  );

  const updateQty = useCallback(
    (lineKey: string, qty: number): CartMutationResult => {
      const current = readChannelSnapshot(channel);
      const result = updateCartItemQty(current, lineKey, qty);

      if (result.items !== current) {
        writeChannelSnapshot(channel, result.items);
      }

      if (result.warningMessage) {
        pushToast({
          variant: "warning",
          message: result.warningMessage,
        });
      }

      return result;
    },
    [channel, pushToast],
  );

  const removeItem = useCallback(
    (lineKey: string) => {
      const current = readChannelSnapshot(channel);
      const next = removeCartItem(current, lineKey);
      if (next.length !== current.length) {
        writeChannelSnapshot(channel, next);
      }
    },
    [channel],
  );

  const clearCart = useCallback(() => {
    writeChannelSnapshot(channel, EMPTY_CART);
  }, [channel]);

  const buyNow = useCallback(
    (
      product: CheckoutProductInput,
      variant?: CheckoutVariant | null,
      quantity = 1,
    ): CartMutationResult | null => {
      const hasVariants =
        Array.isArray(product.options) && product.options.length > 0;
      if (hasVariants && !variant) {
        openQuickVariant(product, "buy_now");
        return null;
      }

      const safeQty = Math.max(
        1,
        Math.floor(
          typeof quantity === "number" && Number.isFinite(quantity)
            ? quantity
            : 1,
        ),
      );
      const input = buildCartItemFromProduct(product, variant, safeQty);
      const result = addItem(input);

      if (result.resultingQuantity <= 0) {
        return result;
      }

      closeQuickVariant();
      if (onNavigateToCheckout) {
        onNavigateToCheckout();
      } else {
        setIsCartOpen(true);
      }
      return result;
    },
    [addItem, closeQuickVariant, onNavigateToCheckout, openQuickVariant],
  );

  const themeTokens = useMemo(
    () =>
      buildCheckoutThemeTokens({
        primaryColor,
        accentColor,
        borderRadius,
      }),
    [primaryColor, accentColor, borderRadius],
  );

  const surfaceCopy = useMemo<StorefrontSurfaceCopy>(
    () =>
      surfaceCopyProp
        ? extractStorefrontSurfaceCopy({
            ...DEFAULT_STOREFRONT_SURFACE_COPY,
            ...surfaceCopyProp,
          })
        : DEFAULT_STOREFRONT_SURFACE_COPY,
    [surfaceCopyProp],
  );

  const itemCount = useMemo(() => calculateCartItemCount(items), [items]);
  const subtotalKobo = useMemo(() => calculateCartSubtotalKobo(items), [items]);
  const subtotal = useMemo(() => calculateCartSubtotal(items), [items]);

  const value = useMemo<StorefrontCheckoutContextValue>(
    () => ({
      storeId,
      storeSlug,
      items,
      itemCount,
      subtotal,
      subtotalKobo,
      isCartOpen,
      quickVariantProduct,
      quickVariantIntent,
      toasts,
      themeTokens,
      surfaceCopy,
      addItem,
      updateQty,
      removeItem,
      clearCart,
      openCart,
      closeCart,
      openQuickVariant,
      closeQuickVariant,
      buyNow,
      dismissToast,
    }),
    [
      storeId,
      storeSlug,
      items,
      itemCount,
      subtotal,
      subtotalKobo,
      isCartOpen,
      quickVariantProduct,
      quickVariantIntent,
      toasts,
      themeTokens,
      surfaceCopy,
      addItem,
      updateQty,
      removeItem,
      clearCart,
      openCart,
      closeCart,
      openQuickVariant,
      closeQuickVariant,
      buyNow,
      dismissToast,
    ],
  );

  return (
    <StorefrontCheckoutContext.Provider value={value}>
      {children}
    </StorefrontCheckoutContext.Provider>
  );
}

export function useStorefrontCheckout(): StorefrontCheckoutContextValue {
  const ctx = useContext(StorefrontCheckoutContext);
  if (!ctx) {
    throw new Error(
      "useStorefrontCheckout must be used within a StorefrontCheckoutProvider",
    );
  }
  return ctx;
}

export function useOptionalStorefrontCheckout(): StorefrontCheckoutContextValue | null {
  return useContext(StorefrontCheckoutContext) ?? null;
}
