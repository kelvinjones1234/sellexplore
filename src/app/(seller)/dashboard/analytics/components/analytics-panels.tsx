"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { ArrowUpRightIcon, DownloadIcon, LockIcon } from "@/src/components/icons";
import {
  getOpportunityFlagMeta,
  type AnalyticsFeatureKey,
  type AnalyticsKpiValue,
  type AnalyticsProductRow,
  type VendorAnalyticsPayload,
} from "@/src/lib/analytics/shared";

export const SUBSCRIPTION_HREF = "/dashboard/subscription";

type ProductSort = "revenue" | "unitsSold" | "views" | "conversionRate";

const PRODUCT_SORTS: { key: ProductSort; label: string }[] = [
  { key: "revenue", label: "Revenue" },
  { key: "unitsSold", label: "Units sold" },
  { key: "views", label: "Views" },
  { key: "conversionRate", label: "Conversion" },
];

export function formatNaira(value: number): string {
  return `₦${Math.round(value).toLocaleString("en-NG")}`;
}

export function formatInt(value: number): string {
  return Math.round(value).toLocaleString("en-NG");
}

export function formatPercent(value: number): string {
  return `${value.toFixed(1)}%`;
}

function Panel({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="dash-card p-4 md:p-5 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="dash-section-title">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function LockedPanel({ title, body }: { title: string; body: string }) {
  return (
    <div className="dash-card p-4 flex gap-3 items-start">
      <span className="w-9 h-9 rounded-[12px] border border-[var(--dash-border-strong)] inline-flex items-center justify-center text-[var(--dash-ink-secondary)] shrink-0">
        <LockIcon className="w-4 h-4" strokeWidth={1.75} />
      </span>
      <div className="min-w-0 space-y-1">
        <h2 className="dash-item-title">{title}</h2>
        <p className="dash-body-sm">{body}</p>
        <Link
          href={SUBSCRIPTION_HREF}
          className="inline-flex items-center gap-1 min-h-[44px] text-[12px] font-medium text-[var(--dash-brand)] active:scale-[0.96] transition-[transform,color] duration-150"
        >
          See plans
          <ArrowUpRightIcon className="w-3.5 h-3.5" strokeWidth={2} />
        </Link>
      </div>
    </div>
  );
}

export function KpiCard({
  label,
  value,
  kpi,
  showChange,
}: {
  label: string;
  value: string;
  kpi: AnalyticsKpiValue;
  showChange: boolean;
}) {
  const hasChange = showChange && kpi.changePercent !== null;
  const up = (kpi.changePercent ?? 0) >= 0;
  return (
    <div className="dash-card p-3 sm:p-4 space-y-1.5 min-w-0">
      <p className="dash-caption truncate">{label}</p>
      <p className="dash-metric text-[18px] sm:text-[22px] font-semibold text-[var(--dash-ink)] truncate">
        {value}
      </p>
      {hasChange && (
        <p
          className={`dash-caption tabular-nums ${
            up ? "text-[var(--dash-success)]" : "text-[var(--dash-danger)]"
          }`}
        >
          {up ? "+" : ""}
          {(kpi.changePercent ?? 0).toFixed(1)}% vs prev.
        </p>
      )}
    </div>
  );
}

export function FunnelPanel({
  data,
}: {
  data: NonNullable<VendorAnalyticsPayload["funnel"]>;
}) {
  return (
    <Panel title="Conversion funnel">
      <p className="dash-body-sm tabular-nums -mt-2">
        {formatPercent(data.overallConversionRate)} of visits ordered ·{" "}
        {formatPercent(data.whatsappToOrderRate)} of WhatsApp chats became
        orders
      </p>
      <ol className="space-y-3">
        {data.stages.map((stage) => (
          <li key={stage.key} className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-3">
              <span className="dash-body-sm font-medium text-[var(--dash-ink)]">
                {stage.label}
              </span>
              <span className="dash-caption tabular-nums">
                {formatInt(stage.count)} · {formatPercent(stage.percentOfSessions)}
              </span>
            </div>
            <div
              className="h-2.5 w-full rounded-full bg-[var(--dash-surface-inset)] overflow-hidden"
              role="presentation"
            >
              <div
                className="h-full rounded-full bg-[var(--dash-ink-secondary)]"
                style={{
                  width: `${Math.max(0, Math.min(100, stage.percentOfSessions))}%`,
                }}
              />
            </div>
            {stage.conversionFromPrevious !== null && (
              <p className="dash-caption tabular-nums">
                {formatPercent(stage.conversionFromPrevious)} carried on from the
                previous step
              </p>
            )}
          </li>
        ))}
      </ol>
    </Panel>
  );
}

export function TrafficPanel({
  data,
}: {
  data: NonNullable<VendorAnalyticsPayload["traffic"]>;
}) {
  return (
    <Panel title="Traffic sources">
      {data.channels.length === 0 ? (
        <p className="dash-body-sm">No visits in this period yet.</p>
      ) : (
        <ul className="divide-y divide-[var(--dash-border)]">
          {data.channels.map((channel) => (
            <li key={channel.source} className="py-3 space-y-2">
              <div className="flex items-baseline justify-between gap-3">
                <p className="dash-item-title truncate">{channel.label}</p>
                <p className="dash-caption tabular-nums shrink-0">
                  {formatInt(channel.sessions)} visits ·{" "}
                  {formatPercent(channel.sharePercent)}
                </p>
              </div>
              <div className="h-1.5 w-full rounded-full bg-[var(--dash-surface-inset)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[var(--dash-ink-secondary)]"
                  style={{
                    width: `${Math.max(0, Math.min(100, channel.sharePercent))}%`,
                  }}
                />
              </div>
              <p className="dash-caption tabular-nums">
                {formatInt(channel.orders)} orders · {formatPercent(channel.conversionRate)}{" "}
                conversion
              </p>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export function AudiencePanel({ data }: { data: VendorAnalyticsPayload["audience"] }) {
  return (
    <Panel title="Audience">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="space-y-2">
          <p className="dash-caption">Devices</p>
          {data.devices.map((d) => (
            <div key={d.device} className="flex items-center justify-between gap-2">
              <span className="dash-body-sm">{d.label}</span>
              <span className="dash-caption tabular-nums">{formatPercent(d.sharePercent)}</span>
            </div>
          ))}
        </div>
        <div className="space-y-2 min-w-0">
          <p className="dash-caption">Top landing pages</p>
          {data.topLandingPages.slice(0, 5).map((p) => (
            <div key={p.path} className="flex items-center justify-between gap-2 min-w-0">
              <span className="dash-body-sm truncate">{p.path}</span>
              <span className="dash-caption tabular-nums shrink-0">{formatInt(p.sessions)}</span>
            </div>
          ))}
        </div>
        <div className="space-y-2 min-w-0">
          <p className="dash-caption">Buyers</p>
          <p className="dash-body-sm tabular-nums">
            {formatInt(data.customers.newBuyers)} new ·{" "}
            {formatInt(data.customers.returningBuyers)} returning
          </p>
          <p className="dash-caption tabular-nums">
            {formatPercent(data.customers.returningRate)} returning rate
          </p>
        </div>
      </div>
    </Panel>
  );
}

export function ProductsPanel({
  items,
  totalCount,
  truncated,
  locked,
  exportHref,
  csvLocked,
}: {
  items: AnalyticsProductRow[];
  totalCount: number;
  truncated: boolean;
  locked: Set<AnalyticsFeatureKey>;
  exportHref: string;
  csvLocked: boolean;
}) {
  const [sort, setSort] = useState<ProductSort>("revenue");
  const sorted = useMemo(
    () => [...items].sort((a, b) => b[sort] - a[sort]),
    [items, sort],
  );
  const showFlags = !locked.has("opportunity_flags");

  const exportControl = csvLocked ? (
    <Link
      href={SUBSCRIPTION_HREF}
      className="dash-btn-secondary min-h-[44px] px-3.5 inline-flex items-center gap-1.5 active:scale-[0.96] transition-[transform] duration-150"
    >
      <LockIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
      Export CSV
    </Link>
  ) : (
    <a
      href={exportHref}
      download
      className="dash-btn-secondary min-h-[44px] px-3.5 inline-flex items-center gap-1.5 active:scale-[0.96] transition-[transform] duration-150"
    >
      <DownloadIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
      Export CSV
    </a>
  );

  return (
    <Panel title="Products" action={exportControl}>
      <div className="flex items-center justify-between gap-3">
        <p className="dash-caption tabular-nums">
          {formatInt(totalCount)} products
        </p>
        <label className="flex items-center gap-2">
          <span className="dash-caption">Sort</span>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as ProductSort)}
            className="min-h-[44px] rounded-full border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] px-3 text-[12px] text-[var(--dash-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
          >
            {PRODUCT_SORTS.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Mobile: cards. */}
      <ul className="md:hidden space-y-2">
        {sorted.map((p) => (
          <li
            key={p.productId}
            className="rounded-[14px] border border-[var(--dash-border)] bg-[var(--dash-surface-subtle)] p-3 space-y-2"
          >
            <div className="flex items-start justify-between gap-2">
              <p className="dash-item-title min-w-0 truncate">{p.name}</p>
              {showFlags && p.opportunityFlag && (
                <span className="dash-caption shrink-0 rounded-full border border-[var(--dash-border-strong)] px-2 py-0.5">
                  {getOpportunityFlagMeta(p.opportunityFlag).label}
                </span>
              )}
            </div>
            <div className="grid grid-cols-3 gap-2 tabular-nums">
              <div>
                <p className="dash-caption">Revenue</p>
                <p className="dash-body-sm font-medium">{formatNaira(p.revenue)}</p>
              </div>
              <div>
                <p className="dash-caption">Sold</p>
                <p className="dash-body-sm font-medium">{formatInt(p.unitsSold)}</p>
              </div>
              <div>
                <p className="dash-caption">Conv.</p>
                <p className="dash-body-sm font-medium">{formatPercent(p.conversionRate)}</p>
              </div>
            </div>
          </li>
        ))}
      </ul>

      {/* Desktop: table. */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="dash-caption border-b border-[var(--dash-border)]">
              <th scope="col" className="py-2 pr-3 font-medium">Product</th>
              <th scope="col" className="py-2 px-3 font-medium text-right">Views</th>
              <th scope="col" className="py-2 px-3 font-medium text-right">Sold</th>
              <th scope="col" className="py-2 px-3 font-medium text-right">Revenue</th>
              <th scope="col" className="py-2 px-3 font-medium text-right">Conv.</th>
              <th scope="col" className="py-2 pl-3 font-medium">Flag</th>
            </tr>
          </thead>
          <tbody className="dash-body-sm tabular-nums">
            {sorted.map((p) => (
              <tr key={p.productId} className="border-b border-[var(--dash-border)] last:border-0">
                <td className="py-2.5 pr-3 text-[var(--dash-ink)] max-w-[260px] truncate">{p.name}</td>
                <td className="py-2.5 px-3 text-right">{formatInt(p.views)}</td>
                <td className="py-2.5 px-3 text-right">{formatInt(p.unitsSold)}</td>
                <td className="py-2.5 px-3 text-right">{formatNaira(p.revenue)}</td>
                <td className="py-2.5 px-3 text-right">{formatPercent(p.conversionRate)}</td>
                <td className="py-2.5 pl-3">
                  {showFlags && p.opportunityFlag
                    ? getOpportunityFlagMeta(p.opportunityFlag).label
                    : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {truncated && (
        <p className="dash-body-sm">
          Your plan shows the top products only.{" "}
          <Link href={SUBSCRIPTION_HREF} className="text-[var(--dash-brand)] font-medium underline-offset-2 hover:underline">
            See the full list
          </Link>
        </p>
      )}
    </Panel>
  );
}
