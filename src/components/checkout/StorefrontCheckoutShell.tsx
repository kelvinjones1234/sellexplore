"use client";

import React, { useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  buildCheckoutThemeTokens,
  type CheckoutThemeTokens,
} from "@/src/lib/checkout/theme-tokens";
import type { StorefrontSurfaceCopy } from "@/src/templates/storefront-surface-settings";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import { StorefrontCheckoutProvider } from "@/src/components/checkout/StorefrontCheckoutProvider";
import { QuickVariantModal } from "@/src/components/checkout/QuickVariantModal";
import { UnifiedCartDrawer } from "@/src/components/checkout/UnifiedCartDrawer";
import { CheckoutToast } from "@/src/components/checkout/CheckoutToast";

export interface StorefrontCheckoutShellStore {
  id: string;
  slug: string;
  name?: string | null;
  logo?: string | null;
  primaryColor?: string | null;
  accentColor?: string | null;
  borderRadius?: string | null;
}

export interface StorefrontCheckoutShellProps {
  store: StorefrontCheckoutShellStore;
  themeTokens?: CheckoutThemeTokens;
  surfaceCopy?: Partial<StorefrontSurfaceCopy>;
  onNavigateToCheckout?: () => void;
  className?: string;
  children: React.ReactNode;
}

export function StorefrontCheckoutShell({
  store,
  themeTokens,
  surfaceCopy,
  onNavigateToCheckout,
  className,
  children,
}: StorefrontCheckoutShellProps) {
  const router = useRouter();
  const resolveHref = useStorefrontHref(store.slug);
  const checkoutHref = resolveHref("/checkout");

  const resolvedTokens = useMemo<CheckoutThemeTokens>(() => {
    if (themeTokens) return themeTokens;
    return buildCheckoutThemeTokens({
      primaryColor: store.primaryColor,
      accentColor: store.accentColor,
      borderRadius: store.borderRadius,
    });
  }, [
    themeTokens,
    store.primaryColor,
    store.accentColor,
    store.borderRadius,
  ]);

  const handleNavigateToCheckout = useCallback(() => {
    if (onNavigateToCheckout) {
      onNavigateToCheckout();
      return;
    }
    router.push(checkoutHref);
  }, [checkoutHref, onNavigateToCheckout, router]);

  return (
    <StorefrontCheckoutProvider
      storeId={store.id}
      storeSlug={store.slug}
      primaryColor={store.primaryColor ?? resolvedTokens["--co-brand"]}
      accentColor={store.accentColor ?? resolvedTokens["--co-accent"]}
      borderRadius={store.borderRadius ?? resolvedTokens["--co-radius"]}
      surfaceCopy={surfaceCopy}
      onNavigateToCheckout={handleNavigateToCheckout}
    >
      <div
        data-storefront-checkout-shell="true"
        style={resolvedTokens as React.CSSProperties}
        className={className}
      >
        {children}
        <QuickVariantModal onBuyNowNavigate={handleNavigateToCheckout} />
        <UnifiedCartDrawer checkoutHref={checkoutHref} />
        <CheckoutToast />
      </div>
    </StorefrontCheckoutProvider>
  );
}
