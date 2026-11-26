import type { Metadata } from "next";
import React from "react";
import ProductDetailView from "./components/ProductDetailPage";

export const metadata: Metadata = {
  title: "Product Details",
};

interface ProductDetailPageProps {
  params: Promise<{ productId: string }>;
}

const ProductDetailPage = async ({ params }: ProductDetailPageProps) => {
  const { productId } = await params;
  return <ProductDetailView productId={productId} />;
};

export default ProductDetailPage;
