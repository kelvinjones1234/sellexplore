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
import { flattenOptions } from "@/src/storefront-core/product";
import {
  DEFAULT_TEMPLATE_ID,
  getTemplateManifest,
  isOS2Manifest,
  loadOS2ThemeBundle,
} from "@/src/templates/registry";
import { extractOS2ThemeProps } from "@/src/lib/storefront-os2-helper";
import { OS2ThemeRenderer } from "@/src/storefront-core/os2/theme-renderer";
import { JsonLd } from "@/src/components/seo/JsonLd";
import {
  canonicalUrl,
  categoryCanonicalUrl,
  INDEX_ROBOTS,
  NOINDEX_ROBOTS,
  SITE_NAME,
  storeCanonicalUrl,
} from "@/src/lib/seo/config";
import { buildBreadcrumbJsonLd } from "@/src/lib/seo/jsonld";
import {
  buildFallbackOgImage,
  fitMetaDescription,
} from "@/src/lib/seo/metadata";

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
  if (!storeShell) return { robots: NOINDEX_ROBOTS };

  if (storeShell.suspendedAt) {
    return {
      title: "Store Unavailable",
      robots: NOINDEX_ROBOTS,
    };
  }

  const categories = await getCachedStoreCategories(storeShell.id);
  const category = categories.find((c) => c.slug === resolvedParams.slug);
  if (!category) return { robots: NOINDEX_ROBOTS };

  const canonical = categoryCanonicalUrl(storeShell.slug, category.slug);
  const title = `${category.name} | ${storeShell.store_name}`;
  const description = fitMetaDescription(
    category.description,
    `Shop ${category.name} from ${storeShell.store_name} on ${SITE_NAME} with direct NGN online payments and WhatsApp ordering.`,
    `Browse curated ${category.name} products from ${storeShell.store_name} on ${SITE_NAME}. Enjoy direct NGN online payments, WhatsApp ordering, and delivery.`,
  );
  const ogImages = category.image
    ? [{ url: category.image, alt: category.name }]
    : storeShell.coverImage || storeShell.logo
      ? [
          {
            url: (storeShell.coverImage || storeShell.logo)!,
            alt: category.name,
          },
        ]
      : [buildFallbackOgImage(title)];

  return {
    title: { absolute: title },
    description,
    alternates: {
      canonical,
    },
    robots: storeShell.maintenanceMode ? NOINDEX_ROBOTS : INDEX_ROBOTS,
    openGraph: {
      type: "website",
      title,
      description,
      url: canonical,
      siteName: storeShell.store_name,
      images: ogImages,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ogImages.map((img) => img.url),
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
        options: flattenOptions(p.options),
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
  if (!isOS2Manifest(manifest)) notFound();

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
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", url: canonicalUrl("/") },
    { name: "Explore", url: canonicalUrl("/explore") },
    { name: storeShell.store_name, url: storeCanonicalUrl(storeShell.slug) },
    {
      name: category.name,
      url: categoryCanonicalUrl(storeShell.slug, category.slug),
    },
  ]);

  return (
    <>
      <JsonLd id="category-breadcrumb-jsonld" data={breadcrumbJsonLd} />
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
    </>
  );
}
