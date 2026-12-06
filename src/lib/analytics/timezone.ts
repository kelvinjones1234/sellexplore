// Single shared Africa/Lagos (WAT, fixed UTC+1, no DST) timezone helper for
// SellExplore Vendor Analytics. Pure and dependency-free so it can be shared
// by POST /api/analytics/collect writes, dashboard queries, order reconciliation,
// and the lightweight storefront tracker.

export const LAGOS_TIMEZONE = "Africa/Lagos";
/** Nigeria observes West Africa Time (UTC+1) year-round with no DST. */
export const LAGOS_UTC_OFFSET_MS = 3_600_000;
export const LAGOS_DAY_MS = 86_400_000;
export const MAX_ANALYTICS_CUSTOM_DAYS = 366;

export type AnalyticsDateRangePreset = "today" | "7d" | "30d" | "90d" | "custom";

export interface LagosDayBucket {
  /** Calendar date key `YYYY-MM-DD` in `Africa/Lagos` (UTC+1). */
  dateKey: string;
  /** UTC-midnight Date matching Prisma `@db.Date` for `dateKey`. */
  rollupDate: Date;
  /** Inclusive UTC instant of `00:00:00.000+01:00`. */
  startAt: Date;
  /** Exclusive UTC instant of the next day's `00:00:00.000+01:00`. */
  endAt: Date;
}

export interface ResolvedAnalyticsDateRange {
  preset: AnalyticsDateRangePreset;
  /** Inclusive UTC timestamp aligned to `Africa/Lagos` midnight (`00:00 WAT`). */
  startAt: Date;
  /** Exclusive UTC timestamp aligned to `Africa/Lagos` midnight (`00:00 WAT`). */
  endAt: Date;
  /** Inclusive UTC timestamp of the equal-length previous comparison period. */
  prevStartAt: Date;
  /** Exclusive UTC timestamp of the equal-length previous comparison period. */
  prevEndAt: Date;
  /** Ordered `YYYY-MM-DD` Lagos date keys covering `[startAt, endAt)` for zero-filling. */
  dateKeys: string[];
  dayCount: number;
  granularity: "hour" | "day";
  label: string;
}

const ISO_DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

function shiftToLagosWallClock(date: Date): Date {
  return new Date(date.getTime() + LAGOS_UTC_OFFSET_MS);
}

/** Returns `YYYY-MM-DD` in `Africa/Lagos` (fixed UTC+1). */
export function getLagosDateKey(date: Date = new Date()): string {
  return shiftToLagosWallClock(date).toISOString().slice(0, 10);
}

/** Returns the hour of day (`0`–`23`) in `Africa/Lagos` (fixed UTC+1). */
export function getLagosHour(date: Date = new Date()): number {
  return shiftToLagosWallClock(date).getUTCHours();
}

/** Returns `YYYY-MM-DDTHH` in `Africa/Lagos` (fixed UTC+1). */
export function getLagosHourKey(date: Date = new Date()): string {
  return shiftToLagosWallClock(date).toISOString().slice(0, 13);
}

/** Returns the exact UTC instant corresponding to `00:00:00.000+01:00` for `date`. */
export function getLagosDayStart(date: Date = new Date()): Date {
  const shifted = shiftToLagosWallClock(date);
  return new Date(
    Date.UTC(
      shifted.getUTCFullYear(),
      shifted.getUTCMonth(),
      shifted.getUTCDate(),
    ) - LAGOS_UTC_OFFSET_MS,
  );
}

/**
 * Returns the full `Africa/Lagos` calendar-day bucket for `date`, including
 * the `@db.Date`-aligned `rollupDate` and exact UTC `[startAt, endAt)` bounds.
 */
export function getLagosDayBucket(date: Date = new Date()): LagosDayBucket {
  const startAt = getLagosDayStart(date);
  const dateKey = getLagosDateKey(date);
  return {
    dateKey,
    rollupDate: new Date(`${dateKey}T00:00:00.000Z`),
    startAt,
    endAt: new Date(startAt.getTime() + LAGOS_DAY_MS),
  };
}

/**
 * Strictly parses a `YYYY-MM-DD` calendar key into the UTC instant of
 * `00:00:00.000+01:00`, rejecting impossible dates (e.g. `2026-02-31`).
 */
export function parseLagosDateKey(value: string | null | undefined): Date | null {
  if (!value || !ISO_DATE_KEY_RE.test(value)) return null;
  const parsed = new Date(`${value}T00:00:00.000+01:00`);
  if (Number.isNaN(parsed.getTime()) || getLagosDateKey(parsed) !== value) {
    return null;
  }
  return parsed;
}

/**
 * Returns an ordered array of `YYYY-MM-DD` Lagos date keys covering
 * `[startAt, endAt)` so charts and rollups can zero-fill missing days.
 */
export function listLagosDateKeys(startAt: Date, endAt: Date): string[] {
  const keys: string[] = [];
  for (
    let t = getLagosDayStart(startAt).getTime();
    t < endAt.getTime();
    t += LAGOS_DAY_MS
  ) {
    keys.push(getLagosDateKey(new Date(t)));
  }
  return keys;
}

function normalizeDateRangePreset(
  preset: string | null | undefined,
): AnalyticsDateRangePreset {
  switch (preset) {
    case "today":
    case "7d":
    case "30d":
    case "90d":
    case "custom":
      return preset;
    default:
      return "7d";
  }
}

function formatLagosDayLabel(date: Date): string {
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: LAGOS_TIMEZONE,
  });
}

/**
 * Resolves a date-range preset (`today`, `7d`, `30d`, `90d`, `custom`) into
 * exact UTC `[startAt, endAt)` timestamps aligned to `Africa/Lagos` midnight
 * boundaries, an equal-length `[prevStartAt, prevEndAt)` comparison period,
 * and the ordered `dateKeys` array for zero-filling chart gaps.
 *
 * Invalid or inverted custom bounds fall back safely to `30d`.
 */
export function resolveAnalyticsDateRange(
  preset: string | null | undefined,
  customFrom?: string | null,
  customTo?: string | null,
  now: Date = new Date(),
): ResolvedAnalyticsDateRange {
  const normalized = normalizeDateRangePreset(preset);
  const todayStart = getLagosDayStart(now);
  const tomorrowStart = new Date(todayStart.getTime() + LAGOS_DAY_MS);

  if (normalized === "today") {
    const startAt = todayStart;
    const endAt = tomorrowStart;
    return {
      preset: "today",
      startAt,
      endAt,
      prevStartAt: new Date(startAt.getTime() - LAGOS_DAY_MS),
      prevEndAt: startAt,
      dateKeys: listLagosDateKeys(startAt, endAt),
      dayCount: 1,
      granularity: "hour",
      label: "Today",
    };
  }

  if (normalized === "custom") {
    const fromDay = parseLagosDateKey(customFrom);
    const toDay = parseLagosDateKey(customTo);
    if (fromDay && toDay && fromDay.getTime() <= toDay.getTime()) {
      const cappedTo =
        toDay.getTime() > todayStart.getTime() ? todayStart : toDay;
      const fromClamped =
        fromDay.getTime() > cappedTo.getTime() ? cappedTo : fromDay;
      let dayCount =
        Math.round((cappedTo.getTime() - fromClamped.getTime()) / LAGOS_DAY_MS) +
        1;
      let startAt = fromClamped;
      if (dayCount > MAX_ANALYTICS_CUSTOM_DAYS) {
        dayCount = MAX_ANALYTICS_CUSTOM_DAYS;
        startAt = new Date(cappedTo.getTime() - (dayCount - 1) * LAGOS_DAY_MS);
      }
      const endAt = new Date(cappedTo.getTime() + LAGOS_DAY_MS);
      const spanMs = dayCount * LAGOS_DAY_MS;
      return {
        preset: "custom",
        startAt,
        endAt,
        prevStartAt: new Date(startAt.getTime() - spanMs),
        prevEndAt: startAt,
        dateKeys: listLagosDateKeys(startAt, endAt),
        dayCount,
        granularity: dayCount <= 1 ? "hour" : "day",
        label:
          dayCount <= 1
            ? formatLagosDayLabel(startAt)
            : `${formatLagosDayLabel(startAt)} – ${formatLagosDayLabel(cappedTo)}`,
      };
    }
    return resolveAnalyticsDateRange("30d", undefined, undefined, now);
  }

  const dayCount = normalized === "7d" ? 7 : normalized === "30d" ? 30 : 90;
  const spanMs = dayCount * LAGOS_DAY_MS;
  const startAt = new Date(tomorrowStart.getTime() - spanMs);
  const endAt = tomorrowStart;
  return {
    preset: normalized,
    startAt,
    endAt,
    prevStartAt: new Date(startAt.getTime() - spanMs),
    prevEndAt: startAt,
    dateKeys: listLagosDateKeys(startAt, endAt),
    dayCount,
    granularity: "day",
    label: `Last ${dayCount} days`,
  };
}
