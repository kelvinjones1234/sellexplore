"use client";

import type { ExploreStore } from "@/src/actions/explore.actions";
import ExploreStoreDirectory from "../../components/explore-store-directory";

export type Stores = ExploreStore;

interface StoreDirectoryPageProps {
  totalStores: number;
  vendors: Stores[];
}

const StoreDirectoryPage = ({
  totalStores,
  vendors,
}: StoreDirectoryPageProps) => {
  return (
    <ExploreStoreDirectory
      stores={vendors}
      totalCount={totalStores}
      titlePrefix="Every storefront"
      titleAccent="worth knowing."
      subtitle="Browse verified merchants by name, city, or category and check out in seconds."
      searchPlaceholder="Search stores, cities, or categories..."
      filterMode="niche"
      emptyHeading="No stores listed yet"
      emptyDescription="Check back soon — new independent stores go live every day."
    />
  );
};

export default StoreDirectoryPage;
