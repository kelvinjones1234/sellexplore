import { notFound } from "next/navigation";
import { getCachedStoreData } from "@/src/lib/data-fetchers";
import {
  DEFAULT_TEMPLATE_ID,
  loadStorefrontTemplate,
} from "@/src/templates/registry";
import { PAGE_REGISTRY } from "@/src/builder/pageRegistry";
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
  const storeData = await getCachedStoreData(store);

  if (!storeData) notFound();

  const pageInfo = PAGE_REGISTRY.find((page) => page.path === route);
  if (!pageInfo) notFound();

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

  if (pageInfo.id === "home") {
    const HomePageComponent = Theme.pages.home;
    return (
      <HomePageComponent
        storeData={storeData}
        customLayout={customLayout}
        storeSlug={store}
        isPreview={isDraftPreview}
      />
    );
  }
  if (pageInfo.id === "about") {
    const AboutPageComponent = Theme.pages.about;
    return <AboutPageComponent storeData={storeData} customLayout={customLayout} />;
  }
  if (pageInfo.id === "categories-index") {
    const CategoriesPageComponent = Theme.pages["categories-index"];
    return (
      <CategoriesPageComponent
        storeData={storeData}
        customLayout={customLayout}
        storeSlug={store}
        isPreview={isDraftPreview}
      />
    );
  }
  notFound();
}