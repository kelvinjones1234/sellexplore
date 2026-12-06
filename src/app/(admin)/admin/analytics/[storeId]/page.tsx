import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/src/lib/auth";
import { getAdminStoreAnalyticsInspection } from "@/src/lib/admin/analytics.queries";
import { AdminStoreInspectorClient } from "../components/admin-store-inspector-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Store Analytics Inspector",
};

function firstString(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

export default async function AdminStoreAnalyticsInspectorPage({
  params,
  searchParams,
}: {
  params: Promise<{ storeId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPage(["SUPER_ADMIN", "MODERATOR"]);
  const { storeId } = await params;
  const query = await searchParams;

  const inspection = await getAdminStoreAnalyticsInspection(storeId, {
    range: firstString(query.range),
    from: firstString(query.from),
    to: firstString(query.to),
  });

  if (!inspection) {
    notFound();
  }

  return <AdminStoreInspectorClient inspection={inspection} />;
}
