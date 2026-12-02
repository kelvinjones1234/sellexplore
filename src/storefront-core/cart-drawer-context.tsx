"use client";

import React, { createContext, useContext, useState } from "react";
import CartModal from "./checkout/cart-modal";

interface CartDrawerContextType {
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
}

const CartDrawerContext = createContext<CartDrawerContextType | undefined>(
  undefined,
);

export function CartDrawerProvider({
  storeSlug,
  children,
}: {
  storeSlug: string;
  children: React.ReactNode;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [session, setSession] = useState(0);

  return (
    <CartDrawerContext.Provider
      value={{
        isOpen,
        openCart: () => {
          setSession((s) => s + 1);
          setIsOpen(true);
        },
        closeCart: () => setIsOpen(false),
      }}
    >
      {children}
      <CartModal
        key={session}
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        storeSlug={storeSlug}
      />
    </CartDrawerContext.Provider>
  );
}

export const useCartDrawer = () => {
  const context = useContext(CartDrawerContext);
  if (!context) {
    throw new Error("useCartDrawer must be used within a CartDrawerProvider");
  }
  return context;
};

export const useOptionalCartDrawer = (): CartDrawerContextType | null =>
  useContext(CartDrawerContext) ?? null;