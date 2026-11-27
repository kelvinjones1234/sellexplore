import type { Prisma } from "@prisma/client";
import { prisma } from "@/src/lib/prisma";

export const ADMIN_PRODUCT_STATUSES = [
  "all",
  "listed",
  "draft",
  "admin_unlisted",
] as const;
export type AdminProductStatusFilter =
  (typeof ADMIN_PRODUCT_STATUSES)[number];

export const ADMIN_PRODUCT_FEATURED_FILTERS = [
  "all",
  "featured",
  "not_featured",
] as const;
export type AdminProductFeaturedFilter =
  (typeof ADMIN_PRODUCT_FEATURED_FILTERS)[number];

export type ComputedProductStatus = "listed" | "draft" | "admin_unlisted";

export interface AdminProductListItem {
  id: string;
  name: string;
  slug: string;
  thumbnail: string | null;
  price: string;
  discountPrice: string | null;
  quantity: number;
  availability: boolean;
  status: ComputedProductStatus;
  adminUnlistedAt: string | null;
  adminUnlistedReason: string | null;
  adminUnlistedBy: {
    id: string;
    name: string;
    email: string;
  } | null;
  isFeatured: boolean;
  featuredOrder: number | null;
  featuredUntil: string | null;
  isSpotlightActive: boolean;
  exploreCategory: {
    id: string;
    name: string;
    slug: string;
  } | null;
  category: {
    id: string;
    name: string;
  };
  store: {
    id: string;
    storeName: string;
    slug: string;
    suspendedAt: string | null;
  };
  createdAt: string;
}

export interface AdminProductFilterOptions {
  categories: Array<{ id: string; name: string; slug: string }>;
  stores: Array<{ id: string; storeName: string; slug: string }>;
}

export interface QueryAdminProductsParams {
  page?: number;
  pageSize?: number;
  q?: string;
  status?: string;
  featured?: string;
  category?: string;
  store?: string;
}

export interface QueryAdminProductsResult {
  items: AdminProductListItem[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

export function parseProductStatusFilter(
  raw?: string | null,
): AdminProductStatusFilter {
  const val = raw?.trim().toLowerCase();
  if (
    val === "listed" ||
    val === "draft" ||
    val === "admin_unlisted" ||
    val === "all"
  ) {
    return val;
  }
  return "all";
}

export function parseProductFeaturedFilter(
  raw?: string | null,
): AdminProductFeaturedFilter {
  const val = raw?.trim().toLowerCase();
  if (val === "featured" || val === "not_featured" || val === "all") {
    return val;
  }
  return "all";
}

export function computeProductStatus(product: {
  adminUnlistedAt: Date | null;
  availability: boolean;
}): ComputedProductStatus {
  if (product.adminUnlistedAt) return "admin_unlisted";
  if (product.availability) return "listed";
  return "draft";
}

export function isSpotlightActiveNow(
  isFeatured: boolean,
  featuredUntil: Date | null,
  now = new Date(),
): boolean {
  if (!isFeatured) return false;
  if (!featuredUntil) return true;
  return featuredUntil > now;
}

export async function getAdminProductFilterOptions(): Promise<AdminProductFilterOptions> {
  const [categories, stores] = await Promise.all([
    prisma.exploreCategory.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true, slug: true },
      take: 100,
    }),
    prisma.store.findMany({
      orderBy: { store_name: "asc" },
      select: { id: true, store_name: true, slug: true },
      take: 250,
    }),
  ]);

  return {
    categories,
    stores: stores.map((s) => ({
      id: s.id,
      storeName: s.store_name,
      slug: s.slug,
    })),
  };
}

export async function queryAdminProducts(
  params: QueryAdminProductsParams = {},
): Promise<QueryAdminProductsResult> {
  const page = Math.max(1, Math.floor(params.page ?? 1));
  const pageSize = Math.min(100, Math.max(1, Math.floor(params.pageSize ?? 20)));

  const status = parseProductStatusFilter(params.status);
  const featured = parseProductFeaturedFilter(params.featured);
  const q = params.q?.trim() ?? "";
  const category = params.category?.trim() ?? "all";
  const store = params.store?.trim() ?? "all";

  const andClauses: Prisma.ProductWhereInput[] = [];

  if (q) {
    andClauses.push({
      OR: [
        { id: q },
        { name: { contains: q, mode: "insensitive" } },
        { slug: { contains: q, mode: "insensitive" } },
        { store: { store_name: { contains: q, mode: "insensitive" } } },
        { store: { slug: { contains: q, mode: "insensitive" } } },
      ],
    });
  }

  if (status === "admin_unlisted") {
    andClauses.push({ adminUnlistedAt: { not: null } });
  } else if (status === "listed") {
    andClauses.push({ adminUnlistedAt: null, availability: true });
  } else if (status === "draft") {
    andClauses.push({ adminUnlistedAt: null, availability: false });
  }

  if (featured === "featured") {
    andClauses.push({ isFeatured: true });
  } else if (featured === "not_featured") {
    andClauses.push({ isFeatured: false });
  }

  if (store && store !== "all") {
    andClauses.push({ storeId: store });
  }

  if (category && category !== "all") {
    const matchedExploreCategory = await prisma.exploreCategory.findUnique({
      where: { id: category },
      select: { id: true, name: true },
    });
    if (matchedExploreCategory) {
      andClauses.push({
        OR: [
          { exploreCategoryId: matchedExploreCategory.id },
          {
            exploreCategoryId: null,
            store: {
              niche: {
                name: {
                  equals: matchedExploreCategory.name,
                  mode: "insensitive",
                },
              },
            },
          },
        ],
      });
    } else {
      andClauses.push({ exploreCategoryId: category });
    }
  }

  const where: Prisma.ProductWhereInput =
    andClauses.length > 0 ? { AND: andClauses } : {};

  const now = new Date();

  const [total, rows] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        name: true,
        slug: true,
        price: true,
        discountPrice: true,
        quantity: true,
        availability: true,
        adminUnlistedAt: true,
        adminUnlistedReason: true,
        adminUnlistedBy: {
          select: { id: true, name: true, email: true },
        },
        isFeatured: true,
        featuredOrder: true,
        featuredUntil: true,
        createdAt: true,
        exploreCategory: {
          select: { id: true, name: true, slug: true },
        },
        category: {
          select: { id: true, name: true },
        },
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
  ]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return {
    items: rows.map((row) => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      thumbnail: row.images[0]?.url ?? null,
      price: row.price.toFixed(2),
      discountPrice: row.discountPrice ? row.discountPrice.toFixed(2) : null,
      quantity: row.quantity,
      availability: row.availability,
      status: computeProductStatus({
        adminUnlistedAt: row.adminUnlistedAt,
        availability: row.availability,
      }),
      adminUnlistedAt: row.adminUnlistedAt
        ? row.adminUnlistedAt.toISOString()
        : null,
      adminUnlistedReason: row.adminUnlistedReason ?? null,
      adminUnlistedBy: row.adminUnlistedBy,
      isFeatured: row.isFeatured,
      featuredOrder: row.featuredOrder,
      featuredUntil: row.featuredUntil ? row.featuredUntil.toISOString() : null,
      isSpotlightActive: isSpotlightActiveNow(
        row.isFeatured,
        row.featuredUntil,
        now,
      ),
      exploreCategory: row.exploreCategory,
      category: row.category,
      store: {
        id: row.store.id,
        storeName: row.store.store_name,
        slug: row.store.slug,
        suspendedAt: row.store.suspendedAt
          ? row.store.suspendedAt.toISOString()
          : null,
      },
      createdAt: row.createdAt.toISOString(),
    })),
    pagination: {
      page,
      pageSize,
      total,
      totalPages,
    },
  };
}
