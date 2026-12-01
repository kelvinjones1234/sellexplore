// src/app/(storefront)/[store]/p/[productSlug]/page.tsx
//
// Canonical public product detail page (`/p/{productSlug}` on the vendor's
// subdomain). Uses tagged Data Cache queries for normal public traffic and
// bypasses cache for verified owner `?preview=1` requests.

import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, permanentRedirect } from "next/navigation";
import {
  getCachedStoreDesign,
  getCachedStoreProductBySlug,
  getCachedStoreProducts,
  getCachedStoreShellBySlug,
  getLiveDraftProductBySlug,
  getLiveDraftStoreDesign,
  isLiveDraftDesign,
  type PublicStoreProduct,
} from "@/src/lib/data-fetchers";
import {
  flattenOptions,
  formatNaira,
  Product,
} from "@/src/storefront-core/product";
import {
  DEFAULT_TEMPLATE_ID,
  loadStorefrontTemplate,
} from "@/src/templates/registry";
import { resolveTemplateRuntimeBySlug } from "@/src/lib/template-access";
import { isPreviewRequest } from "@/src/lib/preview";
import { migrateLayout } from "@/src/lib/schema-version";
import {
  buildProductPath,
  getPreviewProductPath,
  getProductCanonicalUrl,
  resolveStorefrontPath,
} from "@/src/lib/site";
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

export async function generateMetadata({
  params,
  searchParams,
}: ProductPageProps): Promise<Metadata> {
  const resolvedParams = await params;
  const resolvedSearchParams = await searchParams;
  const store = await getCachedStoreShellBySlug(resolvedParams.store);
  if (!store || store.suspendedAt) {
    return {
      title: store?.suspendedAt ? "Store Unavailable" : undefined,
      robots: { index: false, follow: false },
    };
  }

  const isDraftPreview = await isPreviewRequest(
    store.id,
    resolvedSearchParams?.preview,
  );
  const result = isDraftPreview
    ? await getLiveDraftProductBySlug(store.id, resolvedParams.productSlug)
    : await getCachedStoreProductBySlug(store.id, resolvedParams.productSlug);

  if (result.status === "unavailable") {
    return {
      title: "Product Unavailable",
      description: "This product is currently unavailable on SellExplore.",
      robots: { index: false, follow: false },
    };
  }

  if (result.status !== "found") {
    return { robots: { index: false, follow: false } };
  }

  const { product } = result;
  if (!product.availability && !isDraftPreview) {
    return { robots: { index: false, follow: false } };
  }

  const effectivePrice = product.discountPrice ?? product.price;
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

  const store = await getCachedStoreShellBySlug(storeSlug);
  if (!store) {
    return notFound();
  }
  if (store.suspendedAt) {
    return null;
  }

  const isDraftPreview = await isPreviewRequest(
    store.id,
    resolvedSearchParams?.preview,
  );

  const result = isDraftPreview
    ? await getLiveDraftProductBySlug(store.id, currentProductSlug)
    : await getCachedStoreProductBySlug(store.id, currentProductSlug);

  if (result.status === "unavailable") {
    return (
      <ProductUnavailablePage
        storeName={store.store_name}
        storeSlug={store.slug}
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

  const [design, allStoreProducts] = await Promise.all([
    isDraftPreview
      ? getLiveDraftStoreDesign(store.id)
      : getCachedStoreDesign(store.id),
    getCachedStoreProducts(store.id),
  ]);

  const recommendedData = allStoreProducts
    .filter((p) => p.id !== productData.id && p.availability)
    .slice(0, 4);

  const draftDesign =
    isDraftPreview && isLiveDraftDesign(design) ? design : null;
  const detailPageLayout = draftDesign
    ? draftDesign.pages.find(
        (page) => page.route === "/product/[id]" || page.name === "Detail Page",
      )
    : design.pages.find(
        (page) => page.route === "/product/[id]" || page.name === "Detail Page",
      );

  const draftLayout =
    draftDesign && detailPageLayout && "draftLayout" in detailPageLayout
      ? detailPageLayout.draftLayout
      : undefined;
  const hasDraft =
    draftLayout &&
    typeof draftLayout === "object" &&
    Object.keys(draftLayout as object).length > 0;

  const customLayout = migrateLayout(
    isDraftPreview
      ? hasDraft
        ? draftLayout
        : detailPageLayout?.layout || "{}"
      : detailPageLayout?.layout || "{}",
    design.schemaVersion,
  );

  const formattedProductData = mapProductForUI(productData);
  const formattedRecommendedData = recommendedData.map(mapProductForUI);

  const activeTemplateId =
    (draftDesign
      ? draftDesign.draftTemplateId || draftDesign.templateId
      : design.templateId) || DEFAULT_TEMPLATE_ID;
  const { baseTemplateSlug } =
    await resolveTemplateRuntimeBySlug(activeTemplateId);
  const Theme = await loadStorefrontTemplate(baseTemplateSlug);
  const DetailComponent = Theme.pages["product-detail"];

  if (!DetailComponent) {
    return notFound();
  }

  const canonicalUrl = getProductCanonicalUrl(store.slug, productData.slug);
  const effectivePrice = productData.discountPrice ?? productData.price;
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
