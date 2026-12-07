"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/src/lib/admin/auth";
import {
  ADMIN_AUDIT_ACTIONS,
  ADMIN_AUDIT_TARGETS,
  logAdminAction,
} from "@/src/lib/admin/audit";
import {
  executeAdminForceSyncWholesaler,
  executeAdminUpdateResellerLinkStatus,
  executeAdminUpdateWholesalerSettings,
  executeSearchStoresForWholesalerPromotion,
  executeSetStoreWholesalerStatus,
  extractAdminAuthError,
  type AdminForceSyncWholesalerResult,
  type AdminPromotableStoreRow,
  type AdminUpdateResellerLinkStatusInput,
  type AdminUpdateResellerLinkStatusResult,
  type AdminUpdateWholesalerSettingsInput,
  type AdminUpdateWholesalerSettingsResult,
  type AdminWholesaleActionError,
  type AdminWholesaleActionErrorCode,
  type AdminWholesaleCacheInvalidators,
  type SetStoreWholesalerStatusInput,
  type SetStoreWholesalerStatusResult,
} from "@/src/lib/admin/wholesale.service";
import {
  invalidateAdminAnalytics,
  invalidateAdminWholesale,
  invalidateProduct,
  invalidateStoreShell,
  invalidateWholesaleStore,
} from "@/src/lib/cache/invalidate";
import { errorMessage } from "@/src/lib/error-message";

export type {
  AdminForceSyncWholesalerResult,
  AdminPromotableStoreRow,
  AdminUpdateResellerLinkStatusInput,
  AdminUpdateResellerLinkStatusResult,
  AdminUpdateWholesalerSettingsInput,
  AdminUpdateWholesalerSettingsResult,
  AdminWholesaleActionError,
  AdminWholesaleActionErrorCode,
  SetStoreWholesalerStatusInput,
  SetStoreWholesalerStatusResult,
};

export type SearchPromotableStoresResult =
  | { success: true; stores: AdminPromotableStoreRow[] }
  | AdminWholesaleActionError;

const AUDIT_ACTION_MAP: Record<string, string> = {
  WHOLESALER_APPROVED: ADMIN_AUDIT_ACTIONS.WHOLESALER_APPROVED,
  WHOLESALER_REVOKED: ADMIN_AUDIT_ACTIONS.WHOLESALER_REVOKED,
  WHOLESALER_SETTINGS_UPDATED: ADMIN_AUDIT_ACTIONS.WHOLESALER_SETTINGS_UPDATED,
  WHOLESALE_RESELLER_LINK_STATUS_UPDATED:
    ADMIN_AUDIT_ACTIONS.WHOLESALE_RESELLER_LINK_STATUS_UPDATED,
  WHOLESALER_CATALOG_FORCE_SYNCED:
    ADMIN_AUDIT_ACTIONS.WHOLESALER_CATALOG_FORCE_SYNCED,
};

const AUDIT_TARGET_MAP: Record<string, string> = {
  STORE: ADMIN_AUDIT_TARGETS.STORE,
  WHOLESALE_LINK: ADMIN_AUDIT_TARGETS.WHOLESALE_LINK,
};

function createAdminWholesaleCacheInvalidators(): AdminWholesaleCacheInvalidators {
  return {
    invalidateStore: (storeId, slug) => {
      invalidateStoreShell(storeId, slug, {
        affectsExplore: true,
        source: "action",
      });
    },
    invalidateProducts: (storeId) => {
      invalidateProduct(storeId, {
        affectsExplore: true,
        source: "action",
      });
    },
    invalidateWholesale: (storeId) => {
      invalidateWholesaleStore(storeId, { source: "action" });
    },
    invalidateAdmin: () => {
      invalidateAdminWholesale({ source: "action" });
      invalidateAdminAnalytics({ source: "action" });
    },
    revalidatePaths: (paths) => {
      for (const path of paths) {
        try {
          revalidatePath(path);
        } catch (err) {
          const msg = err instanceof Error ? err.message : "";
          if (
            msg.includes("staticGenerationAsyncStorage") ||
            msg.includes("workAsyncStorage") ||
            msg.includes("requestAsyncStorage") ||
            msg.includes("outside a request")
          ) {
            continue;
          }
          throw err;
        }
      }
    },
  };
}

async function writeWholesaleAuditLog(input: {
  actorId: string;
  action: string;
  targetType: string;
  targetId?: string | null;
  metadata?: Record<string, unknown> | null;
}): Promise<void> {
  await logAdminAction({
    actorId: input.actorId,
    action: AUDIT_ACTION_MAP[input.action] ?? input.action,
    targetType: AUDIT_TARGET_MAP[input.targetType] ?? input.targetType,
    targetId: input.targetId ?? null,
    metadata: input.metadata ?? {},
  });
}

function mapActionError(
  error: unknown,
  fallback: string,
): AdminWholesaleActionError {
  const authError = extractAdminAuthError(error);
  if (authError) {
    return {
      success: false,
      error: authError.message,
      code: authError.code,
      status: authError.status,
    };
  }
  return {
    success: false,
    error: errorMessage(error, fallback),
    code: "INTERNAL_ERROR",
    status: 500,
  };
}

/**
 * Grants or revokes admin-approved Wholesaler status for a registered store.
 * - Granting (`approved: true`): blocks suspended stores, records approval
 *   timestamp + actor, and optionally enables `isWholesaleSource` immediately.
 * - Revoking (`approved: false`): disables both flags, transitions all active
 *   outgoing `WholesaleResellerLink` rows to `PAUSED` without deleting history,
 *   and invalidates wholesaler + affected reseller + admin caches.
 */
export async function setStoreWholesalerStatusAction(
  input: SetStoreWholesalerStatusInput,
): Promise<SetStoreWholesalerStatusResult> {
  try {
    const actor = await requireAdmin();
    return await executeSetStoreWholesalerStatus(input, {
      requireAdmin: async () => actor,
      logAdminAction: writeWholesaleAuditLog,
      cache: createAdminWholesaleCacheInvalidators(),
    });
  } catch (error) {
    return mapActionError(error, "Could not update store wholesaler status.");
  }
}

/**
 * Lets an admin adjust or pause a wholesaler's live source toggle, set or clear
 * their private invite code, or update their wholesale terms note.
 */
export async function adminUpdateWholesalerSettingsAction(
  input: AdminUpdateWholesalerSettingsInput,
): Promise<AdminUpdateWholesalerSettingsResult> {
  try {
    const actor = await requireAdmin();
    return await executeAdminUpdateWholesalerSettings(input, {
      requireAdmin: async () => actor,
      logAdminAction: writeWholesaleAuditLog,
      cache: createAdminWholesaleCacheInvalidators(),
    });
  } catch (error) {
    return mapActionError(error, "Could not update wholesaler settings.");
  }
}

/**
 * Lets an admin transition any reseller link (`ACTIVE` / `PAUSED` / `REVOKED`)
 * under a wholesaler, invalidating caches for both stores and logging the
 * moderation action.
 */
export async function adminUpdateResellerLinkStatusAction(
  input: AdminUpdateResellerLinkStatusInput,
): Promise<AdminUpdateResellerLinkStatusResult> {
  try {
    const actor = await requireAdmin();
    return await executeAdminUpdateResellerLinkStatus(input, {
      requireAdmin: async () => actor,
      logAdminAction: writeWholesaleAuditLog,
      cache: createAdminWholesaleCacheInvalidators(),
    });
  } catch (error) {
    return mapActionError(error, "Could not update reseller link status.");
  }
}

/**
 * Triggers a safe, bounded stock & price sync across all active eligible
 * resellers connected to a wholesaler via `syncAllSourceProductsForWholesaler`.
 */
export async function adminForceSyncWholesalerAction(
  wholesalerStoreId: string,
): Promise<AdminForceSyncWholesalerResult> {
  try {
    const actor = await requireAdmin();
    return await executeAdminForceSyncWholesaler(wholesalerStoreId, {
      requireAdmin: async () => actor,
      logAdminAction: writeWholesaleAuditLog,
      cache: createAdminWholesaleCacheInvalidators(),
    });
  } catch (error) {
    return mapActionError(error, "Could not force sync wholesaler catalog.");
  }
}

/**
 * Searches non-wholesaler registered stores by name, slug, or owner so an
 * admin can locate and promote any eligible store to Wholesaler.
 */
export async function searchPromotableStoresAction(
  query: string,
): Promise<SearchPromotableStoresResult> {
  try {
    const actor = await requireAdmin();
    const stores = await executeSearchStoresForWholesalerPromotion(
      query,
      { requireAdmin: async () => actor },
      { limit: 15, includeEmptyQuery: true },
    );
    return { success: true, stores };
  } catch (error) {
    return mapActionError(error, "Could not search stores for wholesaler promotion.");
  }
}
