import type { Metadata } from "next";
import { JsonLd } from "@/src/components/seo/JsonLd";
import { getCachedExploreStoresByNiche } from "@/src/lib/data-fetchers";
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
import { formatNicheSlugTitle } from "../components/explore-niche-utils";
import StoreByNiche from "./components/store-by-niche";

interface StoreByNichePageProps {
  params: Promise<{ nicheSlug: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export async function generateMetadata({
  params,
}: StoreByNichePageProps): Promise<Metadata> {
  const { nicheSlug } = await params;
  const fallbackName = formatNicheSlugTitle(nicheSlug);
  const canonical = canonicalUrl(`/explore/${nicheSlug}`);

  try {
    const result = await getCachedExploreStoresByNiche(nicheSlug);
    const titleName = result.nicheName || fallbackName;
    const title = `${titleName} Stores`;
    const description = fitMetaDescription(
      result.nicheDescription,
      `Browse verified ${titleName.toLowerCase()} stores on ${SITE_NAME} with direct NGN payments and WhatsApp ordering.`,
      `Browse verified ${titleName.toLowerCase()} stores across Nigeria on ${SITE_NAME}. Enjoy direct NGN online checkout, WhatsApp ordering, and delivery.`,
    );
    const ogImage = buildFallbackOgImage(`${title} | ${SITE_NAME}`);

    return {
      title,
      description,
      alternates: {
        canonical,
      },
      robots: INDEX_ROBOTS,
      openGraph: {
        type: "website",
        title: `${title} | ${SITE_NAME}`,
        description,
        url: canonical,
        siteName: SITE_NAME,
        images: [ogImage],
      },
      twitter: {
        card: "summary_large_image",
        title: `${title} | ${SITE_NAME}`,
        description,
        images: [ogImage.url],
      },
    };
  } catch {
    const title = `${fallbackName} Stores`;
    const description = `Browse verified ${fallbackName.toLowerCase()} stores across Nigeria on ${SITE_NAME}. Enjoy direct NGN online checkout, WhatsApp ordering, and delivery.`;
    const ogImage = buildFallbackOgImage(`${title} | ${SITE_NAME}`);
    return {
      title,
      description,
      alternates: {
        canonical,
      },
      robots: INDEX_ROBOTS,
      openGraph: {
        type: "website",
        title: `${title} | ${SITE_NAME}`,
        description,
        url: canonical,
        siteName: SITE_NAME,
        images: [ogImage],
      },
      twitter: {
        card: "summary_large_image",
        title: `${title} | ${SITE_NAME}`,
        description,
        images: [ogImage.url],
      },
    };
  }
}

export default async function StoreByNichePage({
  params,
  searchParams,
}: StoreByNichePageProps) {
  const [{ nicheSlug }, resolvedSearchParams] = await Promise.all([
    params,
    searchParams,
  ]);

  const location =
    typeof resolvedSearchParams.location === "string"
      ? resolvedSearchParams.location
      : undefined;

  const result = await getCachedExploreStoresByNiche(nicheSlug, location);
  const categoryLabel = result.nicheName || formatNicheSlugTitle(nicheSlug);
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", url: canonicalUrl("/") },
    { name: "Explore", url: canonicalUrl("/explore") },
    { name: categoryLabel, url: canonicalUrl(`/explore/${nicheSlug}`) },
  ]);

  return (
    <>
      <JsonLd id="explore-niche-breadcrumb-jsonld" data={breadcrumbJsonLd} />
      <StoreByNiche
        slug={nicheSlug}
        nicheName={result.nicheName}
        nicheDescription={result.nicheDescription}
        stores={result.stores}
      />
    </>
  );
}
