"use server";

import { prisma } from "@/src/lib/prisma";
import { slugify } from "@/src/lib/slugify";

// ----------------------------------------------------------------------
// SHARED TYPES
// ----------------------------------------------------------------------

export interface ExploreNiche {
  niche: string; // "Name; Description"
  total: number;
  slug: string;
}

export interface ExploreStore {
  id: string;
  store_name: string;
  slug: string;
  logo: string | null;
  location: string;
  niche: string;
  products_count: number;
}

export interface ExploreStoreRef {
  store_name: string;
  slug: string;
  logo: string | null;
}

export interface ExploreFeaturedProduct {
  id: string;
  slug: string;
  name: string;
  store_name: string;
  store_slug: string;
  thumbnail: string;
  price: string;
  discount_price: string | null;
  has_discount: boolean;
  discount_percentage: number;
}

export interface ExploreBannerItem {
  id: string;
  media_type: string;
  file_url: string;
  caption: string;
  subcaption?: string;
  link: string;
  order: number;
  caption_color?: string;
  subcaption_color?: string;
  button_color?: string;
  text_color?: string;
}

export interface ExplorePageData {
  featuredStores: ExploreStore[];
  niches: ExploreNiche[];
  totalStores: number;
  stores: ExploreStoreRef[];
  featuredProducts: ExploreFeaturedProduct[];
  banners: ExploreBannerItem[];
}

// ----------------------------------------------------------------------
// HELPERS
// ----------------------------------------------------------------------

function resolveImageUrl(src: string | null | undefined): string | null {
  if (!src) return null;
  const trimmed = src.trim();
  if (!trimmed) return null;
  return trimmed;
}

function formatNiche(niche: { name: string; description: string }): string {
  return niche.description
    ? `${niche.name}; ${niche.description}`
    : niche.name;
}

function getThumbnail(
  images: { url: string; isThumbnail: boolean }[],
): string | null {
  const thumbnail = images.find((img) => img.isThumbnail)?.url || images[0]?.url;
  return resolveImageUrl(thumbnail);
}

// ----------------------------------------------------------------------
// EXPLORE PAGE DATA
// ----------------------------------------------------------------------

export async function getExplorePageData(): Promise<ExplorePageData> {
  const [nicheRows, storeRows, featuredProductRows, bannerRows] =
    await Promise.all([
      prisma.niche.findMany({
        select: {
          id: true,
          name: true,
          description: true,
          _count: {
            select: {
              stores: { where: { maintenanceMode: false } },
            },
          },
        },
        orderBy: { name: "asc" },
        take: 50,
      }),
      prisma.store.findMany({
        where: { adminFeatured: true, maintenanceMode: false },
        select: {
          id: true,
          store_name: true,
          slug: true,
          logo: true,
          location: true,
          niche: { select: { name: true, description: true } },
          _count: { select: { products: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 60,
      }),
      prisma.product.findMany({
        where: {
          availability: true,
          adminFeatured: true,
          images: { some: {} },
          store: { maintenanceMode: false },
        },
        select: {
          id: true,
          slug: true,
          name: true,
          price: true,
          discountPrice: true,
          images: { select: { url: true, isThumbnail: true } },
          store: { select: { store_name: true, slug: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 12,
      }),
      prisma.exploreBanner.findMany({
        where: { is_active: true },
        select: {
          id: true,
          media_type: true,
          file_url: true,
          caption: true,
          subcaption: true,
          link: true,
          order: true,
          caption_color: true,
          subcaption_color: true,
          button_color: true,
          text_color: true,
        },
        orderBy: { order: "asc" },
        take: 50,
      }),
    ]);

  const niches: ExploreNiche[] = nicheRows.map((row) => ({
    niche: formatNiche(row),
    total: row._count.stores,
    slug: slugify(row.name),
  }));

  const stores: ExploreStore[] = storeRows
    .map((row) => ({
      id: row.id,
      store_name: row.store_name,
      slug: row.slug,
      logo: resolveImageUrl(row.logo),
      location: row.location,
      niche: formatNiche(row.niche),
      products_count: row._count.products,
    }))
    .sort((a, b) => b.products_count - a.products_count);

  const featuredProducts: ExploreFeaturedProduct[] = featuredProductRows
    .filter((product) => product.images.length > 0)
    .map((product) => {
      const thumbnail = getThumbnail(product.images);
      const price = Number(product.price);
      const discountPrice = product.discountPrice
        ? Number(product.discountPrice)
        : null;
      const has_discount =
        discountPrice !== null && discountPrice > 0 && discountPrice < price;

      return {
        id: product.id,
        slug: product.slug,
        name: product.name,
        store_name: product.store.store_name,
        store_slug: product.store.slug,
        thumbnail: thumbnail || "",
        price: price.toFixed(2),
        discount_price: discountPrice !== null ? discountPrice.toFixed(2) : null,
        has_discount,
        discount_percentage: has_discount
          ? Math.round(((price - (discountPrice as number)) / price) * 100)
          : 0,
      };
    })
    .slice(0, 12);

  return {
    featuredStores: stores.slice(0, 8),
    niches,
    totalStores: storeRows.length,
    stores: storeRows.map((row) => ({
      store_name: row.store_name,
      slug: row.slug,
      logo: resolveImageUrl(row.logo),
    })),
    featuredProducts,
    banners: bannerRows.map((row) => ({
      id: row.id,
      media_type: row.media_type,
      file_url: resolveImageUrl(row.file_url) || "",
      caption: row.caption,
      subcaption: row.subcaption ?? undefined,
      link: row.link ?? "/explore",
      order: row.order,
      caption_color: row.caption_color ?? undefined,
      subcaption_color: row.subcaption_color ?? undefined,
      button_color: row.button_color ?? undefined,
      text_color: row.text_color ?? undefined,
    })),
  };
}

// ----------------------------------------------------------------------
// STORES BY NICHE
// ----------------------------------------------------------------------

export interface StoresByNicheInput {
  nicheSlug: string;
  location?: string;
}

export async function getStoresByNicheAction(input: StoresByNicheInput): Promise<{
  success: boolean;
  stores: ExploreStore[];
  error?: string;
}> {
  try {
    const { nicheSlug, location } = input;

    const niches = await prisma.niche.findMany({
      select: {
        id: true,
        name: true,
        description: true,
      },
      take: 50,
    });

    const niche = niches.find((row) => slugify(row.name) === nicheSlug);
    if (!niche) {
      return { success: false, stores: [], error: "Niche not found." };
    }

    const rows = await prisma.store.findMany({
      where: {
        nicheId: niche.id,
        adminFeatured: true,
        maintenanceMode: false,
        ...(location?.trim()
          ? { location: { contains: location.trim(), mode: "insensitive" as const } }
          : {}),
      },
      select: {
        id: true,
        store_name: true,
        slug: true,
        logo: true,
        location: true,
        niche: { select: { name: true, description: true } },
        _count: { select: { products: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 60,
    });

    return {
      success: true,
      stores: rows.map((row) => ({
        id: row.id,
        store_name: row.store_name,
        slug: row.slug,
        logo: resolveImageUrl(row.logo),
        location: row.location,
        niche: formatNiche(row.niche),
        products_count: row._count.products,
      })),
    };
  } catch (error) {
    console.error("[GET_STORES_BY_NICHE_ERROR]", error);
    return { success: false, stores: [], error: "Failed to load stores." };
  }
}

// ----------------------------------------------------------------------
// ALL STORES
// ----------------------------------------------------------------------

export interface AllStoresData {
  totalStores: number;
  stores: ExploreStore[];
}

export async function getAllStoresAction(): Promise<AllStoresData> {
  const rows = await prisma.store.findMany({
    where: { adminFeatured: true, maintenanceMode: false },
    select: {
      id: true,
      store_name: true,
      slug: true,
      logo: true,
      location: true,
      niche: { select: { name: true, description: true } },
      _count: { select: { products: true } },
    },
    orderBy: { store_name: "asc" },
    take: 60,
  });

  return {
    totalStores: rows.length,
    stores: rows.map((row) => ({
      id: row.id,
      store_name: row.store_name,
      slug: row.slug,
      logo: resolveImageUrl(row.logo),
      location: row.location,
      niche: formatNiche(row.niche),
      products_count: row._count.products,
    })),
  };
}
