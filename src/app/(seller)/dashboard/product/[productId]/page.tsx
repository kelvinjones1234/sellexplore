import React from "react";
import ProductDetailView from "./components/ProductDetailPage";

interface ProductDetailPageProps {
  params: Promise<{ productId: string }>;
}

const ProductDetailPage = async ({ params }: ProductDetailPageProps) => {
  const { productId } = await params;
  return <ProductDetailView productId={productId} />;
};

export default ProductDetailPage;
