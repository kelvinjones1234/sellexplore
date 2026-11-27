import { requireAdminPage } from "@/src/lib/auth";
import {
  getAdminSpotlightData,
  listExploreCategories,
} from "@/src/lib/admin/explore";
import AdminPageHeader from "../components/admin-page-header";
import ExploreCurationClient from "../components/explore-curation-client";

export const dynamic = "force-dynamic";

function firstString(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export default async function AdminExplorePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPage(["SUPER_ADMIN"]);
  const params = await searchParams;

  const rawTab = firstString(params.tab).trim().toLowerCase();
  const initialTab = rawTab === "spotlight" ? "spotlight" : "categories";

  const [initialCategories, initialSpotlight] = await Promise.all([
    listExploreCategories(),
    getAdminSpotlightData(),
  ]);

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="Explore Curation"
        subtitle="Organize marketplace categories and curate Spotlight product and store placements."
      />

      <ExploreCurationClient
        initialTab={initialTab}
        initialCategories={initialCategories}
        initialSpotlight={initialSpotlight}
      />
    </div>
  );
}
