import type { Metadata } from "next";
import { requireAdminPage } from "@/src/lib/auth";
import { getAdminPlatformAnalytics } from "@/src/lib/admin/analytics.queries";
import { AdminPlatformAnalyticsClient } from "./components/admin-platform-analytics-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Platform Analytics",
};

function firstString(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

export default async function AdminAnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPage(["SUPER_ADMIN", "MODERATOR"]);
  const params = await searchParams;

  const data = await getAdminPlatformAnalytics({
    range: firstString(params.range),
    from: firstString(params.from),
    to: firstString(params.to),
    sortBy: firstString(params.sortBy),
  });

  return <AdminPlatformAnalyticsClient data={data} />;
}
