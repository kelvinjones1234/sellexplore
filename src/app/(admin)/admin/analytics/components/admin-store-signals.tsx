"use client";

import Link from "next/link";
import { useState } from "react";
import {
  AlertTriangleIcon,
  ArrowUpRightIcon,
  MessageCircleIcon,
  SparklesIcon,
  StoreIcon,
} from "@/src/components/icons";
import type {
  AdminAtRiskPaidStoreRow,
  AdminHotFreeLeadRow,
  AdminLeaderboardSortBy,
  AdminStorePerformanceRow,
} from "@/src/lib/admin/analytics-shared";
import type { StorePlanValue } from "@/src/lib/admin/subscriptions-shared";

type SignalTab = "top_stores" | "churn_risk" | "upgrade_leads";

function formatInt(value: number): string {
  return Math.round(value).toLocaleString("en-NG");
}

function formatPercent(value: number): string {
  return `${value.toFixed(1)}%`;
}

function TierBadge({ tier }: { tier: StorePlanValue }) {
  const styles =
    tier === "PRO"
      ? "border-[#ebcbc0] bg-[var(--dash-surface)] text-[var(--dash-brand)]"
      : tier === "GROW"
        ? "border-[#b8dccb] bg-[var(--dash-surface)] text-[var(--dash-success)]"
        : "border-[#ebebeb] bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)]";

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10.5px] font-medium shrink-0 ${styles}`}
    >
      {tier}
    </span>
  );
}

function PixelDots({
  pixels,
}: {
  pixels: { meta: boolean; tiktok: boolean; ga4: boolean; count: number };
}) {
  if (pixels.count === 0) {
    return (
      <span className="text-[11px] text-[var(--dash-ink-muted)]">No pixels</span>
    );
  }
  const labels = [
    pixels.meta ? "Meta" : null,
    pixels.tiktok ? "TikTok" : null,
    pixels.ga4 ? "GA4" : null,
  ].filter(Boolean);

  return (
    <span className="text-[11px] font-medium text-[var(--dash-ink-secondary)] truncate">
      {labels.join(" · ")}
    </span>
  );
}

function RowActions({
  storeId,
  storeName,
  whatsappUrl,
}: {
  storeId: string;
  storeName: string;
  whatsappUrl: string | null;
}) {
  return (
    <div className="flex items-center gap-2 shrink-0">
      <Link
        href={`/admin/analytics/${storeId}`}
        className="flex-1 sm:flex-initial dash-btn-secondary border border-[#d6d4d2] min-h-[44px] sm:min-h-[40px] px-3.5 inline-flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-[0.96] transition-[background-color,color,transform] duration-150"
      >
        <span>Inspect</span>
        <ArrowUpRightIcon className="w-3.5 h-3.5 shrink-0" />
      </Link>

      {whatsappUrl ? (
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Message ${storeName} founder on WhatsApp`}
          className="flex-1 sm:flex-initial dash-btn-primary shadow-none min-h-[44px] sm:min-h-[40px] px-3.5 inline-flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-[0.96] transition-[background-color,transform] duration-150"
        >
          <MessageCircleIcon className="w-4 h-4 shrink-0" />
          <span>WhatsApp</span>
        </a>
      ) : (
        <span
          aria-disabled="true"
          className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-[40px] px-3.5 rounded-full border border-[#ebebeb] bg-[var(--dash-surface-subtle)] text-[12px] font-medium text-[var(--dash-ink-muted)] inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
        >
          <MessageCircleIcon className="w-4 h-4 shrink-0" />
          <span>No phone</span>
        </span>
      )}
    </div>
  );
}

export interface AdminStoreSignalsPanelProps {
  rangePreset: string;
  sortBy: AdminLeaderboardSortBy;
  leaderboard: AdminStorePerformanceRow[];
  atRiskPaidStores: AdminAtRiskPaidStoreRow[];
  hotFreeUpgradeLeads: AdminHotFreeLeadRow[];
}

export function AdminStoreSignalsPanel({
  rangePreset,
  sortBy,
  leaderboard,
  atRiskPaidStores,
  hotFreeUpgradeLeads,
}: AdminStoreSignalsPanelProps) {
  const [tab, setTab] = useState<SignalTab>("top_stores");

  const tabs: ReadonlyArray<{
    key: SignalTab;
    label: string;
    count: number;
  }> = [
    { key: "top_stores", label: "Top Stores", count: leaderboard.length },
    { key: "churn_risk", label: "Churn Risk", count: atRiskPaidStores.length },
    {
      key: "upgrade_leads",
      label: "Upgrade Leads",
      count: hotFreeUpgradeLeads.length,
    },
  ];

  const buildSortHref = (nextSort: AdminLeaderboardSortBy) => {
    const params = new URLSearchParams();
    params.set("range", rangePreset);
    if (nextSort === "sessions") {
      params.set("sortBy", "sessions");
    }
    return `/admin/analytics?${params.toString()}`;
  };

  return (
    <section
      id="store-performance"
      aria-label="Store leaderboard and growth signals"
      className="scroll-mt-20 dash-card shadow-none border border-[#ebebeb] bg-[var(--dash-surface)] p-4 md:p-5 space-y-4 min-w-0"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 min-w-0">
        <div className="min-w-0 space-y-0.5">
          <h2 className="dash-section-title">Store leaderboard &amp; signals</h2>
          <p className="dash-caption">
            {tab === "top_stores"
              ? "Top 25 stores ranked by Paid GMV or storefront sessions"
              : tab === "churn_risk"
                ? "Active Grow/Pro stores with 0 orders or under 10 sessions in 7d"
                : "Free stores with strong 7-day traffic or WhatsApp buyer intent"}
          </p>
        </div>

        {tab === "top_stores" && (
          <div
            role="group"
            aria-label="Sort top stores"
            className="self-start sm:self-auto inline-flex items-center p-1 rounded-full bg-[var(--dash-surface-subtle)] border border-[#ebebeb]"
          >
            {(
              [
                { key: "paidGmv", label: "Paid GMV" },
                { key: "sessions", label: "Sessions" },
              ] as const
            ).map((opt) => {
              const isActive = sortBy === opt.key;
              return (
                <Link
                  key={opt.key}
                  href={buildSortHref(opt.key)}
                  aria-current={isActive ? "page" : undefined}
                  className={`min-h-[40px] sm:min-h-[36px] px-3 rounded-full border text-[12px] font-medium inline-flex items-center whitespace-nowrap active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] ${
                    isActive
                      ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] border-[#d6d4d2]"
                      : "border-transparent text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                  }`}
                >
                  {opt.label}
                </Link>
              );
            })}
          </div>
        )}
      </div>

      {/* Segmented Action Tabs */}
      <div
        role="tablist"
        aria-label="Store signal views"
        className="w-full sm:w-auto sm:inline-flex flex items-center p-1 rounded-full bg-[var(--dash-surface-subtle)] border border-[#ebebeb] overflow-x-auto no-scrollbar max-w-full"
      >
        {tabs.map((item) => {
          const isActive = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setTab(item.key)}
              className={`flex-1 sm:flex-initial min-h-[40px] sm:min-h-[36px] px-3 rounded-full border text-[12px] font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap tabular-nums active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] ${
                isActive
                  ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] border-[#d6d4d2]"
                  : "border-transparent text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
              }`}
            >
              <span>{item.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10.5px] leading-none ${
                  item.key === "churn_risk" && item.count > 0
                    ? "bg-[var(--dash-danger)] text-[var(--dash-on-brand)]"
                    : item.key === "upgrade_leads" && item.count > 0
                      ? "bg-[var(--dash-brand)] text-[var(--dash-on-brand)]"
                      : "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)]"
                }`}
              >
                {formatInt(item.count)}
              </span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: TOP STORES */}
      {tab === "top_stores" &&
        (leaderboard.length === 0 ? (
          <div className="rounded-[12px] border border-[#ebebeb] bg-[var(--dash-surface-subtle)] p-4 flex items-center gap-3">
            <StoreIcon className="w-4 h-4 text-[var(--dash-ink-muted)] shrink-0" />
            <p className="dash-body-sm">
              No store traffic or orders recorded in this date range yet.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Cards */}
            <ul className="md:hidden space-y-2.5 min-w-0">
              {leaderboard.map((store, idx) => (
                <li
                  key={store.storeId}
                  className="rounded-[12px] border border-[#ebebeb] bg-[var(--dash-surface-subtle)] p-3 space-y-2.5 min-w-0"
                >
                  <div className="flex items-start justify-between gap-2 min-w-0">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-[11px] font-medium text-[var(--dash-ink-muted)] tabular-nums shrink-0">
                          #{idx + 1}
                        </span>
                        <p className="dash-item-title truncate">
                          {store.storeName}
                        </p>
                        <TierBadge tier={store.tier} />
                      </div>
                      <p className="dash-caption truncate">
                        /{store.slug} ·{" "}
                        {store.isTrackingActive ? "Tracking live" : "0 events"}
                      </p>
                    </div>
                    <p className="text-[14px] font-semibold text-[var(--dash-ink)] tabular-nums shrink-0">
                      {store.paidGmvCompact}
                    </p>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5 border-t border-[#ebebeb] pt-2 tabular-nums">
                    {[
                      ["Sessions", formatInt(store.sessions)],
                      ["Orders", formatInt(store.orders)],
                      ["Conv.", formatPercent(store.conversionRate)],
                      ["Pixels", `${store.activePixels.count}/3`],
                    ].map(([label, val]) => (
                      <div key={label} className="min-w-0">
                        <p className="dash-caption truncate">{label}</p>
                        <p className="text-[12px] font-medium text-[var(--dash-ink)] truncate">
                          {val}
                        </p>
                      </div>
                    ))}
                  </div>

                  <RowActions
                    storeId={store.storeId}
                    storeName={store.storeName}
                    whatsappUrl={store.ownerWhatsappUrl}
                  />
                </li>
              ))}
            </ul>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="dash-caption border-b border-[#ebebeb]">
                    <th scope="col" className="py-2.5 pr-3 font-medium">
                      Store
                    </th>
                    <th scope="col" className="py-2.5 px-2.5 font-medium">
                      Tier
                    </th>
                    <th
                      scope="col"
                      className="py-2.5 px-2.5 font-medium text-right"
                    >
                      Sessions
                    </th>
                    <th
                      scope="col"
                      className="py-2.5 px-2.5 font-medium text-right"
                    >
                      Orders
                    </th>
                    <th
                      scope="col"
                      className="py-2.5 px-2.5 font-medium text-right"
                    >
                      Conv.
                    </th>
                    <th
                      scope="col"
                      className="py-2.5 px-2.5 font-medium text-right"
                    >
                      Paid GMV
                    </th>
                    <th scope="col" className="py-2.5 px-2.5 font-medium">
                      Tracking &amp; Pixels
                    </th>
                    <th
                      scope="col"
                      className="py-2.5 pl-3 font-medium text-right"
                    >
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="dash-body-sm tabular-nums">
                  {leaderboard.map((store, idx) => (
                    <tr
                      key={store.storeId}
                      className="border-b border-[#ebebeb] last:border-0 hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150"
                    >
                      <td className="py-3 pr-3 max-w-[230px]">
                        <div className="min-w-0">
                          <p className="font-medium text-[var(--dash-ink)] truncate">
                            <span className="text-[var(--dash-ink-muted)] mr-1.5">
                              {idx + 1}.
                            </span>
                            {store.storeName}
                          </p>
                          <p className="dash-caption truncate">/{store.slug}</p>
                        </div>
                      </td>
                      <td className="py-3 px-2.5">
                        <TierBadge tier={store.tier} />
                      </td>
                      <td className="py-3 px-2.5 text-right">
                        {formatInt(store.sessions)}
                      </td>
                      <td className="py-3 px-2.5 text-right">
                        {formatInt(store.orders)}
                      </td>
                      <td className="py-3 px-2.5 text-right">
                        {formatPercent(store.conversionRate)}
                      </td>
                      <td className="py-3 px-2.5 text-right font-medium text-[var(--dash-ink)]">
                        {store.paidGmvExact}
                      </td>
                      <td className="py-3 px-2.5">
                        <div className="space-y-0.5">
                          <span
                            className={`inline-flex items-center gap-1.5 text-[11px] font-medium ${
                              store.isTrackingActive
                                ? "text-[var(--dash-success)]"
                                : "text-[var(--dash-ink-muted)]"
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className={`w-1.5 h-1.5 rounded-full ${
                                store.isTrackingActive
                                  ? "bg-[var(--dash-success)]"
                                  : "bg-[#cccccc]"
                              }`}
                            />
                            {store.isTrackingActive ? "Active" : "0 events"}
                          </span>
                          <div>
                            <PixelDots pixels={store.activePixels} />
                          </div>
                        </div>
                      </td>
                      <td className="py-3 pl-3">
                        <div className="flex justify-end">
                          <RowActions
                            storeId={store.storeId}
                            storeName={store.storeName}
                            whatsappUrl={store.ownerWhatsappUrl}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ))}

      {/* TAB 2: CHURN RISK (AT-RISK PAID STORES) */}
      {tab === "churn_risk" &&
        (atRiskPaidStores.length === 0 ? (
          <div className="rounded-[12px] border border-[#ebebeb] bg-[var(--dash-surface-subtle)] p-4 flex items-center gap-3">
            <AlertTriangleIcon className="w-4 h-4 text-[var(--dash-success)] shrink-0" />
            <p className="dash-body-sm">
              No active Grow or Pro stores are flagged for 7-day churn risk.
            </p>
          </div>
        ) : (
          <ul className="space-y-2.5 min-w-0">
            {atRiskPaidStores.map((store) => (
              <li
                key={store.storeId}
                className="rounded-[12px] border border-[#ebebeb] border-l-[3px] border-l-[#c83232] bg-[var(--dash-surface-subtle)] p-3.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 min-w-0"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    <p className="dash-item-title truncate">{store.storeName}</p>
                    <TierBadge tier={store.tier} />
                    {store.riskReasons.map((reason) => (
                      <span
                        key={reason}
                        className="rounded-full border border-[#eabcbc] bg-[var(--dash-surface)] px-2 py-0.5 text-[10.5px] font-medium text-[var(--dash-danger)]"
                      >
                        {reason === "ZERO_ORDERS_7D"
                          ? "0 orders (7d)"
                          : "<10 sessions (7d)"}
                      </span>
                    ))}
                  </div>
                  <p className="dash-caption tabular-nums flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span>/{store.slug}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatInt(store.sessions7d)} sessions (7d)</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatInt(store.orders7d)} orders</span>
                    <span aria-hidden="true">·</span>
                    <span>{store.paidGmv7dCompact} GMV</span>
                  </p>
                </div>

                <RowActions
                  storeId={store.storeId}
                  storeName={store.storeName}
                  whatsappUrl={store.ownerWhatsappUrl}
                />
              </li>
            ))}
          </ul>
        ))}

      {/* TAB 3: UPGRADE LEADS (HOT FREE STORES) */}
      {tab === "upgrade_leads" &&
        (hotFreeUpgradeLeads.length === 0 ? (
          <div className="rounded-[12px] border border-[#ebebeb] bg-[var(--dash-surface-subtle)] p-4 flex items-center gap-3">
            <SparklesIcon className="w-4 h-4 text-[var(--dash-ink-muted)] shrink-0" />
            <p className="dash-body-sm">
              No Free-tier stores currently meet the 7-day high-traction upgrade
              lead threshold.
            </p>
          </div>
        ) : (
          <ul className="space-y-2.5 min-w-0">
            {hotFreeUpgradeLeads.map((store) => (
              <li
                key={store.storeId}
                className="rounded-[12px] border border-[#ebebeb] border-l-[3px] border-l-[#BC5633] bg-[var(--dash-surface-subtle)] p-3.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 min-w-0"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    <p className="dash-item-title truncate">{store.storeName}</p>
                    <TierBadge tier={store.tier} />
                    {store.leadReasons.map((reason) => (
                      <span
                        key={reason}
                        className="rounded-full border border-[#ebcbc0] bg-[var(--dash-surface)] px-2 py-0.5 text-[10.5px] font-medium text-[var(--dash-brand)]"
                      >
                        {reason === "HIGH_TRAFFIC_7D"
                          ? "High traffic (7d)"
                          : "High WhatsApp intent"}
                      </span>
                    ))}
                  </div>
                  <p className="dash-caption tabular-nums flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span>/{store.slug}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatInt(store.sessions7d)} sessions (7d)</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatInt(store.whatsappClicks7d)} WA clicks</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatInt(store.orders7d)} orders</span>
                    <span aria-hidden="true">·</span>
                    <span>{store.paidGmv7dCompact} GMV</span>
                  </p>
                </div>

                <RowActions
                  storeId={store.storeId}
                  storeName={store.storeName}
                  whatsappUrl={store.ownerWhatsappUrl}
                />
              </li>
            ))}
          </ul>
        ))}
    </section>
  );
}
