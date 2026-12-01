// src/lib/template-access.ts
import { getCachedPlatformTemplates } from "@/src/lib/cache/queries";
import { prisma } from "@/src/lib/prisma";
import {
  computeSubscriptionStatus,
  type StorePlanStatusValue,
  type StorePlanValue,
} from "@/src/lib/admin/subscriptions-shared";
import {
  DEFAULT_TEMPLATE_ID,
  getTemplateManifest,
  isRegisteredTemplate,
} from "@/src/templates/manifests";
import type {
  GlobalBrandDefaults,
  TemplateManifest,
} from "@/src/templates/template.types";
import { mergeTemplateManifest } from "@/src/lib/templates/resolve-template";

export interface TemplateAccessResult {
  allowed: boolean;
  requiresUpgrade?: boolean;
  baseTemplateSlug?: string;
  reason?: string;
}

export interface ResolvedTemplateRuntime {
  baseTemplateSlug: string;
  manifest: TemplateManifest;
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

/**
 * Checks whether a store is permitted to open, save, switch to, or publish a
 * template (verifies active catalog status, registered base engine, and Pro
 * subscription gating).
 */
export async function canStoreUseTemplate(
  storeId: string,
  templateSlug: string,
): Promise<TemplateAccessResult> {
  const activeTemplates = await getCachedPlatformTemplates();
  const activeMatch = activeTemplates.find((t) => t.slug === templateSlug);

  let isPro = activeMatch?.isPro ?? false;
  let baseSlug = activeMatch?.baseTemplateSlug ?? null;

  if (!activeMatch) {
    const dbTemplate = await prisma.template.findUnique({
      where: { slug: templateSlug },
      select: {
        isActive: true,
        isPro: true,
        baseTemplateSlug: true,
      },
    });

    if (dbTemplate && !dbTemplate.isActive) {
      return {
        allowed: false,
        reason: "This template is currently inactive.",
      };
    }

    if (dbTemplate) {
      isPro = dbTemplate.isPro;
      baseSlug = dbTemplate.baseTemplateSlug || DEFAULT_TEMPLATE_ID;
    } else if (isRegisteredTemplate(templateSlug)) {
      baseSlug = templateSlug;
    }
  }

  if (!baseSlug || !isRegisteredTemplate(baseSlug)) {
    return {
      allowed: false,
      reason: "Template is not registered.",
    };
  }

  if (isPro) {
    const hasProPlan = await doesStoreHaveProTemplateAccess(storeId);
    if (!hasProPlan) {
      return {
        allowed: false,
        requiresUpgrade: true,
        baseTemplateSlug: baseSlug,
        reason: "This Pro template requires an active Grow or Pro plan.",
      };
    }
  }

  return {
    allowed: true,
    baseTemplateSlug: baseSlug,
  };
}

/**
 * Resolves any stored `templateId` (code-registered engine slug OR admin-created
 * preset slug) into its underlying registered `baseTemplateSlug` and merged
 * runtime `TemplateManifest`. Safe for storefronts even if a store's live theme
 * was later deactivated in Admin.
 */
export async function resolveTemplateRuntimeBySlug(
  templateSlug?: string | null,
): Promise<ResolvedTemplateRuntime> {
  if (!templateSlug) {
    return {
      baseTemplateSlug: DEFAULT_TEMPLATE_ID,
      manifest: getTemplateManifest(DEFAULT_TEMPLATE_ID),
    };
  }

  const activeTemplates = await getCachedPlatformTemplates();
  const cachedMatch = activeTemplates.find((t) => t.slug === templateSlug);
  if (cachedMatch) {
    return {
      baseTemplateSlug: cachedMatch.baseTemplateSlug,
      manifest: mergeTemplateManifest(cachedMatch),
    };
  }

  const dbTemplate = await prisma.template.findUnique({
    where: { slug: templateSlug },
    select: {
      id: true,
      slug: true,
      name: true,
      description: true,
      thumbnail: true,
      baseTemplateSlug: true,
      isPro: true,
      isNew: true,
      brandDefaults: true,
      defaultSections: true,
    },
  });

  if (
    dbTemplate &&
    isRegisteredTemplate(dbTemplate.baseTemplateSlug || DEFAULT_TEMPLATE_ID)
  ) {
    const baseSlug = dbTemplate.baseTemplateSlug || DEFAULT_TEMPLATE_ID;
    return {
      baseTemplateSlug: baseSlug,
      manifest: mergeTemplateManifest({
        id: dbTemplate.id,
        slug: dbTemplate.slug,
        name: dbTemplate.name,
        description: dbTemplate.description,
        thumbnail: dbTemplate.thumbnail,
        baseTemplateSlug: baseSlug,
        isPro: dbTemplate.isPro,
        isNew: dbTemplate.isNew,
        brandDefaults:
          (dbTemplate.brandDefaults as Partial<GlobalBrandDefaults> | null) ??
          null,
        defaultSections:
          (dbTemplate.defaultSections as Record<string, string[]> | null) ??
          null,
      }),
    };
  }

  if (isRegisteredTemplate(templateSlug)) {
    return {
      baseTemplateSlug: templateSlug,
      manifest: getTemplateManifest(templateSlug),
    };
  }

  return {
    baseTemplateSlug: DEFAULT_TEMPLATE_ID,
    manifest: getTemplateManifest(DEFAULT_TEMPLATE_ID),
  };
}
