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
} from "@/src/templates/registry";
import { PAGE_REGISTRY } from "@/src/builder/page-registry";
import { extractOS2ThemeProps } from "@/src/lib/storefront-os2-helper";
import { OS2ThemeRenderer } from "@/src/storefront-core/os2/theme-renderer";
import type { StandardPageKey } from "@/src/templates/template.types";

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

  const pageInfo = PAGE_REGISTRY.find((page) => page.path === route);
  if (!pageInfo) notFound();

  const storeShell = await getCachedStoreShellBySlug(store);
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

  const needsCatalog = pageInfo.id !== "about";
  const [products, categories] = await Promise.all([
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

  const safeStoreData = serializePublicStore(
    { shell: storeShell, design, products, categories },
    { isDraftPreview },
  );

  const manifest = getTemplateManifest(activeTemplateId);
  if (!isOS2Manifest(manifest)) notFound();

  const bundle = await loadOS2ThemeBundle(activeTemplateId);
  if (!bundle) notFound();
  const os2 = extractOS2ThemeProps(
    design,
    manifest,
    pageInfo.id as StandardPageKey,
    route,
  );
  const catalog =
    products && categories
      ? buildCatalogFromStore({
          id: storeShell.id,
          store_name: storeShell.store_name,
          products,
          categories,
        })
      : null;

  return (
    <OS2ThemeRenderer
      bundle={bundle}
      templateId={activeTemplateId}
      storeData={safeStoreData}
      catalog={catalog}
      storeSlug={store}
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
