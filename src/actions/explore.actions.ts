"use server";

import {
  getCachedExploreAllStores,
  getCachedExploreFeed,
  getCachedExploreStoresByNiche,
} from "@/src/lib/cache/queries";

// ----------------------------------------------------------------------
// SHARED TYPES
// ----------------------------------------------------------------------

export interface ExploreNiche {
  niche: string; // "Name; Description"
  total: number;
  slug: string;
  icon?: string | null;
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
  category_slug?: string | null;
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

export async function getExplorePageData(): Promise<ExplorePageData> {
  return getCachedExploreFeed();
}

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
    return await getCachedExploreStoresByNiche(input.nicheSlug, input.location);
  } catch (error) {
    console.error("[GET_STORES_BY_NICHE_ERROR]", error);
    return { success: false, stores: [], error: "Failed to load stores." };
  }
}

export interface AllStoresData {
  totalStores: number;
  stores: ExploreStore[];
}

export async function getAllStoresAction(): Promise<AllStoresData> {
  return getCachedExploreAllStores();
}
