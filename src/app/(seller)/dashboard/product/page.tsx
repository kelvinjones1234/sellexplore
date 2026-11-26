import type { Metadata } from "next";
import ProductsPage from "./components/products-page";
import { requireAuthStore } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";

export const metadata: Metadata = {
  title: "Products",
};

const ProductPage = async () => {
  let storeSlug: string | null = null;
  try {
    const auth = await requireAuthStore();
    if (auth.success) {
      if (auth.store.slug) {
        storeSlug = auth.store.slug;
      } else {
        const store = await prisma.store.findUnique({
          where: { id: auth.store.id },
          select: { slug: true },
        });
        storeSlug = store?.slug ?? null;
      }
    }
  } catch {
    storeSlug = null;
  }
  return <ProductsPage storeSlug={storeSlug} />;
};

export default ProductPage;
