import { prisma } from "@/src/lib/prisma";
import {
  computeBannerScheduleStatus,
  normalizeExploreConfig,
  type AdminExploreBannerDTO,
  type AdminExploreCategoryDTO,
  type AdminSpotlightData,
  type ExploreConfigDTO,
} from "./explore-shared";

export * from "./explore-shared";

export async function getAdminExploreConfig(): Promise<ExploreConfigDTO> {
  const row = await prisma.exploreConfig.findUnique({
    where: { id: "default" },
  });

  if (!row) {
    return normalizeExploreConfig(null);
  }

  return normalizeExploreConfig(row as unknown as Record<string, unknown>);
}

export async function listExploreCategories(): Promise<
  AdminExploreCategoryDTO[]
> {
  const rows = await prisma.exploreCategory.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      icon: true,
      imageUrl: true,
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
    imageUrl: row.imageUrl ?? null,
    sortOrder: row.sortOrder,
    isActive: row.isActive,
    productsCount: row._count.products,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }));
}

export async function listAdminExploreBanners(): Promise<
  AdminExploreBannerDTO[]
> {
  const nowMs = Date.now();
  const rows = await prisma.exploreBanner.findMany({
    orderBy: [{ order: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      media_type: true,
      file_url: true,
      caption: true,
      subcaption: true,
      ctaLabel: true,
      link: true,
      placement: true,
      order: true,
      is_active: true,
      startsAt: true,
      endsAt: true,
      caption_color: true,
      subcaption_color: true,
      button_color: true,
      text_color: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  return rows.map((row) => ({
    id: row.id,
    media_type: row.media_type,
    file_url: row.file_url,
    caption: row.caption,
    subcaption: row.subcaption ?? null,
    ctaLabel: row.ctaLabel ?? null,
    link: row.link ?? null,
    placement: row.placement,
    order: row.order,
    is_active: row.is_active,
    startsAt: row.startsAt ? row.startsAt.toISOString() : null,
    endsAt: row.endsAt ? row.endsAt.toISOString() : null,
    scheduleStatus: computeBannerScheduleStatus(
      {
        is_active: row.is_active,
        startsAt: row.startsAt,
        endsAt: row.endsAt,
      },
      nowMs,
    ),
    caption_color: row.caption_color ?? null,
    subcaption_color: row.subcaption_color ?? null,
    button_color: row.button_color ?? null,
    text_color: row.text_color ?? null,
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
          store: { suspendedAt: null, maintenanceMode: false },
        },
        orderBy: { createdAt: "desc" },
        take: 200,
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
          maintenanceMode: false,
        },
        orderBy: { store_name: "asc" },
        take: 200,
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
