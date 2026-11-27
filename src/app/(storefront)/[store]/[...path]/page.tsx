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
import {
  DEFAULT_TEMPLATE_ID,
  loadStorefrontTemplate,
} from "@/src/templates/registry";
import { PAGE_REGISTRY } from "@/src/builder/page-registry";
import { isPreviewRequest, pickDraftOrLive } from "@/src/lib/preview";
import { migrateLayout } from "@/src/lib/schema-version";

interface StorePageProps {
  params: Promise<{
    store: string;
    path: string[];
  }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function StorePage({
  params,
  searchParams,
}: StorePageProps) {
  const { store, path } = await params;

  const route = "/" + path.join("/");
  // Check registered storefront routes BEFORE hitting cache/DB so 404 probes
  // exit immediately.
  const pageInfo = PAGE_REGISTRY.find((page) => page.path === route);
  if (!pageInfo) notFound();

  const storeShell = await getCachedStoreShellBySlug(store);
  if (!storeShell) notFound();
  if (storeShell.suspendedAt) return null;

  const resolvedSearchParams = await searchParams;
  const isDraftPreview = await isPreviewRequest(
    storeShell.id,
    resolvedSearchParams?.preview,
  );

  const needsCatalog = pageInfo.id !== "about";
  const [design, products, categories] = await Promise.all([
    isDraftPreview
      ? getLiveDraftStoreDesign(storeShell.id)
      : getCachedStoreDesign(storeShell.id),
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
  const Theme = await loadStorefrontTemplate(activeTemplateId);

  const savedPage = draftDesign
    ? draftDesign.pages.find((page) => page.route === route)
    : design.pages.find((page) => page.route === route);
  const liveLayout = savedPage?.layout || null;
  const customLayout = migrateLayout(
    draftDesign && savedPage && "draftLayout" in savedPage
      ? pickDraftOrLive(savedPage.draftLayout, liveLayout)
      : liveLayout,
    design.schemaVersion,
  );

  const safeStoreData = serializePublicStore(
    { shell: storeShell, design, products, categories },
    { isDraftPreview },
  );

  if (pageInfo.id === "home") {
    const HomePageComponent = Theme.pages.home;
    return (
      <HomePageComponent
        storeData={safeStoreData}
        customLayout={customLayout}
        storeSlug={store}
        isPreview={isDraftPreview}
      />
    );
  }
  if (pageInfo.id === "about") {
    const AboutPageComponent = Theme.pages.about;
    return <AboutPageComponent storeData={safeStoreData} customLayout={customLayout} />;
  }
  if (pageInfo.id === "categories-index") {
    const CategoriesPageComponent = Theme.pages["categories-index"];
    return (
      <CategoriesPageComponent
        storeData={safeStoreData}
        customLayout={customLayout}
        storeSlug={store}
        isPreview={isDraftPreview}
      />
    );
  }
  notFound();
}
