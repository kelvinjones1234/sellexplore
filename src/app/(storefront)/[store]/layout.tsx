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
  deriveGoogleFontsFromBrand,
  getTemplateManifest,
  isOS2Manifest,
  loadStorefrontTemplate,
} from "@/src/templates/registry";
import {
  getCachedStoreShellBySlug,
  isLiveDraftDesign,
  resolveStorefrontDesign,
} from "@/src/lib/data-fetchers";
import { QuickViewProvider } from "@/src/storefront-core/quick-view-context";
import { CartDrawerProvider } from "@/src/storefront-core/cart-drawer-context";
import {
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

  const [designResult, isOwnerPreview] = await Promise.all([
    resolveStorefrontDesign(storeShell.id, {
      previewParam: requestHeaders.get("x-draft-preview") ?? undefined,
      previewThemeIdParam: requestHeaders.get("x-preview-theme-id"),
    }),
    storeShell.maintenanceMode ? isStoreOwner(storeShell.id) : Promise.resolve(false),
  ]);

  const { design, isDraftPreview, previewThemeId } = designResult;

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

  const manifest = getTemplateManifest(activeTemplateId);
  const resolvedBg =
    globalTemplate.backgroundColor || manifest.brandDefaults.backgroundColor;
  const resolvedText =
    globalTemplate.textColor || manifest.brandDefaults.textColor;
  const resolvedPrimary =
    globalTemplate.primaryColor || manifest.brandDefaults.primaryColor;
  const resolvedSecondary =
    globalTemplate.secondaryColor || manifest.brandDefaults.secondaryColor;
  const resolvedHeadingFont =
    globalTemplate.headingFont || manifest.brandDefaults.headingFont;
  const resolvedBodyFont =
    globalTemplate.bodyFont || manifest.brandDefaults.bodyFont;
  const resolvedRadius = resolveBorderRadius(
    globalTemplate.borderRadius || manifest.brandDefaults.borderRadius,
  );
  const resolvedNavHeight = resolveNavbarHeight(
    globalTemplate.navbarHeight || manifest.brandDefaults.navbarHeight,
  );

  const themeStyles = {
    "--brand-bg": resolvedBg,
    "--brand-text": resolvedText,
    "--brand-primary": resolvedPrimary,
    "--brand-secondary": resolvedSecondary,
    "--brand-radius": resolvedRadius,
    "--color-bg-primary": resolvedBg,
    "--color-text-primary": resolvedText,
    "--color-brand-primary": resolvedPrimary,
    "--color-brand-secondary": resolvedSecondary,
    "--font-heading": resolvedHeadingFont,
    "--font-body": resolvedBodyFont,
    "--radius-storefront": resolvedRadius,
    "--navbar-height": resolvedNavHeight,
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
  const previewQuery = previewThemeId
    ? `previewThemeId=${encodeURIComponent(previewThemeId)}`
    : isDraftPreview
      ? "preview=1"
      : null;
  const isV2 = isOS2Manifest(manifest);

  const Theme = isV2 ? null : await loadStorefrontTemplate(activeTemplateId);
  const LayoutWrapper = Theme?.layout;
  const fontsHref = buildGoogleFontsHref(
    deriveGoogleFontsFromBrand(globalTemplate, manifest.googleFonts),
  );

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
                <span className="truncate">
                  {previewThemeId ? "Theme preview" : "Draft preview"}
                </span>
                <span className="hidden sm:inline text-white/65 font-normal truncate">
                  {previewThemeId
                    ? "— viewing unpublished theme from your library"
                    : "— viewing unpublished changes"}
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
                href={basePath || "/"}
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
        previewQuery={previewQuery}
      >
        <QuickViewProvider>
          <CartDrawerProvider storeSlug={resolvedParams.store}>
            {LayoutWrapper ? (
              <LayoutWrapper
                storeName={storeShell.store_name || "My Store"}
                logoUrl={storeShell.logo || undefined}
                navItems={navItems}
              >
                {children}
              </LayoutWrapper>
            ) : (
              children
            )}
          </CartDrawerProvider>
        </QuickViewProvider>
      </StorefrontRoutingProvider>
    </div>
  );
}
