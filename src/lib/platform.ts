// src/lib/platform.ts
//
// Platform-level configuration shared between server actions.

/**
 * Optional platform fee percentage applied to Bachs Connect direct charges.
 * Defaults to 0 (no transaction cut when monetizing purely via subscriptions).
 */
export function getPlatformFeePercent(): number {
  const raw = Number(process.env.BACHS_PLATFORM_FEE_PERCENT ?? 0);
  return Number.isFinite(raw) && raw >= 0 ? Math.min(raw, 100) : 0;
}
