"use client";

import { useMemo, useState } from "react";
import { PackageIcon } from "@/src/components/icons";
import {
  formatCompactNaira,
  formatExactNaira,
} from "@/src/lib/analytics/format";
import type {
  AnalyticsProductRow,
  ProductOpportunityFlag,
} from "@/src/lib/analytics/shared";

type ProductFilter = "all" | "opportunities" | "top_sellers";
type ProductSort =
  | "revenue"
  | "views"
  | "whatsappClicks"
  | "unitsSold"
  | "conversionRate";

const INITIAL_MOBILE_PRODUCTS = 6;

const PRODUCT_SORTS: ReadonlyArray<{ key: ProductSort; label: string }> = [
  { key: "revenue", label: "Revenue" },
  { key: "views", label: "Views" },
  { key: "whatsappClicks", label: "WhatsApp clicks" },
  { key: "unitsSold", label: "Orders" },
  { key: "conversionRate", label: "Conversion %" },
];

function formatInt(value: number): string {
  return Math.round(value).toLocaleString("en-NG");
}

function formatPercent(value: number): string {
  return `${value.toFixed(1)}%`;
}

function getOpportunityBadge(flag: ProductOpportunityFlag): {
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
        hint: "High demand with 3 or fewer units left.",
        borderClass: "border-[#eabcbc]",
        textClass: "text-[var(--dash-danger)]",
        dotClass: "bg-[var(--dash-danger)]",
      };
    case "HIGH_CLICKS_LOW_ORDERS":
      return {
        label: "Follow Up Faster",
        hint: "Strong WhatsApp clicks with few confirmed orders.",
        borderClass: "border-[#e6d3a7]",
        textClass: "text-[var(--dash-warning)]",
        dotClass: "bg-[var(--dash-warning)]",
      };
    case "HIGH_VIEWS_LOW_CLICKS":
      return {
        label: "Review Price/Photos",
        hint: "Strong views with low click-through.",
        borderClass: "border-[#e6d3a7]",
        textClass: "text-[var(--dash-warning)]",
        dotClass: "bg-[var(--dash-warning)]",
      };
    case "TOP_CONVERTER":
      return {
        label: "Top Converter",
        hint: "Converts views into orders strongly.",
        borderClass: "border-[#b8dccb]",
        textClass: "text-[var(--dash-success)]",
        dotClass: "bg-[var(--dash-success)]",
      };
  }
}

export function AdminInspectorProductsPanel({
  items,
  totalCount,
}: {
  items: AnalyticsProductRow[];
  totalCount: number;
}) {
  const [filter, setFilter] = useState<ProductFilter>("all");
  const [sort, setSort] = useState<ProductSort>("revenue");
  const [showAllMobile, setShowAllMobile] = useState(false);

  const counts = useMemo(
    () => ({
      all: items.length,
      opportunities: items.filter((p) => p.opportunityFlag !== null).length,
      topSellers: items.filter((p) => p.unitsSold > 0 || p.revenue > 0).length,
    }),
    [items],
  );

  const visibleItems = useMemo(() => {
    const filtered = items.filter((item) => {
      if (filter === "opportunities") return item.opportunityFlag !== null;
      if (filter === "top_sellers") return item.unitsSold > 0 || item.revenue > 0;
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (filter === "opportunities") {
        const aRank = a.opportunityFlag ? 1 : 0;
        const bRank = b.opportunityFlag ? 1 : 0;
        if (bRank !== aRank) return bRank - aRank;
      }
      return b[sort] - a[sort] || b.revenue - a.revenue || b.views - a.views;
    });
  }, [filter, items, sort]);

  const hasMoreMobile = visibleItems.length > INITIAL_MOBILE_PRODUCTS;
  const mobileItems =
    showAllMobile || !hasMoreMobile
      ? visibleItems
      : visibleItems.slice(0, INITIAL_MOBILE_PRODUCTS);

  const handleFilterChange = (next: ProductFilter) => {
    setFilter(next);
    setShowAllMobile(false);
  };

  return (
    <section
      id="product-performance"
      aria-label="Product performance matrix"
      className="scroll-mt-20 dash-card shadow-none border border-[#ebebeb] bg-[var(--dash-surface)] p-4 md:p-5 space-y-4 min-w-0"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 min-w-0">
        <div className="min-w-0 space-y-0.5">
          <h2 className="dash-section-title">Product opportunity matrix</h2>
          <p className="dash-caption tabular-nums">
            {formatInt(totalCount)} tracked{" "}
            {totalCount === 1 ? "product" : "products"} (full un-gated dataset)
          </p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 min-w-0">
        <div
          role="group"
          aria-label="Filter store products"
          className="inline-flex items-center p-1 rounded-full bg-[var(--dash-surface-subtle)] border border-[#ebebeb] overflow-x-auto no-scrollbar max-w-full"
        >
          {(
            [
              { key: "all", label: `All (${formatInt(counts.all)})` },
              {
                key: "opportunities",
                label: `Opportunities (${formatInt(counts.opportunities)})`,
              },
              {
                key: "top_sellers",
                label: `Top Sellers (${formatInt(counts.topSellers)})`,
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
                className={`min-h-[40px] sm:min-h-[36px] px-3 rounded-full border text-[12px] font-medium tabular-nums shrink-0 whitespace-nowrap active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] ${
                  isActive
                    ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] border-[#d6d4d2]"
                    : "border-transparent text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <label className="flex items-center gap-2 shrink-0">
          <span className="dash-caption">Sort</span>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as ProductSort)}
            className="min-h-[44px] sm:min-h-[38px] rounded-full border border-[#d6d4d2] bg-[var(--dash-surface)] px-3 text-[16px] sm:text-[12px] text-[var(--dash-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
          >
            {PRODUCT_SORTS.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {visibleItems.length === 0 ? (
        <div className="rounded-[12px] border border-[#ebebeb] bg-[var(--dash-surface-subtle)] p-4 flex flex-wrap items-center justify-between gap-3">
          <p className="dash-body-sm">
            {filter === "opportunities"
              ? "No products currently carry an opportunity flag in this window."
              : filter === "top_sellers"
                ? "No paid product sales recorded in this window."
                : "No product activity recorded in this window yet."}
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
          {/* Mobile stacked cards */}
          <div className="md:hidden space-y-2.5 min-w-0">
            <ul className="space-y-2.5 min-w-0">
              {mobileItems.map((p) => {
                const badge = p.opportunityFlag
                  ? getOpportunityBadge(p.opportunityFlag)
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
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                          <span className="text-[13px] font-semibold text-[var(--dash-ink)]">
                            {formatCompactNaira(p.revenue)}
                          </span>
                          <span className="dash-caption">
                            {formatInt(p.stockQuantity)} in stock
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
                    </div>

                    <div className="grid grid-cols-4 gap-1.5 tabular-nums border-t border-[#ebebeb] pt-2">
                      {[
                        ["Views", formatInt(p.views)],
                        ["WA Clicks", formatInt(p.whatsappClicks)],
                        ["Orders", formatInt(p.unitsSold)],
                        ["Conv.", formatPercent(p.conversionRate)],
                      ].map(([label, val]) => (
                        <div key={label} className="min-w-0">
                          <p className="dash-caption truncate">{label}</p>
                          <p className="text-[12px] font-medium text-[var(--dash-ink)] truncate">
                            {val}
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

          {/* Desktop table */}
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
                    Stock
                  </th>
                  <th scope="col" className="py-2.5 px-3 font-medium text-right">
                    Revenue
                  </th>
                  <th scope="col" className="py-2.5 pl-3 font-medium">
                    Opportunity
                  </th>
                </tr>
              </thead>
              <tbody className="dash-body-sm tabular-nums">
                {visibleItems.map((p) => {
                  const badge = p.opportunityFlag
                    ? getOpportunityBadge(p.opportunityFlag)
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
                      <td className="py-2.5 px-3 text-right">
                        {formatInt(p.stockQuantity)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-medium text-[var(--dash-ink)]">
                        {formatExactNaira(p.revenue)}
                      </td>
                      <td className="py-2.5 pl-3">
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
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
