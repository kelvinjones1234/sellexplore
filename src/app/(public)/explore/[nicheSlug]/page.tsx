import type { Metadata } from "next";
import { getStoresByNicheAction } from "@/src/actions/explore.actions";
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

  try {
    const result = await getStoresByNicheAction({ nicheSlug });
    const titleName = result.nicheName || fallbackName;
    const description =
      result.nicheDescription?.trim() ||
      `Browse verified ${titleName.toLowerCase()} stores on SellExplore.`;

    return {
      title: `${titleName} Stores — SellExplore`,
      description,
    };
  } catch {
    return {
      title: `${fallbackName} Stores — SellExplore`,
      description: `Browse verified ${fallbackName.toLowerCase()} stores on SellExplore.`,
    };
  }
}

export default async function StoreByNichePage({
  params,
  searchParams,
}: StoreByNichePageProps) {
  const { nicheSlug } = await params;
  const resolvedSearchParams = await searchParams;

  const location =
    typeof resolvedSearchParams.location === "string"
      ? resolvedSearchParams.location
      : undefined;

  const result = await getStoresByNicheAction({ nicheSlug, location });

  return (
    <StoreByNiche
      slug={nicheSlug}
      nicheName={result.nicheName}
      nicheDescription={result.nicheDescription}
      stores={result.stores}
    />
  );
}
