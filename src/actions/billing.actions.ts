"use server";

// src/actions/billing.actions.ts
// Authenticated seller actions for Bachs SaaS Subscriptions & Customer Portal.

import { requireAuthStore } from "@/src/lib/auth/session";
import { checkRateLimit } from "@/src/lib/auth/rate-limit";
import { errorMessage } from "@/src/lib/error-message";
import type { BillingInterval, PaidPlanTier } from "@/src/lib/payments/config";
import {
  BachsSubscriptionServiceError,
  createBillingPortalForStore,
  createSubscriptionCheckoutForStore,
  getStoreBillingSummary,
  type StoreBillingSummary,
  type SubscriptionPlanKey,
} from "@/src/lib/payments/bachs/subscriptions.service";

export type CreateSubscriptionCheckoutActionResult =
  | {
      success: true;
      checkoutId: string;
      checkoutUrl: string;
      reference: string;
      planTier: PaidPlanTier;
      interval: BillingInterval;
      productId: string;
    }
  | { success: false; error: string; code: string };

export type CreateBillingPortalActionResult =
  | {
      success: true;
      sessionId: string;
      portalUrl: string;
      customerId: string;
    }
  | { success: false; error: string; code: string };

export type GetStoreBillingStatusActionResult =
  | { success: true; billing: StoreBillingSummary }
  | { success: false; error: string; code: string };

const BILLING_RATE_LIMIT_MAX = 20;
const BILLING_RATE_LIMIT_WINDOW_MS = 60_000;

function mapBillingActionError(
  error: unknown,
  fallback: string,
): { success: false; error: string; code: string } {
  if (error instanceof BachsSubscriptionServiceError) {
    return {
      success: false,
      error: error.message,
      code: error.code,
    };
  }
  return {
    success: false,
    error: errorMessage(error, fallback),
    code: "BILLING_ACTION_ERROR",
  };
}

export async function createSubscriptionCheckoutAction(input: {
  planKey: SubscriptionPlanKey;
  interval?: BillingInterval;
  returnPath?: string;
}): Promise<CreateSubscriptionCheckoutActionResult> {
  const auth = await requireAuthStore();
  if (!auth.success) {
    return { success: false, error: auth.error, code: auth.code };
  }

  const rl = checkRateLimit(
    "bachs-subscription-checkout",
    auth.store.id,
    BILLING_RATE_LIMIT_MAX,
    BILLING_RATE_LIMIT_WINDOW_MS,
  );
  if (!rl.allowed) {
    return {
      success: false,
      error: `Too many billing requests. Please retry in ${rl.retryAfterSeconds}s.`,
      code: "RATE_LIMITED",
    };
  }

  try {
    const result = await createSubscriptionCheckoutForStore({
      storeId: auth.store.id,
      planKey: input.planKey,
      interval: input.interval,
      returnPath: input.returnPath,
    });
    return { success: true, ...result };
  } catch (error) {
    return mapBillingActionError(
      error,
      "Could not start subscription checkout.",
    );
  }
}

export async function createBillingPortalSessionAction(): Promise<CreateBillingPortalActionResult> {
  const auth = await requireAuthStore();
  if (!auth.success) {
    return { success: false, error: auth.error, code: auth.code };
  }

  const rl = checkRateLimit(
    "bachs-billing-portal",
    auth.store.id,
    BILLING_RATE_LIMIT_MAX,
    BILLING_RATE_LIMIT_WINDOW_MS,
  );
  if (!rl.allowed) {
    return {
      success: false,
      error: `Too many billing portal requests. Please retry in ${rl.retryAfterSeconds}s.`,
      code: "RATE_LIMITED",
    };
  }

  try {
    const result = await createBillingPortalForStore(auth.store.id);
    return { success: true, ...result };
  } catch (error) {
    return mapBillingActionError(
      error,
      "Could not open the billing portal.",
    );
  }
}

export async function getStoreBillingStatusAction(): Promise<GetStoreBillingStatusActionResult> {
  const auth = await requireAuthStore();
  if (!auth.success) {
    return { success: false, error: auth.error, code: auth.code };
  }

  try {
    const billing = await getStoreBillingSummary(auth.store.id);
    return { success: true, billing };
  } catch (error) {
    return mapBillingActionError(
      error,
      "Could not load subscription billing status.",
    );
  }
}
