import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireSessionOrRedirect } from "@/src/lib/auth";
import type { SanitizedPixelIds } from "@/src/lib/analytics/format";
import { getVendorAnalyticsForCurrentStore } from "@/src/lib/analytics/queries";
import { getLagosDateKey } from "@/src/lib/analytics/timezone";
import { prisma } from "@/src/lib/prisma";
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
      <div className="w-full max-w-[1200px] mx-auto px-3 sm:px-6 pt-3 sm:pt-5 md:pt-7 pb-[calc(env(safe-area-inset-bottom)+28px)] overflow-x-clip">
        <div className="dash-card shadow-none border border-[#ebebeb] bg-[var(--dash-surface)] p-4">
          <p className="dash-body">
            We could not load analytics right now. Refresh the page to try
            again.
          </p>
        </div>
      </div>
    );
  }

  const effective = result.data.range.effective;
  const fromDate = new Date(result.data.range.from);
  const toDate = new Date(result.data.range.to);
  const fromDay = getLagosDateKey(fromDate);
  const toDay = getLagosDateKey(
    new Date(Math.max(fromDate.getTime(), toDate.getTime() - 1)),
  );
  const exportHref =
    `/api/seller/analytics/export?range=${encodeURIComponent(effective)}` +
    (effective === "custom"
      ? `&from=${encodeURIComponent(fromDay)}&to=${encodeURIComponent(toDay)}`
      : "");
  const csvLocked =
    result.data.lockedFeatures.includes("csv_export") ||
    !result.data.store.hasProAnalytics;

  const pixelRow = result.data.store.hasProAnalytics
    ? await prisma.store.findUnique({
        where: { id: result.data.store.id },
        select: {
          metaPixelId: true,
          tiktokPixelId: true,
          ga4MeasurementId: true,
        },
      })
    : null;

  const initialPixels: SanitizedPixelIds = {
    metaPixelId: pixelRow?.metaPixelId ?? null,
    tiktokPixelId: pixelRow?.tiktokPixelId ?? null,
    ga4MeasurementId: pixelRow?.ga4MeasurementId ?? null,
  };

  return (
    <div className="w-full max-w-[1200px] mx-auto px-3 sm:px-6 pt-3 sm:pt-5 md:pt-7 pb-[calc(env(safe-area-inset-bottom)+28px)] overflow-x-clip">
      <AnalyticsDashboardClient
        data={result.data}
        initialPixels={initialPixels}
        exportHref={exportHref}
        csvLocked={csvLocked}
      />
    </div>
  );
}
