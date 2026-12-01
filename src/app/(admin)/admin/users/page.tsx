import type { Metadata } from "next";
import { requireAdminPage } from "@/src/lib/auth";
import { queryAdminUsers } from "@/src/lib/admin/users";
import AdminPageHeader from "../components/admin-page-header";
import UsersDirectoryClient from "../components/users-directory-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Users",
};

function firstString(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requireAdminPage(["SUPER_ADMIN", "MODERATOR"]);
  const params = await searchParams;

  const rawPage = Number.parseInt(firstString(params.page) || "1", 10);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1;
  const q = firstString(params.q).trim();
  const role = firstString(params.role).trim() || "all";
  const hasStore = firstString(params.hasStore).trim() || "all";

  const initialData = await queryAdminUsers({
    page,
    pageSize: 20,
    q: q || undefined,
    role,
    hasStore,
  });

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="Users Directory"
        subtitle="Inspect registered accounts, role assignments, and linked merchant storefronts."
      />

      <UsersDirectoryClient
        initialData={initialData}
        initialQuery={{ q, role, hasStore, page }}
        currentActorId={actor.id}
        canManageRoles={actor.role === "SUPER_ADMIN"}
      />
    </div>
  );
}
