"use client";

import React, { useMemo, useState } from "react";
import { TrendingUpIcon } from "@/src/components/icons";
import type { GrowthSeriesData } from "@/src/lib/admin/overview";

interface GrowthChartProps {
  data: GrowthSeriesData;
  rangeLabel: string;
}

const SVG_WIDTH = 640;
const SVG_HEIGHT = 216;
const PAD_LEFT = 36;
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

function buildAreaPath(
  coords: Array<{ x: number; y: number }>,
  baselineY: number,
): string {
  if (coords.length === 0) return "";
  const line = buildSmoothLinePath(coords);
  const last = coords[coords.length - 1];
  const first = coords[0];
  return `${line} L ${last.x.toFixed(1)} ${baselineY.toFixed(1)} L ${first.x.toFixed(1)} ${baselineY.toFixed(1)} Z`;
}

function pickNiceMax(rawMax: number): number {
  if (rawMax <= 4) return 4;
  const magnitude = 10 ** Math.floor(Math.log10(rawMax));
  const normalized = rawMax / magnitude;
  const step =
    normalized <= 1.5 ? 1.5 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  return Math.ceil(step * magnitude);
}

export default function GrowthChart({ data, rangeLabel }: GrowthChartProps) {
  const [showStores, setShowStores] = useState(true);
  const [showProducts, setShowProducts] = useState(true);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const points = data.points;
  const hasAnyData = data.totals.stores > 0 || data.totals.products > 0;

  const { maxVal, yTicks, storeCoords, productCoords, xLabelIndices } =
    useMemo(() => {
      const rawMax = points.reduce((max, p) => {
        const s = showStores ? p.stores : 0;
        const pr = showProducts ? p.products : 0;
        return Math.max(max, s, pr);
      }, 0);
      const niceMax = pickNiceMax(rawMax);
      const ticks = [0, Math.round(niceMax / 2), niceMax];

      const count = points.length;
      const getX = (idx: number) =>
        count <= 1
          ? PAD_LEFT + PLOT_W / 2
          : PAD_LEFT + (idx / (count - 1)) * PLOT_W;
      const getY = (val: number) =>
        PAD_TOP + PLOT_H - (val / niceMax) * PLOT_H;

      const sCoords = points.map((p, i) => ({
        x: getX(i),
        y: getY(p.stores),
      }));
      const pCoords = points.map((p, i) => ({
        x: getX(i),
        y: getY(p.products),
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
        maxVal: niceMax,
        yTicks: ticks,
        storeCoords: sCoords,
        productCoords: pCoords,
        xLabelIndices: labelIdxs,
      };
    }, [points, showStores, showProducts]);

  const clampedActiveIndex =
    activeIndex !== null && activeIndex >= 0 && activeIndex < points.length
      ? activeIndex
      : null;
  const activePoint =
    clampedActiveIndex !== null ? points[clampedActiveIndex] : null;
  const activeX =
    clampedActiveIndex !== null && storeCoords[clampedActiveIndex]
      ? storeCoords[clampedActiveIndex].x
      : null;

  const granularityText =
    data.granularity === "day"
      ? "Daily signups & listings"
      : data.granularity === "week"
        ? "Weekly signups & listings"
        : "Monthly signups & listings";

  return (
    <div className="dash-card p-4 sm:p-5 flex flex-col justify-between h-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-3">
        <div>
          <h2 className="dash-section-title">Platform Growth</h2>
          <p className="dash-body-sm">
            {granularityText} · {rangeLabel}
          </p>
        </div>

        {/* Interactive Legend Toggles */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            aria-pressed={showStores}
            onClick={() => {
              if (showStores && !showProducts) return;
              setShowStores((v) => !v);
            }}
            className={`inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full border text-[12px] font-medium transition-[background-color,border-color,opacity,transform] duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] ${
              showStores
                ? "bg-[var(--dash-brand-soft)] border-[var(--dash-brand-border)] text-[var(--dash-ink)]"
                : "bg-[var(--dash-surface-subtle)] border-[var(--dash-border)] text-[var(--dash-ink-muted)] opacity-70"
            }`}
          >
            <span
              aria-hidden="true"
              className="w-2 h-2 rounded-full bg-[var(--dash-brand)]"
            />
            <span>Stores</span>
            <span className="font-mono tabular-nums text-[11px] text-[var(--dash-ink-tertiary)]">
              {data.totals.stores}
            </span>
          </button>

          <button
            type="button"
            aria-pressed={showProducts}
            onClick={() => {
              if (showProducts && !showStores) return;
              setShowProducts((v) => !v);
            }}
            className={`inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full border text-[12px] font-medium transition-[background-color,border-color,opacity,transform] duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] ${
              showProducts
                ? "bg-[var(--dash-surface-inset)] border-[var(--dash-border-strong)] text-[var(--dash-ink)]"
                : "bg-[var(--dash-surface-subtle)] border-[var(--dash-border)] text-[var(--dash-ink-muted)] opacity-70"
            }`}
          >
            <span
              aria-hidden="true"
              className="w-2 h-2 rounded-full bg-[#332f2d]"
            />
            <span>Products</span>
            <span className="font-mono tabular-nums text-[11px] text-[var(--dash-ink-tertiary)]">
              {data.totals.products}
            </span>
          </button>
        </div>
      </div>

      {/* Chart Area */}
      {!hasAnyData || points.length === 0 ? (
        <div className="min-h-[216px] rounded-[12px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] flex flex-col items-center justify-center p-6 text-center">
          <div className="w-9 h-9 rounded-full bg-[var(--dash-surface)] border border-[var(--dash-border)] flex items-center justify-center text-[var(--dash-ink-tertiary)] mb-2.5">
            <TrendingUpIcon className="w-4 h-4" strokeWidth={1.75} />
          </div>
          <p className="dash-item-title">No growth activity in this period</p>
          <p className="dash-body-sm mt-1">
            New stores and product listings for {rangeLabel.toLowerCase()} will
            plot here automatically.
          </p>
        </div>
      ) : (
        <div
          className="relative select-none"
          onMouseLeave={() => setActiveIndex(null)}
        >
          {/* Active Point Readout Bar */}
          <div className="h-6 mb-1 flex items-center justify-between text-[12px] px-1">
            {activePoint ? (
              <>
                <span className="font-medium text-[var(--dash-ink)]">
                  {activePoint.label}{" "}
                  <span className="font-mono text-[11px] text-[var(--dash-ink-muted)]">
                    ({activePoint.bucket})
                  </span>
                </span>
                <div className="flex items-center gap-3 tabular-nums">
                  {showStores && (
                    <span className="text-[var(--dash-brand)] font-medium">
                      {activePoint.stores}{" "}
                      {activePoint.stores === 1 ? "store" : "stores"}
                    </span>
                  )}
                  {showProducts && (
                    <span className="text-[var(--dash-ink-secondary)] font-medium">
                      {activePoint.products}{" "}
                      {activePoint.products === 1 ? "product" : "products"}
                    </span>
                  )}
                </div>
              </>
            ) : (
              <span className="dash-caption">
                Hover or focus chart points to inspect daily counts
              </span>
            )}
          </div>

          <svg
            viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
            role="img"
            aria-label={`Platform growth chart showing ${data.totals.stores} new stores and ${data.totals.products} new products`}
            className="w-full h-auto overflow-visible"
          >
            <defs>
              <linearGradient
                id="admin-stores-fill"
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="0%" stopColor="#BC5633" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#BC5633" stopOpacity="0.0" />
              </linearGradient>
            </defs>

            {/* Horizontal Gridlines + Y-axis labels */}
            {yTicks.map((tick) => {
              const y = PAD_TOP + PLOT_H - (tick / maxVal) * PLOT_H;
              return (
                <g key={tick}>
                  <line
                    x1={PAD_LEFT}
                    y1={y}
                    x2={SVG_WIDTH - PAD_RIGHT}
                    y2={y}
                    stroke="rgba(15, 14, 13, 0.07)"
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
                    {tick}
                  </text>
                </g>
              );
            })}

            {/* Products Line (Slate Ink) */}
            {showProducts && (
              <path
                d={buildSmoothLinePath(productCoords)}
                fill="none"
                stroke="#332f2d"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Stores Area + Line (SellExplore Orange) */}
            {showStores && (
              <>
                <path
                  d={buildAreaPath(storeCoords, PAD_TOP + PLOT_H)}
                  fill="url(#admin-stores-fill)"
                />
                <path
                  d={buildSmoothLinePath(storeCoords)}
                  fill="none"
                  stroke="#BC5633"
                  strokeWidth="2.25"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </>
            )}

            {/* Active Crosshair & Dots */}
            {clampedActiveIndex !== null && activeX !== null && (
              <g>
                <line
                  x1={activeX}
                  y1={PAD_TOP}
                  x2={activeX}
                  y2={PAD_TOP + PLOT_H}
                  stroke="rgba(15, 14, 13, 0.16)"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                {showProducts && productCoords[clampedActiveIndex] && (
                  <circle
                    cx={productCoords[clampedActiveIndex].x}
                    cy={productCoords[clampedActiveIndex].y}
                    r="4"
                    fill="#332f2d"
                    stroke="#ffffff"
                    strokeWidth="1.5"
                  />
                )}
                {showStores && storeCoords[clampedActiveIndex] && (
                  <circle
                    cx={storeCoords[clampedActiveIndex].x}
                    cy={storeCoords[clampedActiveIndex].y}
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
              const coord = storeCoords[idx];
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
                  : storeCoords[idx].x - colWidth / 2;
              return (
                <rect
                  key={pt.bucket}
                  x={Math.max(PAD_LEFT, x)}
                  y={PAD_TOP}
                  width={Math.max(8, colWidth)}
                  height={PLOT_H}
                  fill="transparent"
                  tabIndex={0}
                  aria-label={`${pt.label}: ${pt.stores} stores, ${pt.products} products`}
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
