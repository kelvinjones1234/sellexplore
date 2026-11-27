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
import {
  buildGoogleFontsHref,
  DEFAULT_TEMPLATE_ID,
  getTemplateManifest,
  loadStorefrontTemplate,
} from "@/src/templates/registry";
import {
  getCachedStoreDesign,
  getCachedStoreShellBySlug,
  getLiveDraftStoreDesign,
  isLiveDraftDesign,
} from "@/src/lib/data-fetchers";
import { QuickViewProvider } from "@/src/storefront-core/quick-view-context";
import { CartDrawerProvider } from "@/src/storefront-core/cart-drawer-context";
import {
  isPreviewRequest,
  isStoreOwner,
  pickDraftOrLive,
  pickDraftOrLiveArray,
} from "@/src/lib/preview";
import { migrateNavigation, migrateGlobalTemplate } from "@/src/lib/schema-version";
import { getStoreCanonicalUrl } from "@/src/lib/site";
import { StorefrontRoutingProvider } from "@/src/context/storefront-routing-context";
import MaintenancePage from "./maintenance";
import StoreSuspendedPage from "./suspended";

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
  const storeShell = await getCachedStoreShellBySlug(store);
  if (!storeShell) return {};

  if (storeShell.suspendedAt) {
    return {
      title: "Store Unavailable",
      description: "This store is currently unavailable on SellExplore.",
      robots: { index: false, follow: false },
    };
  }

  const name = storeShell.store_name || store;
  const description =
    storeShell.description || `Shop ${name} on SellExplore.`;
  const canonical = getStoreCanonicalUrl(storeShell.slug);

  return {
    title: name,
    description,
    alternates: {
      canonical,
    },
    robots: storeShell.maintenanceMode
      ? { index: false, follow: false }
      : { index: true, follow: true },
    openGraph: {
      title: name,
      description,
      url: canonical,
      images: storeShell.logo ? [{ url: storeShell.logo }] : [],
    },
  };
}

export default async function PublicStoreLayout({
  children,
  params,
}: StoreLayoutProps) {
  const resolvedParams = await params;
  const storeShell = await getCachedStoreShellBySlug(resolvedParams.store);

  if (!storeShell) notFound();

  if (storeShell.suspendedAt) {
    return <StoreSuspendedPage storeName={storeShell.store_name} />;
  }

  const requestHeaders = await headers();
  const basePath =
    requestHeaders.get("x-storefront-base-path") ?? `/${resolvedParams.store}`;

  const [isDraftPreview, isOwnerPreview] = await Promise.all([
    isPreviewRequest(storeShell.id, requestHeaders.get("x-draft-preview") ?? undefined),
    storeShell.maintenanceMode ? isStoreOwner(storeShell.id) : Promise.resolve(false),
  ]);

  const design = isDraftPreview
    ? await getLiveDraftStoreDesign(storeShell.id)
    : await getCachedStoreDesign(storeShell.id);

  const schemaVersion = design.schemaVersion;
  const draftDesign =
    isDraftPreview && isLiveDraftDesign(design) ? design : null;

  const globalTemplate = migrateGlobalTemplate(
    draftDesign
      ? pickDraftOrLive(draftDesign.draftGlobalTemplate, draftDesign.globalTemplate ?? {})
      : (design.globalTemplate ?? {}),
    schemaVersion,
  ) as GlobalTemplate;

  const activeTemplateId =
    (draftDesign
      ? draftDesign.draftTemplateId || draftDesign.templateId
      : design.templateId) || DEFAULT_TEMPLATE_ID;

  const storedNav = migrateNavigation(
    (draftDesign
      ? pickDraftOrLiveArray(
          draftDesign.draftNavigation as { label: string; href: string }[] | undefined,
          Array.isArray(draftDesign.navigation)
            ? (draftDesign.navigation as { label: string; href: string }[])
            : [],
        )
      : Array.isArray(design.navigation)
        ? (design.navigation as { label: string; href: string }[])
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

  if (storeShell.maintenanceMode && !isOwnerPreview) {
    return (
      <MaintenancePage
        storeName={storeShell.store_name}
        logo={storeShell.logo}
        contactEmail={storeShell.contactEmail}
        phone={storeShell.phone}
        themeStyles={themeStyles as Record<string, string>}
      />
    );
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
              storeName={storeShell.store_name || "My Store"}
              logoUrl={storeShell.logo || undefined}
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
