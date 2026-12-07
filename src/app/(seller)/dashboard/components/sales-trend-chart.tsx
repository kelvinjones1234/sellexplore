"use client";

import React, { useId, useMemo, useState } from "react";
import { TrendingUpIcon } from "@/src/components/icons";
import type { SalesSeriesData } from "@/src/lib/seller/dashboard-overview";

interface SalesTrendChartProps {
  data: SalesSeriesData;
  rangeLabel: string;
}

const SVG_WIDTH = 640;
const SVG_HEIGHT = 216;
const PAD_LEFT = 48;
const PAD_RIGHT = 14;
const PAD_TOP = 14;
const PAD_BOTTOM = 28;
const PLOT_W = SVG_WIDTH - PAD_LEFT - PAD_RIGHT;
const PLOT_H = SVG_HEIGHT - PAD_TOP - PAD_BOTTOM;

function buildSmoothLinePath(coords: Array<{ x: number; y: number }>): string {
  if (coords.length === 0) return "";
  if (coords.length === 1) {
    return `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  }

  let path = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 1; i < coords.length; i++) {
    const prev = coords[i - 1];
    const curr = coords[i];
    const midX = (prev.x + curr.x) / 2;
    path += ` C ${midX.toFixed(1)} ${prev.y.toFixed(1)}, ${midX.toFixed(1)} ${curr.y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
  }
  return path;
}

function buildSmoothAreaPath(
  coords: Array<{ x: number; y: number }>,
  baselineY: number,
): string {
  if (coords.length < 2) return "";
  const line = buildSmoothLinePath(coords);
  const first = coords[0];
  const last = coords[coords.length - 1];
  return `${line} L ${last.x.toFixed(1)} ${baselineY.toFixed(1)} L ${first.x.toFixed(1)} ${baselineY.toFixed(1)} Z`;
}

function pickNiceMax(rawMax: number, minimumMax: number): number {
  if (rawMax <= minimumMax) return minimumMax;
  const magnitude = 10 ** Math.floor(Math.log10(rawMax));
  const normalized = rawMax / magnitude;
  const step =
    normalized <= 1.5
      ? 1.5
      : normalized <= 2
        ? 2
        : normalized <= 2.5
          ? 2.5
          : normalized <= 5
            ? 5
            : 10;
  return Math.ceil(step * magnitude);
}

function formatCompactNaira(amount: number): string {
  if (amount <= 0) return "₦0";
  if (amount >= 1_000_000) {
    const val = amount / 1_000_000;
    return `₦${Number.isInteger(val) ? val : val.toFixed(1)}M`;
  }
  if (amount >= 1_000) {
    const val = amount / 1_000;
    return `₦${Number.isInteger(val) ? val : val.toFixed(1)}k`;
  }
  return `₦${Math.round(amount).toLocaleString("en-NG")}`;
}

function formatExactNaira(amount: number): string {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Interactive SVG trend chart displaying paid revenue and order volume over time.
 */
export default function SalesTrendChart({
  data,
  rangeLabel,
}: SalesTrendChartProps) {
  const gradientId = useId();
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const points = data.points;
  const hasAnyData = data.totals.revenue > 0 || data.totals.orders > 0;

  const {
    yTicks,
    revenueCoords,
    ordersCoords,
    xLabelIndices,
    baselineY,
  } = useMemo(() => {
    const rawRevMax = points.reduce((max, p) => Math.max(max, p.revenue), 0);
    const rawOrdMax = points.reduce((max, p) => Math.max(max, p.orders), 0);

    const niceRevMax = pickNiceMax(rawRevMax, 1000);
    const niceOrdMax = pickNiceMax(rawOrdMax, 4);

    const ticks = [0, niceRevMax / 2, niceRevMax].map((val) => ({
      value: val,
      label: formatCompactNaira(val),
    }));

    const count = points.length;
    const getX = (idx: number) =>
      count <= 1
        ? PAD_LEFT + PLOT_W / 2
        : PAD_LEFT + (idx / (count - 1)) * PLOT_W;

    const getRevY = (val: number) =>
      PAD_TOP + PLOT_H - (val / niceRevMax) * PLOT_H;
    const getOrdY = (val: number) =>
      PAD_TOP + PLOT_H - (val / niceOrdMax) * PLOT_H;

    const rCoords = points.map((p, i) => ({
      x: getX(i),
      y: getRevY(p.revenue),
    }));
    const oCoords = points.map((p, i) => ({
      x: getX(i),
      y: getOrdY(p.orders),
    }));

    const labelIdxs: number[] = [];
    if (count <= 6) {
      for (let i = 0; i < count; i++) labelIdxs.push(i);
    } else {
      const targetLabels = 5;
      for (let step = 0; step < targetLabels; step++) {
        const idx = Math.round((step / (targetLabels - 1)) * (count - 1));
        if (!labelIdxs.includes(idx)) labelIdxs.push(idx);
      }
    }

    return {
      yTicks: ticks,
      revenueCoords: rCoords,
      ordersCoords: oCoords,
      xLabelIndices: labelIdxs,
      baselineY: PAD_TOP + PLOT_H,
    };
  }, [points]);

  const clampedActiveIndex =
    activeIndex !== null && activeIndex >= 0 && activeIndex < points.length
      ? activeIndex
      : null;
  const activePoint =
    clampedActiveIndex !== null ? points[clampedActiveIndex] : null;
  const activeX =
    clampedActiveIndex !== null && revenueCoords[clampedActiveIndex]
      ? revenueCoords[clampedActiveIndex].x
      : null;

  const granularityText =
    data.granularity === "day"
      ? "Daily revenue & orders"
      : data.granularity === "week"
        ? "Weekly revenue & orders"
        : "Monthly revenue & orders";

  return (
    <div className="dash-card shadow-none p-4 sm:p-5 flex flex-col justify-between h-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 mb-3">
        <div>
          <h2 className="dash-section-title">Sales &amp; Order Trend</h2>
          <p className="dash-body-sm">
            {granularityText} · {rangeLabel}
          </p>
        </div>

        {/* Clean Static Legend */}
        <div className="flex items-center gap-4 text-[12px] tabular-nums">
          <span className="inline-flex items-center gap-1.5 text-[var(--dash-ink-secondary)]">
            <span
              aria-hidden="true"
              className="w-2 h-2 rounded-full bg-[var(--dash-brand)]"
            />
            <span>Revenue</span>
            <span className="font-mono font-medium text-[var(--dash-ink)]">
              {formatCompactNaira(data.totals.revenue)}
            </span>
          </span>

          <span className="inline-flex items-center gap-1.5 text-[var(--dash-ink-secondary)]">
            <span
              aria-hidden="true"
              className="w-2 h-2 rounded-full bg-[#332f2d]"
            />
            <span>Orders</span>
            <span className="font-mono font-medium text-[var(--dash-ink)]">
              {data.totals.orders}
            </span>
          </span>
        </div>
      </div>

      {/* Chart Area */}
      {!hasAnyData || points.length === 0 ? (
        <div className="min-h-[216px] rounded-[12px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] flex flex-col items-center justify-center p-6 text-center">
          <div className="w-9 h-9 rounded-full bg-[var(--dash-surface)] border border-[var(--dash-border)] flex items-center justify-center text-[var(--dash-ink-tertiary)] mb-2.5">
            <TrendingUpIcon className="w-4 h-4" strokeWidth={1.75} />
          </div>
          <p className="dash-item-title">No sales activity in this period</p>
          <p className="dash-body-sm mt-1 max-w-sm">
            Paid revenue and incoming orders for {rangeLabel.toLowerCase()} will
            plot here automatically.
          </p>
        </div>
      ) : (
        <div
          className="relative select-none"
          onMouseLeave={() => setActiveIndex(null)}
        >
          {/* Active Point Readout Bar */}
          <div className="h-6 mb-1 flex items-center justify-between text-[12px] px-1 gap-2">
            {activePoint ? (
              <>
                <span className="font-medium text-[var(--dash-ink)] truncate">
                  {activePoint.label}{" "}
                  <span className="font-mono text-[11px] text-[var(--dash-ink-muted)]">
                    ({activePoint.bucket})
                  </span>
                </span>
                <div className="flex items-center gap-3 tabular-nums shrink-0">
                  <span className="text-[var(--dash-brand)] font-medium">
                    {formatExactNaira(activePoint.revenue)}
                  </span>
                  <span className="text-[var(--dash-ink-secondary)] font-medium">
                    {activePoint.orders}{" "}
                    {activePoint.orders === 1 ? "order" : "orders"}
                  </span>
                </div>
              </>
            ) : (
              <span className="dash-caption">
                Hover or focus chart points to inspect revenue and orders
              </span>
            )}
          </div>

          <svg
            viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
            role="img"
            aria-label={`Sales trend chart showing ${formatExactNaira(data.totals.revenue)} paid revenue and ${data.totals.orders} orders`}
            className="w-full h-auto overflow-visible"
          >
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#BC5633" stopOpacity="0.14" />
                <stop offset="100%" stopColor="#BC5633" stopOpacity="0" />
              </linearGradient>
            </defs>

            {/* Horizontal Gridlines + Y-axis labels */}
            {yTicks.map((tick, idx) => {
              const frac = yTicks.length > 1 ? idx / (yTicks.length - 1) : 0;
              const y = PAD_TOP + PLOT_H - frac * PLOT_H;
              return (
                <g key={`${idx}-${tick.label}`}>
                  <line
                    x1={PAD_LEFT}
                    y1={y}
                    x2={SVG_WIDTH - PAD_RIGHT}
                    y2={y}
                    stroke="#eeeeee"
                    strokeWidth="1"
                  />
                  <text
                    x={PAD_LEFT - 8}
                    y={y + 3.5}
                    textAnchor="end"
                    fill="#9a9694"
                    fontSize="10.5"
                    className="font-mono tabular-nums"
                  >
                    {tick.label}
                  </text>
                </g>
              );
            })}

            {/* Revenue Area Wash */}
            {revenueCoords.length >= 2 && (
              <path
                d={buildSmoothAreaPath(revenueCoords, baselineY)}
                fill={`url(#${gradientId})`}
              />
            )}

            {/* Orders Line (Slate Ink) */}
            <path
              d={buildSmoothLinePath(ordersCoords)}
              fill="none"
              stroke="#332f2d"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Revenue Line (SellExplore Orange) */}
            <path
              d={buildSmoothLinePath(revenueCoords)}
              fill="none"
              stroke="#BC5633"
              strokeWidth="2.25"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Active Crosshair & Dots */}
            {clampedActiveIndex !== null && activeX !== null && (
              <g>
                <line
                  x1={activeX}
                  y1={PAD_TOP}
                  x2={activeX}
                  y2={PAD_TOP + PLOT_H}
                  stroke="#d9d9d9"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                {ordersCoords[clampedActiveIndex] && (
                  <circle
                    cx={ordersCoords[clampedActiveIndex].x}
                    cy={ordersCoords[clampedActiveIndex].y}
                    r="4"
                    fill="#332f2d"
                    stroke="#ffffff"
                    strokeWidth="1.5"
                  />
                )}
                {revenueCoords[clampedActiveIndex] && (
                  <circle
                    cx={revenueCoords[clampedActiveIndex].x}
                    cy={revenueCoords[clampedActiveIndex].y}
                    r="4.5"
                    fill="#BC5633"
                    stroke="#ffffff"
                    strokeWidth="1.5"
                  />
                )}
              </g>
            )}

            {/* X-axis Labels */}
            {xLabelIndices.map((idx) => {
              const coord = revenueCoords[idx];
              const pt = points[idx];
              if (!coord || !pt) return null;
              return (
                <text
                  key={pt.bucket}
                  x={coord.x}
                  y={SVG_HEIGHT - 6}
                  textAnchor="middle"
                  fill="#6e6a68"
                  fontSize="10.5"
                >
                  {pt.label}
                </text>
              );
            })}

            {/* Interactive Hit Columns */}
            {points.map((pt, idx) => {
              const colWidth = PLOT_W / Math.max(1, points.length);
              const x =
                points.length <= 1
                  ? PAD_LEFT
                  : revenueCoords[idx].x - colWidth / 2;
              return (
                <rect
                  key={pt.bucket}
                  x={Math.max(PAD_LEFT, x)}
                  y={PAD_TOP}
                  width={Math.max(8, colWidth)}
                  height={PLOT_H}
                  fill="transparent"
                  tabIndex={0}
                  aria-label={`${pt.label}: ${formatExactNaira(pt.revenue)}, ${pt.orders} orders`}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onFocus={() => setActiveIndex(idx)}
                  className="cursor-crosshair outline-none"
                />
              );
            })}
          </svg>
        </div>
      )}
    </div>
  );
}
