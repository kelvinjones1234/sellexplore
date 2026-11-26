// ./app/(storefront)/[store]/page.tsx

import { notFound } from "next/navigation";
import { getCachedStoreData } from "@/src/lib/data-fetchers";
import { buildCatalogFromStore } from "@/src/storefront-core/catalog";
import {
  DEFAULT_TEMPLATE_ID,
  loadStorefrontTemplate,
} from "@/src/templates/registry";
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

  const storeData = await getCachedStoreData(subdomain);

  if (!storeData) {
    notFound();
  }

  // Draft preview: ?preview=1 lets the owner inspect the unpublished draft
  // layout instead of the live one.
  const resolvedSearchParams = await searchParams;
  const isDraftPreview = await isPreviewRequest(
    storeData,
    resolvedSearchParams?.preview,
  );

  // Build this store's catalog (own products/categories + featured/hot/recent)
  // from the already-fetched store data — no second DB round-trip, so the home
  // page always reflects real, working data (scoped to the selected store).
  const catalog = buildCatalogFromStore(storeData);

  // Cast configuration to a typed shape — the Prisma Json fields are not
  // strongly typed, but the shape is known.
  interface StoredConfig {
    templateId?: string | null;
    draftTemplateId?: string | null;
    schemaVersion?: number;
    pages?: { route: string; layout: unknown; draftLayout?: unknown }[];
  }

  const config = (storeData.configuration ?? {}) as unknown as StoredConfig;

  const activeTemplateId =
    (isDraftPreview
      ? config?.draftTemplateId || config?.templateId
      : config?.templateId) || DEFAULT_TEMPLATE_ID;

  // Safely find the specific layout saved for the Home Page route ("/")
  const homePageData = config?.pages?.find((page) => page.route === "/");
  const liveLayout = homePageData?.layout || null;
  const customLayout = migrateLayout(
    isDraftPreview
      ? pickDraftOrLive(homePageData?.draftLayout, liveLayout)
      : liveLayout,
    config?.schemaVersion,
  );

  const Theme = await loadStorefrontTemplate(activeTemplateId);
  const HomePageComponent = Theme.pages.home;

  if (!HomePageComponent) {
    notFound();
  }

  return (
    <HomePageComponent 
      storeData={storeData} 
      customLayout={customLayout} 
      catalog={catalog}
      storeSlug={subdomain}
      isPreview={isDraftPreview}
    />
  );
}