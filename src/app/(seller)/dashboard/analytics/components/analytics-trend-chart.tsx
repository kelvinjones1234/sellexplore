"use client";

import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import type { AnalyticsSeriesPoint } from "@/src/lib/analytics/shared";
import {
  formatCompactCount,
  formatCompactCurrencyNGN,
  formatExactCurrencyNGN,
} from "@/src/lib/analytics/shared";

export type TrendMetric = "sales" | "orders" | "sessions" | "whatsappClicks";

const METRICS: { key: TrendMetric; label: string }[] = [
  { key: "sales", label: "Sales" },
  { key: "orders", label: "Orders" },
  { key: "sessions", label: "Visits" },
  { key: "whatsappClicks", label: "WhatsApp" },
];

const CHART_HEIGHT = 212;
const PAD = { top: 12, right: 12, bottom: 28, left: 52 };

function formatValue(metric: TrendMetric, value: number): string {
  return metric === "sales"
    ? formatExactCurrencyNGN(value)
    : formatCompactCount(value);
}

function formatAxis(metric: TrendMetric, value: number): string {
  return metric === "sales"
    ? formatCompactCurrencyNGN(value)
    : formatCompactCount(value);
}

function niceMax(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 1;
  const exp = 10 ** Math.floor(Math.log10(value));
  const f = value / exp;
  const nice = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
  return nice * exp;
}

interface AnalyticsTrendChartProps {
  series: AnalyticsSeriesPoint[];
  previousSeries: AnalyticsSeriesPoint[] | null;
  /** Whether the previous period may be drawn (Pro period comparison). */
  showPrevious: boolean;
}

export default function AnalyticsTrendChart({
  series,
  previousSeries,
  showPrevious,
}: AnalyticsTrendChartProps) {
  const [metric, setMetric] = useState<TrendMetric>("sales");
  const [selected, setSelected] = useState<number | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [width, setWidth] = useState(640);
  const titleId = useId();

  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => setWidth(Math.max(280, Math.floor(el.clientWidth)));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const count = series.length;
  const activeIndex =
    count === 0 ? 0 : Math.min(selected ?? count - 1, count - 1);
  const compare = showPrevious && previousSeries ? previousSeries : null;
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
      .map((v, i) => `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)} ${yAt(v).toFixed(1)}`)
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

  return (
    <div className="space-y-3">
      <div
        role="group"
        aria-label="Chart metric"
        className="flex gap-1.5 overflow-x-auto max-w-full"
      >
        {METRICS.map((m) => {
          const isActive = m.key === metric;
          return (
            <button
              key={m.key}
              type="button"
              onClick={() => setMetric(m.key)}
              aria-pressed={isActive}
              className={`min-h-[44px] sm:min-h-[36px] px-3.5 rounded-full text-[12px] font-medium shrink-0 border active:scale-[0.96] transition-[background-color,color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] ${
                isActive
                  ? "bg-[var(--dash-ink)] text-[var(--dash-surface)] border-[var(--dash-ink)]"
                  : "bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] border-[var(--dash-border-strong)]"
              }`}
            >
              {m.label}
            </button>
          );
        })}
      </div>

      {/* Fixed-height readout so the numbers never shift while scrubbing. */}
      <div className="h-[52px] flex items-end justify-between gap-3">
        {hasData && active ? (
          <>
            <div className="min-w-0">
              <p className="dash-caption truncate">
                {active.label} · {metricLabel}
              </p>
              <p className="dash-metric text-[18px] sm:text-[20px] font-semibold text-[var(--dash-ink)] truncate">
                {formatValue(metric, active[metric])}
              </p>
            </div>
            {activePrev && (
              <p className="dash-caption text-right tabular-nums shrink-0">
                Prev. {formatValue(metric, activePrev[metric])}
              </p>
            )}
          </>
        ) : (
          <p className="dash-body-sm">No activity in this period yet.</p>
        )}
      </div>

      <div ref={wrapRef} className="w-full">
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
            className="block w-full h-auto touch-pan-y select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] rounded-[14px]"
          >
            <title id={titleId}>{`${metricLabel} trend, ${series[0]?.label ?? ""} to ${series[count - 1]?.label ?? ""}`}</title>

            {[0, max / 2, max].map((tick) => (
              <g key={tick}>
                <line
                  x1={PAD.left}
                  x2={width - PAD.right}
                  y1={yAt(tick)}
                  y2={yAt(tick)}
                  stroke="var(--dash-border)"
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
                  textAnchor={i === 0 ? "start" : i === count - 1 ? "end" : "middle"}
                  fontSize={11}
                  fill="var(--dash-ink-tertiary)"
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
              stroke="var(--dash-border-strong)"
              strokeWidth={1}
            />
            <circle
              cx={xAt(activeIndex)}
              cy={yAt(values[activeIndex] ?? 0)}
              r={4.5}
              fill="var(--dash-surface)"
              stroke="var(--dash-brand)"
              strokeWidth={2}
            />
          </svg>
        )}
      </div>

      {compare && (
        <p className="dash-caption flex items-center gap-2">
          <span
            aria-hidden="true"
            className="inline-block w-5 border-t border-dashed border-[var(--dash-ink-muted)]"
          />
          Previous period
        </p>
      )}
    </div>
  );
}
