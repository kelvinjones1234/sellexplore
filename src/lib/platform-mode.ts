// src/lib/platform-mode.ts
// Single platform-wide demo/live switch. One env var — PLATFORM_MODE —
// drives every third-party integration (Paystack, Kora KYC, WhatsApp):
//
//   PLATFORM_MODE=demo  → simulated responses, no network calls to any
//                         third party. Works with fake/placeholder keys.
//   PLATFORM_MODE=live  → real API calls using the real credentials.
//
// When the variable is omitted the mode is inferred from the runtime:
// development → demo, production → live. This means a deploy "just works"
// against the real providers with no extra config, and a stale demo flag can
// never leak into production by accident (you must explicitly opt in).

export function getPlatformMode(): "demo" | "live" {
  const mode = (process.env.PLATFORM_MODE ?? "").trim().toLowerCase();
  if (mode) return mode === "live" ? "live" : "demo";
  return process.env.NODE_ENV === "production" ? "live" : "demo";
}

export function isPlatformLive(): boolean {
  return getPlatformMode() === "live";
}

export function isPlatformDemo(): boolean {
  return !isPlatformLive();
}