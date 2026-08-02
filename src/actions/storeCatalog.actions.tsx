"use server";

import { getServerSession } from "next-auth";
import { authOptions } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";

export interface StoreCatalogProduct {
  id: string;
  name: string;
  description: string | null;
  price: string;
  discountPrice: string | null;
  quantity: number;
  availability: boolean;
  featured: boolean;
  hotDeal: boolean;
  recent: boolean;
  categoryId: string;
  categoryName: string | null;
  image: string | null;
  optionCount: number;
  createdAt: string;
}

export interface StoreCatalogCategory {
  id: string;
  name: string;
  slug: string;
  image: string | null;
  productCount: number;
}

export interface StoreCatalogData {
  success: boolean;
  error?: string;
  storeId: string | null;
  storeName: string | null;
  products: StoreCatalogProduct[];
  categories: StoreCatalogCategory[];
  featuredProducts: StoreCatalogProduct[];
  hotDeals: StoreCatalogProduct[];
  recentProducts: StoreCatalogProduct[];
  counts: {
    products: number;
    categories: number;
    featured: number;
    hotDeals: number;
    recent: number;
  };
}

// ----------------------------------------------------------------------
// READ: Full store catalog (products + categories + featured/hot/recent)
// Scoped to either the authenticated user's own store or a provided one.
// ----------------------------------------------------------------------
export async function getStoreCatalogAction(
  storeId?: string,
): Promise<StoreCatalogData> {
  const empty = (): StoreCatalogData => ({
    success: true,
    storeId: null,
    storeName: null,
    products: [],
    categories: [],
    featuredProducts: [],
    hotDeals: [],
    recentProducts: [],
    counts: {
      products: 0,
      categories: 0,
      featured: 0,
      hotDeals: 0,
      recent: 0,
    },
  });

  try {
    let targetStoreId: string | null = storeId ?? null;

    if (!targetStoreId) {
      const session = await getServerSession(authOptions);
      if (!session?.user?.id) {
        throw new Error("Unauthorized: Please log in.");
      }
      const ownedStore = await prisma.store.findFirst({
        where: { ownerId: session.user.id },
        select: { id: true },
      });
      targetStoreId = ownedStore?.id ?? null;
    }

    if (!targetStoreId) {
      return empty();
    }

    // Fetch the products + categories for this store in parallel, projecting
    // only the fields needed. Featured/hot/recent are booleans on each row, so
    // we derive the grouped lists in-memory to avoid redundant queries.
    const [store, productRows, categoryRows] = await Promise.all([
      prisma.store.findUnique({
        where: { id: targetStoreId },
        select: { id: true, store_name: true },
      }),
      prisma.product.findMany({
        where: { storeId: targetStoreId },
        select: {
          id: true,
          name: true,
          description: true,
          price: true,
          discountPrice: true,
          quantity: true,
          availability: true,
          featured: true,
          hotDeal: true,
          recent: true,
          categoryId: true,
          category: { select: { name: true } },
          images: {
            where: { isThumbnail: true },
            take: 1,
            select: { url: true },
          },
          _count: { select: { options: true } },
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.productCategory.findMany({
        where: { storeId: targetStoreId },
        select: {
          id: true,
          name: true,
          slug: true,
          image: true,
          _count: { select: { products: true } },
        },
        orderBy: { name: "asc" },
      }),
    ]);

    const products: StoreCatalogProduct[] = productRows.map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description,
      price: p.price.toString(),
      discountPrice: p.discountPrice?.toString() ?? null,
      quantity: p.quantity,
      availability: p.availability,
      featured: p.featured,
      hotDeal: p.hotDeal,
      recent: p.recent,
      categoryId: p.categoryId,
      categoryName: p.category?.name ?? null,
      image: p.images[0]?.url ?? null,
      optionCount: p._count.options,
      createdAt: p.createdAt?.toISOString?.() ?? "",
    }));

    const categories: StoreCatalogCategory[] = categoryRows.map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      image: c.image,
      productCount: c._count.products,
    }));

    return {
      success: true,
      storeId: store?.id ?? targetStoreId,
      storeName: store?.store_name ?? null,
      products,
      categories,
      featuredProducts: products.filter((p) => p.featured),
      hotDeals: products.filter((p) => p.hotDeal),
      recentProducts: products.filter((p) => p.recent),
      counts: {
        products: products.length,
        categories: categories.length,
        featured: products.filter((p) => p.featured).length,
        hotDeals: products.filter((p) => p.hotDeal).length,
        recent: products.filter((p) => p.recent).length,
      },
    };
  } catch (error: any) {
    console.error("Error fetching store catalog:", error);
    return {
      ...empty(),
      success: false,
      error: error.message || "Failed to load store catalog.",
    };
  }
}