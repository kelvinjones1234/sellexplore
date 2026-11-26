// src/app/(storefront)/[store]/categories/[slug]/page.tsx
//
// Public category collection page. The URL uses the category's public slug
// (never the internal CUID). It resolves the category scoped to the store and
// renders a themed product grid for just that category's products.

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/src/lib/prisma";
import {
  getCachedStoreShell,
  serializePublicStore,
} from "@/src/lib/data-fetchers";
import { UIProduct } from "@/src/storefront-core/catalog";
import {
  DEFAULT_TEMPLATE_ID,
  loadStorefrontTemplate,
} from "@/src/templates/registry";
import { isPreviewRequest, pickDraftOrLive } from "@/src/lib/preview";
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
  const storeData = await getCachedStoreShell(resolvedParams.store);
  if (!storeData) return {};

  const category = await prisma.productCategory.findUnique({
    where: {
      storeId_slug: { storeId: storeData.id, slug: resolvedParams.slug },
    },
    select: { name: true, slug: true, description: true, image: true },
  });
  if (!category) return {};

  const canonical = getCategoryCanonicalUrl(storeData.slug, category.slug);
  const title = `${category.name} | ${storeData.store_name}`;
  const description =
    category.description?.trim() ||
    `Browse ${category.name} products from ${storeData.store_name} on SellExplore.`;

  return {
    title,
    description,
    alternates: {
      canonical,
    },
    robots: storeData.maintenanceMode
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

  const storeData = await getCachedStoreShell(subdomain);
  if (!storeData) notFound();

  // Draft preview: ?preview=1 lets the owner inspect the unpublished draft
  // layout instead of the live one.
  const resolvedSearchParams = await searchParams;
  const [isDraftPreview, category] = await Promise.all([
    isPreviewRequest(storeData, resolvedSearchParams?.preview),
    prisma.productCategory.findUnique({
      where: {
        storeId_slug: { storeId: storeData.id, slug: categorySlug },
      },
      select: { id: true, name: true, slug: true, description: true, image: true },
    }),
  ]);

  if (!category) notFound();

  const rawCategoryProducts = await prisma.product.findMany({
    where: {
      storeId: storeData.id,
      categoryId: category.id,
      ...(isDraftPreview ? {} : { availability: true }),
    },
    orderBy: { createdAt: "desc" },
    take: 200,
    select: {
      id: true,
      slug: true,
      name: true,
      price: true,
      discountPrice: true,
      categoryId: true,
      quantity: true,
      availability: true,
      images: {
        orderBy: { order: "asc" },
        select: { url: true, isThumbnail: true },
      },
    },
  });

  const categoryProducts: UIProduct[] = rawCategoryProducts.map((p) => {
    const thumb =
      p.images.find((img) => img.isThumbnail)?.url ?? p.images[0]?.url ?? null;
    return {
      id: p.id,
      slug: p.slug,
      name: p.name,
      price: Number(p.price),
      discount_price: p.discountPrice != null ? Number(p.discountPrice) : null,
      image: thumb,
      category: category.name,
      categoryId: p.categoryId,
      quantity: p.quantity,
      available: p.availability,
      incoming: "all",
    };
  });

  // Pull the theme + the layout saved for the category route if one exists.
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

  const Theme = await loadStorefrontTemplate(activeTemplateId);
  const CategoryDetailComponent = Theme.pages["category-detail"];

  if (!CategoryDetailComponent) {
    notFound();
  }

  const safeStoreData = serializePublicStore(storeData, { isDraftPreview });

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
