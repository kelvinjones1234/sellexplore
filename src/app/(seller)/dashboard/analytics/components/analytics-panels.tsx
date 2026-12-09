"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import {
  ArrowUpRightIcon,
  ChevronDownIcon,
  EditIcon,
  LockIcon,
  PackageIcon,
} from "@/src/components/icons";
import {
  formatCompactNaira,
  formatExactNaira,
} from "@/src/lib/analytics/format";
import {
  TRAFFIC_SOURCE_COLORS,
  TRAFFIC_SOURCE_LABELS,
  type AnalyticsCampaignRow,
  type AnalyticsFeatureKey,
  type AnalyticsProductRow,
  type ProductOpportunityFlag,
  type TrafficSource,
  type VendorAnalyticsPayload,
} from "@/src/lib/analytics/shared";

export const SUBSCRIPTION_HREF = "/dashboard/subscription";

const PRIMARY_CHANNELS: readonly TrafficSource[] = [
  "EXPLORE",
  "POOLED_ADS",
  "WHATSAPP",
  "INSTAGRAM",
  "TIKTOK",
  "DIRECT",
];

const INITIAL_MOBILE_PRODUCTS = 6;

type ProductFilter = "all" | "opportunities" | "top_sellers";
type ProductSort =
  | "revenue"
  | "views"
  | "whatsappClicks"
  | "unitsSold"
  | "conversionRate";

const PRODUCT_SORTS: { key: ProductSort; label: string }[] = [
  { key: "revenue", label: "Revenue" },
  { key: "views", label: "Views" },
  { key: "whatsappClicks", label: "WhatsApp clicks" },
  { key: "unitsSold", label: "Orders" },
  { key: "conversionRate", label: "Conversion %" },
];

const AUDIENCE_COLORS = ["#BC5633", "#332f2d", "#787574"];

function formatInt(value: number): string {
  return Math.round(value).toLocaleString("en-NG");
}

function formatPercent(value: number): string {
  return `${value.toFixed(1)}%`;
}

function getMatrixFlagBadge(flag: ProductOpportunityFlag): {
  label: string;
  hint: string;
  borderClass: string;
  textClass: string;
  dotClass: string;
} {
  switch (flag) {
    case "LOW_STOCK_WINNER":
    case "LOW_STOCK_HIGH_DEMAND":
      return {
        label: "Low Stock Winner",
        hint: "High demand with 3 or fewer units left — restock soon.",
        borderClass: "border-[#eabcbc]",
        textClass: "text-[var(--dash-danger)]",
        dotClass: "bg-[var(--dash-danger)]",
      };
    case "HIGH_CLICKS_LOW_ORDERS":
      return {
        label: "Follow Up Faster",
        hint: "Strong WhatsApp clicks with few confirmed orders — reply faster or send direct payment links.",
        borderClass: "border-[#e6d3a7]",
        textClass: "text-[var(--dash-warning)]",
        dotClass: "bg-[var(--dash-warning)]",
      };
    case "HIGH_VIEWS_LOW_CLICKS":
      return {
        label: "Review Price/Photos",
        hint: "Strong views with low click-through — review pricing, photos, or product title.",
        borderClass: "border-[#e6d3a7]",
        textClass: "text-[var(--dash-warning)]",
        dotClass: "bg-[var(--dash-warning)]",
      };
    case "TOP_CONVERTER":
      return {
        label: "Top Converter",
        hint: "Converts views into orders strongly — feature and promote more.",
        borderClass: "border-[#b8dccb]",
        textClass: "text-[var(--dash-success)]",
        dotClass: "bg-[var(--dash-success)]",
      };
  }
}

function Panel({
  id,
  title,
  subtitle,
  action,
  children,
}: {
  id?: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      className={`${id ? "scroll-mt-20 " : ""}dash-card shadow-none bg-[var(--dash-surface)] p-4 md:p-5 space-y-4 min-w-0`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 min-w-0">
        <div className="min-w-0 space-y-0.5">
          <h2 className="dash-section-title">{title}</h2>
          {subtitle && <p className="dash-caption">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function LockedPanel({
  id,
  title,
  body,
}: {
  id?: string;
  title: string;
  body: string;
}) {
  return (
    <section
      id={id}
      className={`${id ? "scroll-mt-20 " : ""}dash-card shadow-none border border-[#ebebeb] bg-[var(--dash-surface)] p-4 md:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 min-w-0`}
    >
      <div className="flex gap-3 items-start min-w-0">
        <span className="w-10 h-10 rounded-[12px] border border-[#d6d4d2] bg-[var(--dash-surface-subtle)] inline-flex items-center justify-center text-[var(--dash-ink-secondary)] shrink-0">
          <LockIcon className="w-4 h-4 shrink-0" />
        </span>
        <div className="min-w-0 space-y-1">
          <h2 className="dash-section-title">{title}</h2>
          <p className="dash-body-sm">{body}</p>
        </div>
      </div>
      <Link
        href={SUBSCRIPTION_HREF}
        className="dash-btn-primary shadow-none min-h-[44px] sm:min-h-[40px] px-4 inline-flex items-center justify-center gap-1.5 shrink-0 self-start sm:self-auto"
      >
        <span>Upgrade to Grow</span>
        <ArrowUpRightIcon className="w-3.5 h-3.5 shrink-0" />
      </Link>
    </section>
  );
}

export function LockedTrafficPanel() {
  return (
    <section
      id="channel-attribution"
      aria-label="Channel and UTM attribution locked"
      className="scroll-mt-20 dash-card shadow-none bg-[var(--dash-surface)] p-4 md:p-5 space-y-4 min-w-0"
    >
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 min-w-0">
        <div className="flex items-start gap-3 min-w-0">
          <span className="w-10 h-10 rounded-[12px] border border-[#d6d4d2] bg-[var(--dash-surface-subtle)] inline-flex items-center justify-center text-[var(--dash-ink-secondary)] shrink-0">
            <LockIcon className="w-4 h-4 shrink-0" />
          </span>
          <div className="min-w-0 space-y-1">
            <h2 className="dash-section-title">Channel &amp; UTM attribution</h2>
            <p className="dash-body-sm">
              See sessions, orders, conversion rate, revenue, and UTM campaigns
              across every traffic channel.
            </p>
          </div>
        </div>

        <Link
          href={SUBSCRIPTION_HREF}
          className="dash-btn-primary shadow-none min-h-[44px] sm:min-h-[40px] px-4 inline-flex items-center justify-center gap-1.5 w-full sm:w-auto shrink-0"
        >
          <span>Upgrade to Grow</span>
          <ArrowUpRightIcon className="w-3.5 h-3.5 shrink-0" />
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
        {PRIMARY_CHANNELS.map((source) => (
          <span
            key={source}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#ebebeb] bg-[var(--dash-surface-subtle)] px-2.5 py-1 text-[11px] font-medium text-[var(--dash-ink-secondary)]"
          >
            <span
              aria-hidden="true"
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: TRAFFIC_SOURCE_COLORS[source] }}
            />
            <span>{TRAFFIC_SOURCE_LABELS[source]}</span>
          </span>
        ))}
      </div>
    </section>
  );
}

export function TrafficPanel({
  data,
}: {
  data: NonNullable<VendorAnalyticsPayload["traffic"]>;
}) {
  const [expandedSources, setExpandedSources] = useState<Set<TrafficSource>>(
    () => new Set(),
  );
  const [allCampaignsOpen, setAllCampaignsOpen] = useState(false);

  const rankedChannels = useMemo(() => {
    const orderRank = (source: TrafficSource) => {
      const idx = PRIMARY_CHANNELS.indexOf(source);
      return idx === -1 ? 99 : idx;
    };
    return [...data.channels].sort(
      (a, b) =>
        b.sessions - a.sessions ||
        b.revenue - a.revenue ||
        b.orders - a.orders ||
        orderRank(a.source) - orderRank(b.source),
    );
  }, [data.channels]);

  const maxSessions = useMemo(
    () => Math.max(1, ...rankedChannels.map((c) => c.sessions)),
    [rankedChannels],
  );

  const campaignsBySource = useMemo(() => {
    const map = new Map<TrafficSource, AnalyticsCampaignRow[]>();
    for (const row of data.campaigns) {
      const list = map.get(row.source) ?? [];
      list.push(row);
      map.set(row.source, list);
    }
    return map;
  }, [data.campaigns]);

  const toggleSource = (source: TrafficSource) => {
    setExpandedSources((prev) => {
      const next = new Set(prev);
      if (next.has(source)) {
        next.delete(source);
      } else {
        next.add(source);
      }
      return next;
    });
  };

  return (
    <Panel
      id="channel-attribution"
      title="Channel & UTM attribution"
      subtitle="Ranked traffic sources, order conversion, and attributed revenue"
      action={
        <span className="rounded-full border border-[#ebebeb] bg-[var(--dash-surface-subtle)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--dash-ink-secondary)] tabular-nums shrink-0">
          {formatInt(data.totalSessions)} sessions
        </span>
      }
    >
      {rankedChannels.length === 0 ? (
        <div className="rounded-[12px] border border-[#ebebeb] bg-[var(--dash-surface-subtle)] px-3.5 py-3">
          <p className="dash-body-sm">
            No attributed visits in this date range yet. Share your store link
            or add UTM parameters to track channels.
          </p>
        </div>
      ) : (
        <div className="space-y-3 min-w-0">
          <ul className="divide-y divide-[#ebebeb] min-w-0">
            {rankedChannels.map((channel) => {
              const color = TRAFFIC_SOURCE_COLORS[channel.source];
              const barWidth =
                channel.sessions > 0
                  ? Math.max(3, Math.round((channel.sessions / maxSessions) * 100))
                  : 0;
              const channelCampaigns =
                campaignsBySource.get(channel.source) ?? [];
              const isExpanded = expandedSources.has(channel.source);

              return (
                <li
                  key={channel.source}
                  className="py-3 first:pt-0 last:pb-0 space-y-2 min-w-0"
                >
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        aria-hidden="true"
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: color }}
                      />
                      <span className="dash-item-title truncate">
                        {channel.label}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[13px] font-semibold text-[var(--dash-ink)] tabular-nums sm:hidden">
                        {formatCompactNaira(channel.revenue)}
                      </span>
                      <span className="hidden sm:inline text-[13px] font-semibold text-[var(--dash-ink)] tabular-nums">
                        {formatExactNaira(channel.revenue)}
                      </span>
                      <span className="rounded-full border border-[#ebebeb] bg-[var(--dash-surface-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--dash-ink-secondary)] tabular-nums">
                        {formatPercent(channel.sharePercent)}
                      </span>
                    </div>
                  </div>

                  <div
                    className="h-2 w-full rounded-full bg-[var(--dash-surface-inset)] overflow-hidden"
                    role="presentation"
                  >
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${barWidth}%`,
                        backgroundColor: color,
                      }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                    <p className="text-[12px] text-[var(--dash-ink-tertiary)] tabular-nums flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                      <span>{formatInt(channel.sessions)} sessions</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {formatInt(channel.orders)}{" "}
                        {channel.orders === 1 ? "order" : "orders"}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatPercent(channel.conversionRate)} conv.</span>
                    </p>

                    {channelCampaigns.length > 0 && (
                      <button
                        type="button"
                        onClick={() => toggleSource(channel.source)}
                        aria-expanded={isExpanded}
                        className="min-h-[40px] sm:min-h-[36px] px-2.5 rounded-full border border-[#d6d4d2] bg-[var(--dash-surface)] text-[11px] font-medium text-[var(--dash-ink)] inline-flex items-center gap-1 tabular-nums hover:bg-[var(--dash-surface-subtle)] active:scale-[0.96] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
                      >
                        <span>
                          {channelCampaigns.length} UTM{" "}
                          {channelCampaigns.length === 1
                            ? "campaign"
                            : "campaigns"}
                        </span>
                        <ChevronDownIcon
                          className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${
                            isExpanded ? "rotate-180" : ""
                          }`}
                        />
                      </button>
                    )}
                  </div>

                  {isExpanded && channelCampaigns.length > 0 && (
                    <ul className="rounded-[10px] border border-[#ebebeb] bg-[var(--dash-surface-subtle)] divide-y divide-[#ebebeb] min-w-0">
                      {channelCampaigns.map((c) => (
                        <li
                          key={`${c.source}:${c.campaign}`}
                          className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 min-w-0"
                        >
                          <span className="text-[12px] font-medium text-[var(--dash-ink)] truncate min-w-0">
                            {c.campaign}
                          </span>
                          <span className="text-[11px] text-[var(--dash-ink-tertiary)] tabular-nums shrink-0">
                            {formatInt(c.sessions)} sessions ·{" "}
                            {formatInt(c.whatsappClicks)} WA ·{" "}
                            {formatInt(c.checkoutStarts)} checkouts ·{" "}
                            {formatPercent(c.conversionRate)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>

          {data.campaigns.length > 0 ? (
            <div className="space-y-2 pt-1 min-w-0">
              <button
                type="button"
                onClick={() => setAllCampaignsOpen((prev) => !prev)}
                aria-expanded={allCampaignsOpen}
                className="w-full min-h-[44px] sm:min-h-[40px] rounded-[12px] border border-[#ebebeb] bg-[var(--dash-surface-subtle)] px-3.5 py-2 flex items-center justify-between gap-2 text-left hover:bg-[var(--dash-surface-inset)] active:scale-[0.99] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
              >
                <span className="text-[12px] font-medium text-[var(--dash-ink)] tabular-nums">
                  All UTM campaigns ({data.campaigns.length})
                </span>
                <ChevronDownIcon
                  className={`w-4 h-4 text-[var(--dash-ink-secondary)] shrink-0 transition-transform duration-150 ${
                    allCampaignsOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {allCampaignsOpen && (
                <ul className="rounded-[12px] border border-[#ebebeb] bg-[var(--dash-surface-subtle)] divide-y divide-[#ebebeb] min-w-0">
                  {data.campaigns.map((c) => (
                    <li
                      key={`all:${c.source}:${c.campaign}`}
                      className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 min-w-0"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="rounded-full border border-[#ebebeb] bg-[var(--dash-surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--dash-ink-secondary)] shrink-0">
                          {TRAFFIC_SOURCE_LABELS[c.source]}
                        </span>
                        <span className="text-[12px] font-medium text-[var(--dash-ink)] truncate min-w-0">
                          {c.campaign}
                        </span>
                      </div>
                      <span className="text-[11px] text-[var(--dash-ink-tertiary)] tabular-nums shrink-0">
                        {formatInt(c.sessions)} sessions ·{" "}
                        {formatInt(c.whatsappClicks)} WA ·{" "}
                        {formatInt(c.checkoutStarts)} checkouts ·{" "}
                        {formatPercent(c.conversionRate)} WA conv.
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <p className="dash-caption">
              Tip: Add{" "}
              <span className="text-[var(--dash-ink-secondary)]">
                ?utm_campaign=...
              </span>{" "}
              to Instagram, TikTok, or WhatsApp links to compare individual
              campaigns here.
            </p>
          )}
        </div>
      )}
    </Panel>
  );
}

export function AudiencePanel({
  data,
}: {
  data: VendorAnalyticsPayload["audience"];
}) {
  const newShare =
    data.customers.totalBuyers > 0
      ? Math.round(
          (data.customers.newBuyers / data.customers.totalBuyers) * 100,
        )
      : 0;
  const returningShare =
    data.customers.totalBuyers > 0 ? Math.max(0, 100 - newShare) : 0;

  return (
    <Panel title="Audience &amp; store entry">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5 min-w-0">
        <div className="space-y-2.5 min-w-0">
          <p className="dash-overline">Devices</p>
          <div
            className="flex h-2 w-full overflow-hidden rounded-full bg-[var(--dash-surface-inset)]"
            role="img"
            aria-label="Device split"
          >
            {data.devices.map((d, i) => (
              <div
                key={d.device}
                className="h-full"
                style={{
                  width: `${Math.max(0, Math.min(100, d.sharePercent))}%`,
                  backgroundColor: AUDIENCE_COLORS[i % AUDIENCE_COLORS.length],
                }}
              />
            ))}
          </div>
          <div className="divide-y divide-[#ebebeb]">
            {data.devices.map((d, i) => (
              <div
                key={d.device}
                className="py-1.5 first:pt-0 last:pb-0 flex items-center justify-between gap-2 min-w-0"
              >
                <span className="dash-body-sm inline-flex items-center gap-1.5 truncate">
                  <span
                    aria-hidden="true"
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{
                      backgroundColor:
                        AUDIENCE_COLORS[i % AUDIENCE_COLORS.length],
                    }}
                  />
                  <span className="truncate">{d.label}</span>
                </span>
                <span className="dash-caption tabular-nums shrink-0">
                  {formatPercent(d.sharePercent)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-2.5 min-w-0">
          <p className="dash-overline">Top landing pages</p>
          {data.topLandingPages.length === 0 ? (
            <p className="dash-body-sm">No landing page data yet.</p>
          ) : (
            <div className="divide-y divide-[#ebebeb]">
              {data.topLandingPages.slice(0, 5).map((p) => (
                <div
                  key={p.path}
                  className="py-1.5 first:pt-0 last:pb-0 flex items-center justify-between gap-2 min-w-0"
                >
                  <span className="dash-body-sm truncate">{p.path}</span>
                  <span className="dash-caption tabular-nums shrink-0">
                    {formatInt(p.sessions)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-2.5 min-w-0">
          <p className="dash-overline">Top regions</p>
          {data.topRegions.length === 0 ? (
            <p className="dash-body-sm">No location data yet.</p>
          ) : (
            <div className="divide-y divide-[#ebebeb]">
              {data.topRegions.slice(0, 5).map((r) => (
                <div
                  key={r.label}
                  className="py-1.5 first:pt-0 last:pb-0 flex items-center justify-between gap-2 min-w-0"
                >
                  <span className="dash-body-sm truncate">{r.label}</span>
                  <span className="dash-caption tabular-nums shrink-0">
                    {formatInt(r.sessions)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-2.5 min-w-0">
          <p className="dash-overline">Buyers</p>
          <div
            className="flex h-2 w-full overflow-hidden rounded-full bg-[var(--dash-surface-inset)]"
            role="img"
            aria-label="New versus returning buyers"
          >
            {data.customers.totalBuyers > 0 && (
              <>
                <div
                  className="h-full bg-[#332f2d]"
                  style={{ width: `${newShare}%` }}
                />
                <div
                  className="h-full bg-[var(--dash-brand)]"
                  style={{ width: `${returningShare}%` }}
                />
              </>
            )}
          </div>
          <div className="divide-y divide-[#ebebeb] tabular-nums">
            <div className="py-1.5 first:pt-0 flex items-center justify-between gap-2">
              <span className="dash-body-sm inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="w-2 h-2 rounded-full bg-[#332f2d] shrink-0"
                />
                <span>New buyers</span>
              </span>
              <span className="dash-caption">
                {formatInt(data.customers.newBuyers)}
              </span>
            </div>
            <div className="py-1.5 flex items-center justify-between gap-2">
              <span className="dash-body-sm inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="w-2 h-2 rounded-full bg-[var(--dash-brand)] shrink-0"
                />
                <span>Returning</span>
              </span>
              <span className="dash-caption">
                {formatInt(data.customers.returningBuyers)}
              </span>
            </div>
            <div className="pt-1.5 flex items-center justify-between gap-2">
              <span className="dash-caption">Returning share</span>
              <span className="text-[12px] font-medium text-[var(--dash-ink)]">
                {formatPercent(data.customers.returningRate)}
              </span>
            </div>
          </div>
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
}: {
  items: AnalyticsProductRow[];
  totalCount: number;
  truncated: boolean;
  locked: Set<AnalyticsFeatureKey>;
}) {
  const [filter, setFilter] = useState<ProductFilter>("all");
  const [sort, setSort] = useState<ProductSort | "">("");
  const [showAllMobile, setShowAllMobile] = useState(false);
  const showFlags = !locked.has("opportunity_flags");

  const counts = useMemo(
    () => ({
      all: items.length,
      opportunities: showFlags
        ? items.filter((p) => p.opportunityFlag !== null).length
        : 0,
      topSellers: items.filter((p) => p.unitsSold > 0 || p.revenue > 0).length,
    }),
    [items, showFlags],
  );

  const visibleItems = useMemo(() => {
    const filtered = items.filter((item) => {
      if (filter === "opportunities") {
        return showFlags && item.opportunityFlag !== null;
      }
      if (filter === "top_sellers") {
        return item.unitsSold > 0 || item.revenue > 0;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (filter === "opportunities") {
        const aRank = a.opportunityFlag ? 1 : 0;
        const bRank = b.opportunityFlag ? 1 : 0;
        if (bRank !== aRank) return bRank - aRank;
      }
      const key: ProductSort = sort || "revenue";
      return b[key] - a[key] || b.revenue - a.revenue || b.views - a.views;
    });
  }, [filter, items, showFlags, sort]);

  const hasMoreMobile = visibleItems.length > INITIAL_MOBILE_PRODUCTS;
  const mobileItems =
    showAllMobile || !hasMoreMobile
      ? visibleItems
      : visibleItems.slice(0, INITIAL_MOBILE_PRODUCTS);

  const handleFilterChange = (nextFilter: ProductFilter) => {
    setFilter(nextFilter);
    setShowAllMobile(false);
  };

  return (
    <Panel
      id="product-performance"
      title="Product performance"
      subtitle={`${formatInt(totalCount)} tracked ${totalCount === 1 ? "product" : "products"}`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 min-w-0">
        <div
          role="group"
          aria-label="Filter products"
          className="flex sm:inline-flex items-center p-1 rounded-full bg-[var(--dash-surface-subtle)] border border-[#ebebeb] overflow-x-auto no-scrollbar max-w-full w-full sm:w-auto"
        >
          {(
            [
              { key: "all", label: `All (${formatInt(counts.all)})`, locked: false },
              {
                key: "opportunities",
                label: showFlags
                  ? `Opportunities (${formatInt(counts.opportunities)})`
                  : "Opportunities",
                locked: !showFlags,
              },
              {
                key: "top_sellers",
                label: `Top Sellers (${formatInt(counts.topSellers)})`,
                locked: false,
              },
            ] as const
          ).map((tab) => {
            const isActive = filter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                aria-pressed={isActive}
                onClick={() => handleFilterChange(tab.key)}
                className={`min-h-[40px] sm:min-h-[36px] px-3 rounded-full border text-[12px] font-medium tabular-nums shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] ${
                  isActive
                    ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] border-[#d6d4d2]"
                    : "border-transparent text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                }`}
              >
                {tab.locked && <LockIcon className="w-3 h-3 shrink-0" />}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <label className="relative flex w-full sm:w-auto shrink-0">
          <span className="sr-only">Sort products</span>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as ProductSort)}
            className="w-full sm:w-auto min-h-[44px] sm:min-h-[38px] appearance-none rounded-full border border-[#d6d4d2] bg-[var(--dash-surface)] pl-4 pr-9 text-[16px] sm:text-[12px] text-[var(--dash-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
          >
            <option value="" disabled>
              Sort
            </option>
            {PRODUCT_SORTS.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--dash-ink-tertiary)]"
          >
            <path
              d="M6 9l6 6 6-6"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </label>
      </div>

      {filter === "opportunities" && !showFlags ? (
        <div className="rounded-[12px] border border-[#ebebeb] bg-[var(--dash-surface-subtle)] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 min-w-0">
          <div className="space-y-1 min-w-0">
            <p className="dash-item-title">Unlock product opportunity flags</p>
            <p className="dash-body-sm">
              Spot products tagged Review Price/Photos, Follow Up Faster, Top
              Converter, and Low Stock Winner on Grow or Pro.
            </p>
          </div>
          <Link
            href={SUBSCRIPTION_HREF}
            className="dash-btn-primary shadow-none min-h-[44px] sm:min-h-[40px] px-4 inline-flex items-center justify-center gap-1.5 shrink-0 self-start sm:self-auto"
          >
            <span>Upgrade to Grow</span>
            <ArrowUpRightIcon className="w-3.5 h-3.5 shrink-0" />
          </Link>
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="rounded-[12px] border border-[#ebebeb] bg-[var(--dash-surface-subtle)] p-4 flex flex-wrap items-center justify-between gap-3 min-w-0">
          <p className="dash-body-sm">
            {filter === "opportunities"
              ? "No products currently need an opportunity flag in this date range."
              : filter === "top_sellers"
                ? "No paid product orders recorded in this date range yet."
                : "No product views, WhatsApp clicks, or orders recorded in this date range yet."}
          </p>
          {filter !== "all" && (
            <button
              type="button"
              onClick={() => handleFilterChange("all")}
              className="dash-btn-secondary border border-[#d6d4d2] min-h-[44px] sm:min-h-[40px] px-3.5 shrink-0"
            >
              Show all products
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Mobile: compact stacked cards with progressive disclosure */}
          <div className="md:hidden space-y-2.5 min-w-0">
            <ul className="space-y-2.5 min-w-0">
              {mobileItems.map((p) => {
                const badge =
                  showFlags && p.opportunityFlag
                    ? getMatrixFlagBadge(p.opportunityFlag)
                    : null;

                return (
                  <li
                    key={p.productId}
                    className="rounded-[12px] border border-[#ebebeb] bg-[var(--dash-surface-subtle)] p-3 space-y-2.5 min-w-0"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      {p.imageUrl ? (
                        <img
                          src={p.imageUrl}
                          alt=""
                          className="w-11 h-11 rounded-[10px] object-cover shrink-0 border border-[#ebebeb] bg-[var(--dash-surface)]"
                        />
                      ) : (
                        <span className="w-11 h-11 rounded-[10px] border border-[#ebebeb] bg-[var(--dash-surface)] text-[var(--dash-ink-muted)] inline-flex items-center justify-center shrink-0">
                          <PackageIcon className="w-4 h-4 shrink-0" />
                        </span>
                      )}

                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="dash-item-title truncate">{p.name}</p>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
                          <span className="text-[13px] font-semibold text-[var(--dash-ink)] tabular-nums">
                            {formatCompactNaira(p.revenue)}
                          </span>
                          <span className="dash-caption tabular-nums">
                            {formatPercent(p.conversionRate)} conv.
                          </span>
                        </div>
                        {badge && (
                          <span
                            title={badge.hint}
                            className={`inline-flex items-center gap-1.5 rounded-full border ${badge.borderClass} bg-[var(--dash-surface)] px-2 py-0.5 text-[11px] font-medium ${badge.textClass}`}
                          >
                            <span
                              aria-hidden="true"
                              className={`w-1.5 h-1.5 rounded-full shrink-0 ${badge.dotClass}`}
                            />
                            <span>{badge.label}</span>
                          </span>
                        )}
                      </div>

                      <Link
                        href={`/dashboard/product/${p.productId}`}
                        aria-label={`Edit ${p.name}`}
                        title={`Edit ${p.name}`}
                        className="w-11 h-11 rounded-full bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] inline-flex items-center justify-center shrink-0 active:scale-[0.96] transition-[background-color,color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
                      >
                        <EditIcon className="w-4 h-4 shrink-0" />
                      </Link>
                    </div>

                    <div className="grid grid-cols-4 gap-1.5 tabular-nums border-t border-[#ebebeb] pt-2">
                      {[
                        ["Views", formatInt(p.views)],
                        ["WA Clicks", formatInt(p.whatsappClicks)],
                        ["Orders", formatInt(p.unitsSold)],
                        ["Conv.", formatPercent(p.conversionRate)],
                      ].map(([label, value]) => (
                        <div key={label} className="min-w-0">
                          <p className="dash-caption truncate">{label}</p>
                          <p className="text-[12px] font-medium text-[var(--dash-ink)] truncate">
                            {value}
                          </p>
                        </div>
                      ))}
                    </div>
                  </li>
                );
              })}
            </ul>

            {hasMoreMobile && (
              <button
                type="button"
                onClick={() => setShowAllMobile((prev) => !prev)}
                aria-expanded={showAllMobile}
                className="w-full min-h-[44px] rounded-full border border-[#d6d4d2] bg-[var(--dash-surface-subtle)] text-[12px] font-medium text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] active:scale-[0.98] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
              >
                {showAllMobile
                  ? "Show fewer products"
                  : `Show all ${visibleItems.length} products`}
              </button>
            )}
          </div>

          {/* Desktop: crisp table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="dash-caption border-b border-[#ebebeb]">
                  <th scope="col" className="py-2.5 pr-3 font-medium">
                    Product
                  </th>
                  <th scope="col" className="py-2.5 px-3 font-medium text-right">
                    Views
                  </th>
                  <th scope="col" className="py-2.5 px-3 font-medium text-right">
                    WA Clicks
                  </th>
                  <th scope="col" className="py-2.5 px-3 font-medium text-right">
                    Orders
                  </th>
                  <th scope="col" className="py-2.5 px-3 font-medium text-right">
                    Conv.
                  </th>
                  <th scope="col" className="py-2.5 px-3 font-medium text-right">
                    Revenue
                  </th>
                  <th scope="col" className="py-2.5 px-3 font-medium">
                    Opportunity
                  </th>
                  <th scope="col" className="py-2.5 pl-3 font-medium text-right">
                    Edit
                  </th>
                </tr>
              </thead>
              <tbody className="dash-body-sm tabular-nums">
                {visibleItems.map((p) => {
                  const badge =
                    showFlags && p.opportunityFlag
                      ? getMatrixFlagBadge(p.opportunityFlag)
                      : null;

                  return (
                    <tr
                      key={p.productId}
                      className="border-b border-[#ebebeb] last:border-0 hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150"
                    >
                      <td className="py-2.5 pr-3 max-w-[260px]">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {p.imageUrl ? (
                            <img
                              src={p.imageUrl}
                              alt=""
                              className="w-9 h-9 rounded-[8px] object-cover shrink-0 border border-[#ebebeb] bg-[var(--dash-surface-subtle)]"
                            />
                          ) : (
                            <span className="w-9 h-9 rounded-[8px] border border-[#ebebeb] bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-muted)] inline-flex items-center justify-center shrink-0">
                              <PackageIcon className="w-3.5 h-3.5 shrink-0" />
                            </span>
                          )}
                          <span className="font-medium text-[var(--dash-ink)] truncate">
                            {p.name}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {formatInt(p.views)}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {formatInt(p.whatsappClicks)}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {formatInt(p.unitsSold)}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {formatPercent(p.conversionRate)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-medium text-[var(--dash-ink)]">
                        {formatExactNaira(p.revenue)}
                      </td>
                      <td className="py-2.5 px-3">
                        {badge ? (
                          <span
                            title={badge.hint}
                            className={`inline-flex items-center gap-1.5 rounded-full border ${badge.borderClass} bg-[var(--dash-surface)] px-2.5 py-0.5 text-[11px] font-medium ${badge.textClass} whitespace-nowrap`}
                          >
                            <span
                              aria-hidden="true"
                              className={`w-1.5 h-1.5 rounded-full shrink-0 ${badge.dotClass}`}
                            />
                            <span>{badge.label}</span>
                          </span>
                        ) : (
                          <span className="text-[var(--dash-ink-muted)]">—</span>
                        )}
                      </td>
                      <td className="py-2.5 pl-3 text-right">
                        <Link
                          href={`/dashboard/product/${p.productId}`}
                          className="dash-btn-secondary border border-[#d6d4d2] min-h-[38px] px-3 inline-flex items-center gap-1.5"
                        >
                          <EditIcon className="w-3.5 h-3.5 shrink-0" />
                          <span>Edit</span>
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {truncated && (
        <div className="rounded-[10px] border border-[#ebebeb] bg-[var(--dash-surface-subtle)] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 min-w-0">
          <p className="dash-body-sm tabular-nums">
            Showing top {items.length} of {formatInt(totalCount)} products on
            Free.
          </p>
          <Link
            href={SUBSCRIPTION_HREF}
            className="min-h-[44px] sm:min-h-[40px] inline-flex items-center gap-1 text-[12px] font-medium text-[var(--dash-brand)] hover:text-[var(--dash-brand-hover)]"
          >
            <span>Unlock full list</span>
            <ArrowUpRightIcon className="w-3.5 h-3.5 shrink-0" />
          </Link>
        </div>
      )}
    </Panel>
  );
}
