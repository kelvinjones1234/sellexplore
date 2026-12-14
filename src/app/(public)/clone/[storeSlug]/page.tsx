import type { Metadata } from "next";
import { permanentRedirect } from "next/navigation";
import { NOINDEX_ROBOTS } from "@/src/lib/seo/config";

export const metadata: Metadata = {
  robots: NOINDEX_ROBOTS,
};

type RawSearchParams = Record<string, string | string[] | undefined>;

export default async function LegacyCloneRedirectPage({
  params,
  searchParams,
}: {
  params: Promise<{ storeSlug: string }>;
  searchParams: Promise<RawSearchParams>;
}) {
  const [{ storeSlug }, query] = await Promise.all([params, searchParams]);

  const urlSearchParams = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (typeof value === "string") {
      urlSearchParams.set(key, value);
    } else if (Array.isArray(value)) {
      for (const item of value) {
        if (typeof item === "string") {
          urlSearchParams.append(key, item);
        }
      }
    }
  }

  const queryString = urlSearchParams.toString();
  const destination = `/wholesale/${encodeURIComponent(storeSlug)}${
    queryString ? `?${queryString}` : ""
  }`;

  permanentRedirect(destination);
}
