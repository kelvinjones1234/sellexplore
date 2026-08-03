// ./app/(storefront)/[store]/layout.tsx

import React from "react";
import { notFound } from "next/navigation";
import { PublicRegistry } from "@/src/themes/registry";
import { getCachedStoreData } from "@/src/lib/data-fetchers";
import { QuickViewProvider } from "@/src/themes/default-template/public/QuickViewContext";
import { CartDrawerProvider } from "@/src/themes/default-template/public/CartDrawerContext";

export default async function PublicStoreLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ store: string }>;
}) {
  const resolvedParams = await params;
  const storeData = await getCachedStoreData(resolvedParams.store);

  if (!storeData) notFound();

  const globalTheme = (storeData.configuration?.globalTheme as any) || {};
  const templateId = storeData.configuration?.templateId || "default-template";

  const navItems = (storeData.configuration as any)?.navigation || [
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
            storeName={
              (storeData as any)?.name ||
              (storeData as any)?.storeName ||
              "My Store"
            }
            logoUrl={(storeData.configuration as any)?.logoUrl}
            navItems={navItems}
          >
            {children}
          </LayoutWrapper>
        </CartDrawerProvider>
      </QuickViewProvider>
    </div>
  );
}