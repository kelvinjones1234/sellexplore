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
import { buildCatalogFromStore } from "@/src/storefront-core/catalog";
import { extractOS2ThemeProps } from "@/src/lib/storefront-os2-helper";
import { OS2ThemeRenderer } from "@/src/storefront-core/os2/theme-renderer";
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
import {
  DEFAULT_TEMPLATE_ID,
  getTemplateManifest,
  isOS2Manifest,
  loadOS2ThemeBundle,
} from "@/src/templates/registry";

interface CustomPageProps {
  params: Promise<{
    store: string;
    slug: string;
  }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({
  params,
  searchParams,
}: CustomPageProps): Promise<Metadata> {
  const [{ store, slug }, resolvedSearchParams] = await Promise.all([
    params,
    searchParams,
  ]);
  const storeShell = await getCachedStoreShellBySlug(store);
  if (!storeShell || storeShell.suspendedAt) {
    return {
      title: storeShell?.suspendedAt ? "Store Unavailable" : undefined,
      robots: NOINDEX_ROBOTS,
    };
  }

  const { design, isDraftPreview } = await resolveStorefrontDesign(
    storeShell.id,
    {
      previewParam: resolvedSearchParams?.preview,
      previewThemeIdParam: resolvedSearchParams?.previewThemeId,
    },
  );

  const matchedPage = design.pages.find(
    (p) => p.pageKey === `page:${slug}` || p.route === `/pages/${slug}`,
  );
  if (!matchedPage || (!matchedPage.isPublished && !isDraftPreview)) {
    return { robots: NOINDEX_ROBOTS };
  }

  const storeBase = storeCanonicalUrl(storeShell.slug);
  const canonical = canonicalUrl(`/pages/${slug}`, storeBase);
  const title = `${matchedPage.name} | ${storeShell.store_name}`;
  const description = fitMetaDescription(
    storeShell.description,
    `Read ${matchedPage.name} from ${storeShell.store_name} on ${SITE_NAME}.`,
    `${matchedPage.name} on ${storeShell.store_name}. Shop verified products with direct NGN online payments and WhatsApp ordering on ${SITE_NAME}.`,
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

export default async function StorefrontCustomPage({
  params,
  searchParams,
}: CustomPageProps) {
  const { store, slug } = await params;
  const resolvedSearchParams = await searchParams;

  const storeShell = await getCachedStoreShellBySlug(store);
  if (!storeShell) notFound();
  if (storeShell.suspendedAt) return null;

  const { design, isDraftPreview } = await resolveStorefrontDesign(
    storeShell.id,
    {
      previewParam: resolvedSearchParams?.preview,
      previewThemeIdParam: resolvedSearchParams?.previewThemeId,
    },
  );

  const matchedPage = design.pages.find(
    (p) => p.pageKey === `page:${slug}` || p.route === `/pages/${slug}`,
  );
  if (!matchedPage || (!matchedPage.isPublished && !isDraftPreview)) {
    notFound();
  }

  const draftDesign =
    isDraftPreview && isLiveDraftDesign(design) ? design : null;
  const activeTemplateId =
    (draftDesign
      ? draftDesign.draftTemplateId || draftDesign.templateId
      : design.templateId) || DEFAULT_TEMPLATE_ID;

  const manifest = getTemplateManifest(activeTemplateId);
  if (!isOS2Manifest(manifest)) {
    notFound();
  }

  const [bundle, products, categories] = await Promise.all([
    loadOS2ThemeBundle(activeTemplateId),
    isDraftPreview
      ? getLiveDraftStoreProducts(storeShell.id)
      : getCachedStoreProducts(storeShell.id),
    getCachedStoreCategories(storeShell.id),
  ]);

  if (!bundle) notFound();

  const catalog = buildCatalogFromStore({
    id: storeShell.id,
    store_name: storeShell.store_name,
    products,
    categories,
  });

  const safeStoreData = serializePublicStore(
    { shell: storeShell, design, products, categories },
    { isDraftPreview },
  );

  const os2 = extractOS2ThemeProps(
    design,
    manifest,
    matchedPage.pageKey || `page:${slug}`,
    matchedPage.route,
  );

  const storeUrl = storeCanonicalUrl(storeShell.slug);
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", url: canonicalUrl("/") },
    { name: "Explore", url: canonicalUrl("/explore") },
    { name: storeShell.store_name, url: storeUrl },
    { name: matchedPage.name, url: canonicalUrl(`/pages/${slug}`, storeUrl) },
  ]);

  return (
    <>
      <JsonLd id="custom-page-breadcrumb-jsonld" data={breadcrumbJsonLd} />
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
        routeEntity={{
          kind: "custom-page",
          title: matchedPage.name,
          slug,
        }}
        isPreview={isDraftPreview}
      />
    </>
  );
}
