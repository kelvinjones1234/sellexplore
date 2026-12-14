import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getCachedStoreCategories,
  getCachedStoreProducts,
  getCachedStoreShellBySlug,
  getLiveDraftStoreProducts,
  isLiveDraftDesign,
  resolveStorefrontDesign,
  serializePublicStore,
} from "@/src/lib/data-fetchers";
import { isPreviewRequest, resolvePreviewThemeId } from "@/src/lib/preview";
import { JsonLd } from "@/src/components/seo/JsonLd";
import {
  canonicalUrl,
  INDEX_ROBOTS,
  NOINDEX_ROBOTS,
  SITE_NAME,
  storeCanonicalUrl,
} from "@/src/lib/seo/config";
import { buildBreadcrumbJsonLd } from "@/src/lib/seo/jsonld";
import {
  buildFallbackOgImage,
  fitMetaDescription,
} from "@/src/lib/seo/metadata";
import { buildCatalogFromStore } from "@/src/storefront-core/catalog";
import {
  DEFAULT_TEMPLATE_ID,
  getTemplateManifest,
  isOS2Manifest,
  loadOS2ThemeBundle,
} from "@/src/templates/registry";
import { PAGE_REGISTRY } from "@/src/builder/page-registry";
import { extractOS2ThemeProps } from "@/src/lib/storefront-os2-helper";
import { OS2ThemeRenderer } from "@/src/storefront-core/os2/theme-renderer";
import type { StandardPageKey } from "@/src/templates/template.types";

interface StorePageProps {
  params: Promise<{
    store: string;
    path: string[];
  }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({
  params,
  searchParams,
}: StorePageProps): Promise<Metadata> {
  const [{ store, path }, resolvedSearchParams] = await Promise.all([
    params,
    searchParams,
  ]);
  const route = "/" + path.join("/");
  const pageInfo = PAGE_REGISTRY.find((page) => page.path === route);
  if (!pageInfo) {
    return { robots: NOINDEX_ROBOTS };
  }

  const storeShell = await getCachedStoreShellBySlug(store);
  if (!storeShell || storeShell.suspendedAt) {
    return {
      title: storeShell?.suspendedAt ? "Store Unavailable" : undefined,
      robots: NOINDEX_ROBOTS,
    };
  }

  const [legacyPreview, verifiedPreviewThemeId] = await Promise.all([
    isPreviewRequest(storeShell.id, resolvedSearchParams?.preview),
    resolvePreviewThemeId(storeShell.id, resolvedSearchParams?.previewThemeId),
  ]);
  const isDraftPreview = legacyPreview || Boolean(verifiedPreviewThemeId);

  const storeBase = storeCanonicalUrl(storeShell.slug);
  const canonical = canonicalUrl(route, storeBase);
  const title = `${pageInfo.name} | ${storeShell.store_name}`;
  const description = fitMetaDescription(
    storeShell.description,
    `Explore ${pageInfo.name} at ${storeShell.store_name} on ${SITE_NAME}.`,
    `${pageInfo.name} at ${storeShell.store_name} on ${SITE_NAME}. Shop verified products with direct NGN online payments, WhatsApp ordering, and delivery.`,
  );
  const ogImageUrl = storeShell.coverImage || storeShell.logo;
  const ogImages = ogImageUrl
    ? [{ url: ogImageUrl, alt: title }]
    : [buildFallbackOgImage(title)];

  return {
    title: { absolute: title },
    description,
    alternates: { canonical },
    robots:
      isDraftPreview || storeShell.maintenanceMode
        ? NOINDEX_ROBOTS
        : INDEX_ROBOTS,
    openGraph: {
      type: "website",
      title,
      description,
      url: canonical,
      siteName: storeShell.store_name,
      images: ogImages,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ogImages.map((img) => img.url),
    },
  };
}

export default async function StorePage({
  params,
  searchParams,
}: StorePageProps) {
  const { store, path } = await params;
  const route = "/" + path.join("/");

  const pageInfo = PAGE_REGISTRY.find((page) => page.path === route);
  if (!pageInfo) notFound();

  const storeShell = await getCachedStoreShellBySlug(store);
  if (!storeShell) notFound();
  if (storeShell.suspendedAt) return null;

  const resolvedSearchParams = await searchParams;
  const { design, isDraftPreview } = await resolveStorefrontDesign(
    storeShell.id,
    {
      previewParam: resolvedSearchParams?.preview,
      previewThemeIdParam: resolvedSearchParams?.previewThemeId,
    },
  );

  const needsCatalog = pageInfo.id !== "about";
  const [products, categories] = await Promise.all([
    needsCatalog
      ? isDraftPreview
        ? getLiveDraftStoreProducts(storeShell.id)
        : getCachedStoreProducts(storeShell.id)
      : Promise.resolve(undefined),
    needsCatalog
      ? getCachedStoreCategories(storeShell.id)
      : Promise.resolve(undefined),
  ]);

  const draftDesign =
    isDraftPreview && isLiveDraftDesign(design) ? design : null;
  const activeTemplateId =
    (draftDesign
      ? draftDesign.draftTemplateId || draftDesign.templateId
      : design.templateId) || DEFAULT_TEMPLATE_ID;

  const safeStoreData = serializePublicStore(
    { shell: storeShell, design, products, categories },
    { isDraftPreview },
  );

  const manifest = getTemplateManifest(activeTemplateId);
  if (!isOS2Manifest(manifest)) notFound();

  const bundle = await loadOS2ThemeBundle(activeTemplateId);
  if (!bundle) notFound();
  const os2 = extractOS2ThemeProps(
    design,
    manifest,
    pageInfo.id as StandardPageKey,
    route,
  );
  const catalog =
    products && categories
      ? buildCatalogFromStore({
          id: storeShell.id,
          store_name: storeShell.store_name,
          products,
          categories,
        })
      : null;

  const storeUrl = storeCanonicalUrl(storeShell.slug);
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", url: canonicalUrl("/") },
    { name: "Explore", url: canonicalUrl("/explore") },
    { name: storeShell.store_name, url: storeUrl },
    { name: pageInfo.name, url: canonicalUrl(route, storeUrl) },
  ]);

  return (
    <>
      <JsonLd id="store-subpage-breadcrumb-jsonld" data={breadcrumbJsonLd} />
      <OS2ThemeRenderer
        bundle={bundle}
        templateId={activeTemplateId}
        storeData={safeStoreData}
        catalog={catalog}
        storeSlug={store}
        navigation={os2.navigation}
        settingsData={os2.settingsData}
        headerGroup={os2.headerGroup}
        pageTemplate={os2.pageTemplate}
        footerGroup={os2.footerGroup}
        routeEntity={{ kind: "none" }}
        isPreview={isDraftPreview}
      />
    </>
  );
}
