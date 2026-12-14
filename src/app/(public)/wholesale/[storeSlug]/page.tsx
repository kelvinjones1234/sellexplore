import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { StoreIcon } from "@/src/components/icons";
import { getServerAuthSession } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";
import {
  canonicalUrl,
  NOINDEX_ROBOTS,
  SITE_NAME,
} from "@/src/lib/seo/config";
import {
  buildFallbackOgImage,
  fitMetaDescription,
} from "@/src/lib/seo/metadata";
import {
  isValidWholesaleRoundTo,
  parseNonNegativeMinorUnits,
  type WholesaleMarkupType,
  type WholesaleRoundTo,
} from "@/src/lib/wholesale/pricing";
import {
  evaluatePublicWholesalerAvailability,
  loadPublicWholesaleCloneData,
} from "@/src/lib/wholesale/public-catalog";
import WholesaleImportClient, {
  type WholesaleImportInitialState,
} from "./components/wholesale-import-client";

export const dynamic = "force-dynamic";

type RawSearchParams = Record<string, string | string[] | undefined>;

function readFirstParam(
  params: RawSearchParams,
  key: string,
): string | undefined {
  const val = params[key];
  if (typeof val === "string") return val;
  if (Array.isArray(val)) return val[0];
  return undefined;
}

const getWholesalerMetaBySlug = cache(async (normalizedSlug: string) => {
  if (!normalizedSlug) return null;
  return prisma.store.findUnique({
    where: { slug: normalizedSlug },
    select: {
      slug: true,
      store_name: true,
      logo: true,
      coverImage: true,
      location: true,
      wholesaleNote: true,
      isApprovedWholesaler: true,
      isWholesaleSource: true,
      suspendedAt: true,
      maintenanceMode: true,
    },
  });
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ storeSlug: string }>;
}): Promise<Metadata> {
  const { storeSlug } = await params;
  const normalizedSlug = storeSlug.trim().toLowerCase();
  const store = await getWholesalerMetaBySlug(normalizedSlug);

  const availability = evaluatePublicWholesalerAvailability(store);
  if (!availability.available || !store) {
    return {
      title: "Wholesale Catalog Unavailable",
      description: "This wholesale catalog is not currently open for import.",
      robots: NOINDEX_ROBOTS,
    };
  }

  const title = `Import ${store.store_name} Wholesale Catalog`;
  const fullTitle = `${title} | ${SITE_NAME}`;
  const locationClause = store.location ? ` (${store.location})` : "";
  const description = fitMetaDescription(
    store.wholesaleNote,
    `Preview wholesale prices from ${store.store_name}${locationClause}, set your markup, and import products straight to your ${SITE_NAME} store.`,
    `Preview wholesale prices from ${store.store_name}${locationClause}, set your profit markup, and import live wholesale stock straight to your ${SITE_NAME} store.`,
  );
  const ogImageUrl = store.coverImage || store.logo;
  const ogImages = ogImageUrl
    ? [{ url: ogImageUrl, alt: fullTitle }]
    : [buildFallbackOgImage(fullTitle)];

  return {
    title,
    description,
    robots: NOINDEX_ROBOTS,
    openGraph: {
      type: "website",
      title: fullTitle,
      description,
      url: canonicalUrl(`/wholesale/${store.slug}`),
      siteName: SITE_NAME,
      images: ogImages,
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: ogImages.map((img) => img.url),
    },
  };
}

export default async function PublicCloneCatalogPage({
  params,
  searchParams,
}: {
  params: Promise<{ storeSlug: string }>;
  searchParams: Promise<RawSearchParams>;
}) {
  const [{ storeSlug }, query, session] = await Promise.all([
    params,
    searchParams,
    getServerAuthSession(),
  ]);

  const providedCode = readFirstParam(query, "code") ?? "";
  const data = await loadPublicWholesaleCloneData({
    storeSlug,
    providedCode,
    viewerUserId: session?.user?.id ?? null,
    viewerRole: session?.user?.role ?? null,
  });

  if (data.status === "unavailable") {
    const titleByReason = {
      not_found: "Wholesale store not found",
      suspended: "Wholesale catalog unavailable",
      maintenance: `${data.storeName ?? "This store"} is under maintenance`,
      disabled: `${data.storeName ?? "This store"} is not open for wholesale`,
    } as const;

    const descriptionByReason = {
      not_found:
        "We could not find a supplier with that link. Double-check the URL or explore active stores on SellExplore.",
      suspended:
        "This wholesale catalog is currently suspended and cannot be imported.",
      maintenance:
        "The supplier has temporarily paused their storefront. Please check back shortly.",
      disabled:
        "The store owner has not enabled wholesale reselling for this catalog.",
    } as const;

    return (
      <div className="w-full max-w-[480px] mx-auto px-3 sm:px-6 pt-10 sm:pt-16 pb-[calc(96px+env(safe-area-inset-bottom))]">
        <section className="dash-card !shadow-none p-6 sm:p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] mx-auto flex items-center justify-center text-[var(--dash-ink-tertiary)]">
            <StoreIcon className="w-5 h-5" strokeWidth={1.6} aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h1 className="dash-section-title text-[18px]">
              {titleByReason[data.reason]}
            </h1>
            <p className="dash-body-sm">
              {descriptionByReason[data.reason]}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <Link
              href="/explore/stores"
              className="dash-btn-primary !shadow-none flex-1 min-h-[42px] px-4 inline-flex items-center justify-center gap-1.5"
            >
              <span>Browse stores</span>
            </Link>
            <Link
              href="/"
              className="dash-btn-secondary flex-1 min-h-[42px] px-4 inline-flex items-center justify-center"
            >
              Go home
            </Link>
          </div>
        </section>
      </div>
    );
  }

  const rawMode = readFirstParam(query, "mode");
  const mode: "all" | "pick" = rawMode === "pick" ? "pick" : "all";

  const rawIds = readFirstParam(query, "ids");
  const selectedIds = rawIds
    ? rawIds
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean)
    : [];

  const existingMarkup =
    data.viewer.authState === "has_store"
      ? data.viewer.existingLinkMarkup
      : null;

  const rawMarkupType = readFirstParam(query, "markupType")?.toUpperCase();
  const markupType: WholesaleMarkupType =
    rawMarkupType === "PERCENT" || rawMarkupType === "FIXED"
      ? rawMarkupType
      : existingMarkup?.markupType ?? "FIXED";

  const rawMarkupValue = readFirstParam(query, "markupValue");
  const validQueryMarkup =
    rawMarkupValue && parseNonNegativeMinorUnits(rawMarkupValue) !== null
      ? rawMarkupValue.trim()
      : null;
  const markupValue =
    validQueryMarkup ??
    (existingMarkup ? String(existingMarkup.markupValue) : "2000");

  const rawRoundTo = Number(readFirstParam(query, "roundTo"));
  const roundTo: WholesaleRoundTo = isValidWholesaleRoundTo(rawRoundTo)
    ? rawRoundTo
    : existingMarkup?.roundTo ?? 0;

  const rawSyncPrice = readFirstParam(query, "syncPrice");
  const autoSyncPrice =
    rawSyncPrice === "1"
      ? true
      : rawSyncPrice === "0"
        ? false
        : existingMarkup?.autoSyncPrice ?? false;

  const initialState: WholesaleImportInitialState = {
    mode,
    selectedIds,
    markupType,
    markupValue,
    roundTo,
    code: providedCode.trim(),
    autoSyncPrice,
  };

  return (
    <WholesaleImportClient
      wholesaler={data.wholesaler}
      initialUnlocked={data.isUnlocked}
      initialCodeError={data.initialCodeError}
      initialProducts={data.products}
      viewer={data.viewer}
      initialState={initialState}
    />
  );
}
