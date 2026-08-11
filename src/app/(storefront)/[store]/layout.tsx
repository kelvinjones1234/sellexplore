// ./app/(storefront)/[store]/layout.tsx

import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicRegistry } from "@/src/themes/registry";
import { getCachedStoreData } from "@/src/lib/data-fetchers";
import { QuickViewProvider } from "@/src/themes/default-template/public/QuickViewContext";
import { CartDrawerProvider } from "@/src/themes/default-template/public/CartDrawerContext";

interface StoreLayoutProps {
  children: React.ReactNode;
  params: Promise<{ store: string }>;
}

interface GlobalTheme {
  backgroundColor?: string;
  textColor?: string;
  primaryColor?: string;
  secondaryColor?: string;
  headingFont?: string;
  bodyFont?: string;
}

interface NavItem {
  label: string;
  href: string;
}

type StoredNavigation = { navigation?: NavItem[] };

export async function generateMetadata({
  params,
}: StoreLayoutProps): Promise<Metadata> {
  const { store } = await params;
  const storeData = await getCachedStoreData(store);
  if (!storeData) return {};

  const name = storeData.store_name || store;
  const description =
    storeData.description || `Shop ${name} on SellExplore.`;

  return {
    title: name,
    description,
    openGraph: {
      title: name,
      description,
      images: storeData.logo ? [{ url: storeData.logo }] : [],
    },
  };
}

export default async function PublicStoreLayout({
  children,
  params,
}: StoreLayoutProps) {
  const resolvedParams = await params;
  const storeData = await getCachedStoreData(resolvedParams.store);

  if (!storeData) notFound();

  const globalTheme = (storeData.configuration?.globalTheme ?? {}) as GlobalTheme;
  const templateId = storeData.configuration?.templateId || "default-template";

  const navItems =
    (storeData.configuration as unknown as StoredNavigation)?.navigation || [
      { label: "Home", href: "/" },
      { label: "Store", href: "/store" },
      { label: "About", href: "/about" },
      { label: "Contact", href: "/contact" },
    ];

  const themeStyles = {
    "--color-bg-primary": globalTheme.backgroundColor || "#ffffff",
    "--color-text-primary": globalTheme.textColor || "#1f2937",
    "--color-brand-primary": globalTheme.primaryColor || "#ea580c",
    "--color-brand-secondary": globalTheme.secondaryColor || "#3b82f6",
    "--font-heading": globalTheme.headingFont || "'Playfair Display', serif",
    "--font-body": globalTheme.bodyFont || "Inter, sans-serif",
  } as React.CSSProperties;

  const Theme =
    PublicRegistry[templateId as keyof typeof PublicRegistry] ||
    PublicRegistry["default-template"];

  const LayoutWrapper = Theme.StorefrontLayout;

  return (
    <div
      style={themeStyles}
      className="flex flex-col w-full min-h-screen font-sans bg-[var(--color-bg-primary)] text-[var(--color-text-primary)] antialiased"
    >
      <QuickViewProvider>
        <CartDrawerProvider storeSlug={resolvedParams.store}>
          <LayoutWrapper
            storeName={storeData.store_name || "My Store"}
            logoUrl={storeData.logo || undefined}
            navItems={navItems}
          >
            {children}
          </LayoutWrapper>
        </CartDrawerProvider>
      </QuickViewProvider>
    </div>
  );
}