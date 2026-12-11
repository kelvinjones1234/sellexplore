import { notFound } from "next/navigation";
import { requireAdminPage } from "@/src/lib/auth";
import { getAdminStoreDetail } from "@/src/lib/admin/stores";
import StoreDetailClient from "../../components/store-detail-client";

export const dynamic = "force-dynamic";

export default async function AdminStoreDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const actor = await requireAdminPage(["SUPER_ADMIN", "MODERATOR"]);
  const { id } = await params;

  const store = await getAdminStoreDetail(id);
  if (!store) {
    notFound();
  }

  return (
    <StoreDetailClient
      store={store}
      canVerify={actor.role === "SUPER_ADMIN"}
      canSyncPayouts={actor.role === "SUPER_ADMIN"}
    />
  );
}
