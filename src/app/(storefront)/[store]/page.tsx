// ./app/(storefront)/[store]/page.tsx

import { notFound } from "next/navigation";
import { getCachedStoreData } from "@/src/lib/data-fetchers";
import { buildCatalogFromStore } from "@/src/themes/default-template/public/catalog";
import { PublicRegistry } from "@/src/themes/registry";

interface StorefrontProps {
  params: Promise<{
    store: string;
  }>;
}

export default async function StorefrontPage({ params }: StorefrontProps) {
  const resolvedParams = await params;
  const subdomain = resolvedParams.store;

  const storeData = await getCachedStoreData(subdomain);

  if (!storeData) {
    notFound();
  }

  // Build this store's catalog (own products/categories + featured/hot/recent)
  // from the already-fetched store data — no second DB round-trip, so the home
  // page always reflects real, working data (scoped to the selected store).
  const catalog = buildCatalogFromStore(storeData);

  // Cast configuration to a typed shape — the Prisma Json fields are not
  // strongly typed, but the shape is known.
  interface StoredConfig {
    templateId?: string;
    pages?: { route: string; layout: unknown }[];
  }

  const config = (storeData.configuration ?? {}) as unknown as StoredConfig;
  
  const templateId = config?.templateId || "default-template";

  // Safely find the specific layout saved for the Home Page route ("/")
  const homePageData = config?.pages?.find((page) => page.route === "/");
  const customLayout = homePageData?.layout || null; 

  const Theme =
    PublicRegistry[templateId as keyof typeof PublicRegistry] ||
    PublicRegistry["default-template"];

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
    />
  );
}