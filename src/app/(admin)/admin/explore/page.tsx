import Link from "next/link";
import type { Metadata } from "next";
import { requireAdminPage } from "@/src/lib/auth";
import {
  getAdminExploreConfig,
  getAdminSpotlightData,
  listAdminExploreBanners,
  listExploreCategories,
} from "@/src/lib/admin/explore";
import { ArrowUpRightIcon, ShieldCheckIcon } from "@/src/components/icons";
import AdminPageHeader from "../components/admin-page-header";
import ExploreCurationClient, {
  type ExploreAdminTab,
} from "../components/explore-curation-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Explore Curation",
};

function firstString(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

function parseTab(raw: string): ExploreAdminTab {
  switch (raw) {
    case "categories":
    case "spotlight":
    case "banners":
    case "seo":
      return raw;
    default:
      return "layout";
  }
}

export default async function AdminExplorePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [actor, params] = await Promise.all([
    requireAdminPage(["SUPER_ADMIN", "MODERATOR"]),
    searchParams,
  ]);

  const initialTab = parseTab(firstString(params.tab).trim().toLowerCase());

  const [initialConfig, initialCategories, initialSpotlight, initialBanners] =
    await Promise.all([
      getAdminExploreConfig(),
      listExploreCategories(),
      getAdminSpotlightData(),
      listAdminExploreBanners(),
    ]);

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="Explore Console"
        subtitle="Manage /explore hero copy, section ordering, categories, Spotlight placements, banners, and SEO."
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            {actor.role !== "SUPER_ADMIN" && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] text-[var(--dash-ink-secondary)]">
                <ShieldCheckIcon className="w-3.5 h-3.5" />
                Read-only (Moderator)
              </span>
            )}
            <Link
              href="/explore"
              target="_blank"
              rel="noopener noreferrer"
              className="dash-btn-secondary h-9 px-3.5 text-[12.5px] inline-flex items-center gap-1.5"
            >
              <span>View Live /explore</span>
              <ArrowUpRightIcon className="w-3.5 h-3.5" />
            </Link>
          </div>
        }
        stackActionsOnMobile
      />

      <ExploreCurationClient
        initialTab={initialTab}
        initialConfig={initialConfig}
        initialCategories={initialCategories}
        initialSpotlight={initialSpotlight}
        initialBanners={initialBanners}
        actorRole={actor.role}
      />
    </div>
  );
}
