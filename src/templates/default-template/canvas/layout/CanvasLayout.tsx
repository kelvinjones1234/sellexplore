"use client";
import React from "react";
import PublicNavbar from "../../storefront/layout/PublicNavbar";
import { useBuilderStore } from "@/src/builder/store/useBuilderStore";
import { CartDrawerProvider } from "../../storefront/sections/CartDrawerContext";
import { QuickViewProvider } from "../../storefront/sections/QuickViewContext";

// The builder canvas renders the SAME storefront navbar as production (one
// source of truth). Store data comes from the builder store instead of the
// storefront server layout, and the storefront's context stack is recreated so
// the navbar (cart button/drawer) renders exactly as it will in production.
export default function CanvasLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const storeName = useBuilderStore((state) => state.storeInfo.storeName);
  const logoUrl = useBuilderStore((state) => state.storeInfo.logo);
  const navigation = useBuilderStore((state) => state.navigation);

  return (
    <QuickViewProvider>
      <CartDrawerProvider storeSlug="preview">
        <div className="flex-1 flex flex-col w-full relative">
          <PublicNavbar
            storeName={storeName || "My Store"}
            logoUrl={logoUrl || undefined}
            navItems={navigation}
          />
          {children}
        </div>
      </CartDrawerProvider>
    </QuickViewProvider>
  );
}