import { prisma } from "@/src/lib/prisma";
import type {
  AdminExploreCategoryDTO,
  AdminSpotlightData,
} from "./explore-shared";

export * from "./explore-shared";

export async function listExploreCategories(): Promise<AdminExploreCategoryDTO[]> {
  const rows = await prisma.exploreCategory.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      icon: true,
      sortOrder: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
      _count: {
        select: { products: true },
      },
    },
  });

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    icon: row.icon,
    sortOrder: row.sortOrder,
    isActive: row.isActive,
    productsCount: row._count.products,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }));
}

export async function getAdminSpotlightData(): Promise<AdminSpotlightData> {
  const now = new Date();

  const [featuredProducts, featuredStores, eligibleProducts, eligibleStores] =
    await Promise.all([
      prisma.product.findMany({
        where: { isFeatured: true },
        orderBy: [
          { featuredOrder: { sort: "asc", nulls: "last" } },
          { updatedAt: "desc" },
        ],
        select: {
          id: true,
          name: true,
          slug: true,
          price: true,
          featuredOrder: true,
          featuredUntil: true,
          exploreCategory: { select: { id: true, name: true } },
          store: {
            select: {
              id: true,
              store_name: true,
              slug: true,
              suspendedAt: true,
            },
          },
          images: {
            orderBy: [{ isThumbnail: "desc" }, { order: "asc" }],
            take: 1,
            select: { url: true },
          },
        },
      }),
      prisma.store.findMany({
        where: { isFeatured: true },
        orderBy: [
          { featuredOrder: { sort: "asc", nulls: "last" } },
          { updatedAt: "desc" },
        ],
        select: {
          id: true,
          store_name: true,
          slug: true,
          logo: true,
          maintenanceMode: true,
          suspendedAt: true,
          featuredOrder: true,
          featuredUntil: true,
          niche: { select: { name: true } },
          _count: {
            select: {
              products: { where: { availability: true, adminUnlistedAt: null } },
            },
          },
        },
      }),
      prisma.product.findMany({
        where: {
          isFeatured: false,
          availability: true,
          adminUnlistedAt: null,
          store: { suspendedAt: null },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
        select: {
          id: true,
          name: true,
          store: { select: { store_name: true } },
        },
      }),
      prisma.store.findMany({
        where: {
          isFeatured: false,
          suspendedAt: null,
        },
        orderBy: { store_name: "asc" },
        take: 100,
        select: {
          id: true,
          store_name: true,
          slug: true,
        },
      }),
    ]);

  return {
    products: featuredProducts.map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      thumbnail: p.images[0]?.url ?? null,
      price: p.price.toFixed(2),
      featuredOrder: p.featuredOrder,
      featuredUntil: p.featuredUntil ? p.featuredUntil.toISOString() : null,
      isExpired: Boolean(p.featuredUntil && p.featuredUntil <= now),
      store: {
        id: p.store.id,
        storeName: p.store.store_name,
        slug: p.store.slug,
        suspendedAt: p.store.suspendedAt
          ? p.store.suspendedAt.toISOString()
          : null,
      },
      exploreCategory: p.exploreCategory,
    })),
    stores: featuredStores.map((s) => ({
      id: s.id,
      storeName: s.store_name,
      slug: s.slug,
      logo: s.logo,
      nicheName: s.niche.name,
      productsCount: s._count.products,
      featuredOrder: s.featuredOrder,
      featuredUntil: s.featuredUntil ? s.featuredUntil.toISOString() : null,
      isExpired: Boolean(s.featuredUntil && s.featuredUntil <= now),
      maintenanceMode: s.maintenanceMode,
      suspendedAt: s.suspendedAt ? s.suspendedAt.toISOString() : null,
    })),
    eligibleProducts: eligibleProducts.map((p) => ({
      id: p.id,
      label: p.name,
      secondary: p.store.store_name,
    })),
    eligibleStores: eligibleStores.map((s) => ({
      id: s.id,
      label: s.store_name,
      secondary: `/${s.slug}`,
    })),
  };
}
