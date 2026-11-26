import { notFound } from "next/navigation";
import { getCachedStoreData } from "@/src/lib/data-fetchers";
import { getTemplate } from "@/src/templates/registry";
import type { StandardPageKey } from "@/src/templates/types";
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
    templateId?: string;
    schemaVersion?: number;
    pages?: { route: string; layout: unknown; draftLayout?: unknown }[];
  };

  const templateId = config?.templateId || "default-template";
  const Theme = getTemplate(templateId);
  const PageComponent = Theme.storefront.pages[pageInfo.id as StandardPageKey];
  if (!PageComponent) notFound();

  // Draft preview: ?preview=1 lets the owner inspect the unpublished draft
  // layout instead of the live one.
  const resolvedSearchParams = await searchParams;
  const isDraftPreview = await isPreviewRequest(
    storeData,
    resolvedSearchParams?.preview,
  );

  const savedPage = config?.pages?.find((page) => page.route === route);
  const liveLayout = savedPage?.layout || null;
  const customLayout = migrateLayout(
    isDraftPreview
      ? pickDraftOrLive(savedPage?.draftLayout, liveLayout)
      : liveLayout,
    config?.schemaVersion,
  );

  return (
    <PageComponent
      storeData={storeData}
      customLayout={customLayout}
      storeSlug={store}
      isPreview={isDraftPreview}
    />
  );
}