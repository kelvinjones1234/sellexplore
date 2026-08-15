// src/app/(storefront)/[store]/categories/[slug]/page.tsx
//
// Public category collection page. The URL uses the category's public slug
// (never the internal CUID). It resolves the category scoped to the store and
// renders a themed product grid for just that category's products.

import { notFound } from "next/navigation";
import { getCachedStoreData } from "@/src/lib/data-fetchers";
import {
  buildCatalogFromStore,
  mapProduct,
} from "@/src/templates/default-template/shared/catalog";
import { PublicRegistry } from "@/src/templates/registry";
import { isPreviewRequest, pickDraftOrLive } from "@/src/lib/preview";
import { migrateLayout } from "@/src/lib/schema-version";

interface CategoryPageProps {
  params: Promise<{
    store: string;
    slug: string;
  }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function StoreCategoryPage({
  params,
  searchParams,
}: CategoryPageProps) {
  const resolvedParams = await params;
  const subdomain = resolvedParams.store;
  const categorySlug = resolvedParams.slug;

  const storeData = await getCachedStoreData(subdomain);
  if (!storeData) notFound();

  // Draft preview: ?preview=1 lets the owner inspect the unpublished draft
  // layout instead of the live one.
  const resolvedSearchParams = await searchParams;
  const isDraftPreview = await isPreviewRequest(
    storeData,
    resolvedSearchParams?.preview,
  );

  // Resolve the category by its public slug, scoped to this store.
  const category = storeData.categories?.find((c) => c.slug === categorySlug);
  if (!category) notFound();

  // Reuse the store's own catalog (products + categories) so this page always
  // reflects the same proven-working data as the home page.
  const catalog = buildCatalogFromStore(storeData);
  const categoryProducts = catalog.products
    .filter((product) => product.categoryId === category.id)
    .map(mapProduct);

  // Pull the theme + the layout saved for the category route if one exists.
  interface StoredConfig {
    templateId?: string;
    schemaVersion?: number;
    pages?: { route: string; layout: unknown; draftLayout?: unknown }[];
  }

  const config = (storeData.configuration ?? {}) as unknown as StoredConfig;
  const templateId = config?.templateId || "default-template";

  const categoryPageData = config?.pages?.find(
    (page) => page.route === "/categories/[slug]",
  );
  const liveLayout = categoryPageData?.layout || null;
  const customLayout = migrateLayout(
    isDraftPreview
      ? pickDraftOrLive(categoryPageData?.draftLayout, liveLayout)
      : liveLayout,
    config?.schemaVersion,
  );

  const Theme =
    PublicRegistry[templateId as keyof typeof PublicRegistry] ||
    PublicRegistry["default-template"];

  const CategoryDetailComponent =
    Theme.pages["category-detail"] ||
    PublicRegistry["default-template"].pages["category-detail"];

  if (!CategoryDetailComponent) {
    notFound();
  }

  return (
    <CategoryDetailComponent
      storeData={storeData}
      customLayout={customLayout}
      storeSlug={subdomain}
      categoryName={category.name}
      categoryDescription={category.description}
      categoryImage={category.image}
      products={categoryProducts}
    />
  );
}
