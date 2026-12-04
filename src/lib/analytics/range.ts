// Pure date-range and bucket resolution for vendor analytics.
// All buckets use fixed Africa/Lagos (WAT, UTC+01:00, no DST) so "Today",
// late-night orders, and daily rollups match the vendor's local clock.

import type { AnalyticsRangePreset } from "./shared";

export const ANALYTICS_TIMEZONE = "Africa/Lagos";
/** Nigeria is UTC+1 year-round with no DST. */
export const ANALYTICS_UTC_OFFSET_MS = 3_600_000;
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
  /** Inclusive start (real UTC instant of 00:00 Africa/Lagos). */
  from: Date;
  /** Exclusive end. */
  to: Date;
  previousFrom: Date;
  previousTo: Date;
  granularity: "hour" | "day";
  label: string;
  dayCount: number;
}

export interface AnalyticsDayBucket {
  /** YYYY-MM-DD in Africa/Lagos (visitor hash day, lock key day, rollup SQL date). */
  dayKey: string;
  /** UTC-midnight Date matching Prisma `@db.Date` for `dayKey`. */
  rollupDate: Date;
  /** Inclusive UTC instant of 00:00:00 Africa/Lagos for this day. */
  dayStart: Date;
  /** Exclusive UTC instant of the next day's 00:00:00 Africa/Lagos. */
  nextDayStart: Date;
}

const ISO_DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

function shiftToAnalyticsWallClock(date: Date): Date {
  return new Date(date.getTime() + ANALYTICS_UTC_OFFSET_MS);
}

export function startOfAnalyticsDay(date: Date): Date {
  const shifted = shiftToAnalyticsWallClock(date);
  return new Date(
    Date.UTC(
      shifted.getUTCFullYear(),
      shifted.getUTCMonth(),
      shifted.getUTCDate(),
    ) - ANALYTICS_UTC_OFFSET_MS,
  );
}

export function toAnalyticsDayKey(date: Date): string {
  return shiftToAnalyticsWallClock(date).toISOString().slice(0, 10);
}

export function toAnalyticsHourKey(date: Date): string {
  return shiftToAnalyticsWallClock(date).toISOString().slice(0, 13);
}

/**
 * Shared Africa/Lagos calendar-day bucket used by both ingestion (`collect`)
 * and dashboard queries (`rollupDate`, session day window, visitor hash).
 */
export function getAnalyticsDayBucket(date: Date): AnalyticsDayBucket {
  const dayStart = startOfAnalyticsDay(date);
  const dayKey = toAnalyticsDayKey(date);
  return {
    dayKey,
    rollupDate: new Date(`${dayKey}T00:00:00.000Z`),
    dayStart,
    nextDayStart: new Date(dayStart.getTime() + DAY_MS),
  };
}

/** Inclusive `@db.Date` filter bounds for `StoreDailyMetric` / `StoreProductDailyMetric`. */
export function getRollupDateRange(from: Date, to: Date): { gte: Date; lte: Date } {
  const endInstant = new Date(Math.max(from.getTime(), to.getTime() - 1));
  return {
    gte: getAnalyticsDayBucket(from).rollupDate,
    lte: getAnalyticsDayBucket(endInstant).rollupDate,
  };
}

/**
 * Prisma returns PostgreSQL `DATE` (`@db.Date`) columns as UTC midnight of
 * that calendar date; slice directly without applying the Lagos offset.
 */
export function rollupDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function parseIsoDay(value: string | null | undefined): Date | null {
  if (!value || !ISO_DAY_RE.test(value)) return null;
  const parsed = new Date(`${value}T00:00:00.000+01:00`);
  if (Number.isNaN(parsed.getTime()) || toAnalyticsDayKey(parsed) !== value) {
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
    timeZone: ANALYTICS_TIMEZONE,
  });
}

/**
 * Resolves a requested preset (or custom from/to) into concrete Africa/Lagos
 * windows plus the equal-length previous period used for % deltas. Invalid
 * custom input falls back to 30 days.
 */
export function resolveAnalyticsRange(
  input: AnalyticsRangeInput,
  now: Date = new Date(),
): ResolvedAnalyticsRange {
  const preset = normalizeRangePreset(input.range);
  const todayStart = startOfAnalyticsDay(now);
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
  const cutoff = startOfAnalyticsDay(now).getTime() - RAW_EVENT_RETENTION_DAYS * DAY_MS;
  return from.getTime() >= cutoff;
}

/** Enumerates bucket keys (Africa/Lagos hour or day key) for a window. */
export function enumerateBuckets(
  from: Date,
  to: Date,
  granularity: "hour" | "day",
): string[] {
  const keys: string[] = [];
  if (granularity === "hour") {
    const start = startOfAnalyticsDay(from).getTime();
    for (let h = 0; h < 24; h++) {
      keys.push(toAnalyticsHourKey(new Date(start + h * 3_600_000)));
    }
    return keys;
  }
  for (let t = startOfAnalyticsDay(from).getTime(); t < to.getTime(); t += DAY_MS) {
    keys.push(toAnalyticsDayKey(new Date(t)));
  }
  return keys;
}

export function bucketKeyFor(date: Date, granularity: "hour" | "day"): string {
  return granularity === "hour"
    ? toAnalyticsHourKey(date)
    : toAnalyticsDayKey(date);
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
