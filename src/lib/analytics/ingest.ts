// Pure helpers for race-free event ingestion (used by POST /api/analytics/collect).

/**
 * Advisory-lock keys that serialise concurrent events of the same session and
 * the same daily visitor. Two events fired together (e.g. PAGE_VIEW and
 * PRODUCT_VIEW on first paint) would otherwise both see "no earlier event
 * today" and double-count the session/visitor in the daily rollup.
 *
 * Keys are returned sorted and de-duplicated so every transaction acquires
 * its locks in the same order, which rules out lock-order deadlocks.
 */
export function buildIngestLockKeys(params: {
  storeId: string;
  sessionId: string;
  visitorHash: string;
  day: string;
}): string[] {
  const { storeId, sessionId, visitorHash, day } = params;
  return [
    ...new Set([
      `analytics:session:${storeId}:${day}:${sessionId}`,
      `analytics:visitor:${storeId}:${day}:${visitorHash}`,
    ]),
  ].sort();
}
