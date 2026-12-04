import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireSessionOrRedirect } from "@/src/lib/auth";
import { getVendorAnalyticsForCurrentStore } from "@/src/lib/analytics/queries";
import DashboardPageHeader from "../../components/dashboard-page-header";
import AnalyticsDashboardClient from "./components/analytics-dashboard-client";

export const metadata: Metadata = {
  title: "Analytics",
};

export const dynamic = "force-dynamic";

function firstString(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export default async function SellerAnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireSessionOrRedirect({ role: "SELLER" });
  const params = await searchParams;

  const result = await getVendorAnalyticsForCurrentStore({
    range: firstString(params.range),
    from: firstString(params.from),
    to: firstString(params.to),
  });

  if (!result.success) {
    if (result.code === "NO_STORE") redirect("/onboarding");
    return (
      <div className="max-w-[1200px] mx-auto px-3 sm:px-6 py-4 md:py-7">
        <div className="dash-card shadow-none p-4">
          <p className="dash-body">
            We could not load analytics right now. Refresh the page to try
            again.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1200px] mx-auto px-3 sm:px-6 pt-4 md:pt-7 pb-[calc(env(safe-area-inset-bottom)+24px)] space-y-4 md:space-y-5">
      <DashboardPageHeader
        title="Analytics"
        subtitle={`${result.data.range.label} · ${result.data.store.name}`}
      />
      <AnalyticsDashboardClient data={result.data} />
    </div>
  );
}
