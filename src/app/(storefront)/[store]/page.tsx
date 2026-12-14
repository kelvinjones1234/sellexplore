// ./app/(storefront)/[store]/page.tsx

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
  NOINDEX_ROBOTS,
  SITE_NAME,
  storeCanonicalUrl,
} from "@/src/lib/seo/config";
import {
  buildBreadcrumbJsonLd,
  buildStoreJsonLd,
} from "@/src/lib/seo/jsonld";
import {
  buildFallbackOgImage,
  buildStoreMetaDescription,
  buildStoreMetaTitle,
  buildStoreRobots,
  extractStoreSocialUrls,
} from "@/src/lib/seo/metadata";
import { buildCatalogFromStore } from "@/src/storefront-core/catalog";
import {
  DEFAULT_TEMPLATE_ID,
  getTemplateManifest,
  isOS2Manifest,
  loadOS2ThemeBundle,
} from "@/src/templates/registry";
import { extractOS2ThemeProps } from "@/src/lib/storefront-os2-helper";
import { OS2ThemeRenderer } from "@/src/storefront-core/os2/theme-renderer";

interface StorefrontProps {
  params: Promise<{
    store: string;
  }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({
  params,
  searchParams,
}: StorefrontProps): Promise<Metadata> {
  const [{ store }, resolvedSearchParams] = await Promise.all([
    params,
    searchParams,
  ]);
  const storeShell = await getCachedStoreShellBySlug(store);

  if (!storeShell) {
    return {
      robots: NOINDEX_ROBOTS,
    };
  }

  if (storeShell.suspendedAt) {
    return {
      title: "Store Unavailable",
      description: `This store is currently unavailable on ${SITE_NAME}.`,
      robots: { index: false, follow: true },
    };
  }

  const [legacyPreview, verifiedPreviewThemeId] = await Promise.all([
    isPreviewRequest(storeShell.id, resolvedSearchParams?.preview),
    resolvePreviewThemeId(storeShell.id, resolvedSearchParams?.previewThemeId),
  ]);
  const isDraftPreview = legacyPreview || Boolean(verifiedPreviewThemeId);

  const products = isDraftPreview
    ? await getLiveDraftStoreProducts(storeShell.id)
    : await getCachedStoreProducts(storeShell.id);

  const publishedProductCount = products.filter(
    (product) => product.availability !== false,
  ).length;

  const title = buildStoreMetaTitle(storeShell.store_name);
  const description = buildStoreMetaDescription({
    name: storeShell.store_name,
    description: storeShell.description,
    about: storeShell.about,
    location: storeShell.location,
  });
  const canonical = storeCanonicalUrl(storeShell.slug);
  const robots = buildStoreRobots({
    publishedProductCount,
    maintenanceMode: storeShell.maintenanceMode,
    suspendedAt: storeShell.suspendedAt,
    isDraftPreview,
  });

  const ogImageUrl = storeShell.coverImage || storeShell.logo;
  const ogImages = ogImageUrl
    ? [{ url: ogImageUrl, alt: storeShell.store_name }]
    : [buildFallbackOgImage(storeShell.store_name)];

  return {
    title: { absolute: title },
    description,
    alternates: {
      canonical,
    },
    robots,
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

export default async function StorefrontPage({
  params,
  searchParams,
}: StorefrontProps) {
  const resolvedParams = await params;
  const subdomain = resolvedParams.store;

  const storeShell = await getCachedStoreShellBySlug(subdomain);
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

  const [products, categories] = await Promise.all([
    isDraftPreview
      ? getLiveDraftStoreProducts(storeShell.id)
      : getCachedStoreProducts(storeShell.id),
    getCachedStoreCategories(storeShell.id),
  ]);

  const catalog = buildCatalogFromStore({
    id: storeShell.id,
    store_name: storeShell.store_name,
    products,
    categories,
  });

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
  const os2 = extractOS2ThemeProps(design, manifest, "home", "/");

  const storeUrl = storeCanonicalUrl(storeShell.slug);
  const storeImages = [storeShell.coverImage, storeShell.logo].filter(
    (img): img is string => Boolean(img),
  );
  const storeJsonLd = buildStoreJsonLd({
    slug: storeShell.slug,
    name: storeShell.store_name,
    url: storeUrl,
    description:
      storeShell.description?.trim() ||
      storeShell.about?.trim() ||
      buildStoreMetaDescription({
        name: storeShell.store_name,
        location: storeShell.location,
      }),
    image: storeImages.length > 0 ? storeImages : undefined,
    logo: storeShell.logo,
    address: storeShell.address,
    location: storeShell.location,
    sameAs: extractStoreSocialUrls(storeShell.socialLinks),
  });
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", url: canonicalUrl("/") },
    { name: "Explore", url: canonicalUrl("/explore") },
    { name: storeShell.store_name, url: storeUrl },
  ]);

  return (
    <>
      <JsonLd id="store-jsonld" data={storeJsonLd} />
      <JsonLd id="store-breadcrumb-jsonld" data={breadcrumbJsonLd} />
      <OS2ThemeRenderer
        bundle={bundle}
        templateId={activeTemplateId}
        storeData={safeStoreData}
        catalog={catalog}
        storeSlug={subdomain}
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
