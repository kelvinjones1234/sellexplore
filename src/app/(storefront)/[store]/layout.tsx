// ./app/(storefront)/[store]/layout.tsx

import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { headers } from "next/headers";
import { getServerSession } from "next-auth";
import { authOptions } from "@/src/lib/auth";
import { PublicRegistry } from "@/src/templates/registry";
import { getCachedStoreData } from "@/src/lib/data-fetchers";
import { QuickViewProvider } from "@/src/templates/default-template/storefront/sections/QuickViewContext";
import { CartDrawerProvider } from "@/src/templates/default-template/storefront/sections/CartDrawerContext";
import { isPreviewRequest, pickDraftOrLive, pickDraftOrLiveArray } from "@/src/lib/preview";
import { migrateNavigation, migrateGlobalTemplate } from "@/src/lib/schema-version";
import MaintenancePage from "./maintenance";

interface StoreLayoutProps {
  children: React.ReactNode;
  params: Promise<{ store: string }>;
}

interface GlobalTemplate {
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

  // Draft preview: ?preview=1 lets the owner (and only the owner) inspect the
  // unpublished draft — draft theme + navigation — instead of the live ones.
  // The query string is surfaced here via a header set by src/proxy.ts because
  // Next.js does not pass searchParams to layouts.
  const requestHeaders = await headers();
  const isDraftPreview = await isPreviewRequest(
    storeData,
    requestHeaders.get("x-draft-preview") ?? undefined,
  );

  const config = (storeData.configuration ?? {}) as {
    draftGlobalTemplate?: unknown;
    draftNavigation?: unknown;
    globalTemplate?: unknown;
    navigation?: unknown;
    templateId?: string;
    schemaVersion?: number;
  };

  const schemaVersion = config.schemaVersion;

  const globalTemplate = migrateGlobalTemplate(
    isDraftPreview
      ? pickDraftOrLive(config.draftGlobalTemplate, config.globalTemplate ?? {})
      : config.globalTemplate ?? {},
    schemaVersion,
  ) as GlobalTemplate;
  const templateId = config?.templateId || "default-template";

  const storedNav = migrateNavigation(
    (isDraftPreview
      ? pickDraftOrLiveArray(
          config.draftNavigation as { label: string; href: string }[] | undefined,
          Array.isArray(config.navigation)
            ? (config.navigation as { label: string; href: string }[])
            : [],
        )
      : Array.isArray(config.navigation)
        ? (config.navigation as { label: string; href: string }[])
        : []) as NavItem[],
    schemaVersion,
  );
  const navItems =
    storedNav.length > 0
      ? storedNav
      : [
          { label: "Home", href: "/" },
          { label: "Categories", href: "/categories" },
          { label: "About", href: "/about" },
        ];

  const themeStyles = {
    "--color-bg-primary": globalTemplate.backgroundColor || "#ffffff",
    "--color-text-primary": globalTemplate.textColor || "#1f2937",
    "--color-brand-primary": globalTemplate.primaryColor || "#f97316",
    "--color-brand-secondary": globalTemplate.secondaryColor || "#3b82f6",
    "--font-heading": globalTemplate.headingFont || "'Playfair Display', serif",
    "--font-body": globalTemplate.bodyFont || "Inter, sans-serif",
  } as React.CSSProperties;

  // Maintenance mode: visitors get a branded "offline" page; the store owner
  // (logged-in session matching the store's ownerId) can still preview the
  // storefront with a notice bar so they can verify changes before going live.
  let isOwnerPreview = false;
  if (storeData.maintenanceMode) {
    const session = await getServerSession(authOptions);
    isOwnerPreview = !!session?.user?.id && session.user.id === storeData.ownerId;

    if (!isOwnerPreview) {
      return (
        <MaintenancePage
          storeName={storeData.store_name}
          logo={storeData.logo}
          contactEmail={storeData.contactEmail}
          phone={storeData.phone}
          themeStyles={themeStyles as Record<string, string>}
        />
      );
    }
  }

  const Theme =
    PublicRegistry[templateId as keyof typeof PublicRegistry] ||
    PublicRegistry["default-template"];

  const LayoutWrapper = Theme.StorefrontLayout;

  return (
    <div
      style={themeStyles}
      className="template-light flex flex-col w-full min-h-screen font-sans bg-[var(--color-bg-primary)] text-[var(--color-text-primary)] antialiased"
    >
      {isOwnerPreview && (
        <Link
          href="/dashboard/store-settings"
          className="flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium bg-[var(--color-brand-primary)]/10 text-[var(--color-brand-primary)] border-b border-[var(--color-brand-primary)]/20 hover:bg-[var(--color-brand-primary)]/15 transition-colors"
        >
          <span
            className="w-1.5 h-1.5 rounded-full animate-pulse"
            style={{ backgroundColor: "var(--color-brand-primary)" }}
          />
          Maintenance mode is on — this is a preview. Visitors see an offline
          page. Click to manage.
        </Link>
      )}

      {isDraftPreview && (
        <Link
          href={`/${resolvedParams.store}`}
          className="flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium bg-[var(--color-brand-primary)]/10 text-[var(--color-brand-primary)] border-b border-[var(--color-brand-primary)]/20 hover:bg-[var(--color-brand-primary)]/15 transition-colors"
        >
          <span
            className="w-1.5 h-1.5 rounded-full animate-pulse"
            style={{ backgroundColor: "var(--color-brand-primary)" }}
          />
          Draft preview — you are viewing unpublished changes. Click to exit
          preview.
        </Link>
      )}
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