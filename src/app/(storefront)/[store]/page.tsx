// ./app/(storefront)/[store]/page.tsx

import { notFound } from "next/navigation";
import {
  getCachedStoreCategories,
  getCachedStoreDesign,
  getCachedStoreProducts,
  getCachedStoreShellBySlug,
  getLiveDraftStoreDesign,
  getLiveDraftStoreProducts,
  isLiveDraftDesign,
  serializePublicStore,
} from "@/src/lib/data-fetchers";
import { buildCatalogFromStore } from "@/src/storefront-core/catalog";
import {
  DEFAULT_TEMPLATE_ID,
  loadStorefrontTemplate,
} from "@/src/templates/registry";
import { resolveTemplateRuntimeBySlug } from "@/src/lib/template-access";
import { isPreviewRequest, pickDraftOrLive } from "@/src/lib/preview";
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
  if (!storeShell) {
    notFound();
  }
  if (storeShell.suspendedAt) {
    return null;
  }

  const resolvedSearchParams = await searchParams;
  const isDraftPreview = await isPreviewRequest(
    storeShell.id,
    resolvedSearchParams?.preview,
  );

  const [design, products, categories] = await Promise.all([
    isDraftPreview
      ? getLiveDraftStoreDesign(storeShell.id)
      : getCachedStoreDesign(storeShell.id),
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

  const { baseTemplateSlug } =
    await resolveTemplateRuntimeBySlug(activeTemplateId);
  const Theme = await loadStorefrontTemplate(baseTemplateSlug);
  const HomePageComponent = Theme.pages.home;

  if (!HomePageComponent) {
    notFound();
  }

  const safeStoreData = serializePublicStore(
    { shell: storeShell, design, products, categories },
    { isDraftPreview },
  );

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
