import { getCachedExploreFallback } from "@/src/lib/cache/queries";
import {
  getExplorePageData,
  type ExploreFeaturedProduct,
  type ExplorePageData,
  type ExploreStore,
} from "@/src/actions/explore.actions";
import ShopConstellationLanding from "../components/shop-constellation-landing";

export const dynamic = "force-dynamic";

export default async function ExplorePage() {
  let data: ExplorePageData = {
    featuredStores: [],
    niches: [],
    totalStores: 0,
    stores: [],
    featuredProducts: [],
    banners: [],
  };

  let storesToShow: ExploreStore[] = [];
  let productsToShow: ExploreFeaturedProduct[] = [];

  try {
    data = await getExplorePageData();
    storesToShow = data.featuredStores;
    productsToShow = data.featuredProducts;

    if (storesToShow.length === 0 || productsToShow.length === 0) {
      const fallback = await getCachedExploreFallback({
        needStores: storesToShow.length === 0,
        needProducts: productsToShow.length === 0,
      });
      if (storesToShow.length === 0) storesToShow = fallback.recentStores;
      if (productsToShow.length === 0) productsToShow = fallback.recentProducts;
    }
  } catch {
    // Render curated discovery showcase if DB is temporarily unreachable
  }

  return (
    <ShopConstellationLanding
      niches={data.niches}
      featuredStores={storesToShow}
      featuredProducts={productsToShow}
    />
  );
}
