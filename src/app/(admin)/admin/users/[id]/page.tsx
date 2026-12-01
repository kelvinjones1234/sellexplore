import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/src/lib/auth";
import { getAdminUserDetail } from "@/src/lib/admin/users";
import UserDetailClient from "../../components/user-detail-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "User Details",
};

export default async function AdminUserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const actor = await requireAdminPage(["SUPER_ADMIN", "MODERATOR"]);
  const { id } = await params;

  const user = await getAdminUserDetail(id);
  if (!user) {
    notFound();
  }

  return (
    <UserDetailClient
      user={user}
      currentActorId={actor.id}
      canManageRoles={actor.role === "SUPER_ADMIN"}
    />
  );
}
