import { requireAdminPage } from "@/src/lib/auth";
import {
  getAdminWholesaleOverview,
  parseAdminWholesaleFilter,
  searchStoresForWholesalerPromotion,
} from "@/src/lib/admin/wholesale.queries";
import AdminWholesaleHubClient from "./components/admin-wholesale-hub-client";

export const dynamic = "force-dynamic";

function firstString(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export default async function AdminWholesalePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPage(["SUPER_ADMIN", "MODERATOR"]);
  const params = await searchParams;

  const q = firstString(params.q).trim();
  const filter = parseAdminWholesaleFilter(firstString(params.filter));

  const [overview, initialPromotableStores] = await Promise.all([
    getAdminWholesaleOverview({
      search: q || undefined,
      filter,
    }),
    searchStoresForWholesalerPromotion("", {
      limit: 8,
      includeEmptyQuery: true,
    }),
  ]);

  return (
    <AdminWholesaleHubClient
      initialOverview={overview}
      initialPromotableStores={initialPromotableStores}
    />
  );
}
