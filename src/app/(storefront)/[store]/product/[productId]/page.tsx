// src/app/(storefront)/[store]/product/[productId]/page.tsx

import { notFound } from "next/navigation";
import { prisma } from "@/src/lib/prisma";
import ProductDetailUI from "@/src/themes/default-template/public/ProductDetailUI";

// 1. Update the interface: params is now a Promise
interface ProductPageProps {
  params: Promise<{
    store: string;      
    productId: string;  
  }>;
}

// Helper function to map Prisma data to the exact interface expected by ProductDetailUI
const mapProductForUI = (dbProduct: any) => {
  return {
    id: dbProduct.id, 
    name: dbProduct.name,
    description: dbProduct.description,
    price: Number(dbProduct.price), 
    discount_price: dbProduct.discountPrice ? Number(dbProduct.discountPrice) : null,
    quantity: dbProduct.quantity,
    category: dbProduct.category,
    images: dbProduct.images?.map((img: any) => ({ image: img.url })) || [],
    options: dbProduct.options || [],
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
      slug: storeSlug 
    },
    include: {
      configuration: {
        include: {
          pages: true 
        }
      }
    },
  });

  if (!storeData) {
    return notFound();
  }

  const detailPageLayout = storeData.configuration?.pages?.find(
    (page: any) => page.route === "/product/[id]" || page.name === "Detail Page"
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
    },
  });

  if (!productData) {
    return notFound();
  }

  // 5. Fetch recommended items
  const recommendedData = await prisma.product.findMany({
    where: {
      storeId: storeData.id,
      id: { not: productData.id } 
    },
    take: 4,
    include: { images: true }
  });

  // Map the Prisma results
  const formattedProductData = mapProductForUI(productData);
  const formattedRecommendedData = recommendedData.map(mapProductForUI);

  // 6. Render the UI
  return (
    <ProductDetailUI 
      storeData={storeData}
      customLayout={customLayout}
      productData={formattedProductData as any}
      recommendedData={formattedRecommendedData as any}
    />
  );
}