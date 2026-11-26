import { getStoresByNicheAction } from "@/src/actions/explore.actions";
import StoreByNiche from "./components/store-by-niche";

interface StoreByNichePageProps {
  params: Promise<{ nicheSlug: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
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

  return <StoreByNiche stores={result.stores} />;
}
