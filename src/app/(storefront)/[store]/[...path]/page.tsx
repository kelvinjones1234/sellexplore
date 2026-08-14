import { notFound } from "next/navigation";
import { getCachedStoreData } from "@/src/lib/data-fetchers";
import { PublicRegistry } from "@/src/templates/registry";
import { PAGE_REGISTRY } from "@/src/builder/pageRegistry";

interface StorePageProps {
  params: Promise<{
    store: string;
    path: string[];
  }>;
}

export default async function StorePage({ params }: StorePageProps) {
  const { store, path } = await params;

  const route = "/" + path.join("/");
  const storeData = await getCachedStoreData(store);

  if (!storeData) notFound();

  const pageInfo = PAGE_REGISTRY.find((page) => page.path === route);
  if (!pageInfo) notFound();

  const config = (storeData.configuration ?? {}) as unknown as {
    templateId?: string;
    pages?: { route: string; layout: unknown }[];
  };

  const templateId = config?.templateId || "default-template";
  const Theme =
    PublicRegistry[templateId as keyof typeof PublicRegistry] ||
    PublicRegistry["default-template"];

  const PageComponent = (Theme.pages as Record<string, any>)?.[pageInfo.id];
  if (!PageComponent) notFound();

  const savedPage = config?.pages?.find((page) => page.route === route);
  const customLayout = savedPage?.layout || null;

  return (
    <PageComponent storeData={storeData} customLayout={customLayout} />
  );
}