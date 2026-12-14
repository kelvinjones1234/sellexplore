// Pure-JS sliding-window rate limiter safe for both Node.js and Edge runtimes.

interface BucketEntry {
  timestamps: number[];
  expiresAt: number;
}

const MAX_BUCKETS = 10_000;
const SWEEP_INTERVAL_MS = 60_000;

const globalState = globalThis as typeof globalThis & {
  __riffcommerceAuthRateLimitBuckets?: Map<string, BucketEntry>;
  __riffcommerceAuthRateLimitLastSweep?: number;
};

const buckets: Map<string, BucketEntry> =
  globalState.__riffcommerceAuthRateLimitBuckets ??
  (globalState.__riffcommerceAuthRateLimitBuckets = new Map<string, BucketEntry>());

function sweepStaleBuckets(now: number): void {
  const lastSweepAt = globalState.__riffcommerceAuthRateLimitLastSweep ?? 0;
  if (now - lastSweepAt < SWEEP_INTERVAL_MS && buckets.size < MAX_BUCKETS) {
    return;
  }
  globalState.__riffcommerceAuthRateLimitLastSweep = now;

  for (const [k, entry] of buckets) {
    if (entry.expiresAt <= now) {
      buckets.delete(k);
    }
  }

  // If still above cap after pruning expired entries, evict oldest entries.
  if (buckets.size >= MAX_BUCKETS) {
    const excess = buckets.size - MAX_BUCKETS + 1;
    let removed = 0;
    for (const k of buckets.keys()) {
      buckets.delete(k);
      removed += 1;
      if (removed >= excess) break;
    }
  }
}

type HeaderBag =
  | Headers
  | Record<string, string | string[] | undefined>
  | undefined;

function readHeader(headers: HeaderBag, name: string): string | undefined {
  if (!headers) return undefined;
  if (typeof (headers as Headers).get === "function") {
    return (headers as Headers).get(name) ?? undefined;
  }
  const bag = headers as Record<string, string | string[] | undefined>;
  const raw = bag[name] ?? bag[name.toLowerCase()];
  if (Array.isArray(raw)) return raw[0];
  return raw;
}

function sanitizeIpCandidate(value: string | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim().slice(0, 45);
  if (!trimmed || !/^[a-fA-F0-9.:]+$/.test(trimmed)) return null;
  return trimmed;
}

export function getClientIp(headers: HeaderBag): string {
  // Prefer single-value proxy/CDN headers set at the edge.
  const edgeHeaders = ["cf-connecting-ip", "x-vercel-forwarded-for", "x-real-ip"];
  for (const name of edgeHeaders) {
    const candidate = sanitizeIpCandidate(readHeader(headers, name)?.split(",")[0]);
    if (candidate) return candidate;
  }

  // Fallback to x-forwarded-for using the rightmost proxy-appended address
  // rather than the client-spoofable leftmost element.
  const forwarded = readHeader(headers, "x-forwarded-for");
  if (forwarded) {
    const parts = forwarded.split(",");
    for (let i = parts.length - 1; i >= 0; i--) {
      const candidate = sanitizeIpCandidate(parts[i]);
      if (candidate) return candidate;
    }
  }

  return "unknown";
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

function getActiveTimestamps(
  compositeKey: string,
  now: number,
  windowMs: number,
): number[] {
  const windowStart = now - windowMs;
  const existing = buckets.get(compositeKey);
  return existing ? existing.timestamps.filter((ts) => ts > windowStart) : [];
}

/** Check current bucket usage without recording a new attempt. */
export function peekRateLimit(
  bucket: string,
  key: string,
  maxAttempts: number,
  windowMs: number,
): RateLimitResult {
  const now = Date.now();
  sweepStaleBuckets(now);

  const compositeKey = `${bucket}:${key}`;
  const timestamps = getActiveTimestamps(compositeKey, now, windowMs);

  if (timestamps.length >= maxAttempts) {
    const oldest = timestamps[0] ?? now;
    const retryAfterMs = Math.max(1_000, oldest + windowMs - now);
    buckets.set(compositeKey, { timestamps, expiresAt: oldest + windowMs });
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
    };
  }

  return {
    allowed: true,
    remaining: Math.max(0, maxAttempts - timestamps.length),
    retryAfterSeconds: 0,
  };
}

/** Record an attempt in the sliding window (e.g. failed credential login). */
export function recordRateLimitAttempt(
  bucket: string,
  key: string,
  windowMs: number,
): void {
  const now = Date.now();
  sweepStaleBuckets(now);

  const compositeKey = `${bucket}:${key}`;
  const timestamps = getActiveTimestamps(compositeKey, now, windowMs);
  timestamps.push(now);
  buckets.set(compositeKey, { timestamps, expiresAt: now + windowMs });
}

/** Reset a rate-limit bucket (e.g. after a successful login). */
export function resetRateLimit(bucket: string, key: string): void {
  buckets.delete(`${bucket}:${key}`);
}

/** Check and record an attempt in a single call. */
export function checkRateLimit(
  bucket: string,
  key: string,
  maxAttempts: number,
  windowMs: number,
): RateLimitResult {
  const now = Date.now();
  sweepStaleBuckets(now);

  const compositeKey = `${bucket}:${key}`;
  const timestamps = getActiveTimestamps(compositeKey, now, windowMs);

  if (timestamps.length >= maxAttempts) {
    const oldest = timestamps[0] ?? now;
    const retryAfterMs = Math.max(1_000, oldest + windowMs - now);
    buckets.set(compositeKey, { timestamps, expiresAt: oldest + windowMs });
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
    };
  }

  timestamps.push(now);
  buckets.set(compositeKey, { timestamps, expiresAt: now + windowMs });

  return {
    allowed: true,
    remaining: Math.max(0, maxAttempts - timestamps.length),
    retryAfterSeconds: 0,
  };
}
