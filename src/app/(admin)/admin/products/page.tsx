import { requireAdminPage } from "@/src/lib/auth";
import {
  getAdminProductFilterOptions,
  queryAdminProducts,
} from "@/src/lib/admin/products";
import AdminPageHeader from "../components/admin-page-header";
import ProductsModerationClient from "../components/products-moderation-client";

export const dynamic = "force-dynamic";

function firstString(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requireAdminPage(["SUPER_ADMIN", "MODERATOR"]);
  const params = await searchParams;

  const rawPage = Number.parseInt(firstString(params.page) || "1", 10);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1;
  const q = firstString(params.q).trim();
  const status = firstString(params.status).trim() || "all";
  const featured = firstString(params.featured).trim() || "all";
  const category = firstString(params.category).trim() || "all";
  const store = firstString(params.store).trim() || "all";

  const [initialData, filterOptions] = await Promise.all([
    queryAdminProducts({
      page,
      pageSize: 20,
      q: q || undefined,
      status,
      featured,
      category,
      store,
    }),
    getAdminProductFilterOptions(),
  ]);

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="Products Moderation"
        subtitle="Audit catalog listings, enforce policy takedowns, and manage Explore Spotlight eligibility."
      />

      <ProductsModerationClient
        initialData={initialData}
        filterOptions={filterOptions}
        initialQuery={{ q, status, featured, category, store, page }}
        canCurate={actor.role === "SUPER_ADMIN"}
      />
    </div>
  );
}
