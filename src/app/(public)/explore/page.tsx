import type { Metadata } from "next";
import {
  getExplorePageData,
  type ExplorePageData,
} from "@/src/actions/explore.actions";
import { DEFAULT_EXPLORE_CONFIG } from "@/src/lib/admin/explore-shared";
import ShopConstellationLanding from "../components/shop-constellation-landing";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  try {
    const data = await getExplorePageData();
    const { seoTitle, seoDescription, seoOgImageUrl } = data.config;

    return {
      title: seoTitle,
      description: seoDescription,
      openGraph: {
        title: seoTitle,
        description: seoDescription,
        ...(seoOgImageUrl ? { images: [{ url: seoOgImageUrl }] } : {}),
      },
    };
  } catch {
    return {
      title: DEFAULT_EXPLORE_CONFIG.seoTitle,
      description: DEFAULT_EXPLORE_CONFIG.seoDescription,
    };
  }
}

export default async function ExplorePage() {
  let data: ExplorePageData = {
    config: DEFAULT_EXPLORE_CONFIG,
    featuredStores: [],
    niches: [],
    totalStores: 0,
    stores: [],
    featuredProducts: [],
    banners: [],
  };

  try {
    data = await getExplorePageData();
  } catch {
    // Render empty/safe state if DB is temporarily unreachable
  }

  return (
    <ShopConstellationLanding
      config={data.config}
      niches={data.niches}
      featuredStores={data.featuredStores}
      featuredProducts={data.featuredProducts}
      banners={data.banners}
    />
  );
}
