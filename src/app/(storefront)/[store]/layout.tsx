// ./app/(storefront)/[store]/layout.tsx

import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  resolveBorderRadius,
  resolveNavbarHeight,
} from "@/src/storefront-core/layout-utils";
import Link from "next/link";
import { headers } from "next/headers";
import { getServerAuthSession } from "@/src/lib/auth";
import {
  buildGoogleFontsHref,
  DEFAULT_TEMPLATE_ID,
  getTemplateManifest,
  loadStorefrontTemplate,
} from "@/src/templates/registry";
import { getCachedStoreShell } from "@/src/lib/data-fetchers";
import { QuickViewProvider } from "@/src/storefront-core/quick-view-context";
import { CartDrawerProvider } from "@/src/storefront-core/cart-drawer-context";
import { isPreviewRequest, pickDraftOrLive, pickDraftOrLiveArray } from "@/src/lib/preview";
import { migrateNavigation, migrateGlobalTemplate } from "@/src/lib/schema-version";
import { getStoreCanonicalUrl } from "@/src/lib/site";
import { StorefrontRoutingProvider } from "@/src/context/storefront-routing-context";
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
  borderRadius?: string;
  navbarHeight?: string;
}

interface NavItem {
  label: string;
  href: string;
}

export async function generateMetadata({
  params,
}: StoreLayoutProps): Promise<Metadata> {
  const { store } = await params;
  const storeData = await getCachedStoreShell(store);
  if (!storeData) return {};

  const name = storeData.store_name || store;
  const description =
    storeData.description || `Shop ${name} on SellExplore.`;
  const canonical = getStoreCanonicalUrl(storeData.slug);

  return {
    title: name,
    description,
    alternates: {
      canonical,
    },
    robots: storeData.maintenanceMode
      ? { index: false, follow: false }
      : { index: true, follow: true },
    openGraph: {
      title: name,
      description,
      url: canonical,
      images: storeData.logo ? [{ url: storeData.logo }] : [],
    },
  };
}

export default async function PublicStoreLayout({
  children,
  params,
}: StoreLayoutProps) {
  const resolvedParams = await params;
  const storeData = await getCachedStoreShell(resolvedParams.store);

  if (!storeData) notFound();

  // Draft preview: ?preview=1 lets the owner (and only the owner) inspect the
  // unpublished draft — draft theme + navigation — instead of the live ones.
  // The query string is surfaced here via a header set by src/proxy.ts because
  // Next.js does not pass searchParams to layouts.
  const requestHeaders = await headers();
  const basePath =
    requestHeaders.get("x-storefront-base-path") ?? `/${resolvedParams.store}`;
  const isDraftPreview = await isPreviewRequest(
    storeData,
    requestHeaders.get("x-draft-preview") ?? undefined,
  );

  const config = (storeData.configuration ?? {}) as {
    draftGlobalTemplate?: unknown;
    draftNavigation?: unknown;
    globalTemplate?: unknown;
    navigation?: unknown;
    templateId?: string | null;
    draftTemplateId?: string | null;
    schemaVersion?: number;
  };

  const schemaVersion = config.schemaVersion;

  const globalTemplate = migrateGlobalTemplate(
    isDraftPreview
      ? pickDraftOrLive(config.draftGlobalTemplate, config.globalTemplate ?? {})
      : config.globalTemplate ?? {},
    schemaVersion,
  ) as GlobalTemplate;
  const activeTemplateId =
    (isDraftPreview
      ? config.draftTemplateId || config.templateId
      : config.templateId) || DEFAULT_TEMPLATE_ID;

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
    "--radius-storefront": resolveBorderRadius(globalTemplate.borderRadius),
    "--navbar-height": resolveNavbarHeight(globalTemplate.navbarHeight),
  } as React.CSSProperties;

  // Maintenance mode: visitors get a branded "offline" page; the store owner
  // (logged-in session matching the store's ownerId) can still preview the
  // storefront with a notice bar so they can verify changes before going live.
  let isOwnerPreview = false;
  if (storeData.maintenanceMode) {
    const session = await getServerAuthSession();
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

  const hasPreviewBanner = isOwnerPreview || isDraftPreview;

  const [Theme, manifest] = [
    await loadStorefrontTemplate(activeTemplateId),
    getTemplateManifest(activeTemplateId),
  ];

  const LayoutWrapper = Theme.layout;
  const fontsHref = buildGoogleFontsHref(manifest.googleFonts);

  return (
    <div
      style={{
        ...themeStyles,
        "--preview-banner-height": hasPreviewBanner ? "40px" : "0px",
      } as React.CSSProperties}
      className={`template-light flex flex-col w-full min-h-screen font-sans bg-[var(--color-bg-primary)] text-[var(--color-text-primary)] antialiased ${hasPreviewBanner ? "pt-[var(--preview-banner-height,0px)]" : ""}`}
    >
      {fontsHref && (
        <link rel="stylesheet" href={fontsHref} precedence="default" />
      )}
      {hasPreviewBanner && (
        <div
          role="status"
          className="fixed top-0 left-0 right-0 z-[60] h-10 px-3 sm:px-4 bg-[#0f0e0d]/95 backdrop-blur-md text-white border-b border-white/10 flex items-center justify-between sm:justify-center gap-3 text-xs font-medium tracking-[-0.014em]"
        >
          <div className="flex items-center gap-2 min-w-0 truncate">
            <span
              className="w-1.5 h-1.5 rounded-full animate-pulse shrink-0"
              style={{ backgroundColor: "var(--color-brand-primary)" }}
            />
            {isDraftPreview ? (
              <>
                <span className="truncate">Draft preview</span>
                <span className="hidden sm:inline text-white/65 font-normal truncate">
                  — viewing unpublished changes
                </span>
              </>
            ) : (
              <>
                <span className="truncate">Maintenance mode is on</span>
                <span className="hidden sm:inline text-white/65 font-normal truncate">
                  — visitors see an offline page
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isOwnerPreview && (
              <Link
                href="/dashboard/store-settings"
                className="inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white/90 text-[11px] font-medium active:scale-[0.96] transition-[background-color,transform] duration-150"
              >
                {isDraftPreview ? "Maintenance on · Manage" : "Manage"}
              </Link>
            )}
            {isDraftPreview && (
              <Link
                href={`/${resolvedParams.store}`}
                className="inline-flex items-center h-6 px-2.5 rounded-full text-white text-[11px] font-medium active:scale-[0.96] transition-[opacity,transform] duration-150 hover:opacity-90"
                style={{ backgroundColor: "var(--color-brand-primary)" }}
              >
                Exit preview
              </Link>
            )}
          </div>
        </div>
      )}
      <StorefrontRoutingProvider
        storeSlug={resolvedParams.store}
        basePath={basePath}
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
      </StorefrontRoutingProvider>
    </div>
  );
}