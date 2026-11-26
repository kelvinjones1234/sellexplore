import type { Metadata } from "next";
import ProductsPage from "./components/ProductsPage";
import { getAuthStoreId } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";

export const metadata: Metadata = {
  title: "Products",
};

const ProductPage = async () => {
  let storeSlug: string | null = null;
  try {
    const storeId = await getAuthStoreId();
    const store = await prisma.store.findUnique({
      where: { id: storeId },
      select: { slug: true },
    });
    storeSlug = store?.slug ?? null;
  } catch {
    storeSlug = null;
  }
  return <ProductsPage storeSlug={storeSlug} />;
};

export default ProductPage;
