// src/lib/platform-settings.ts
//
// SERVER-ONLY cached runtime reader for /admin/settings data.
//
// - `getPlatformSettings()` / `getPlanConfigs()` are wrapped in Next.js
//   `unstable_cache` (same convention as src/lib/admin/analytics.queries.ts)
//   and tagged with PLATFORM_SETTINGS_TAG. Writers must call
//   `invalidatePlatformSettings()` from src/lib/cache/invalidate.ts after commit.
// - First boot never crashes: missing rows are created via idempotent `upsert`
//   (never overwriting), and if the DB/table is unavailable the readers return
//   in-code defaults flagged `isFallback: true`. Failures throw INSIDE the cached
//   function so fallbacks are never persisted in the Data Cache.
// - `getPaymentEnvHealth()` reports ONLY booleans / mode strings. It must
//   never return, log, or partially echo raw secret values.

import { unstable_cache } from "next/cache";
import { prisma } from "@/src/lib/prisma";
import { CACHE_TAGS } from "@/src/lib/cache/tags";
import {
  ensurePlanConfigRows,
  ensurePlatformSettingsRow,
} from "@/src/lib/platform-settings-bootstrap";
import {
  PLAN_TIERS,
  PLATFORM_SETTINGS_ID,
  fallbackPlanConfigs,
  fallbackPlatformSettings,
  serializePlanConfig,
  serializePlatformSettings,
  type PlanConfigDTO,
  type PlanTier,
  type PlatformSettingsDTO,
} from "@/src/lib/platform-settings-shared";

export type {
  PlanConfigDTO,
  PlanTier,
  PlatformSettingsDTO,
} from "@/src/lib/platform-settings-shared";

function assertServerOnly(): void {
  if (typeof window !== "undefined") {
    throw new Error(
      "src/lib/platform-settings.ts is server-only and cannot be imported in client code.",
    );
  }
}

export const PLATFORM_SETTINGS_TAG = "platform-settings" as const;

// Keep the exported constant and the central tag registry in lock-step.
if (CACHE_TAGS.platformSettings() !== PLATFORM_SETTINGS_TAG) {
  throw new Error("PLATFORM_SETTINGS_TAG drifted from CACHE_TAGS.platformSettings().");
}

/** Safety-net TTL; normal freshness comes from tag invalidation on write. */
const PLATFORM_SETTINGS_TTL_SECONDS = 300;
const CACHE_KEY_VERSION = "v1";

function logFallback(scope: string, error: unknown): void {
  console.warn(
    `[platform-settings] ${scope} unavailable, serving defaults:`,
    error instanceof Error ? error.message : "unknown error",
  );
}

// ─── Platform settings singleton ───

async function loadPlatformSettings(): Promise<PlatformSettingsDTO> {
  const existing = await prisma.platformSettings.findUnique({
    where: { id: PLATFORM_SETTINGS_ID },
  });
  const row = existing ?? (await ensurePlatformSettingsRow(prisma));
  return serializePlatformSettings(row);
}

const getPlatformSettingsCached = unstable_cache(
  loadPlatformSettings,
  ["platform-settings", CACHE_KEY_VERSION, "global"],
  { tags: [PLATFORM_SETTINGS_TAG], revalidate: PLATFORM_SETTINGS_TTL_SECONDS },
);

export async function getPlatformSettings(): Promise<PlatformSettingsDTO> {
  assertServerOnly();
  try {
    return await getPlatformSettingsCached();
  } catch (error) {
    logFallback("PlatformSettings", error);
    return fallbackPlatformSettings();
  }
}

/** Uncached read for admin edit forms that need read-your-own-writes. */
export async function getPlatformSettingsUncached(): Promise<PlatformSettingsDTO> {
  assertServerOnly();
  return loadPlatformSettings();
}

// ─── Plan configs ───

async function loadPlanConfigs(): Promise<PlanConfigDTO[]> {
  let rows = await prisma.planConfig.findMany();
  if (rows.length < PLAN_TIERS.length) {
    await ensurePlanConfigRows(prisma);
    rows = await prisma.planConfig.findMany();
  }
  const order = new Map<string, number>(PLAN_TIERS.map((t, i) => [t, i]));
  return rows
    .map(serializePlanConfig)
    .sort((a, b) => (order.get(a.tier) ?? 99) - (order.get(b.tier) ?? 99));
}

const getPlanConfigsCached = unstable_cache(
  loadPlanConfigs,
  ["plan-configs", CACHE_KEY_VERSION, "all"],
  { tags: [PLATFORM_SETTINGS_TAG], revalidate: PLATFORM_SETTINGS_TTL_SECONDS },
);

export async function getPlanConfigs(): Promise<PlanConfigDTO[]> {
  assertServerOnly();
  try {
    return await getPlanConfigsCached();
  } catch (error) {
    logFallback("PlanConfig", error);
    return fallbackPlanConfigs();
  }
}

export async function getPlanConfig(tier: PlanTier): Promise<PlanConfigDTO> {
  const configs = await getPlanConfigs();
  return (
    configs.find((config) => config.tier === tier) ??
    fallbackPlanConfigs().find((config) => config.tier === tier)!
  );
}

/** Uncached read for admin edit forms that need read-your-own-writes. */
export async function getPlanConfigsUncached(): Promise<PlanConfigDTO[]> {
  assertServerOnly();
  return loadPlanConfigs();
}

// ─── Payment / integration env health (booleans only) ───

export type PaystackMode = "live" | "test" | "missing";

export interface PaymentEnvHealth {
  /** PAYSTACK_SECRET_KEY is present (mirrors isPaystackConfigured()). */
  paystackConfigured: boolean;
  /** Derived from the key prefix only; unrecognized prefixes report "missing". */
  paystackMode: PaystackMode;
  /** False when a key is present but is not sk_live_/sk_test_ shaped. */
  paystackKeyFormatValid: boolean;
  /** WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID are both present. */
  whatsappConfigured: boolean;
  /** PAYSTACK_WEBHOOK_SECRET is present (v2 signed webhook verification). */
  webhookSecretConfigured: boolean;
  /** BACHS_SECRET_KEY or BACHS_API_KEY is present (SaaS subscriptions). */
  bachsConfigured: boolean;
  /** BACHS_WEBHOOK_SECRET is present. */
  bachsWebhookSecretConfigured: boolean;
}

function hasEnv(name: string): boolean {
  const value = process.env[name];
  return typeof value === "string" && value.trim().length > 0;
}

function resolvePaystackMode(): { mode: PaystackMode; formatValid: boolean } {
  const key = process.env.PAYSTACK_SECRET_KEY?.trim() ?? "";
  if (!key) return { mode: "missing", formatValid: false };
  if (key.startsWith("sk_live_")) return { mode: "live", formatValid: true };
  if (key.startsWith("sk_test_")) return { mode: "test", formatValid: true };
  return { mode: "missing", formatValid: false };
}

/**
 * Server-only integration health summary for the settings UI.
 * NEVER returns raw env values — only booleans and a mode string.
 */
export function getPaymentEnvHealth(): PaymentEnvHealth {
  assertServerOnly();
  const paystack = resolvePaystackMode();
  return {
    paystackConfigured: hasEnv("PAYSTACK_SECRET_KEY"),
    paystackMode: paystack.mode,
    paystackKeyFormatValid: paystack.formatValid,
    whatsappConfigured:
      hasEnv("WHATSAPP_ACCESS_TOKEN") && hasEnv("WHATSAPP_PHONE_NUMBER_ID"),
    webhookSecretConfigured: hasEnv("PAYSTACK_WEBHOOK_SECRET"),
    bachsConfigured: hasEnv("BACHS_SECRET_KEY") || hasEnv("BACHS_API_KEY"),
    bachsWebhookSecretConfigured: hasEnv("BACHS_WEBHOOK_SECRET"),
  };
}
