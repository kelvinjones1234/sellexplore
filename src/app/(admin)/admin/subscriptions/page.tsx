import type { Metadata } from "next";
import { requireAdminPage } from "@/src/lib/auth";
import { queryAdminSubscriptions } from "@/src/lib/admin/subscriptions";
import SubscriptionsClient from "../components/subscriptions-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Subscriptions",
};

function firstString(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export default async function AdminSubscriptionsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [actor, params] = await Promise.all([
    requireAdminPage(["SUPER_ADMIN", "MODERATOR"]),
    searchParams,
  ]);

  const pageRaw = Number(firstString(params.page) || "1");
  const pageSizeRaw = Number(firstString(params.pageSize) || "20");
  const q = firstString(params.q).trim();
  const plan = firstString(params.plan).trim() || "all";
  const status = firstString(params.status).trim() || "all";

  const page = Number.isFinite(pageRaw) && pageRaw >= 1 ? Math.floor(pageRaw) : 1;
  const pageSize =
    Number.isFinite(pageSizeRaw) && pageSizeRaw >= 5
      ? Math.min(50, Math.floor(pageSizeRaw))
      : 20;

  const initialData = await queryAdminSubscriptions({
    page,
    pageSize,
    q,
    plan,
    status,
  });

  return (
    <SubscriptionsClient
      initialData={initialData}
      initialQuery={{
        page: initialData.pagination.page,
        pageSize: initialData.pagination.pageSize,
        q,
        plan,
        status,
      }}
      actorRole={actor.role}
    />
  );
}
