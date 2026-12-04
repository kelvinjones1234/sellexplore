// Pure date-range resolution for vendor analytics. All buckets are UTC so
// they line up 1:1 with the StoreDailyMetric `date` rollups.

import type { AnalyticsRangePreset } from "./shared";

export const DAY_MS = 86_400_000;
export const RAW_EVENT_RETENTION_DAYS = 90;
export const MAX_CUSTOM_RANGE_DAYS = 366;

export interface AnalyticsRangeInput {
  range?: string | null;
  from?: string | null;
  to?: string | null;
}

export interface ResolvedAnalyticsRange {
  preset: AnalyticsRangePreset;
  /** Inclusive start. */
  from: Date;
  /** Exclusive end. */
  to: Date;
  previousFrom: Date;
  previousTo: Date;
  granularity: "hour" | "day";
  label: string;
  dayCount: number;
}

const ISO_DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

export function startOfUtcDay(date: Date): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
}

export function toUtcDayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function parseIsoDay(value: string | null | undefined): Date | null {
  if (!value || !ISO_DAY_RE.test(value)) return null;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || toUtcDayKey(parsed) !== value) {
    return null;
  }
  return parsed;
}

export function normalizeRangePreset(
  value: string | null | undefined,
): AnalyticsRangePreset {
  switch (value) {
    case "today":
    case "7d":
    case "30d":
    case "90d":
    case "custom":
      return value;
    default:
      return "7d";
  }
}

function formatDayLabel(date: Date): string {
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

/**
 * Resolves a requested preset (or custom from/to) into concrete UTC windows
 * plus the equal-length previous period used for % deltas. Invalid custom
 * input falls back to 30 days.
 */
export function resolveAnalyticsRange(
  input: AnalyticsRangeInput,
  now: Date = new Date(),
): ResolvedAnalyticsRange {
  const preset = normalizeRangePreset(input.range);
  const todayStart = startOfUtcDay(now);
  const tomorrowStart = new Date(todayStart.getTime() + DAY_MS);

  if (preset === "today") {
    const elapsed = Math.max(60_000, now.getTime() - todayStart.getTime());
    return {
      preset,
      from: todayStart,
      to: now,
      previousFrom: new Date(todayStart.getTime() - DAY_MS),
      previousTo: new Date(todayStart.getTime() - DAY_MS + elapsed),
      granularity: "hour",
      label: "Today",
      dayCount: 1,
    };
  }

  if (preset === "custom") {
    const fromDay = parseIsoDay(input.from);
    const toDay = parseIsoDay(input.to);
    if (fromDay && toDay && fromDay.getTime() <= toDay.getTime()) {
      const cappedTo = toDay.getTime() > todayStart.getTime() ? todayStart : toDay;
      const fromClamped =
        fromDay.getTime() > cappedTo.getTime() ? cappedTo : fromDay;
      let dayCount =
        Math.round((cappedTo.getTime() - fromClamped.getTime()) / DAY_MS) + 1;
      let from = fromClamped;
      if (dayCount > MAX_CUSTOM_RANGE_DAYS) {
        dayCount = MAX_CUSTOM_RANGE_DAYS;
        from = new Date(cappedTo.getTime() - (dayCount - 1) * DAY_MS);
      }
      const to = new Date(cappedTo.getTime() + DAY_MS);
      const span = dayCount * DAY_MS;
      return {
        preset,
        from,
        to,
        previousFrom: new Date(from.getTime() - span),
        previousTo: from,
        granularity: dayCount <= 1 ? "hour" : "day",
        label:
          dayCount <= 1
            ? formatDayLabel(from)
            : `${formatDayLabel(from)} – ${formatDayLabel(cappedTo)}`,
        dayCount,
      };
    }
    return resolveAnalyticsRange({ range: "30d" }, now);
  }

  const dayCount = preset === "7d" ? 7 : preset === "30d" ? 30 : 90;
  const from = new Date(tomorrowStart.getTime() - dayCount * DAY_MS);
  const span = dayCount * DAY_MS;
  return {
    preset,
    from,
    to: now,
    previousFrom: new Date(from.getTime() - span),
    previousTo: new Date(now.getTime() - span),
    granularity: "day",
    label: `Last ${dayCount} days`,
    dayCount,
  };
}

/** Returns true when raw events still cover the whole window. */
export function isWithinRawRetention(from: Date, now: Date = new Date()): boolean {
  const cutoff = startOfUtcDay(now).getTime() - RAW_EVENT_RETENTION_DAYS * DAY_MS;
  return from.getTime() >= cutoff;
}

/** Enumerates bucket keys (UTC hour ISO or UTC day key) for a window. */
export function enumerateBuckets(
  from: Date,
  to: Date,
  granularity: "hour" | "day",
): string[] {
  const keys: string[] = [];
  if (granularity === "hour") {
    const start = startOfUtcDay(from).getTime();
    for (let h = 0; h < 24; h++) {
      keys.push(new Date(start + h * 3_600_000).toISOString().slice(0, 13));
    }
    return keys;
  }
  for (let t = startOfUtcDay(from).getTime(); t < to.getTime(); t += DAY_MS) {
    keys.push(toUtcDayKey(new Date(t)));
  }
  return keys;
}

export function bucketKeyFor(date: Date, granularity: "hour" | "day"): string {
  return granularity === "hour"
    ? date.toISOString().slice(0, 13)
    : toUtcDayKey(date);
}

export function formatBucketLabel(
  key: string,
  granularity: "hour" | "day",
): string {
  if (granularity === "hour") {
    const hour = Number(key.slice(11, 13));
    const suffix = hour < 12 ? "am" : "pm";
    const h12 = hour % 12 === 0 ? 12 : hour % 12;
    return `${h12}${suffix}`;
  }
  const date = parseIsoDay(key);
  return date ? formatDayLabel(date) : key;
}
