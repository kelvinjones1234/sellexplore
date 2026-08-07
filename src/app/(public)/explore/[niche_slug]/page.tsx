import { getStoresByNicheAction } from "@/src/actions/explore.actions";
import StoreByNiche from "./components/StoreByNiche";

interface StoreByNichePageProps {
  params: Promise<{ niche_slug: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function StoreByNichePage({
  params,
  searchParams,
}: StoreByNichePageProps) {
  const { niche_slug } = await params;
  const resolvedSearchParams = await searchParams;

  const location =
    typeof resolvedSearchParams.location === "string"
      ? resolvedSearchParams.location
      : undefined;

  const result = await getStoresByNicheAction({ nicheSlug: niche_slug, location });

  return <StoreByNiche stores={result.stores} />;
}