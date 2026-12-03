// ./app/(storefront)/[store]/page.tsx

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
import {
  DEFAULT_TEMPLATE_ID,
  getTemplateManifest,
  isOS2Manifest,
  loadOS2ThemeBundle,
  loadStorefrontTemplate,
} from "@/src/templates/registry";
import { extractOS2ThemeProps } from "@/src/lib/storefront-os2-helper";
import { OS2ThemeRenderer } from "@/src/storefront-core/os2/theme-renderer";
import { pickDraftOrLive } from "@/src/lib/preview";
import { migrateLayout } from "@/src/lib/schema-version";

interface StorefrontProps {
  params: Promise<{
    store: string;
  }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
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
  if (isOS2Manifest(manifest)) {
    const bundle = await loadOS2ThemeBundle(activeTemplateId);
    if (!bundle) notFound();
    const os2 = extractOS2ThemeProps(design, manifest, "home", "/");
    return (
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
    );
  }

  const homePageData = draftDesign
    ? draftDesign.pages.find((page) => page.route === "/")
    : design.pages.find((page) => page.route === "/");
  const liveLayout = homePageData?.layout || null;
  const customLayout = migrateLayout(
    draftDesign && homePageData && "draftLayout" in homePageData
      ? pickDraftOrLive(homePageData.draftLayout, liveLayout)
      : liveLayout,
    design.schemaVersion,
  );

  const Theme = await loadStorefrontTemplate(activeTemplateId);
  const HomePageComponent = Theme?.pages.home;
  if (!HomePageComponent) notFound();

  return (
    <HomePageComponent
      storeData={safeStoreData}
      customLayout={customLayout}
      catalog={catalog}
      storeSlug={subdomain}
      isPreview={isDraftPreview}
    />
  );
}
