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
} from "@/src/templates/registry";
import {
  getCachedStoreShellBySlug,
  isLiveDraftDesign,
  resolveStorefrontDesign,
} from "@/src/lib/data-fetchers";
import { buildCheckoutThemeTokens } from "@/src/lib/checkout/theme-tokens";
import { StorefrontCheckoutShell } from "@/src/components/checkout/StorefrontCheckoutShell";
import { isStoreOwner, pickDraftOrLive } from "@/src/lib/preview";
import {
  getServerAuthSession,
  hasSessionCookie,
  isAdminRole,
} from "@/src/lib/auth";
import { getPlatformSettings } from "@/src/lib/platform-settings";
import { migrateGlobalTemplate } from "@/src/lib/schema-version";
import { NOINDEX_ROBOTS, SITE_NAME } from "@/src/lib/seo/config";
import {
  buildFallbackOgImage,
  buildStoreMetaDescription,
} from "@/src/lib/seo/metadata";
import { StorefrontRoutingProvider } from "@/src/context/storefront-routing-context";
import { StorefrontTracker } from "@/src/storefront-core/analytics/storefront-tracker";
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

export async function generateMetadata({
  params,
}: StoreLayoutProps): Promise<Metadata> {
  const { store } = await params;
  const storeShell = await getCachedStoreShellBySlug(store);
  if (!storeShell) return {};

  if (storeShell.suspendedAt) {
    return {
      title: "Store Unavailable",
      description: `This store is currently unavailable on ${SITE_NAME}.`,
      robots: NOINDEX_ROBOTS,
    };
  }

  const name = storeShell.store_name || store;
  const description = buildStoreMetaDescription({
    name,
    description: storeShell.description,
    about: storeShell.about,
    location: storeShell.location,
  });
  const ogImageUrl = storeShell.coverImage || storeShell.logo;
  const ogImages = ogImageUrl
    ? [{ url: ogImageUrl, alt: name }]
    : [buildFallbackOgImage(name)];

  return {
    title: name,
    description,
    ...(storeShell.maintenanceMode ? { robots: NOINDEX_ROBOTS } : {}),
    openGraph: {
      title: name,
      description,
      siteName: name,
      images: ogImages,
    },
    twitter: {
      card: "summary_large_image",
      title: name,
      description,
      images: ogImages.map((img) => img.url),
    },
  };
}

export default async function PublicStoreLayout({
  children,
  params,
}: StoreLayoutProps) {
  const resolvedParams = await params;
  const [storeShell, platformSettings] = await Promise.all([
    getCachedStoreShellBySlug(resolvedParams.store),
    getPlatformSettings(),
  ]);

  if (platformSettings.maintenanceMode) {
    const hasCookie = await hasSessionCookie();
    const session = hasCookie ? await getServerAuthSession() : null;
    if (!isAdminRole(session?.user?.role)) {
      return (
        <MaintenancePage
          storeName={platformSettings.platformName}
          logo={null}
          contactEmail={platformSettings.supportEmail}
          phone={platformSettings.supportWhatsapp}
          message={platformSettings.maintenanceMessage}
          themeStyles={{
            "--color-bg-primary": "#ffffff",
            "--color-text-primary": "#1f2937",
            "--color-text-secondary": "#4b5563",
            "--color-text-muted": "#9ca3af",
            "--color-brand-primary": "#BC5633",
          }}
        />
      );
    }
  }

  if (!storeShell) notFound();

  if (storeShell.suspendedAt) {
    return <StoreSuspendedPage storeName={storeShell.store_name} />;
  }

  const requestHeaders = await headers();
  const basePath =
    requestHeaders.get("x-storefront-base-path") ?? `/${resolvedParams.store}`;

  const [designResult, isOwner] = await Promise.all([
    resolveStorefrontDesign(storeShell.id, {
      previewParam: requestHeaders.get("x-draft-preview") ?? undefined,
      previewThemeIdParam: requestHeaders.get("x-preview-theme-id"),
    }),
    hasSessionCookie().then((has) =>
      has ? isStoreOwner(storeShell.id) : false,
    ),
  ]);
  const isOwnerPreview = storeShell.maintenanceMode && isOwner;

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
  const resolvedBorderRadiusKey =
    globalTemplate.borderRadius || manifest.brandDefaults.borderRadius || "soft";
  const resolvedRadius = resolveBorderRadius(resolvedBorderRadiusKey);
  const resolvedNavHeight = resolveNavbarHeight(
    globalTemplate.navbarHeight || manifest.brandDefaults.navbarHeight,
  );
  const checkoutThemeTokens = buildCheckoutThemeTokens({
    primaryColor: resolvedPrimary,
    accentColor: resolvedSecondary,
    borderRadius: resolvedBorderRadiusKey,
  });

  const themeStyles = {
    "--brand-bg": resolvedBg,
    "--brand-text": resolvedText,
    "--brand-primary": resolvedPrimary,
    "--brand-secondary": resolvedSecondary,
    "--brand-on-primary": checkoutThemeTokens["--co-brand-fg"],
    "--brand-radius": resolvedRadius,
    "--color-bg-primary": resolvedBg,
    "--color-text-primary": resolvedText,
    "--color-brand-primary": resolvedPrimary,
    "--color-brand-secondary": resolvedSecondary,
    "--color-on-brand": checkoutThemeTokens["--co-brand-fg"],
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
  const fontsHref = buildGoogleFontsHref(
    deriveGoogleFontsFromBrand(globalTemplate, manifest.googleFonts),
  );

  return (
    <div
      style={{
        ...themeStyles,
        "--preview-banner-height": hasPreviewBanner ? "40px" : "0px",
      } as React.CSSProperties}
      className={`template-light flex flex-col w-full min-h-screen overflow-x-clip font-sans bg-[var(--color-bg-primary)] text-[var(--color-text-primary)] antialiased ${hasPreviewBanner ? "pt-[var(--preview-banner-height,0px)]" : ""}`}
    >
      {fontsHref && (
        <link rel="stylesheet" href={fontsHref} precedence="default" />
      )}
      {hasPreviewBanner && (
        <div
          role="status"
          className="fixed top-0 left-0 right-0 z-[60] h-10 px-3 sm:px-4 bg-[#0f0e0d] text-white border-b border-[#262422] flex items-center justify-between sm:justify-center gap-3 text-xs font-medium tracking-[-0.014em]"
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
                className="inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full bg-[#262422] hover:bg-[#332f2d] text-[#f5f5f4] text-[11px] font-medium active:scale-[0.96] transition-[background-color,transform] duration-150"
              >
                {isDraftPreview ? "Maintenance on · Manage" : "Manage"}
              </Link>
            )}
            {isDraftPreview && (
              <Link
                href={basePath || "/"}
                className="inline-flex items-center h-6 px-2.5 rounded-full text-[11px] font-medium active:scale-[0.96] transition-[opacity,transform] duration-150 hover:opacity-90"
                style={{
                  backgroundColor: "var(--co-brand, var(--color-brand-primary))",
                  color: "var(--co-brand-fg, #ffffff)",
                }}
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
        <StorefrontTracker
          storeSlug={storeShell.slug}
          isPreview={hasPreviewBanner}
          isOwner={isOwner}
          pixels={storeShell.pixels}
        />
        <StorefrontCheckoutShell
          store={{
            id: storeShell.id,
            slug: storeShell.slug,
            name: storeShell.store_name,
            logo: storeShell.logo,
            primaryColor: resolvedPrimary,
            accentColor: resolvedSecondary,
            borderRadius: resolvedBorderRadiusKey,
          }}
          themeTokens={checkoutThemeTokens}
          className="flex flex-col flex-1 w-full min-w-0"
        >
          {children}
        </StorefrontCheckoutShell>
      </StorefrontRoutingProvider>
    </div>
  );
}
