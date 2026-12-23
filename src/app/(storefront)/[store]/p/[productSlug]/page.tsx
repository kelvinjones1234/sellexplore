// src/app/(storefront)/[store]/p/[productSlug]/page.tsx
//
// Canonical public product detail page (`/p/{productSlug}` on the vendor's
// subdomain). Uses tagged Data Cache queries for normal public traffic and
// bypasses cache for verified owner `?preview=1` requests.

import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, permanentRedirect } from "next/navigation";
import {
  getCachedStoreCategories,
  getCachedStoreProductBySlug,
  getCachedStoreProducts,
  getCachedStoreShellBySlug,
  getLiveDraftProductBySlug,
  getLiveDraftStoreProducts,
  resolveStorefrontDesign,
  serializePublicStore,
  type PublicStoreProduct,
} from "@/src/lib/data-fetchers";
import { buildCatalogFromStore } from "@/src/storefront-core/catalog";
import { flattenOptions, Product } from "@/src/storefront-core/product";
import {
  buildStorefrontThemeTokens,
  DEFAULT_TEMPLATE_ID,
  getTemplateManifest,
  isOS2Manifest,
  loadOS2ThemeBundle,
} from "@/src/templates/registry";
import { migrateGlobalTemplate } from "@/src/lib/schema-version";
import { extractStorefrontSurfaceCopy } from "@/src/templates/storefront-surface-settings";
import { extractOS2ThemeProps } from "@/src/lib/storefront-os2-helper";
import { OS2ThemeRenderer } from "@/src/storefront-core/os2/theme-renderer";
import { isPreviewRequest, resolvePreviewThemeId } from "@/src/lib/preview";
import {
  buildProductPath,
  getPreviewProductPath,
  resolveStorefrontPath,
} from "@/src/lib/site";
import { JsonLd } from "@/src/components/seo/JsonLd";
import {
  canonicalUrl,
  categoryCanonicalUrl,
  INDEX_ROBOTS,
  NOINDEX_ROBOTS,
  productCanonicalUrl,
  SITE_NAME,
  storeCanonicalUrl,
} from "@/src/lib/seo/config";
import {
  buildBreadcrumbJsonLd,
  buildProductJsonLd,
} from "@/src/lib/seo/jsonld";
import {
  buildFallbackOgImage,
  buildProductMetaDescription,
  buildProductMetaTitle,
} from "@/src/lib/seo/metadata";
import ProductUnavailablePage from "./unavailable";

interface ProductPageProps {
  params: Promise<{
    store: string;
    productSlug: string;
  }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const mapProductForUI = (dbProduct: PublicStoreProduct): Product => {
  return {
    id: dbProduct.id,
    slug: dbProduct.slug,
    name: dbProduct.name,
    description: dbProduct.description,
    price: dbProduct.price,
    discount_price: dbProduct.discountPrice,
    quantity: dbProduct.quantity,
    category: dbProduct.category ? { name: dbProduct.category.name } : null,
    images: dbProduct.images.map((img) => ({
      image: img.url,
      is_thumbnail: img.isThumbnail ?? false,
    })),
    options: flattenOptions(dbProduct.options),
  };
};

function getOrderedProductImageUrls(
  images: { url: string; isThumbnail?: boolean }[],
): string[] {
  const primary = images.find((img) => img.isThumbnail)?.url;
  const urls = images
    .map((img) => img.url?.trim())
    .filter((url): url is string => Boolean(url));
  if (!primary) return urls;
  return [primary, ...urls.filter((url) => url !== primary)];
}

export async function generateMetadata({
  params,
  searchParams,
}: ProductPageProps): Promise<Metadata> {
  const [resolvedParams, resolvedSearchParams] = await Promise.all([
    params,
    searchParams,
  ]);
  const store = await getCachedStoreShellBySlug(resolvedParams.store);
  if (!store || store.suspendedAt) {
    return {
      title: store?.suspendedAt ? "Store Unavailable" : undefined,
      robots: NOINDEX_ROBOTS,
    };
  }

  const [legacyPreview, verifiedPreviewThemeId] = await Promise.all([
    isPreviewRequest(store.id, resolvedSearchParams?.preview),
    resolvePreviewThemeId(store.id, resolvedSearchParams?.previewThemeId),
  ]);
  const isDraftPreview = legacyPreview || Boolean(verifiedPreviewThemeId);
  const result = isDraftPreview
    ? await getLiveDraftProductBySlug(store.id, resolvedParams.productSlug)
    : await getCachedStoreProductBySlug(store.id, resolvedParams.productSlug);

  if (result.status === "unavailable") {
    return {
      title: "Product Unavailable",
      description: `This product is currently unavailable on ${SITE_NAME}.`,
      robots: NOINDEX_ROBOTS,
    };
  }

  if (result.status !== "found") {
    return { robots: NOINDEX_ROBOTS };
  }

  const { product } = result;
  if (!product.availability && !isDraftPreview) {
    return { robots: NOINDEX_ROBOTS };
  }

  const canonical = productCanonicalUrl(store.slug, product.slug);
  const title = buildProductMetaTitle({
    productName: product.name,
    price: product.price,
    discountPrice: product.discountPrice,
    storeName: store.store_name,
  });
  const description = buildProductMetaDescription({
    name: product.name,
    description: product.description,
    price: product.price,
    discountPrice: product.discountPrice,
    storeName: store.store_name,
    categoryName: product.category?.name,
    location: store.location,
  });

  const orderedImages = getOrderedProductImageUrls(product.images);
  const ogImages =
    orderedImages.length > 0
      ? orderedImages.map((url) => ({ url, alt: product.name }))
      : [buildFallbackOgImage(`${product.name} — ${store.store_name}`)];

  return {
    title: { absolute: title },
    description,
    alternates: {
      canonical,
    },
    robots:
      isDraftPreview || store.maintenanceMode
        ? NOINDEX_ROBOTS
        : INDEX_ROBOTS,
    openGraph: {
      type: "website",
      title,
      description,
      url: canonical,
      siteName: store.store_name,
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

export default async function StoreProductPage({
  params,
  searchParams,
}: ProductPageProps) {
  const resolvedParams = await params;
  const resolvedSearchParams = await searchParams;
  const storeSlug = resolvedParams.store;
  const currentProductSlug = resolvedParams.productSlug;

  const store = await getCachedStoreShellBySlug(storeSlug);
  if (!store) {
    return notFound();
  }
  if (store.suspendedAt) {
    return null;
  }

  const { design, isDraftPreview } = await resolveStorefrontDesign(store.id, {
    previewParam: resolvedSearchParams?.preview,
    previewThemeIdParam: resolvedSearchParams?.previewThemeId,
  });

  const result = isDraftPreview
    ? await getLiveDraftProductBySlug(store.id, currentProductSlug)
    : await getCachedStoreProductBySlug(store.id, currentProductSlug);

  if (result.status === "unavailable") {
    const unavailableGlobal = migrateGlobalTemplate(
      design.globalTemplate ?? {},
      design.schemaVersion,
    ) as Record<string, unknown>;
    const unavailableManifest = getTemplateManifest(
      design.templateId || DEFAULT_TEMPLATE_ID,
    );
    const { cssVars: unavailableThemeStyles } = buildStorefrontThemeTokens({
      settingsData: unavailableGlobal,
      brandDefaults: unavailableManifest.brandDefaults,
      storeLogo: store.logo,
    });
    return (
      <ProductUnavailablePage
        storeName={store.store_name}
        storeSlug={store.slug}
        themeStyles={unavailableThemeStyles as Record<string, string>}
        surfaceCopy={extractStorefrontSurfaceCopy(unavailableGlobal)}
      />
    );
  }

  if (result.status === "not_found") {
    return notFound();
  }

  if (result.status === "redirect") {
    if (!result.available && !isDraftPreview) {
      return notFound();
    }
    const requestHeaders = await headers();
    const basePath =
      requestHeaders.get("x-storefront-base-path") ?? `/${store.slug}`;
    const target = isDraftPreview
      ? getPreviewProductPath(store.slug, result.targetSlug)
      : resolveStorefrontPath(basePath, buildProductPath(result.targetSlug));
    permanentRedirect(target);
  }

  const { product: productData } = result;
  if (!productData.availability && !isDraftPreview) {
    return notFound();
  }

  const allStoreProducts = isDraftPreview
    ? await getLiveDraftStoreProducts(store.id)
    : await getCachedStoreProducts(store.id);

  const recommendedData = allStoreProducts
    .filter((p) => p.id !== productData.id && p.availability)
    .slice(0, 4);

  const formattedProductData = mapProductForUI(productData);
  const formattedRecommendedData = recommendedData.map(mapProductForUI);

  const activeTemplateId = design.templateId || DEFAULT_TEMPLATE_ID;

  const canonicalProductUrl = productCanonicalUrl(store.slug, productData.slug);
  const orderedImages = getOrderedProductImageUrls(productData.images);
  const variants = formattedProductData.options
    .filter((opt) => opt.name.trim().length > 0)
    .map((opt) => ({
      id: opt.id,
      name: opt.name,
      price: opt.price > 0 ? opt.price : undefined,
      availability: productData.availability,
      quantity: productData.quantity,
    }));

  const productJsonLd = buildProductJsonLd({
    store: {
      slug: store.slug,
      name: store.store_name,
      url: storeCanonicalUrl(store.slug),
    },
    product: {
      id: productData.id,
      slug: productData.slug,
      name: productData.name,
      description: productData.description,
      price: productData.price,
      discountPrice: productData.discountPrice,
      availability: productData.availability,
      quantity: productData.quantity,
      images: orderedImages,
      categoryName: productData.category?.name,
      url: canonicalProductUrl,
    },
    variants,
  });

  const breadcrumbItems = [
    { name: "Home", url: canonicalUrl("/") },
    { name: "Explore", url: canonicalUrl("/explore") },
    { name: store.store_name, url: storeCanonicalUrl(store.slug) },
    ...(productData.category
      ? [
          {
            name: productData.category.name,
            url: categoryCanonicalUrl(store.slug, productData.category.slug),
          },
        ]
      : []),
    { name: productData.name, url: canonicalProductUrl },
  ];
  const breadcrumbJsonLd = buildBreadcrumbJsonLd(breadcrumbItems);

  const manifest = getTemplateManifest(activeTemplateId);
  if (!isOS2Manifest(manifest)) {
    return notFound();
  }

  const [categories, bundle] = await Promise.all([
    getCachedStoreCategories(store.id),
    loadOS2ThemeBundle(manifest.id),
  ]);
  if (!bundle) {
    return notFound();
  }
  const catalog = buildCatalogFromStore({
    id: store.id,
    store_name: store.store_name,
    products: allStoreProducts,
    categories,
  });
  const safeStoreData = serializePublicStore(
    { shell: store, design, products: allStoreProducts, categories },
    { isDraftPreview },
  );
  const os2 = extractOS2ThemeProps(
    design,
    manifest,
    "product-detail",
    "/product/[id]",
  );

  return (
    <>
      <JsonLd id="product-jsonld" data={productJsonLd} />
      <JsonLd id="product-breadcrumb-jsonld" data={breadcrumbJsonLd} />
      <OS2ThemeRenderer
        bundle={bundle}
        templateId={manifest.id}
        storeData={safeStoreData}
        catalog={catalog}
        storeSlug={storeSlug}
        navigation={os2.navigation}
        settingsData={os2.settingsData}
        headerGroup={os2.headerGroup}
        pageTemplate={os2.pageTemplate}
        footerGroup={os2.footerGroup}
        routeEntity={{
          kind: "product",
          product: formattedProductData,
          recommended: formattedRecommendedData,
        }}
        isPreview={isDraftPreview}
      />
    </>
  );
}
