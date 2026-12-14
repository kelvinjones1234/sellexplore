import type { Metadata } from "next";
import type { ExplorePageData } from "@/src/actions/explore.actions";
import { JsonLd } from "@/src/components/seo/JsonLd";
import { DEFAULT_EXPLORE_CONFIG } from "@/src/lib/admin/explore-shared";
import { getCachedExploreFeed } from "@/src/lib/data-fetchers";
import {
  canonicalUrl,
  INDEX_ROBOTS,
  SITE_NAME,
} from "@/src/lib/seo/config";
import { buildBreadcrumbJsonLd } from "@/src/lib/seo/jsonld";
import {
  buildFallbackOgImage,
  fitMetaDescription,
} from "@/src/lib/seo/metadata";
import ShopConstellationLanding from "../components/shop-constellation-landing";

export const dynamic = "force-dynamic";

const DEFAULT_EXPLORE_SEO_TITLE = "Explore Stores & Products";
const DEFAULT_EXPLORE_SEO_DESCRIPTION =
  "Discover verified Nigerian brands, independent online storefronts, and trending products across fashion, beauty, electronics, and more on Riff.";

function resolveExploreTitle(rawTitle?: string | null): Metadata["title"] {
  const trimmed = rawTitle?.trim();
  if (
    !trimmed ||
    trimmed === DEFAULT_EXPLORE_CONFIG.seoTitle ||
    trimmed.toLowerCase().includes("sellexplore")
  ) {
    return DEFAULT_EXPLORE_SEO_TITLE;
  }
  return trimmed.includes("|") ? { absolute: trimmed } : trimmed;
}

function resolveExploreDescription(rawDesc?: string | null): string {
  const trimmed = rawDesc?.trim();
  if (
    !trimmed ||
    trimmed === DEFAULT_EXPLORE_CONFIG.seoDescription ||
    trimmed.toLowerCase().includes("sellexplore")
  ) {
    return DEFAULT_EXPLORE_SEO_DESCRIPTION;
  }
  return fitMetaDescription(
    trimmed,
    `Browse verified Nigerian stores and products on ${SITE_NAME}.`,
    DEFAULT_EXPLORE_SEO_DESCRIPTION,
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const canonical = canonicalUrl("/explore");

  try {
    const data = await getCachedExploreFeed();
    const { seoTitle, seoDescription, seoOgImageUrl } = data.config;
    const title = resolveExploreTitle(seoTitle);
    const resolvedTitleText =
      typeof title === "string"
        ? `${title} | ${SITE_NAME}`
        : DEFAULT_EXPLORE_SEO_TITLE;
    const description = resolveExploreDescription(seoDescription);
    const ogImages = seoOgImageUrl
      ? [{ url: seoOgImageUrl, alt: resolvedTitleText }]
      : [buildFallbackOgImage(resolvedTitleText)];

    return {
      title,
      description,
      alternates: {
        canonical,
      },
      robots: INDEX_ROBOTS,
      openGraph: {
        type: "website",
        title: resolvedTitleText,
        description,
        url: canonical,
        siteName: SITE_NAME,
        images: ogImages,
      },
      twitter: {
        card: "summary_large_image",
        title: resolvedTitleText,
        description,
        images: ogImages.map((img) => img.url),
      },
    };
  } catch {
    const fallbackImage = buildFallbackOgImage(
      `${DEFAULT_EXPLORE_SEO_TITLE} | ${SITE_NAME}`,
    );
    return {
      title: DEFAULT_EXPLORE_SEO_TITLE,
      description: DEFAULT_EXPLORE_SEO_DESCRIPTION,
      alternates: {
        canonical,
      },
      robots: INDEX_ROBOTS,
      openGraph: {
        type: "website",
        title: `${DEFAULT_EXPLORE_SEO_TITLE} | ${SITE_NAME}`,
        description: DEFAULT_EXPLORE_SEO_DESCRIPTION,
        url: canonical,
        siteName: SITE_NAME,
        images: [fallbackImage],
      },
      twitter: {
        card: "summary_large_image",
        title: `${DEFAULT_EXPLORE_SEO_TITLE} | ${SITE_NAME}`,
        description: DEFAULT_EXPLORE_SEO_DESCRIPTION,
        images: [fallbackImage.url],
      },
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
    data = await getCachedExploreFeed();
  } catch {
    // Render empty/safe state if DB is temporarily unreachable
  }

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", url: canonicalUrl("/") },
    { name: "Explore", url: canonicalUrl("/explore") },
  ]);

  return (
    <>
      <JsonLd id="explore-breadcrumb-jsonld" data={breadcrumbJsonLd} />
      <ShopConstellationLanding
        config={data.config}
        niches={data.niches}
        featuredStores={data.featuredStores}
        featuredProducts={data.featuredProducts}
        banners={data.banners}
      />
    </>
  );
}
