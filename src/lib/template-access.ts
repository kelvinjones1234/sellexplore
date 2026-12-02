// src/lib/template-access.ts
import { getCachedPlatformTemplates } from "@/src/lib/cache/queries";
import { prisma } from "@/src/lib/prisma";
import {
  computeSubscriptionStatus,
  type StorePlanStatusValue,
  type StorePlanValue,
} from "@/src/lib/admin/subscriptions-shared";
import {
  getTemplateManifest,
  isRegisteredTemplate,
} from "@/src/templates/manifests";

export type TemplateAccessDenialCode =
  | "TEMPLATE_NOT_REGISTERED"
  | "TEMPLATE_INACTIVE"
  | "PRO_PLAN_REQUIRED";

export interface TemplateAccessResult {
  allowed: boolean;
  isPro?: boolean;
  code?: TemplateAccessDenialCode;
  requiresUpgrade?: boolean;
  upgradeUrl?: string;
  reason?: string;
}

async function resolveCatalogTemplateMeta(templateSlug: string): Promise<{
  registered: boolean;
  inactive: boolean;
  isPro: boolean;
}> {
  if (!isRegisteredTemplate(templateSlug)) {
    return { registered: false, inactive: false, isPro: false };
  }

  const activeTemplates = await getCachedPlatformTemplates();
  const activeMatch = activeTemplates.find((t) => t.slug === templateSlug);

  let isPro =
    activeMatch?.isPro ?? getTemplateManifest(templateSlug).accessTier === "pro";

  if (!activeMatch) {
    const dbTemplate = await prisma.template.findUnique({
      where: { slug: templateSlug },
      select: { isActive: true, isPro: true },
    });

    if (dbTemplate && !dbTemplate.isActive) {
      return { registered: true, inactive: true, isPro: dbTemplate.isPro };
    }

    if (dbTemplate) {
      isPro = dbTemplate.isPro;
    }
  }

  return { registered: true, inactive: false, isPro };
}

/**
 * Shopify Theme Store model: any store may install, customize, save, and
 * preview an active registered theme in Draft (including Pro themes).
 */
export async function canStoreInstallOrEditTemplate(
  _storeId: string,
  templateSlug: string,
): Promise<TemplateAccessResult> {
  const meta = await resolveCatalogTemplateMeta(templateSlug);
  if (!meta.registered) {
    return {
      allowed: false,
      code: "TEMPLATE_NOT_REGISTERED",
      reason: "Template is not registered.",
    };
  }

  if (meta.inactive) {
    return {
      allowed: false,
      code: "TEMPLATE_INACTIVE",
      reason: "This template is currently inactive.",
    };
  }

  return { allowed: true, isPro: meta.isPro };
}

/**
 * Publishing a Pro theme strictly requires an active GROW or PRO subscription.
 * Free or expired stores are blocked with PRO_PLAN_REQUIRED and upgrade link.
 */
export async function canStorePublishTemplate(
  storeId: string,
  templateSlug: string,
): Promise<TemplateAccessResult> {
  const baseAccess = await canStoreInstallOrEditTemplate(storeId, templateSlug);
  if (!baseAccess.allowed) {
    return baseAccess;
  }

  if (baseAccess.isPro) {
    const hasProPlan = await doesStoreHaveProTemplateAccess(storeId);
    if (!hasProPlan) {
      return {
        allowed: false,
        isPro: true,
        code: "PRO_PLAN_REQUIRED",
        requiresUpgrade: true,
        upgradeUrl: "/dashboard/subscription",
        reason: "This Pro template requires an active Grow or Pro plan to publish.",
      };
    }
  }

  return { allowed: true, isPro: baseAccess.isPro };
}

/**
 * Backwards-compatible strict guard (checks registered + active + Pro publish eligibility).
 */
export async function canStoreUseTemplate(
  storeId: string,
  templateSlug: string,
): Promise<TemplateAccessResult> {
  return canStorePublishTemplate(storeId, templateSlug);
}

/**
 * Pure check determining whether a store subscription entitles it to Pro
 * templates. Only active, expiring-soon, or manually-overridden GROW/PRO
 * subscriptions qualify (expired, canceled, past-due, and FREE do not).
 */
export function hasActiveProTemplatePlan(store: {
  plan: StorePlanValue;
  planStatus?: string | null;
  planExpiresAt?: Date | string | null;
}): boolean {
  if (store.plan !== "GROW" && store.plan !== "PRO") {
    return false;
  }

  const status = computeSubscriptionStatus({
    plan: store.plan,
    planStatus: (store.planStatus as StorePlanStatusValue) || "ACTIVE",
    planExpiresAt: store.planExpiresAt ?? null,
  });

  return (
    status === "active" ||
    status === "expiring_soon" ||
    status === "manual_override"
  );
}

/**
 * Queries the database to verify whether `storeId` currently holds an active
 * GROW or PRO subscription for Pro-tier templates.
 */
export async function doesStoreHaveProTemplateAccess(
  storeId: string,
): Promise<boolean> {
  const store = await prisma.store.findUnique({
    where: { id: storeId },
    select: {
      plan: true,
      planStatus: true,
      planExpiresAt: true,
    },
  });

  if (!store) return false;
  return hasActiveProTemplatePlan({
    plan: store.plan as StorePlanValue,
    planStatus: store.planStatus,
    planExpiresAt: store.planExpiresAt,
  });
}
