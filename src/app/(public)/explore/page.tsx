import Main from "./components/Main";
import { getExplorePageData } from "@/src/actions/explore.actions";

export default async function ExplorePage() {
  const data = await getExplorePageData();

  return (
    <Main
      featuredVendors={data.featuredStores}
      niches={data.niches}
      allStoresData={{
        total_stores: data.totalStores,
        stores: data.stores,
      }}
      featuredProducts={data.featuredProducts}
      exploreBannerItems={data.banners}
      mainBanner={[]}
      featureProductBanner={[]}
      error={null}
    />
  );
}