import { requireAdminPage } from "@/src/lib/auth";
import { queryAdminStores } from "@/src/lib/admin/stores";
import AdminPageHeader from "../components/admin-page-header";
import StoresDirectoryClient from "../components/stores-directory-client";

export const dynamic = "force-dynamic";

function firstString(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export default async function AdminStoresPage({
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
  const plan = firstString(params.plan).trim() || "all";
  const verified = firstString(params.verified).trim() || "all";

  const initialData = await queryAdminStores({
    page,
    pageSize: 20,
    q: q || undefined,
    status,
    plan,
    verified,
  });

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="Stores Directory"
        subtitle="Manage merchant storefronts, verification badges, Connected Accounts, and suspensions."
      />

      <StoresDirectoryClient
        initialData={initialData}
        initialQuery={{ q, status, plan, verified, page }}
        canVerify={actor.role === "SUPER_ADMIN"}
      />
    </div>
  );
}
