// src/app/(storefront)/[store]/categories/[slug]/page.tsx
//
// Public category collection page. Resolves the store shell, categories,
// published design, and products from tagged Data Cache queries (bypassing cache
// only on verified owner draft preview).

import type { Metadata } from "next";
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
import { buildCatalogFromStore, UIProduct } from "@/src/storefront-core/catalog";
import {
  DEFAULT_TEMPLATE_ID,
  getTemplateManifest,
  isOS2Manifest,
  loadOS2ThemeBundle,
  loadStorefrontTemplate,
} from "@/src/templates/registry";
import { extractOS2ThemeProps } from "@/src/lib/storefront-os2-helper";
import { OS2ThemeRenderer } from "@/src/storefront-core/os2/theme-renderer";
import { pickDraftOrLive } from "@/src/lib/preview";
import { migrateLayout } from "@/src/lib/schema-version";
import { getCategoryCanonicalUrl } from "@/src/lib/site";

interface CategoryPageProps {
  params: Promise<{
    store: string;
    slug: string;
  }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({
  params,
}: CategoryPageProps): Promise<Metadata> {
  const resolvedParams = await params;
  const storeShell = await getCachedStoreShellBySlug(resolvedParams.store);
  if (!storeShell) return {};

  if (storeShell.suspendedAt) {
    return {
      title: "Store Unavailable",
      robots: { index: false, follow: false },
    };
  }

  const categories = await getCachedStoreCategories(storeShell.id);
  const category = categories.find((c) => c.slug === resolvedParams.slug);
  if (!category) return {};

  const canonical = getCategoryCanonicalUrl(storeShell.slug, category.slug);
  const title = `${category.name} | ${storeShell.store_name}`;
  const description =
    category.description?.trim() ||
    `Browse ${category.name} products from ${storeShell.store_name} on SellExplore.`;

  return {
    title,
    description,
    alternates: {
      canonical,
    },
    robots: storeShell.maintenanceMode
      ? { index: false, follow: false }
      : { index: true, follow: true },
    openGraph: {
      title,
      description,
      url: canonical,
      images: category.image ? [{ url: category.image, alt: category.name }] : [],
    },
  };
}

export default async function StoreCategoryPage({
  params,
  searchParams,
}: CategoryPageProps) {
  const resolvedParams = await params;
  const subdomain = resolvedParams.store;
  const categorySlug = resolvedParams.slug;

  const storeShell = await getCachedStoreShellBySlug(subdomain);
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

  const [categories, products] = await Promise.all([
    getCachedStoreCategories(storeShell.id),
    isDraftPreview
      ? getLiveDraftStoreProducts(storeShell.id)
      : getCachedStoreProducts(storeShell.id),
  ]);

  const category = categories.find((c) => c.slug === categorySlug);
  if (!category) notFound();

  const categoryProducts: UIProduct[] = products
    .filter((p) => p.categoryId === category.id)
    .map((p) => {
      const thumb =
        p.images.find((img) => img.isThumbnail)?.url ?? p.images[0]?.url ?? null;
      return {
        id: p.id,
        slug: p.slug,
        name: p.name,
        price: p.price,
        discount_price: p.discountPrice,
        image: thumb,
        category: category.name,
        categoryId: p.categoryId,
        quantity: p.quantity,
        available: p.availability,
        incoming: "all",
      };
    });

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
  if (isOS2Manifest(manifest)) {
    const bundle = await loadOS2ThemeBundle(activeTemplateId);
    if (!bundle) notFound();
    const catalog = buildCatalogFromStore({
      id: storeShell.id,
      store_name: storeShell.store_name,
      products,
      categories,
    });
    const os2 = extractOS2ThemeProps(
      design,
      manifest,
      "category-detail",
      "/categories/[slug]",
    );
    return (
      <OS2ThemeRenderer
        bundle={bundle}
        templateId={activeTemplateId}
        storeData={safeStoreData}
        catalog={catalog}
        storeSlug={subdomain}
        navigation={os2.navigation}
        settingsData={os2.settingsData}
        headerGroup={os2.headerGroup}
        pageTemplate={os2.pageTemplate}
        footerGroup={os2.footerGroup}
        routeEntity={{
          kind: "category",
          category: {
            id: category.id,
            name: category.name,
            slug: category.slug,
            description: category.description,
            image: category.image,
          },
          products: categoryProducts,
        }}
        isPreview={isDraftPreview}
      />
    );
  }

  const categoryPageData = draftDesign
    ? draftDesign.pages.find((page) => page.route === "/categories/[slug]")
    : design.pages.find((page) => page.route === "/categories/[slug]");
  const liveLayout = categoryPageData?.layout || null;
  const customLayout = migrateLayout(
    draftDesign && categoryPageData && "draftLayout" in categoryPageData
      ? pickDraftOrLive(categoryPageData.draftLayout, liveLayout)
      : liveLayout,
    design.schemaVersion,
  );

  const Theme = await loadStorefrontTemplate(activeTemplateId);
  const CategoryDetailComponent = Theme?.pages["category-detail"];

  if (!CategoryDetailComponent) {
    notFound();
  }

  return (
    <CategoryDetailComponent
      storeData={safeStoreData}
      customLayout={customLayout}
      storeSlug={subdomain}
      categoryName={category.name}
      categoryDescription={category.description}
      categoryImage={category.image}
      products={categoryProducts}
    />
  );
}
