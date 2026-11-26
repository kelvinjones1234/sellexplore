import type { Metadata } from "next";
import ProductDetailView from "./components/product-detail-page";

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
