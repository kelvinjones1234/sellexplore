import type { Metadata } from "next";
import { requireAdminPage } from "@/src/lib/auth";
import {
  getAdminOverviewData,
  parseOverviewRange,
} from "@/src/lib/admin/overview";
import OverviewDashboardClient from "../components/overview-dashboard-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Overview",
};

function firstString(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export default async function AdminOverviewPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requireAdminPage(["SUPER_ADMIN", "MODERATOR"]);
  const params = await searchParams;
  const range = parseOverviewRange(firstString(params.range));
  const initialData = await getAdminOverviewData(range);

  return (
    <OverviewDashboardClient
      initialData={initialData}
      canSyncPayouts={actor.role === "SUPER_ADMIN"}
    />
  );
}
