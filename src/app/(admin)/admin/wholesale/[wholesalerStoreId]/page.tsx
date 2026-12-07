import { notFound } from "next/navigation";
import { requireAdminPage } from "@/src/lib/auth";
import { getAdminWholesalerDetail } from "@/src/lib/admin/wholesale.queries";
import AdminWholesalerDetailClient from "./components/admin-wholesaler-detail-client";

export const dynamic = "force-dynamic";

export default async function AdminWholesalerDetailPage({
  params,
}: {
  params: Promise<{ wholesalerStoreId: string }>;
}) {
  await requireAdminPage(["SUPER_ADMIN", "MODERATOR"]);
  const { wholesalerStoreId } = await params;

  const detail = await getAdminWholesalerDetail(wholesalerStoreId);
  if (!detail) {
    notFound();
  }

  return <AdminWholesalerDetailClient detail={detail} />;
}
