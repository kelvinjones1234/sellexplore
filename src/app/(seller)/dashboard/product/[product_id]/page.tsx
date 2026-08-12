import React from "react";
import ProductDetail from "./components/Main";

interface ProductDetailPageProps {
  params: Promise<{ product_id: string }>;
}

const ProductDetailPage = async ({ params }: ProductDetailPageProps) => {
  const { product_id } = await params;
  return <ProductDetail productId={product_id} />;
};

export default ProductDetailPage;
