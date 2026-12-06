"use client";

import type { AdminPlatformAnalyticsPayload } from "@/src/lib/admin/analytics-shared";
import {
  ConversionFunnelCard,
  PeakHoursCard,
} from "@/src/app/(seller)/dashboard/analytics/components/analytics-funnel-peak";
import { TrafficPanel } from "@/src/app/(seller)/dashboard/analytics/components/analytics-panels";
import { AdminAnalyticsHeader } from "./admin-analytics-header";
import { AdminHealthStrip } from "./admin-health-strip";
import { AdminPlatformKpiGrid } from "./admin-kpi-grid";
import { AdminStoreSignalsPanel } from "./admin-store-signals";
import { AdminPlatformTrendChart } from "./admin-trend-chart";

export function AdminPlatformAnalyticsClient({
  data,
}: {
  data: AdminPlatformAnalyticsPayload;
}) {
  return (
    <div className="space-y-4 sm:space-y-5 pb-[calc(env(safe-area-inset-bottom)+24px)] overflow-x-clip min-w-0">
      <AdminAnalyticsHeader
        generatedAt={data.generatedAt}
        range={data.range}
        sortBy={data.sortBy}
      />

      <AdminHealthStrip
        health={data.health}
        totalStores={data.kpis.stores.total}
      />

      <AdminPlatformKpiGrid kpis={data.kpis} />

      <AdminPlatformTrendChart
        dailyTrend={data.dailyTrend}
        previousDailyTrend={data.previousDailyTrend}
        rangeLabel={data.range.label}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-5 min-w-0">
        <ConversionFunnelCard funnel={data.funnel} />
        <PeakHoursCard peakHours={data.peakHours.buckets} locked={false} />
      </div>

      <TrafficPanel data={data.attribution} />

      <AdminStoreSignalsPanel
        rangePreset={data.range.preset}
        sortBy={data.sortBy}
        leaderboard={data.leaderboard}
        atRiskPaidStores={data.signals.atRiskPaidStores}
        hotFreeUpgradeLeads={data.signals.hotFreeUpgradeLeads}
      />
    </div>
  );
}
