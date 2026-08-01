// ./app/(storefront)/[store]/page.tsx

import { notFound } from "next/navigation";
import { getCachedStoreData } from "@/src/lib/data-fetchers";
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

  // Cast configuration to `any` to bypass TypeScript strict errors on the Prisma object
  const config = (storeData.configuration as any) || {};
  
  const templateId = config?.templateId || "default-template";

  // Safely find the specific layout saved for the Home Page route ("/")
  const homePageData = config?.pages?.find((page: any) => page.route === "/");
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
    />
  );
}