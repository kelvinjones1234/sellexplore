"use client";

import Link from "next/link";
import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { LockIcon } from "@/src/components/icons";
import {
  computeDeltaPct,
  formatCompactNaira,
  formatExactNaira,
} from "@/src/lib/analytics/format";
import {
  formatCompactCount,
  type AnalyticsSeriesPoint,
} from "@/src/lib/analytics/shared";

export type TrendMetric = "sales" | "sessions" | "orders" | "whatsappClicks";

const METRICS: { key: TrendMetric; label: string; shortLabel: string }[] = [
  { key: "sales", label: "Revenue", shortLabel: "Revenue" },
  { key: "sessions", label: "Sessions", shortLabel: "Sessions" },
  { key: "orders", label: "Orders", shortLabel: "Orders" },
  { key: "whatsappClicks", label: "WhatsApp Clicks", shortLabel: "WhatsApp" },
];

const SUBSCRIPTION_HREF = "/dashboard/subscription";
const CHART_HEIGHT = 220;
const PAD = { top: 14, right: 12, bottom: 28, left: 48 };

function formatValue(metric: TrendMetric, value: number): string {
  return metric === "sales"
    ? formatExactNaira(value)
    : Math.round(value).toLocaleString("en-NG");
}

function formatAxis(metric: TrendMetric, value: number): string {
  return metric === "sales"
    ? formatCompactNaira(value)
    : formatCompactCount(value);
}

function formatDeltaBadge(pct: number): string {
  const rounded =
    Math.abs(pct) >= 10 ? Math.round(pct) : Number(pct.toFixed(1));
  const safe = rounded === 0 ? 0 : rounded;
  return `${safe > 0 ? "+" : ""}${safe}%`;
}

function niceMax(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 1;
  const exp = 10 ** Math.floor(Math.log10(value));
  const f = value / exp;
  const nice = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
  return nice * exp;
}

export interface AnalyticsTrendChartProps {
  series: AnalyticsSeriesPoint[];
  previousSeries: AnalyticsSeriesPoint[] | null;
  periodComparisonLocked: boolean;
  rangeLabel: string;
}

export default function AnalyticsTrendChart({
  series,
  previousSeries,
  periodComparisonLocked,
  rangeLabel,
}: AnalyticsTrendChartProps) {
  const [metric, setMetric] = useState<TrendMetric>("sales");
  const [selected, setSelected] = useState<number | null>(null);
  const [compareEnabled, setCompareEnabled] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [width, setWidth] = useState(304);
  const titleId = useId();

  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => setWidth(Math.max(240, Math.floor(el.clientWidth)));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const count = series.length;
  const activeIndex =
    count === 0 ? 0 : Math.min(selected ?? count - 1, count - 1);
  const canCompare =
    !periodComparisonLocked && Boolean(previousSeries && previousSeries.length > 0);
  const compare =
    canCompare && compareEnabled && previousSeries ? previousSeries : null;
  const metricLabel = METRICS.find((m) => m.key === metric)?.label ?? "";

  const values = series.map((p) => p[metric]);
  const previousValues = compare?.map((p) => p[metric]) ?? [];
  const max = niceMax(Math.max(0, ...values, ...previousValues));
  const innerW = width - PAD.left - PAD.right;
  const innerH = CHART_HEIGHT - PAD.top - PAD.bottom;

  const xAt = (i: number) =>
    PAD.left + (count <= 1 ? innerW / 2 : (i / (count - 1)) * innerW);
  const yAt = (v: number) => PAD.top + innerH - (v / max) * innerH;
  const linePath = (vals: number[]) =>
    vals
      .map(
        (v, i) =>
          `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)} ${yAt(v).toFixed(1)}`,
      )
      .join(" ");

  const indexFromX = (clientX: number) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || count <= 1) return 0;
    const ratio = (clientX - rect.left - PAD.left) / innerW;
    return Math.max(0, Math.min(count - 1, Math.round(ratio * (count - 1))));
  };

  const onPointer = (event: PointerEvent<SVGSVGElement>) => {
    if (count === 0) return;
    setSelected(indexFromX(event.clientX));
  };

  const onKeyDown = (event: KeyboardEvent<SVGSVGElement>) => {
    if (count === 0) return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      setSelected(Math.max(0, activeIndex - 1));
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      setSelected(Math.min(count - 1, activeIndex + 1));
    } else if (event.key === "Home") {
      event.preventDefault();
      setSelected(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setSelected(count - 1);
    }
  };

  const active = series[activeIndex];
  const activePrev = compare?.[activeIndex];
  const hasData = count > 0;
  const pointDelta =
    active && activePrev
      ? computeDeltaPct(active[metric], activePrev[metric])
      : null;

  return (
    <section
      id="performance-trend"
      aria-label="Performance trend"
      className="scroll-mt-20 dash-card shadow-none border border-[#ebebeb] bg-[var(--dash-surface)] p-4 md:p-5 space-y-3.5 min-w-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
        <h2 className="dash-section-title">Performance trend</h2>
        <span className="dash-caption tabular-nums shrink-0">{rangeLabel}</span>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 min-w-0">
        <div
          role="group"
          aria-label="Chart metric"
          className="inline-flex items-center p-1 rounded-full bg-[var(--dash-surface-subtle)] border border-[#ebebeb] overflow-x-auto no-scrollbar max-w-full"
        >
          {METRICS.map((m) => {
            const isActive = m.key === metric;
            return (
              <button
                key={m.key}
                type="button"
                onClick={() => setMetric(m.key)}
                aria-pressed={isActive}
                className={`min-h-[40px] sm:min-h-[36px] px-3 rounded-full text-[12px] font-medium shrink-0 border whitespace-nowrap active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] ${
                  isActive
                    ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] border-[#d6d4d2]"
                    : "border-transparent text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                }`}
              >
                <span className="sm:hidden">{m.shortLabel}</span>
                <span className="hidden sm:inline">{m.label}</span>
              </button>
            );
          })}
        </div>

        {periodComparisonLocked ? (
          <Link
            href={SUBSCRIPTION_HREF}
            className="self-start sm:self-auto min-h-[40px] px-3 rounded-full border border-[#d6d4d2] bg-[var(--dash-surface)] text-[var(--dash-ink-tertiary)] inline-flex items-center gap-1.5 text-[12px] font-medium shrink-0 active:scale-[0.96] transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
          >
            <LockIcon className="w-3.5 h-3.5 shrink-0" />
            <span className="min-[400px]:hidden">Compare prev.</span>
            <span className="hidden min-[400px]:inline">
              Compare previous period
            </span>
            <span className="rounded-full border border-[#ebebeb] bg-[var(--dash-surface-subtle)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--dash-ink-secondary)]">
              Grow
            </span>
          </Link>
        ) : (
          canCompare && (
            <button
              type="button"
              role="switch"
              aria-checked={compareEnabled}
              onClick={() => setCompareEnabled((prev) => !prev)}
              className={`self-start sm:self-auto min-h-[40px] px-3 rounded-full border text-[12px] font-medium inline-flex items-center gap-2 shrink-0 active:scale-[0.96] transition-[background-color,border-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] ${
                compareEnabled
                  ? "border-[var(--dash-ink)] bg-[var(--dash-surface-subtle)] text-[var(--dash-ink)]"
                  : "border-[#d6d4d2] bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)]"
              }`}
            >
              <span
                aria-hidden="true"
                className={`w-7 h-4 rounded-full p-0.5 inline-flex items-center transition-colors duration-150 ${
                  compareEnabled ? "bg-[var(--dash-brand)]" : "bg-[#d6d4d2]"
                }`}
              >
                <span
                  className={`w-3 h-3 rounded-full bg-[var(--dash-surface)] transition-transform duration-150 ${
                    compareEnabled ? "translate-x-3" : "translate-x-0"
                  }`}
                />
              </span>
              <span className="min-[400px]:hidden">Compare prev.</span>
              <span className="hidden min-[400px]:inline">
                Compare previous period
              </span>
            </button>
          )
        )}
      </div>

      {/* Fixed-height solid readout bar so numbers never shift while tapping/scrubbing. */}
      <div className="min-h-[60px] rounded-[12px] border border-[#ebebeb] bg-[var(--dash-surface-subtle)] px-3.5 py-2.5 flex items-center justify-between gap-3 min-w-0">
        {hasData && active ? (
          <>
            <div className="min-w-0 space-y-0.5">
              <p className="dash-caption truncate">
                {active.label} · {metricLabel}
              </p>
              <p className="text-[18px] sm:text-[20px] font-semibold tracking-[-0.025em] leading-[1.15] text-[var(--dash-ink)] tabular-nums truncate">
                {formatValue(metric, active[metric])}
              </p>
            </div>
            {activePrev ? (
              <div className="shrink-0 text-right space-y-0.5">
                <p className="dash-caption tabular-nums">
                  Prev. {formatValue(metric, activePrev[metric])}
                </p>
                {pointDelta !== null && (
                  <span
                    className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium tabular-nums bg-[var(--dash-surface)] ${
                      pointDelta >= 0
                        ? "border-[#b8dccb] text-[var(--dash-success)]"
                        : "border-[#eabcbc] text-[var(--dash-danger)]"
                    }`}
                  >
                    {formatDeltaBadge(pointDelta)}
                  </span>
                )}
              </div>
            ) : (
              <p className="dash-caption tabular-nums shrink-0 text-right">
                {selected === null
                  ? "Tap chart to inspect"
                  : `${activeIndex + 1} / ${count}`}
              </p>
            )}
          </>
        ) : (
          <p className="dash-body-sm">No activity in this period yet.</p>
        )}
      </div>

      <div ref={wrapRef} className="w-full min-w-0">
        {hasData && (
          <svg
            ref={svgRef}
            width={width}
            height={CHART_HEIGHT}
            viewBox={`0 0 ${width} ${CHART_HEIGHT}`}
            role="slider"
            tabIndex={0}
            aria-labelledby={titleId}
            aria-valuemin={0}
            aria-valuemax={count - 1}
            aria-valuenow={activeIndex}
            aria-valuetext={`${active?.label ?? ""}: ${formatValue(metric, active?.[metric] ?? 0)}`}
            onPointerDown={onPointer}
            onPointerMove={(e) => {
              if (e.buttons > 0 || e.pointerType === "mouse") onPointer(e);
            }}
            onKeyDown={onKeyDown}
            className="block w-full h-auto touch-pan-y select-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] rounded-[12px]"
          >
            <title id={titleId}>{`${metricLabel} trend, ${series[0]?.label ?? ""} to ${series[count - 1]?.label ?? ""}`}</title>

            {[0, max / 2, max].map((tick) => (
              <g key={tick}>
                <line
                  x1={PAD.left}
                  x2={width - PAD.right}
                  y1={yAt(tick)}
                  y2={yAt(tick)}
                  stroke="#ebebeb"
                  strokeWidth={1}
                />
                <text
                  x={PAD.left - 8}
                  y={yAt(tick)}
                  dy="0.32em"
                  textAnchor="end"
                  fontSize={11}
                  fill="var(--dash-ink-tertiary)"
                  className="tabular-nums"
                >
                  {formatAxis(metric, tick)}
                </text>
              </g>
            ))}

            {[0, Math.floor((count - 1) / 2), count - 1]
              .filter((i, idx, arr) => arr.indexOf(i) === idx && count > 0)
              .map((i) => (
                <text
                  key={i}
                  x={xAt(i)}
                  y={CHART_HEIGHT - 8}
                  textAnchor={
                    i === 0 ? "start" : i === count - 1 ? "end" : "middle"
                  }
                  fontSize={11}
                  fill="var(--dash-ink-tertiary)"
                  className="tabular-nums"
                >
                  {series[i]?.label}
                </text>
              ))}

            {compare && compare.length > 0 && (
              <path
                d={linePath(previousValues)}
                fill="none"
                stroke="var(--dash-ink-muted)"
                strokeWidth={1.5}
                strokeDasharray="4 4"
                strokeLinecap="round"
              />
            )}

            <path
              d={linePath(values)}
              fill="none"
              stroke="var(--dash-brand)"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            <line
              x1={xAt(activeIndex)}
              x2={xAt(activeIndex)}
              y1={PAD.top}
              y2={PAD.top + innerH}
              stroke="#d6d4d2"
              strokeWidth={1}
            />

            {compare && activePrev && (
              <circle
                cx={xAt(activeIndex)}
                cy={yAt(previousValues[activeIndex] ?? 0)}
                r={3.5}
                fill="var(--dash-surface)"
                stroke="var(--dash-ink-muted)"
                strokeWidth={1.5}
              />
            )}

            <circle
              cx={xAt(activeIndex)}
              cy={yAt(values[activeIndex] ?? 0)}
              r={7}
              fill="#f5e3dc"
            />
            <circle
              cx={xAt(activeIndex)}
              cy={yAt(values[activeIndex] ?? 0)}
              r={4}
              fill="var(--dash-surface)"
              stroke="var(--dash-brand)"
              strokeWidth={2}
            />
          </svg>
        )}
      </div>

      {compare && (
        <div className="flex flex-wrap items-center gap-4 dash-caption">
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="inline-block w-4 h-0.5 bg-[var(--dash-brand)]"
            />
            Current period
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="inline-block w-4 border-t border-dashed border-[var(--dash-ink-muted)]"
            />
            Previous period
          </span>
        </div>
      )}
    </section>
  );
}
