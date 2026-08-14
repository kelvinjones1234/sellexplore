"use client";

import React from "react";
import ExploreAdsBanner from "./ExploreAdsBanner";
import Collections from "./Collections";
import FeaturedStores from "./FeaturedStores";
import FeaturedProducts from "./FeaturedProducts";
import type {
  ExploreNiche,
  ExploreStoreRef,
  ExploreFeaturedProduct,
  ExploreBannerItem,
} from "@/src/actions/explore.actions";

// --- Shared UI types (adapted to the explore "server action" DTOs) ---

export interface FeaturedVendor {
  id: string;
  store_name: string;
  slug: string;
  logo: string | null;
  location: string;
  niche: string;
  products_count: number;
}

export type Niche = ExploreNiche;

export type AllStoresResponse = {
  total_stores: number;
  stores: ExploreStoreRef[];
};

export type FeaturedProduct = ExploreFeaturedProduct;

export type BannerItem = ExploreBannerItem;

export interface BannerResponse {
  id: string;
  name: string;
  placement: string;
  items: BannerItem[];
}

interface Banner {
  image: string;
  heading: string;
  text: string;
}

interface ShopContentProps {
  featuredProducts: FeaturedProduct[];
  featuredVendors: FeaturedVendor[];
  niches: Niche[];
  mainBanner: Banner[];
  featureProductBanner: Banner[];
  exploreBannerItems?: BannerItem[];
  allStoresData?: AllStoresResponse | null;
  error?: string | null;
}

const ExploreHomePage = ({
  featuredProducts,
  featuredVendors,
  niches,
  allStoresData,
  error,
  exploreBannerItems,
}: ShopContentProps) => {
  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-red-500">Error: {error}</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--color-bg-primary)]">
      <ExploreAdsBanner items={exploreBannerItems ?? []} />

      <div className="relative z-10 max-w-[1200px] mx-auto px-4 pt-8 pb-6 sm:px-6 lg:px-8">
        <Collections allStoresData={allStoresData} niches={niches} />

        <FeaturedProducts products={featuredProducts} />

        <FeaturedStores vendors={featuredVendors} />
      </div>
    </div>
  );
};

export default ExploreHomePage;
