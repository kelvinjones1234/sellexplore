import type { Metadata } from "next";
import type { AllStoresData } from "@/src/actions/explore.actions";
import { JsonLd } from "@/src/components/seo/JsonLd";
import { getCachedExploreAllStores } from "@/src/lib/data-fetchers";
import {
  canonicalUrl,
  INDEX_ROBOTS,
  SITE_NAME,
} from "@/src/lib/seo/config";
import { buildBreadcrumbJsonLd } from "@/src/lib/seo/jsonld";
import { buildFallbackOgImage } from "@/src/lib/seo/metadata";
import StoreDirectoryPage from "./components/store-directory-page";

export const dynamic = "force-dynamic";

const STORES_TITLE = "All Stores";
const STORES_DESCRIPTION =
  "Browse verified Nigerian independent storefronts on Riff by store name, city, or shopping category with direct online checkout and delivery.";
const STORES_CANONICAL = canonicalUrl("/explore/stores");
const STORES_OG_IMAGE = buildFallbackOgImage(`${STORES_TITLE} | ${SITE_NAME}`);

export const metadata: Metadata = {
  title: STORES_TITLE,
  description: STORES_DESCRIPTION,
  alternates: {
    canonical: STORES_CANONICAL,
  },
  robots: INDEX_ROBOTS,
  openGraph: {
    type: "website",
    title: `${STORES_TITLE} | ${SITE_NAME}`,
    description: STORES_DESCRIPTION,
    url: STORES_CANONICAL,
    siteName: SITE_NAME,
    images: [STORES_OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: `${STORES_TITLE} | ${SITE_NAME}`,
    description: STORES_DESCRIPTION,
    images: [STORES_OG_IMAGE.url],
  },
};

export default async function StoresPage() {
  let data: AllStoresData = {
    totalStores: 0,
    stores: [],
  };

  try {
    data = await getCachedExploreAllStores();
  } catch {
    // Render empty/safe state if DB is temporarily unreachable
  }

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", url: canonicalUrl("/") },
    { name: "Explore", url: canonicalUrl("/explore") },
    { name: STORES_TITLE, url: STORES_CANONICAL },
  ]);

  return (
    <>
      <JsonLd id="explore-stores-breadcrumb-jsonld" data={breadcrumbJsonLd} />
      <StoreDirectoryPage
        totalStores={data.totalStores}
        vendors={data.stores}
      />
    </>
  );
}
