// src/app/(storefront)/[store]/product/[productId]/page.tsx

import { notFound } from "next/navigation";
import { prisma } from "@/src/lib/prisma";
import { flattenOptions, Product } from "@/src/themes/default-template/public/product";
import { PublicRegistry } from "@/src/themes/registry";

// 1. Update the interface: params is now a Promise
interface ProductPageProps {
  params: Promise<{
    store: string;
    productId: string;
  }>;
}

// Helper function to map Prisma data to the exact interface expected by ProductDetailUI
interface DbProductForUI {
  id: string;
  name: string;
  description: string | null;
  price: { toString(): string };
  discountPrice: { toString(): string } | null;
  quantity: number;
  category: { name: string } | null;
  colors?: string[];
  length?: string;
  images?: { url: string; isThumbnail: boolean }[];
  options?: { id: string; options: string[] }[];
}

const mapProductForUI = (dbProduct: DbProductForUI): Product => {
  return {
    id: dbProduct.id,
    name: dbProduct.name,
    description: dbProduct.description,
    price: Number(dbProduct.price),
    discount_price: dbProduct.discountPrice ? Number(dbProduct.discountPrice) : null,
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

export default async function StoreProductPage({ params }: ProductPageProps) {
  // 2. Await the params Promise BEFORE accessing its properties
  const resolvedParams = await params;

  // Extract the variables safely
  const storeSlug = resolvedParams.store;
  const currentProductId = resolvedParams.productId;

  // 3. Fetch the store using the unwrapped slug
  const storeData = await prisma.store.findUnique({
    where: {
      slug: storeSlug,
    },
    include: {
      configuration: {
        include: {
          pages: true,
        },
      },
    },
  });

  if (!storeData) {
    return notFound();
  }

  const detailPageLayout = storeData.configuration?.pages?.find(
    (page) => page.route === "/product/[id]" || page.name === "Detail Page",
  );

  const customLayout = detailPageLayout?.layout || "{}";

  // 4. Fetch the actual product data using the unwrapped productId
  const productData = await prisma.product.findUnique({
    where: {
      id: currentProductId,
      storeId: storeData.id,
    },
    include: {
      images: true,
      category: true,
      options: true,
    },
  });

  if (!productData) {
    return notFound();
  }

  // 5. Fetch recommended items
  const recommendedData = await prisma.product.findMany({
    where: {
      storeId: storeData.id,
      id: { not: productData.id },
    },
    take: 4,
    include: { images: true, category: true },
  });

  // Map the Prisma results
  const formattedProductData = mapProductForUI(productData);
  const formattedRecommendedData = recommendedData.map(mapProductForUI);

  // 6. Resolve the detail page component from the store's theme registry
  const templateId =
    storeData.configuration?.templateId || "default-template";
  const Theme =
    PublicRegistry[templateId as keyof typeof PublicRegistry] ||
    PublicRegistry["default-template"];
  const DetailComponent =
    Theme.pages["product-detail"] || PublicRegistry["default-template"].pages["product-detail"];

  if (!DetailComponent) {
    return notFound();
  }

  // 7. Render the UI
  return (
    <DetailComponent
      storeData={storeData}
      customLayout={customLayout}
      storeSlug={storeSlug}
      productData={formattedProductData}
      recommendedData={formattedRecommendedData}
    />
  );
}