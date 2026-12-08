"use client";

import type { ExploreStore } from "@/src/actions/explore.actions";
import {
  formatNicheSlugTitle,
  getPrimaryNiche,
} from "../../components/explore-niche-utils";
import ExploreStoreDirectory from "../../components/explore-store-directory";

interface StoreByNicheProps {
  slug?: string;
  nicheName?: string;
  nicheDescription?: string | null;
  stores: ExploreStore[];
}

const StoreByNiche = ({
  slug,
  nicheName,
  nicheDescription,
  stores,
}: StoreByNicheProps) => {
  const inferredName =
    nicheName ||
    (stores[0] ? getPrimaryNiche(stores[0].niche) : null) ||
    formatNicheSlugTitle(slug);

  const subtitle =
    nicheDescription?.trim() ||
    `Browse verified ${inferredName.toLowerCase()} merchants by name or city and check out in seconds.`;

  return (
    <ExploreStoreDirectory
      stores={stores}
      titlePrefix={inferredName}
      titleAccent="storefronts."
      subtitle={subtitle}
      searchPlaceholder={`Search ${inferredName.toLowerCase()} stores or cities...`}
      filterMode="location"
      emptyHeading={`No ${inferredName.toLowerCase()} stores yet`}
      emptyDescription="Check back soon or browse all active storefronts across SellExplore."
      secondaryLink={{ href: "/explore/stores", label: "All stores" }}
    />
  );
};

export default StoreByNiche;
