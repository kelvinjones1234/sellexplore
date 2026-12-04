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

type ProductSort = "revenue" | "views" | "whatsappClicks" | "attention";

const PRODUCT_SORTS: { key: ProductSort; label: string }[] = [
  { key: "revenue", label: "Revenue" },
  { key: "views", label: "Views" },
  { key: "whatsappClicks", label: "WhatsApp clicks" },
  { key: "attention", label: "Needs attention" },
];

const CHANNEL_COLORS = ["#BC5633", "#332f2d", "#6e6a68", "#9a9694", "#c4c0bd", "#dedad7"];

function attentionScore(p: AnalyticsProductRow): number {
  return p.opportunityFlag ? 1_000_000 + p.views : 0;
}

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
    <section className="dash-card shadow-none p-4 md:p-5 space-y-4">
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
    <div className="dash-card shadow-none p-4 flex gap-3 items-start">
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
  exactValue,
  kpi,
  showChange,
}: {
  label: string;
  value: string;
  exactValue?: string;
  kpi: AnalyticsKpiValue;
  showChange: boolean;
}) {
  const [revealed, setRevealed] = useState(false);
  const canInspectExact = Boolean(exactValue && exactValue !== value);
  const displayValue = canInspectExact && revealed ? exactValue : value;
  const hasChange = showChange && kpi.changePercent !== null;
  const up = (kpi.changePercent ?? 0) >= 0;

  const content = (
    <>
      <div className="flex items-center justify-between gap-1.5 min-w-0">
        <p className="dash-caption truncate">{label}</p>
        {canInspectExact && (
          <span className="dash-caption shrink-0 text-[var(--dash-ink-muted)]">
            {revealed ? "Exact" : "Tap"}
          </span>
        )}
      </div>
      <p
        className={`dash-metric font-semibold text-[var(--dash-ink)] ${
          revealed
            ? "text-[15px] sm:text-[18px] break-words"
            : "text-[18px] sm:text-[22px] truncate"
        }`}
      >
        {displayValue}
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
    </>
  );

  if (canInspectExact) {
    return (
      <button
        type="button"
        onClick={() => setRevealed((prev) => !prev)}
        aria-pressed={revealed}
        aria-label={`${label}: ${revealed ? exactValue : `${value}. Tap to reveal ${exactValue}`}`}
        className="dash-card shadow-none p-3 sm:p-4 space-y-1.5 min-w-0 w-full min-h-[44px] text-left cursor-pointer hover:border-[var(--dash-border-strong)] active:scale-[0.96] transition-[transform,border-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
      >
        {content}
      </button>
    );
  }

  return (
    <div className="dash-card shadow-none p-3 sm:p-4 space-y-1.5 min-w-0">
      {content}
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
              <p className="dash-caption tabular-nums flex items-center gap-2">
                <span className="inline-flex rounded-full bg-[var(--dash-surface-inset)] px-2 py-0.5 text-[var(--dash-ink-secondary)]">
                  −{formatPercent(Math.max(0, 100 - stage.conversionFromPrevious))} drop-off
                </span>
                <span>{formatPercent(stage.conversionFromPrevious)} continue</span>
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
        <>
          <div
            className="flex h-2.5 w-full overflow-hidden rounded-full bg-[var(--dash-surface-inset)]"
            role="img"
            aria-label="Share of visits by channel"
          >
            {data.channels.map((channel, i) => (
              <div
                key={channel.source}
                className="h-full"
                style={{
                  width: `${Math.max(0, Math.min(100, channel.sharePercent))}%`,
                  backgroundColor: CHANNEL_COLORS[i % CHANNEL_COLORS.length],
                }}
              />
            ))}
          </div>
          <ul className="divide-y divide-[var(--dash-border)]">
            {data.channels.map((channel, i) => (
              <li key={channel.source} className="py-3 space-y-1">
                <div className="flex items-center justify-between gap-3 min-w-0">
                  <p className="dash-item-title truncate flex items-center gap-2 min-w-0">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: CHANNEL_COLORS[i % CHANNEL_COLORS.length] }}
                    />
                    <span className="truncate">{channel.label}</span>
                  </p>
                  <p className="dash-caption tabular-nums shrink-0">
                    {formatInt(channel.sessions)} visits · {formatPercent(channel.sharePercent)}
                  </p>
                </div>
                <p className="dash-caption tabular-nums pl-4">
                  {formatInt(channel.whatsappClicks)} WhatsApp · {formatInt(channel.orders)} orders ·{" "}
                  {formatPercent(channel.conversionRate)} conv.
                </p>
              </li>
            ))}
          </ul>
          {data.campaigns.length > 0 && (
            <div className="space-y-2 pt-1">
              <p className="dash-caption">Top campaigns</p>
              {data.campaigns.slice(0, 5).map((c) => (
                <div key={`${c.source}:${c.campaign}`} className="flex items-center justify-between gap-2 min-w-0">
                  <span className="dash-body-sm truncate">{c.campaign}</span>
                  <span className="dash-caption tabular-nums shrink-0">
                    {formatInt(c.sessions)} visits · {formatInt(c.whatsappClicks)} WA
                  </span>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </Panel>
  );
}

export function AudiencePanel({ data }: { data: VendorAnalyticsPayload["audience"] }) {
  return (
    <Panel title="Audience">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="space-y-2">
          <p className="dash-caption">Devices</p>
          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[var(--dash-surface-inset)]" role="img" aria-label="Device split">
            {data.devices.map((d, i) => (
              <div
                key={d.device}
                className="h-full"
                style={{ width: `${Math.max(0, Math.min(100, d.sharePercent))}%`, backgroundColor: CHANNEL_COLORS[i % CHANNEL_COLORS.length] }}
              />
            ))}
          </div>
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
          <p className="dash-caption">Top regions</p>
          {data.topRegions.length === 0 ? (
            <p className="dash-body-sm">No location data yet.</p>
          ) : (
            data.topRegions.slice(0, 5).map((r) => (
              <div key={r.label} className="flex items-center justify-between gap-2 min-w-0">
                <span className="dash-body-sm truncate">{r.label}</span>
                <span className="dash-caption tabular-nums shrink-0">{formatInt(r.sessions)}</span>
              </div>
            ))
          )}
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
    () =>
      [...items].sort((a, b) =>
        sort === "attention"
          ? attentionScore(b) - attentionScore(a)
          : b[sort] - a[sort],
      ),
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
            <div className="flex items-center gap-3 min-w-0">
              {p.imageUrl ? (
                <img src={p.imageUrl} alt="" className="w-10 h-10 rounded-[10px] object-cover shrink-0 border border-[var(--dash-border)]" />
              ) : (
                <span className="w-10 h-10 rounded-[10px] bg-[var(--dash-surface-inset)] shrink-0" />
              )}
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="dash-item-title truncate">{p.name}</p>
                <div className="flex items-center gap-2 min-w-0">
                  <span className="dash-body-sm font-medium tabular-nums">{formatNaira(p.revenue)}</span>
                  {showFlags && p.opportunityFlag && (
                    <span className="dash-caption shrink-0 rounded-full bg-[var(--dash-ink)] text-[var(--dash-surface)] px-2 py-0.5">
                      {getOpportunityFlagMeta(p.opportunityFlag).label}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <div className="grid grid-cols-4 gap-2 tabular-nums border-t border-[var(--dash-border)] pt-2">
              {[
                ["Views", p.views],
                ["Cart", p.cartAdds],
                ["WA", p.whatsappClicks],
                ["Orders", p.unitsSold],
              ].map(([label, value]) => (
                <div key={label as string} className="min-w-0">
                  <p className="dash-caption">{label}</p>
                  <p className="dash-body-sm font-medium">{formatInt(value as number)}</p>
                </div>
              ))}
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
              <th scope="col" className="py-2 px-3 font-medium text-right">Cart</th>
              <th scope="col" className="py-2 px-3 font-medium text-right">WA</th>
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
                <td className="py-2.5 px-3 text-right">{formatInt(p.cartAdds)}</td>
                <td className="py-2.5 px-3 text-right">{formatInt(p.whatsappClicks)}</td>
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

export function EmptyStoreCard({ storeUrl }: { storeUrl: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="dash-card shadow-none p-4 space-y-3">
      <div className="space-y-1">
        <h2 className="dash-item-title">No visits yet</h2>
        <p className="dash-body-sm">
          Share your store link on WhatsApp, Instagram or TikTok. Visits, chats and orders will show up here.
        </p>
      </div>
      <div className="flex items-center gap-2 min-w-0">
        <p className="dash-body-sm truncate min-w-0 flex-1 rounded-full border border-[var(--dash-border-strong)] px-3 py-2.5">
          {storeUrl}
        </p>
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(storeUrl);
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1800);
            } catch {
              /* clipboard unavailable */
            }
          }}
          className="dash-btn-primary shadow-none min-h-[44px] px-4 shrink-0 active:scale-[0.96] transition-[transform,background-color] duration-150"
        >
          {copied ? "Copied" : "Copy link"}
        </button>
      </div>
    </div>
  );
}
