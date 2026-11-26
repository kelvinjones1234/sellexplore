// src/app/(storefront)/[store]/p/[productSlug]/page.tsx
//
// Canonical public product detail page (`/p/{productSlug}` on the vendor's
// subdomain). Uses an indexed lookup on (storeId, slug), falls back to
// `product_slug_history` with a permanent redirect when a product was renamed,
// and emits full Open Graph, canonical, and JSON-LD Product metadata.

import { cache } from "react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, permanentRedirect } from "next/navigation";
import { prisma } from "@/src/lib/prisma";
import { getCachedStoreShell } from "@/src/lib/data-fetchers";
import {
  flattenOptions,
  formatNaira,
  Product,
} from "@/src/storefront-core/product";
import {
  DEFAULT_TEMPLATE_ID,
  loadStorefrontTemplate,
} from "@/src/templates/registry";
import { isPreviewRequest } from "@/src/lib/preview";
import { migrateLayout } from "@/src/lib/schema-version";
import {
  buildProductPath,
  getPreviewProductPath,
  getProductCanonicalUrl,
  resolveStorefrontPath,
} from "@/src/lib/site";

interface ProductPageProps {
  params: Promise<{
    store: string;
    productSlug: string;
  }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

interface DbProductForUI {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  price: { toString(): string };
  discountPrice: { toString(): string } | null;
  quantity: number;
  availability: boolean;
  category: { name: string } | null;
  colors?: string[];
  length?: string;
  images?: { url: string; isThumbnail: boolean }[];
  options?: { id: string; options: string[] }[];
}

const mapProductForUI = (dbProduct: DbProductForUI): Product => {
  return {
    id: dbProduct.id,
    slug: dbProduct.slug,
    name: dbProduct.name,
    description: dbProduct.description,
    price: Number(dbProduct.price),
    discount_price: dbProduct.discountPrice
      ? Number(dbProduct.discountPrice)
      : null,
    quantity: dbProduct.quantity,
    category: dbProduct.category,
    colors: dbProduct.colors,
    length: dbProduct.length,
    images:
      dbProduct.images?.map((img) => ({
        image: img.url,
        is_thumbnail: img.isThumbnail ?? false,
      })) || [],
    options: flattenOptions(dbProduct.options || []),
  };
};

const loadStoreProduct = cache(async (storeSlug: string, productSlug: string) => {
  const store = await getCachedStoreShell(storeSlug);

  if (!store) return { status: "not_found" as const };

  const product = await prisma.product.findUnique({
    where: {
      storeId_slug: {
        storeId: store.id,
        slug: productSlug,
      },
    },
    select: {
      id: true,
      slug: true,
      name: true,
      description: true,
      price: true,
      discountPrice: true,
      quantity: true,
      availability: true,
      images: {
        orderBy: { order: "asc" },
        select: { url: true, isThumbnail: true },
      },
      category: { select: { name: true, slug: true } },
      options: { select: { id: true, options: true } },
    },
  });

  if (product) {
    return { status: "found" as const, store, product };
  }

  const history = await prisma.productSlugHistory.findUnique({
    where: {
      storeId_slug: {
        storeId: store.id,
        slug: productSlug,
      },
    },
    select: {
      product: {
        select: {
          slug: true,
          availability: true,
        },
      },
    },
  });

  if (history?.product) {
    return {
      status: "redirect" as const,
      store,
      targetSlug: history.product.slug,
      available: history.product.availability,
    };
  }

  return { status: "not_found" as const };
});

export async function generateMetadata({
  params,
  searchParams,
}: ProductPageProps): Promise<Metadata> {
  const resolvedParams = await params;
  const resolvedSearchParams = await searchParams;
  const result = await loadStoreProduct(
    resolvedParams.store,
    resolvedParams.productSlug,
  );

  if (result.status !== "found") {
    return { robots: { index: false, follow: false } };
  }

  const { store, product } = result;
  const isDraftPreview = await isPreviewRequest(
    store,
    resolvedSearchParams?.preview,
  );

  if (!product.availability && !isDraftPreview) {
    return { robots: { index: false, follow: false } };
  }

  const effectivePrice = Number(product.discountPrice ?? product.price);
  const priceLabel = Number.isFinite(effectivePrice)
    ? formatNaira(effectivePrice)
    : "";
  const canonicalUrl = getProductCanonicalUrl(store.slug, product.slug);
  const title = `${product.name} | ${store.store_name}`;
  const rawDesc = product.description?.trim();
  const description = rawDesc
    ? rawDesc.slice(0, 160)
    : `Buy ${product.name}${priceLabel ? ` for ${priceLabel}` : ""} from ${store.store_name} on SellExplore.`;

  const thumbnail =
    product.images.find((img) => img.isThumbnail)?.url ??
    product.images[0]?.url ??
    store.logo ??
    undefined;
  const ogImages = product.images.length
    ? product.images.map((img) => ({ url: img.url, alt: product.name }))
    : thumbnail
      ? [{ url: thumbnail, alt: store.store_name }]
      : [];

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    robots:
      isDraftPreview || store.maintenanceMode
        ? { index: false, follow: false }
        : { index: true, follow: true },
    openGraph: {
      type: "website",
      title,
      description,
      url: canonicalUrl,
      siteName: store.store_name,
      images: ogImages,
    },
    twitter: {
      card: ogImages.length > 0 ? "summary_large_image" : "summary",
      title,
      description,
      images: ogImages.map((img) => img.url),
    },
  };
}

export default async function StoreProductPage({
  params,
  searchParams,
}: ProductPageProps) {
  const resolvedParams = await params;
  const resolvedSearchParams = await searchParams;
  const storeSlug = resolvedParams.store;
  const currentProductSlug = resolvedParams.productSlug;

  const result = await loadStoreProduct(storeSlug, currentProductSlug);
  if (result.status === "not_found") {
    return notFound();
  }

  const { store } = result;
  if (result.status === "redirect") {
    const [isDraftPreview, requestHeaders] = await Promise.all([
      isPreviewRequest(store, resolvedSearchParams?.preview),
      headers(),
    ]);
    if (!result.available && !isDraftPreview) {
      return notFound();
    }
    const basePath =
      requestHeaders.get("x-storefront-base-path") ?? `/${store.slug}`;
    const target = isDraftPreview
      ? getPreviewProductPath(store.slug, result.targetSlug)
      : resolveStorefrontPath(basePath, buildProductPath(result.targetSlug));
    permanentRedirect(target);
  }

  const { product: productData } = result;

  const [isDraftPreview, recommendedData] = await Promise.all([
    isPreviewRequest(store, resolvedSearchParams?.preview),
    prisma.product.findMany({
      where: {
        storeId: store.id,
        id: { not: productData.id },
        availability: true,
      },
      orderBy: { createdAt: "desc" },
      take: 4,
      select: {
        id: true,
        slug: true,
        name: true,
        description: true,
        price: true,
        discountPrice: true,
        quantity: true,
        availability: true,
        images: {
          orderBy: { order: "asc" },
          select: { url: true, isThumbnail: true },
        },
        category: { select: { name: true } },
        options: { select: { id: true, options: true } },
      },
    }),
  ]);

  if (!productData.availability && !isDraftPreview) {
    return notFound();
  }

  const detailPageLayout = store.configuration?.pages?.find(
    (page) => page.route === "/product/[id]" || page.name === "Detail Page",
  );

  const draftLayout = detailPageLayout?.draftLayout;
  const hasDraft =
    draftLayout &&
    typeof draftLayout === "object" &&
    Object.keys(draftLayout as object).length > 0;

  const schemaVersion = store.configuration?.schemaVersion;

  const customLayout = migrateLayout(
    isDraftPreview
      ? hasDraft
        ? draftLayout
        : detailPageLayout?.layout || "{}"
      : detailPageLayout?.layout || "{}",
    schemaVersion,
  );

  const formattedProductData = mapProductForUI(productData);
  const formattedRecommendedData = recommendedData.map(mapProductForUI);

  const activeTemplateId =
    (isDraftPreview
      ? store.configuration?.draftTemplateId || store.configuration?.templateId
      : store.configuration?.templateId) || DEFAULT_TEMPLATE_ID;
  const Theme = await loadStorefrontTemplate(activeTemplateId);
  const DetailComponent = Theme.pages["product-detail"];

  if (!DetailComponent) {
    return notFound();
  }

  const canonicalUrl = getProductCanonicalUrl(store.slug, productData.slug);
  const effectivePrice = Number(
    productData.discountPrice ?? productData.price,
  );
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: productData.name,
    description: productData.description || undefined,
    image: productData.images.map((img) => img.url),
    url: canonicalUrl,
    category: productData.category?.name || undefined,
    offers: {
      "@type": "Offer",
      url: canonicalUrl,
      priceCurrency: "NGN",
      price: Number.isFinite(effectivePrice)
        ? effectivePrice.toFixed(2)
        : undefined,
      availability:
        productData.availability && productData.quantity > 0
          ? "https://schema.org/InStock"
          : "https://schema.org/OutOfStock",
      seller: {
        "@type": "Organization",
        name: store.store_name,
      },
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <DetailComponent
        storeData={{ slug: store.slug, store_name: store.store_name }}
        customLayout={customLayout}
        storeSlug={storeSlug}
        productData={formattedProductData}
        recommendedData={formattedRecommendedData}
      />
    </>
  );
}
