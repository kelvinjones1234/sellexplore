import type { Metadata } from "next";
import { requireAdminPage } from "@/src/lib/auth";
import { queryAdminTemplates } from "@/src/lib/admin/templates";
import TemplatesManagerClient from "../components/templates-manager-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Templates",
};

function firstString(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export default async function AdminTemplatesPage({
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
  const status = firstString(params.status).trim().toLowerCase() || "all";
  const tier = firstString(params.tier).trim().toLowerCase() || "all";
  const categoryId = firstString(params.categoryId).trim() || "all";
  const tab =
    firstString(params.tab).trim().toLowerCase() === "categories"
      ? "categories"
      : "templates";

  const page = Number.isFinite(pageRaw) && pageRaw >= 1 ? Math.floor(pageRaw) : 1;
  const pageSize =
    Number.isFinite(pageSizeRaw) && pageSizeRaw >= 5
      ? Math.min(50, Math.floor(pageSizeRaw))
      : 20;

  const initialData = await queryAdminTemplates({
    page,
    pageSize,
    q,
    status,
    tier,
    categoryId,
  });

  return (
    <TemplatesManagerClient
      initialData={initialData}
      initialQuery={{
        page: initialData.pagination.page,
        pageSize: initialData.pagination.pageSize,
        q,
        status,
        tier,
        categoryId,
      }}
      initialTab={tab}
      actorRole={actor.role}
    />
  );
}
