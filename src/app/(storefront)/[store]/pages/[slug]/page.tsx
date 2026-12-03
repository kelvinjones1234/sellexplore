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
import { getStoreCanonicalUrl, resolveStorefrontPath } from "@/src/lib/site";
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
  const { store, slug } = await params;
  const resolvedSearchParams = await searchParams;
  const storeShell = await getCachedStoreShellBySlug(store);
  if (!storeShell || storeShell.suspendedAt) {
    return {
      title: storeShell?.suspendedAt ? "Store Unavailable" : undefined,
      robots: { index: false, follow: false },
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
    return { robots: { index: false, follow: false } };
  }

  const canonicalBase = getStoreCanonicalUrl(storeShell.slug).replace(/\/+$/, "");
  const canonical = `${canonicalBase}${resolveStorefrontPath("", `/pages/${slug}`)}`;

  return {
    title: `${matchedPage.name} | ${storeShell.store_name}`,
    alternates: { canonical },
    robots:
      isDraftPreview || storeShell.maintenanceMode
        ? { index: false, follow: false }
        : { index: true, follow: true },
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

  return (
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
  );
}
