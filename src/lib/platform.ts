// src/lib/platform.ts
//
// Platform-level configuration shared between server actions.

export function getPlatformCommission(): number {
  const raw = Number(process.env.PLATFORM_COMMISSION_PERCENT ?? 5);
  return Number.isFinite(raw) && raw >= 0 ? Math.min(raw, 100) : 5;
}
