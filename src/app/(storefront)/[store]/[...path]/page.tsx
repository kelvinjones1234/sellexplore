import { notFound } from "next/navigation";
import {
  getCachedStoreCatalog,
  getCachedStoreShell,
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
  // Check registered storefront routes BEFORE hitting the database so 404 probes
  // don't amplify DB traffic.
  const pageInfo = PAGE_REGISTRY.find((page) => page.path === route);
  if (!pageInfo) notFound();

  const storeData =
    pageInfo.id === "about"
      ? await getCachedStoreShell(store)
      : await getCachedStoreCatalog(store);

  if (!storeData) notFound();

  const config = (storeData.configuration ?? {}) as unknown as {
    templateId?: string | null;
    draftTemplateId?: string | null;
    schemaVersion?: number;
    pages?: { route: string; layout: unknown; draftLayout?: unknown }[];
  };

  // Draft preview: ?preview=1 lets the owner inspect the unpublished draft
  // layout and draftTemplateId instead of the live ones.
  const resolvedSearchParams = await searchParams;
  const isDraftPreview = await isPreviewRequest(
    storeData,
    resolvedSearchParams?.preview,
  );

  const activeTemplateId =
    (isDraftPreview
      ? config?.draftTemplateId || config?.templateId
      : config?.templateId) || DEFAULT_TEMPLATE_ID;
  const Theme = await loadStorefrontTemplate(activeTemplateId);

  const savedPage = config?.pages?.find((page) => page.route === route);
  const liveLayout = savedPage?.layout || null;
  const customLayout = migrateLayout(
    isDraftPreview
      ? pickDraftOrLive(savedPage?.draftLayout, liveLayout)
      : liveLayout,
    config?.schemaVersion,
  );

  const safeStoreData = serializePublicStore(storeData, { isDraftPreview });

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