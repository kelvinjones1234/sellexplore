// src/lib/payments/config.ts
//
// Server-only environment configuration loader for SellExplore's Hybrid Payment Engine:
//   - Bachs (bachs.io) for SellExplore SaaS Subscriptions & Customer Portal
//   - Paystack (Starter Business + Subaccounts) for Vendor Storefront Order Splits

import type { BillingInterval, PaidPlanTier } from "./plans";
export type { BillingInterval, PaidPlanTier };

export type BachsEnvironment = "sandbox" | "production";

export class PaymentConfigError extends Error {
  readonly code: string;

  constructor(message: string, code = "PAYMENT_CONFIG_ERROR") {
    super(message);
    this.name = "PaymentConfigError";
    this.code = code;
  }
}

function assertServerOnly(): void {
  if (typeof window !== "undefined") {
    throw new PaymentConfigError(
      "src/lib/payments/config.ts is server-only and cannot be imported in client code.",
      "SERVER_ONLY_VIOLATION",
    );
  }
}

export const DEFAULT_PAYSTACK_BASE_URL = "https://api.paystack.co";
export const DEFAULT_PAYSTACK_PLATFORM_PERCENTAGE_CHARGE = 0;
export const DEFAULT_PAYSTACK_STARTER_CAP_NGN = 8_000_000;

const LOOPBACK_IPV4_RE = /^127(?:\.\d{1,3}){3}$/;

export interface BachsPlanProductIds {
  growQuarterly: string | null;
  proQuarterly: string | null;
  growBiannual: string | null;
  proBiannual: string | null;
  growYearly: string | null;
  proYearly: string | null;
}

export interface BachsConfig {
  env: BachsEnvironment;
  apiKey: string;
  webhookSecret: string | null;
  publicAppUrl: string;
  planProductIds: BachsPlanProductIds;
}

export interface PaystackConfig {
  secretKey: string;
  webhookSecret: string | null;
  platformPercentageCharge: number;
  starterCapNgn: number;
  baseUrl: string;
}

type EnvRecord = Record<string, string | undefined>;

function readTrimmed(env: EnvRecord, key: string): string {
  return (env[key] ?? "").trim();
}

/**
 * Validates `BACHS_PUBLIC_APP_URL`. Must be a public HTTPS URL and strictly
 * rejects `localhost` and loopback hosts (`127.x.x.x`, `0.0.0.0`, `::1`).
 */
export function validatePublicAppUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new PaymentConfigError(
      "BACHS_PUBLIC_APP_URL is required.",
      "MISSING_PUBLIC_APP_URL",
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new PaymentConfigError(
      `BACHS_PUBLIC_APP_URL is not a valid URL: "${trimmed}".`,
      "INVALID_PUBLIC_APP_URL",
    );
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host === "0.0.0.0" ||
    host === "::1" ||
    LOOPBACK_IPV4_RE.test(host)
  ) {
    throw new PaymentConfigError(
      `BACHS_PUBLIC_APP_URL cannot target localhost or loopback ("${parsed.hostname}"). Provide a public HTTPS URL.`,
      "LOCALHOST_PUBLIC_APP_URL",
    );
  }

  if (parsed.protocol !== "https:") {
    throw new PaymentConfigError(
      `BACHS_PUBLIC_APP_URL must use https:// (received "${parsed.protocol}").`,
      "INSECURE_PUBLIC_APP_URL",
    );
  }

  return parsed.origin + parsed.pathname.replace(/\/+$/, "");
}

export function getBachsEnv(env: EnvRecord = process.env): BachsEnvironment {
  assertServerOnly();
  const raw = readTrimmed(env, "BACHS_ENV").toLowerCase();
  if (!raw || raw === "sandbox") return "sandbox";
  if (raw === "production") return "production";
  throw new PaymentConfigError(
    `Invalid BACHS_ENV "${raw}". Expected "sandbox" or "production".`,
    "INVALID_BACHS_ENV",
  );
}

export function getBachsPlanProductIds(
  env: EnvRecord = process.env,
): BachsPlanProductIds {
  assertServerOnly();
  return {
    growQuarterly: readTrimmed(env, "BACHS_PLAN_GROW_QUARTERLY_PRODUCT_ID") || null,
    proQuarterly: readTrimmed(env, "BACHS_PLAN_PRO_QUARTERLY_PRODUCT_ID") || null,
    growBiannual: readTrimmed(env, "BACHS_PLAN_GROW_BIANNUAL_PRODUCT_ID") || null,
    proBiannual: readTrimmed(env, "BACHS_PLAN_PRO_BIANNUAL_PRODUCT_ID") || null,
    growYearly: readTrimmed(env, "BACHS_PLAN_GROW_YEARLY_PRODUCT_ID") || null,
    proYearly: readTrimmed(env, "BACHS_PLAN_PRO_YEARLY_PRODUCT_ID") || null,
  };
}

export function getBachsConfig(env: EnvRecord = process.env): BachsConfig {
  assertServerOnly();
  const bachsEnv = getBachsEnv(env);
  const apiKey = readTrimmed(env, "BACHS_API_KEY");
  if (!apiKey) {
    throw new PaymentConfigError(
      "BACHS_API_KEY is not configured.",
      "MISSING_BACHS_API_KEY",
    );
  }

  const publicAppUrl = validatePublicAppUrl(readTrimmed(env, "BACHS_PUBLIC_APP_URL"));
  const webhookSecret = readTrimmed(env, "BACHS_WEBHOOK_SECRET") || null;

  return {
    env: bachsEnv,
    apiKey,
    webhookSecret,
    publicAppUrl,
    planProductIds: getBachsPlanProductIds(env),
  };
}

export function getBachsWebhookSecret(env: EnvRecord = process.env): string {
  assertServerOnly();
  const secret = readTrimmed(env, "BACHS_WEBHOOK_SECRET");
  if (!secret) {
    throw new PaymentConfigError(
      "BACHS_WEBHOOK_SECRET is not configured.",
      "MISSING_BACHS_WEBHOOK_SECRET",
    );
  }
  return secret;
}

export function resolveBachsPlanProductId(
  planTier: PaidPlanTier,
  interval: BillingInterval = "quarterly",
  env: EnvRecord = process.env,
): string {
  const ids = getBachsPlanProductIds(env);
  const map: Record<PaidPlanTier, Record<BillingInterval, { id: string | null; key: string }>> = {
    GROW: {
      quarterly: {
        id: ids.growQuarterly,
        key: "BACHS_PLAN_GROW_QUARTERLY_PRODUCT_ID",
      },
      biannual: {
        id: ids.growBiannual,
        key: "BACHS_PLAN_GROW_BIANNUAL_PRODUCT_ID",
      },
      yearly: {
        id: ids.growYearly,
        key: "BACHS_PLAN_GROW_YEARLY_PRODUCT_ID",
      },
    },
    PRO: {
      quarterly: {
        id: ids.proQuarterly,
        key: "BACHS_PLAN_PRO_QUARTERLY_PRODUCT_ID",
      },
      biannual: {
        id: ids.proBiannual,
        key: "BACHS_PLAN_PRO_BIANNUAL_PRODUCT_ID",
      },
      yearly: {
        id: ids.proYearly,
        key: "BACHS_PLAN_PRO_YEARLY_PRODUCT_ID",
      },
    },
  };

  const entry = map[planTier][interval];
  if (!entry.id) {
    throw new PaymentConfigError(
      `${entry.key} is not configured for ${planTier} (${interval}).`,
      "MISSING_BACHS_PLAN_PRODUCT_ID",
    );
  }
  return entry.id;
}

export function resolvePlanFromBachsProductId(
  productId: string,
  env: EnvRecord = process.env,
): { planTier: PaidPlanTier; interval: BillingInterval } | null {
  const target = productId.trim();
  if (!target) return null;
  const ids = getBachsPlanProductIds(env);
  if (ids.growQuarterly && target === ids.growQuarterly) {
    return { planTier: "GROW", interval: "quarterly" };
  }
  if (ids.proQuarterly && target === ids.proQuarterly) {
    return { planTier: "PRO", interval: "quarterly" };
  }
  if (ids.growBiannual && target === ids.growBiannual) {
    return { planTier: "GROW", interval: "biannual" };
  }
  if (ids.proBiannual && target === ids.proBiannual) {
    return { planTier: "PRO", interval: "biannual" };
  }
  if (ids.growYearly && target === ids.growYearly) {
    return { planTier: "GROW", interval: "yearly" };
  }
  if (ids.proYearly && target === ids.proYearly) {
    return { planTier: "PRO", interval: "yearly" };
  }
  return null;
}

export function isBachsSaasConfigured(env: EnvRecord = process.env): boolean {
  assertServerOnly();
  try {
    getBachsConfig(env);
    return true;
  } catch {
    return false;
  }
}

export function getPaystackPlatformPercentageCharge(
  env: EnvRecord = process.env,
): number {
  assertServerOnly();
  const raw = readTrimmed(env, "PAYSTACK_PLATFORM_PERCENTAGE_CHARGE");
  if (!raw) return DEFAULT_PAYSTACK_PLATFORM_PERCENTAGE_CHARGE;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
    throw new PaymentConfigError(
      `Invalid PAYSTACK_PLATFORM_PERCENTAGE_CHARGE "${raw}". Must be between 0 and 100.`,
      "INVALID_PAYSTACK_PERCENTAGE_CHARGE",
    );
  }
  return parsed;
}

export function getPaystackStarterCapNgn(env: EnvRecord = process.env): number {
  assertServerOnly();
  const raw = readTrimmed(env, "PAYSTACK_STARTER_CAP_NGN");
  if (!raw) return DEFAULT_PAYSTACK_STARTER_CAP_NGN;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new PaymentConfigError(
      `Invalid PAYSTACK_STARTER_CAP_NGN "${raw}". Must be a non-negative number.`,
      "INVALID_PAYSTACK_STARTER_CAP",
    );
  }
  return parsed;
}

export function getPaystackConfig(env: EnvRecord = process.env): PaystackConfig {
  assertServerOnly();
  const secretKey = readTrimmed(env, "PAYSTACK_SECRET_KEY");
  if (!secretKey) {
    throw new PaymentConfigError(
      "PAYSTACK_SECRET_KEY is not configured.",
      "MISSING_PAYSTACK_SECRET_KEY",
    );
  }

  return {
    secretKey,
    webhookSecret: readTrimmed(env, "PAYSTACK_WEBHOOK_SECRET") || null,
    platformPercentageCharge: getPaystackPlatformPercentageCharge(env),
    starterCapNgn: getPaystackStarterCapNgn(env),
    baseUrl: DEFAULT_PAYSTACK_BASE_URL,
  };
}

export function isPaystackConfigured(env: EnvRecord = process.env): boolean {
  assertServerOnly();
  return Boolean(readTrimmed(env, "PAYSTACK_SECRET_KEY"));
}
