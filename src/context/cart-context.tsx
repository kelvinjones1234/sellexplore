"use client";

import {
  createContext,
  useContext,
  useSyncExternalStore,
  ReactNode,
} from "react";
import { trackStoreEvent } from "@/src/storefront-core/analytics/track";

export interface CartItem {
  cartItemId: string;
  id: string;
  name: string;
  price: number;
  discount_price: number | null;
  quantity: number;
  selectedOption: string;
  image: string;
}

interface CartContextType {
  cart: CartItem[];
  addToCart: (
    item: Omit<CartItem, "cartItemId" | "quantity"> & { quantity?: number }
  ) => void;
  removeFromCart: (cartItemId: string) => void;
  updateQuantity: (cartItemId: string, quantity: number) => void;
  clearCart: () => void;
  setCartItems: (updater: (items: CartItem[]) => CartItem[]) => void;
  getCartTotal: () => number;
  getCartItemCount: () => number;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

// Each storefront gets its own cart so items from store A never bleed into
// the checkout of store B. Derived from the first path segment (the slug).
function getStorageKey(): string {
  if (typeof window === "undefined") return "shoppingCart";
  const storeSegment = window.location.pathname.split("/")[1] || "";
  return storeSegment ? `shoppingCart:${storeSegment}` : "shoppingCart";
}

const EMPTY_CART: CartItem[] = [];

function loadInitialCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(getStorageKey());
    return raw ? (JSON.parse(raw) as CartItem[]) : [];
  } catch {
    return [];
  }
}

const cartStore = {
  cart: [] as CartItem[],
  initialized: false,
  listeners: new Set<() => void>(),
  getSnapshot(): CartItem[] {
    if (typeof window === "undefined") return EMPTY_CART;
    if (!cartStore.initialized) {
      cartStore.initialized = true;
      cartStore.cart = loadInitialCart();
    }
    return cartStore.cart;
  },
  getServerSnapshot(): CartItem[] {
    return EMPTY_CART;
  },
  subscribe(callback: () => void) {
    cartStore.listeners.add(callback);
    return () => {
      cartStore.listeners.delete(callback);
    };
  },
  set(next: CartItem[]) {
    cartStore.cart = next;
    try {
      localStorage.setItem(getStorageKey(), JSON.stringify(next));
    } catch {
      // storage unavailable (e.g. private mode)
    }
    cartStore.listeners.forEach((listener) => listener());
  },
};

export const CartProvider = ({ children }: { children: ReactNode }) => {
  const cart = useSyncExternalStore(
    cartStore.subscribe,
    cartStore.getSnapshot,
    cartStore.getServerSnapshot,
  );

  const addToCart = (
    product: Omit<CartItem, "cartItemId" | "quantity"> & { quantity?: number }
  ) => {
    const prev = cartStore.getSnapshot();
    const cartItemId = `${product.id}-${product.selectedOption}`;
    const addQuantity = product.quantity || 1;
    const unitPrice =
      product.discount_price !== null && product.discount_price < product.price
        ? Number(product.discount_price)
        : Number(product.price);
    // No-op outside a live storefront (editor, previews, dashboard).
    trackStoreEvent("ADD_TO_CART", {
      productId: product.id,
      metadata: { quantity: addQuantity },
      pixel: {
        contentId: product.id,
        contentName: product.name,
        value: Number.isFinite(unitPrice) ? unitPrice * addQuantity : undefined,
        quantity: addQuantity,
        currency: "NGN",
      },
    });

    const existingItem = prev.find((item) => item.cartItemId === cartItemId);

    if (existingItem) {
      cartStore.set(
        prev.map((item) =>
          item.cartItemId === cartItemId
            ? { ...item, quantity: item.quantity + addQuantity }
            : item
        )
      );
      return;
    }

    const newItem: CartItem = {
      ...product,
      cartItemId,
      quantity: addQuantity,
    };
    cartStore.set([...prev, newItem]);
  };

  const removeFromCart = (cartItemId: string) => {
    cartStore.set(
      cartStore.getSnapshot().filter((item) => item.cartItemId !== cartItemId)
    );
  };

  const updateQuantity = (cartItemId: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(cartItemId);
    } else {
      cartStore.set(
        cartStore.getSnapshot().map((item) =>
          item.cartItemId === cartItemId ? { ...item, quantity } : item
        )
      );
    }
  };

  const clearCart = () => {
    cartStore.set([]);
  };

  // Functional update used to reconcile cart items against fresh catalog
  // pricing/stock without rewriting the whole context API.
  const setCartItems = (
    updater: (items: CartItem[]) => CartItem[],
  ) => {
    cartStore.set(updater(cartStore.getSnapshot()));
  };

  const getCartTotal = () => {
    return cart.reduce((total, item) => {
      const price = item.discount_price ?? item.price;
      return total + price * item.quantity;
    }, 0);
  };

  const getCartItemCount = () => {
    return new Set(cart.map((item) => item.id)).size;
  };

  return (
    <CartContext.Provider
      value={{
        cart,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        setCartItems,
        getCartTotal,
        getCartItemCount,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return context;
};

export const useOptionalCart = (): CartContextType | null =>
  useContext(CartContext) ?? null;