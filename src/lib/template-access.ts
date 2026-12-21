// src/lib/template-access.ts
import type { Prisma } from "@prisma/client";
import { getCachedPlatformTemplates } from "@/src/lib/cache/queries";
import { prisma } from "@/src/lib/prisma";
import type { StorePlanValue } from "@/src/lib/admin/subscriptions-shared";
import {
  getTemplateManifest,
  isRegisteredTemplate,
} from "@/src/templates/manifests";
import {
  checkDraftThemeCreationAllowed,
  evaluateStoreDraftQuota,
  hasActiveProTemplatePlan,
  type DraftThemeAccessDenialCode,
  type DraftThemeCreationCheckResult,
  type StoreDraftQuota,
} from "@/src/lib/template-access-shared";

export {
  DRAFT_THEME_LIMITS_BY_PLAN,
  checkDraftThemeCreationAllowed,
  evaluateStoreDraftQuota,
  formatDraftThemeUsageLabel,
  getDraftThemeLimitForPlan,
  hasActiveProTemplatePlan,
  resolveEffectiveStorePlan,
  type DraftThemeAccessDenialCode,
  type DraftThemeCreationCheckResult,
  type StoreDraftQuota,
  type StoreSubscriptionSnapshot,
} from "@/src/lib/template-access-shared";

export type TemplateAccessDenialCode =
  | "TEMPLATE_NOT_REGISTERED"
  | "TEMPLATE_INACTIVE"
  | "PRO_PLAN_REQUIRED"
  | DraftThemeAccessDenialCode;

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
 * Verifies template catalog availability (registered & active) for editing,
 * previewing, or installing a theme. Draft-slot limits are enforced separately
 * via `canStoreCreateDraftTheme` only on workflows that create new drafts.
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

export interface DraftThemeStoreLookupClient {
  store: {
    findUnique(args: {
      where: { id: string };
      select: { plan: true; planStatus: true; planExpiresAt: true };
    }): Promise<{
      plan: StorePlanValue;
      planStatus: string | null;
      planExpiresAt: Date | null;
    } | null>;
  };
  storeTheme: {
    count(args: { where: { storeId: string; status: "DRAFT" } }): Promise<number>;
  };
}

/**
 * Reads the store's active subscription snapshot and current `DRAFT` theme
 * count, returning the resolved draft theme quota. Fails closed to FREE (0
 * drafts) if the store record does not exist.
 */
export async function getStoreDraftThemeQuota(
  storeId: string,
  client: DraftThemeStoreLookupClient = prisma,
): Promise<StoreDraftQuota> {
  const [store, draftCount] = await Promise.all([
    client.store.findUnique({
      where: { id: storeId },
      select: {
        plan: true,
        planStatus: true,
        planExpiresAt: true,
      },
    }),
    client.storeTheme.count({
      where: { storeId, status: "DRAFT" },
    }),
  ]);

  if (!store) {
    return evaluateStoreDraftQuota(
      { plan: "FREE", planStatus: "ACTIVE", planExpiresAt: null },
      draftCount,
    );
  }

  return evaluateStoreDraftQuota(
    {
      plan: store.plan as StorePlanValue,
      planStatus: store.planStatus,
      planExpiresAt: store.planExpiresAt,
    },
    draftCount,
  );
}

/**
 * Verifies whether `storeId` may create another `DRAFT` StoreTheme under its
 * active subscription (`FREE: 0`, `GROW: 2`, `PRO: 6`).
 */
export async function canStoreCreateDraftTheme(
  storeId: string,
  client: DraftThemeStoreLookupClient = prisma,
): Promise<DraftThemeCreationCheckResult> {
  const [store, draftCount] = await Promise.all([
    client.store.findUnique({
      where: { id: storeId },
      select: {
        plan: true,
        planStatus: true,
        planExpiresAt: true,
      },
    }),
    client.storeTheme.count({
      where: { storeId, status: "DRAFT" },
    }),
  ]);

  if (!store) {
    return checkDraftThemeCreationAllowed(
      { plan: "FREE", planStatus: "ACTIVE", planExpiresAt: null },
      draftCount,
    );
  }

  return checkDraftThemeCreationAllowed(
    {
      plan: store.plan as StorePlanValue,
      planStatus: store.planStatus,
      planExpiresAt: store.planExpiresAt,
    },
    draftCount,
  );
}

/**
 * Acquires a per-store transaction-scoped PostgreSQL advisory lock so
 * concurrent draft-creating requests cannot race past draft limits.
 */
export async function lockStoreDraftThemesInTx(
  tx: Pick<Prisma.TransactionClient, "$executeRaw">,
  storeId: string,
): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('store_theme_drafts'), hashtext(${storeId}))`;
}

export interface DraftThemeCreationTxClient extends DraftThemeStoreLookupClient {
  acquireDraftLock(storeId: string): Promise<void>;
}

export interface DraftThemeCreationDbRunner<Tx extends DraftThemeCreationTxClient> {
  runInTransaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T>;
}

export type RunDraftThemeCreationResult<T> =
  | { ok: true; value: T; quota: StoreDraftQuota }
  | { ok: false; denial: DraftThemeCreationCheckResult };

/**
 * Serializes draft creation per store via `acquireDraftLock`, re-evaluates
 * subscription & draft count inside the locked transaction, and invokes
 * `createDraft` only when allowed.
 */
export async function runDraftThemeCreationInTx<
  Tx extends DraftThemeCreationTxClient,
  T,
>(
  db: DraftThemeCreationDbRunner<Tx>,
  storeId: string,
  createDraft: (tx: Tx, quota: StoreDraftQuota) => Promise<T>,
): Promise<RunDraftThemeCreationResult<T>> {
  return db.runInTransaction(async (tx) => {
    await tx.acquireDraftLock(storeId);
    const check = await canStoreCreateDraftTheme(storeId, tx);
    if (!check.allowed) {
      return { ok: false as const, denial: check };
    }
    const value = await createDraft(tx, check.quota);
    return { ok: true as const, value, quota: check.quota };
  });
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
