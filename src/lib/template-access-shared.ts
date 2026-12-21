// src/lib/template-access-shared.ts
//
// Client-safe single source of truth for subscription-based theme and draft
// entitlements. Zero Prisma or Next.js server imports so Server Actions,
// Client Components, and Node `--experimental-strip-types` tests can all
// import directly.

import {
  computeSubscriptionStatus,
  type StorePlanStatusValue,
  type StorePlanValue,
} from "@/src/lib/admin/subscriptions-shared";
import {
  DRAFT_THEME_LIMITS_BY_PLAN,
  getDraftThemeLimitForPlan,
} from "@/src/lib/payments/plans";

export { DRAFT_THEME_LIMITS_BY_PLAN, getDraftThemeLimitForPlan };

export interface StoreSubscriptionSnapshot {
  plan: StorePlanValue;
  planStatus?: string | null;
  planExpiresAt?: Date | string | null;
  nowMs?: number;
}

export type DraftThemeAccessDenialCode =
  | "PAID_PLAN_REQUIRED_FOR_DRAFTS"
  | "DRAFT_LIMIT_REACHED";

export interface StoreDraftQuota {
  configuredPlan: StorePlanValue;
  effectivePlan: StorePlanValue;
  maxDrafts: number;
  draftCount: number;
  remainingDrafts: number;
  canCreateDraft: boolean;
  isAtLimit: boolean;
  isOverLimit: boolean;
  canUpgradeForMoreDrafts: boolean;
  recommendedUpgradePlan: "GROW" | "PRO" | null;
}

export interface DraftThemeCreationCheckResult {
  allowed: boolean;
  code?: DraftThemeAccessDenialCode;
  requiresUpgrade?: boolean;
  upgradeUrl?: string;
  reason?: string;
  quota: StoreDraftQuota;
}

/**
 * Resolves the store's effective subscription plan for theme entitlements.
 * Only active, expiring-soon, or manually-overridden GROW/PRO subscriptions
 * retain their paid tier; expired, canceled, past-due, and FREE resolve to FREE.
 */
export function resolveEffectiveStorePlan(
  store: StoreSubscriptionSnapshot,
): StorePlanValue {
  if (store.plan !== "GROW" && store.plan !== "PRO") {
    return "FREE";
  }

  const status = computeSubscriptionStatus({
    plan: store.plan,
    planStatus: (store.planStatus as StorePlanStatusValue) || "ACTIVE",
    planExpiresAt: store.planExpiresAt ?? null,
    nowMs: store.nowMs,
  });

  if (
    status === "active" ||
    status === "expiring_soon" ||
    status === "manual_override"
  ) {
    return store.plan;
  }

  return "FREE";
}

/**
 * Pure check determining whether a store subscription entitles it to Pro
 * templates. Only active, expiring-soon, or manually-overridden GROW/PRO
 * subscriptions qualify (expired, canceled, past-due, and FREE do not).
 */
export function hasActiveProTemplatePlan(
  store: StoreSubscriptionSnapshot,
): boolean {
  const effectivePlan = resolveEffectiveStorePlan(store);
  return effectivePlan === "GROW" || effectivePlan === "PRO";
}

/**
 * Computes draft theme quota status from a store's subscription snapshot and
 * current `DRAFT` StoreTheme count.
 */
export function evaluateStoreDraftQuota(
  store: StoreSubscriptionSnapshot,
  draftCount: number,
): StoreDraftQuota {
  const safeDraftCount = Number.isFinite(draftCount)
    ? Math.max(0, Math.trunc(draftCount))
    : 0;
  const effectivePlan = resolveEffectiveStorePlan(store);
  const maxDrafts = getDraftThemeLimitForPlan(effectivePlan);
  const remainingDrafts = Math.max(0, maxDrafts - safeDraftCount);
  const canCreateDraft = safeDraftCount < maxDrafts;
  const isAtLimit = safeDraftCount >= maxDrafts;
  const isOverLimit = safeDraftCount > maxDrafts;
  const canUpgradeForMoreDrafts = effectivePlan !== "PRO";
  const recommendedUpgradePlan: "GROW" | "PRO" | null =
    effectivePlan === "FREE"
      ? "GROW"
      : effectivePlan === "GROW"
        ? "PRO"
        : null;

  return {
    configuredPlan: store.plan,
    effectivePlan,
    maxDrafts,
    draftCount: safeDraftCount,
    remainingDrafts,
    canCreateDraft,
    isAtLimit,
    isOverLimit,
    canUpgradeForMoreDrafts,
    recommendedUpgradePlan,
  };
}

/**
 * Determines whether a store may create a new draft theme under its active
 * subscription limit (`FREE: 0`, `GROW: 2`, `PRO: 6`).
 */
export function checkDraftThemeCreationAllowed(
  store: StoreSubscriptionSnapshot,
  draftCount: number,
): DraftThemeCreationCheckResult {
  const quota = evaluateStoreDraftQuota(store, draftCount);
  if (quota.canCreateDraft) {
    return { allowed: true, quota };
  }

  if (quota.effectivePlan === "FREE") {
    return {
      allowed: false,
      code: "PAID_PLAN_REQUIRED_FOR_DRAFTS",
      requiresUpgrade: true,
      upgradeUrl: "/dashboard/subscription",
      reason:
        "Draft themes are available exclusively on paid plans. Upgrade to Grow (up to 2 drafts) or Pro (up to 6 drafts) to create draft themes.",
      quota,
    };
  }

  if (quota.effectivePlan === "GROW") {
    return {
      allowed: false,
      code: "DRAFT_LIMIT_REACHED",
      requiresUpgrade: true,
      upgradeUrl: "/dashboard/subscription",
      reason: quota.isOverLimit
        ? `You currently have ${quota.draftCount} draft themes, which exceeds your Grow plan limit of ${quota.maxDrafts}. Upgrade to Pro for up to 6 draft themes, or delete drafts until you have fewer than ${quota.maxDrafts}.`
        : `You have reached your Grow plan limit of ${quota.maxDrafts} draft themes. Upgrade to Pro for up to 6 draft themes, or delete an unused draft.`,
      quota,
    };
  }

  return {
    allowed: false,
    code: "DRAFT_LIMIT_REACHED",
    requiresUpgrade: false,
    reason: `You have reached your Pro plan limit of ${quota.maxDrafts} draft themes. Delete an unused draft to create a new one.`,
    quota,
  };
}

export function formatDraftThemeUsageLabel(
  draftCount: number,
  maxDrafts: number,
): string {
  return `${draftCount} / ${maxDrafts} Draft Themes Used`;
}
