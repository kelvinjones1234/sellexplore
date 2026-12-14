"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { prisma } from "@/src/lib/prisma";
import { requireAuthStore } from "@/src/lib/auth/session";
import { checkRateLimit, getClientIp } from "@/src/lib/auth/rate-limit";
import {
  invalidateProduct,
  invalidateStoreShell,
} from "@/src/lib/cache/invalidate";
import { errorMessage } from "@/src/lib/error-message";
import {
  assertStoreNotSuspended,
  StoreSuspendedError,
} from "@/src/lib/store-suspension";
import { getPlanConfig, getPlatformSettings } from "@/src/lib/platform-settings";
import {
  evaluateWholesalerAccess,
  getWholesaleResellerAccess,
  type WholesaleResellerAccess,
  type WholesaleWholesalerAccess,
} from "@/src/lib/wholesale/access";
import {
  cloneWholesaleCatalog,
  type CloneWholesaleCatalogInput,
  type CloneWholesaleCatalogResult,
} from "@/src/lib/wholesale/clone.service";
import {
  type NumericPriceInput,
  type WholesaleMarkupType,
  type WholesaleRoundTo,
} from "@/src/lib/wholesale/pricing";
import {
  bulkUpdateWholesaleStockForStore,
  updateProductWholesaleConfigForStore,
  updateResellerLinkStatusForStore,
  updateWholesalerSettingsForStore,
  type BulkWholesaleStockUpdateItem,
  type UpdateProductWholesaleConfigInput,
  type UpdateWholesalerSettingsInput,
} from "@/src/lib/wholesale/wholesaler.service";
import {
  recalculateResellerLinkPrices,
  syncResellerLinkCatalog,
  type RecalculateLinkPricesResult,
  type SyncResellerLinkResult,
} from "@/src/lib/wholesale/sync.service";
import {
  scheduleWholesaleProductSync,
  scheduleWholesaleProductsSync,
  scheduleWholesalerCatalogSync,
} from "@/src/lib/wholesale/sync-scheduler";
import {
  validateCloneEligibility,
  type WholesaleLinkStatusValue,
} from "@/src/lib/wholesale/validation";
import {
  fetchEligibleWholesalePreviewProducts,
  type WholesalePreviewProduct,
} from "@/src/lib/wholesale/public-catalog";
import type { StorePlanValue } from "@/src/lib/admin/subscriptions-shared";

export type {
  BulkWholesaleStockUpdateItem,
  UpdateProductWholesaleConfigInput,
  UpdateWholesalerSettingsInput,
};

export async function getWholesaleAccessAction(): Promise<
  | {
      success: true;
      storeId: string;
      isApprovedWholesaler: boolean;
      resellerAccess: WholesaleResellerAccess;
      wholesalerAccess: WholesaleWholesalerAccess;
    }
  | { success: false; error: string; code: string; status?: number }
> {
  try {
    const auth = await requireAuthStore();
    if (!auth.success) {
      return { success: false, error: auth.error, code: auth.code };
    }

    const [store, resellerAccess] = await Promise.all([
      prisma.store.findUnique({
        where: { id: auth.store.id },
        select: {
          plan: true,
          planStatus: true,
          planExpiresAt: true,
          isApprovedWholesaler: true,
        },
      }),
      getWholesaleResellerAccess(auth.store.id),
    ]);

    const wholesalerAccess = evaluateWholesalerAccess({
      plan: (store?.plan ?? "FREE") as StorePlanValue,
      planStatus: store?.planStatus,
      planExpiresAt: store?.planExpiresAt,
      isApprovedWholesaler: store?.isApprovedWholesaler === true,
    });

    return {
      success: true,
      storeId: auth.store.id,
      isApprovedWholesaler: wholesalerAccess.isApprovedWholesaler,
      resellerAccess,
      wholesalerAccess,
    };
  } catch (error) {
    console.error("getWholesaleAccessAction", error);
    return {
      success: false,
      error: errorMessage(error, "Failed to load wholesale plan access."),
      code: "INTERNAL_ERROR",
    };
  }
}

export async function updateWholesalerSettingsAction(
  input: UpdateWholesalerSettingsInput,
): Promise<
  | {
      success: true;
      isWholesaleSource: boolean;
      wholesaleCode: string | null;
      wholesaleNote: string | null;
    }
  | { success: false; error: string; code: string; status?: number }
> {
  try {
    const auth = await requireAuthStore();
    if (!auth.success) {
      return { success: false, error: auth.error, code: auth.code };
    }
    await assertStoreNotSuspended(auth.store.id);

    const rl = checkRateLimit("wholesale:settings", auth.store.id, 20, 60_000);
    if (!rl.allowed) {
      return {
        success: false,
        error: "Too many updates. Please wait a moment and try again.",
        code: "RATE_LIMITED",
        status: 429,
      };
    }

    const result = await updateWholesalerSettingsForStore(auth.store.id, input);
    if (!result.success) {
      return result;
    }

    invalidateStoreShell(result.storeId, result.slug, { source: "action" });
    revalidatePath("/dashboard/wholesale");
    revalidatePath(`/wholesale/${result.slug}`);
    revalidatePath(`/clone/${result.slug}`);

    if (result.wholesaleSourceChanged) {
      scheduleWholesalerCatalogSync(result.storeId);
    }

    return {
      success: true,
      isWholesaleSource: result.isWholesaleSource,
      wholesaleCode: result.wholesaleCode,
      wholesaleNote: result.wholesaleNote,
    };
  } catch (error) {
    if (error instanceof StoreSuspendedError) {
      return {
        success: false,
        error: error.message,
        code: "STORE_SUSPENDED",
        status: 403,
      };
    }
    console.error("updateWholesalerSettingsAction", error);
    return {
      success: false,
      error: errorMessage(error, "Failed to update wholesale settings."),
      code: "INTERNAL_ERROR",
      status: 500,
    };
  }
}

export async function updateProductWholesaleConfigAction(
  input: UpdateProductWholesaleConfigInput,
): Promise<
  | {
      success: true;
      productId: string;
      allowResellerClone: boolean;
      wholesalePrice: string | null;
      quantity: number;
      availability: boolean;
    }
  | { success: false; error: string; code: string; status?: number }
> {
  try {
    const auth = await requireAuthStore();
    if (!auth.success) {
      return { success: false, error: auth.error, code: auth.code };
    }
    await assertStoreNotSuspended(auth.store.id);

    const result = await updateProductWholesaleConfigForStore(
      auth.store.id,
      input,
    );
    if (!result.success) {
      return result;
    }

    invalidateProduct(auth.store.id, {
      productSlug: result.slug,
      affectsExplore: true,
      source: "action",
    });
    revalidatePath("/dashboard/wholesale");
    revalidatePath("/dashboard/product");

    if (result.isSourceProduct) {
      scheduleWholesaleProductSync(result.productId, {
        includePriceSync: result.priceChanged,
        invalidationSource: "route",
      });
    }

    return {
      success: true,
      productId: result.productId,
      allowResellerClone: result.allowResellerClone,
      wholesalePrice: result.wholesalePrice,
      quantity: result.quantity,
      availability: result.availability,
    };
  } catch (error) {
    if (error instanceof StoreSuspendedError) {
      return {
        success: false,
        error: error.message,
        code: "STORE_SUSPENDED",
        status: 403,
      };
    }
    console.error("updateProductWholesaleConfigAction", error);
    return {
      success: false,
      error: errorMessage(error, "Failed to update wholesale product settings."),
      code: "INTERNAL_ERROR",
      status: 500,
    };
  }
}

export async function bulkUpdateWholesaleStockAction(input: {
  updates: BulkWholesaleStockUpdateItem[];
}): Promise<
  | { success: true; updatedCount: number; updatedProductIds: string[] }
  | { success: false; error: string; code: string; status?: number }
> {
  try {
    const auth = await requireAuthStore();
    if (!auth.success) {
      return { success: false, error: auth.error, code: auth.code };
    }
    await assertStoreNotSuspended(auth.store.id);

    const rl = checkRateLimit(
      "wholesale:bulk-stock",
      auth.store.id,
      20,
      60_000,
    );
    if (!rl.allowed) {
      return {
        success: false,
        error: "Too many bulk updates. Please wait a moment and try again.",
        code: "RATE_LIMITED",
        status: 429,
      };
    }

    const result = await bulkUpdateWholesaleStockForStore(auth.store.id, input);
    if (!result.success) {
      return result;
    }

    if (result.updatedCount > 0) {
      invalidateProduct(auth.store.id, {
        productSlugs: result.updatedSlugs,
        affectsExplore: true,
        source: "action",
      });
      revalidatePath("/dashboard/wholesale");
      revalidatePath("/dashboard/product");

      if (result.sourceIds.length > 0) {
        scheduleWholesaleProductsSync(result.sourceIds, {
          includePriceSync: result.anyPriceUpdated,
          invalidationSource: "route",
        });
      }
    }

    return {
      success: true,
      updatedCount: result.updatedCount,
      updatedProductIds: result.updatedProductIds,
    };
  } catch (error) {
    if (error instanceof StoreSuspendedError) {
      return {
        success: false,
        error: error.message,
        code: "STORE_SUSPENDED",
        status: 403,
      };
    }
    console.error("bulkUpdateWholesaleStockAction", error);
    return {
      success: false,
      error: errorMessage(error, "Failed to update wholesale stock."),
      code: "INTERNAL_ERROR",
      status: 500,
    };
  }
}

export async function updateResellerLinkStatusAction(input: {
  linkId: string;
  status: WholesaleLinkStatusValue;
}): Promise<
  | { success: true; linkId: string; status: WholesaleLinkStatusValue }
  | { success: false; error: string; code: string; status?: number }
> {
  try {
    const auth = await requireAuthStore();
    if (!auth.success) {
      return { success: false, error: auth.error, code: auth.code };
    }
    await assertStoreNotSuspended(auth.store.id);

    const result = await updateResellerLinkStatusForStore(auth.store.id, input);
    if (!result.success) {
      return result;
    }

    revalidatePath("/dashboard/wholesale");
    return result;
  } catch (error) {
    if (error instanceof StoreSuspendedError) {
      return {
        success: false,
        error: error.message,
        code: "STORE_SUSPENDED",
        status: 403,
      };
    }
    console.error("updateResellerLinkStatusAction", error);
    return {
      success: false,
      error: errorMessage(error, "Failed to update reseller link status."),
      code: "INTERNAL_ERROR",
      status: 500,
    };
  }
}

export async function verifyWholesaleInviteCodeAction(input: {
  wholesalerStoreSlug: string;
  wholesaleCode: string;
}): Promise<
  | { success: true; valid: true; wholesalerStoreId: string }
  | { success: false; valid: false; error: string; code: string }
> {
  try {
    const slug = input.wholesalerStoreSlug?.trim().toLowerCase();
    if (!slug) {
      return {
        success: false,
        valid: false,
        error: "Wholesaler store slug is required.",
        code: "INVALID_INPUT",
      };
    }

    const auth = await requireAuthStore();
    const rateKey = auth.success
      ? `store:${auth.store.id}:${slug}`
      : `ip:${getClientIp(await headers())}:${slug}`;

    const rl = checkRateLimit("wholesale:verify-code", rateKey, 15, 60_000);
    if (!rl.allowed) {
      return {
        success: false,
        valid: false,
        error: "Too many code attempts. Please wait a moment and try again.",
        code: "RATE_LIMITED",
      };
    }

    const wholesaler = await prisma.store.findUnique({
      where: { slug },
      select: {
        id: true,
        isApprovedWholesaler: true,
        isWholesaleSource: true,
        suspendedAt: true,
        maintenanceMode: true,
        wholesaleCode: true,
      },
    });

    if (!wholesaler) {
      return {
        success: false,
        valid: false,
        error: "Wholesaler store not found.",
        code: "WHOLESALER_NOT_FOUND",
      };
    }

    const existingLink = auth.success
      ? await prisma.wholesaleResellerLink.findUnique({
          where: {
            wholesalerStoreId_resellerStoreId: {
              wholesalerStoreId: wholesaler.id,
              resellerStoreId: auth.store.id,
            },
          },
          select: { status: true },
        })
      : null;

    const eligibility = validateCloneEligibility({
      wholesalerStore: wholesaler,
      resellerStoreId: auth.success ? auth.store.id : null,
      providedWholesaleCode: input.wholesaleCode,
      existingLinkStatus: existingLink?.status ?? null,
    });

    if (!eligibility.eligible) {
      return {
        success: false,
        valid: false,
        error: eligibility.reason,
        code: eligibility.code,
      };
    }

    return {
      success: true,
      valid: true,
      wholesalerStoreId: wholesaler.id,
    };
  } catch (error) {
    console.error("verifyWholesaleInviteCodeAction", error);
    return {
      success: false,
      valid: false,
      error: errorMessage(error, "Failed to verify wholesale invite code."),
      code: "INTERNAL_ERROR",
    };
  }
}

export async function unlockWholesaleCatalogAction(input: {
  wholesalerStoreSlug: string;
  wholesaleCode: string;
}): Promise<
  | {
      success: true;
      valid: true;
      wholesalerStoreId: string;
      products: WholesalePreviewProduct[];
    }
  | { success: false; valid: false; error: string; code: string }
> {
  const verified = await verifyWholesaleInviteCodeAction(input);
  if (!verified.success) {
    return verified;
  }

  try {
    const auth = await requireAuthStore();
    const products = await fetchEligibleWholesalePreviewProducts(
      verified.wholesalerStoreId,
      auth.success ? auth.store.id : null,
    );

    return {
      success: true,
      valid: true,
      wholesalerStoreId: verified.wholesalerStoreId,
      products,
    };
  } catch (error) {
    console.error("unlockWholesaleCatalogAction", error);
    return {
      success: false,
      valid: false,
      error: errorMessage(error, "Failed to load wholesale catalog."),
      code: "INTERNAL_ERROR",
    };
  }
}

export async function cloneWholesaleCatalogAction(
  input: CloneWholesaleCatalogInput,
): Promise<CloneWholesaleCatalogResult> {
  const platformSettings = await getPlatformSettings();
  if (!platformSettings.enableWholesaleCloning) {
    return {
      success: false,
      code: "WHOLESALE_CLONING_DISABLED",
      error: "Wholesale catalog cloning is currently disabled by platform administrators.",
    };
  }

  if (
    input.markupType === "PERCENT" &&
    Number(input.markupValue) > platformSettings.maxWholesaleMarkupPct
  ) {
    return {
      success: false,
      code: "INVALID_MARKUP_VALUE",
      error: `Markup percentage cannot exceed the platform cap of ${platformSettings.maxWholesaleMarkupPct}%.`,
    };
  }

  const auth = await requireAuthStore();
  if (auth.success) {
    const [store, currentClonedCount] = await Promise.all([
      prisma.store.findUnique({
        where: { id: auth.store.id },
        select: { plan: true },
      }),
      prisma.product.count({
        where: { storeId: auth.store.id, sourceProductId: { not: null } },
      }),
    ]);
    const planConfig = await getPlanConfig(store?.plan ?? "FREE");
    if (
      planConfig.maxWholesaleClones !== null &&
      currentClonedCount >= planConfig.maxWholesaleClones
    ) {
      return {
        success: false,
        code: "FREE_CLONE_LIMIT_REACHED",
        error: `Your ${planConfig.displayName} plan allows up to ${planConfig.maxWholesaleClones} cloned wholesale products.`,
        requiresUpgrade: true,
        upgradeUrl: "/dashboard/subscription",
      };
    }
  }

  const result = await cloneWholesaleCatalog({
    ...input,
    invalidationSource: "action",
  });
  if (result.success) {
    revalidatePath("/dashboard/wholesale");
    revalidatePath("/dashboard/product");
  }
  return result;
}

export async function syncResellerLinkNowAction(input: {
  linkId: string;
}): Promise<SyncResellerLinkResult> {
  try {
    const auth = await requireAuthStore();
    if (!auth.success) {
      return { success: false, error: auth.error, code: auth.code };
    }
    await assertStoreNotSuspended(auth.store.id);

    const linkId = input.linkId?.trim();
    if (!linkId) {
      return {
        success: false,
        error: "Link id is required.",
        code: "INVALID_INPUT",
      };
    }

    const rl = checkRateLimit(
      "wholesale:sync-now",
      `${auth.store.id}:${linkId}`,
      5,
      300_000,
    );
    if (!rl.allowed) {
      return {
        success: false,
        error: `Please wait ${rl.retryAfterSeconds}s before syncing this catalog again.`,
        code: "RATE_LIMITED",
      };
    }

    const result = await syncResellerLinkCatalog(auth.store.id, linkId, {
      invalidationSource: "action",
    });

    if (result.success) {
      revalidatePath("/dashboard/wholesale");
      revalidatePath("/dashboard/product");
    }

    return result;
  } catch (error) {
    if (error instanceof StoreSuspendedError) {
      return { success: false, error: error.message, code: "STORE_SUSPENDED" };
    }
    console.error("syncResellerLinkNowAction", error);
    return {
      success: false,
      error: errorMessage(error, "Failed to sync wholesale catalog."),
      code: "INTERNAL_ERROR",
    };
  }
}

export async function recalculateResellerLinkPricesAction(input: {
  linkId: string;
  markupType: WholesaleMarkupType;
  markupValue: NumericPriceInput;
  roundTo?: WholesaleRoundTo;
  autoSyncStock?: boolean;
  autoSyncPrice?: boolean;
  overridePerProductOverrides?: boolean;
}): Promise<RecalculateLinkPricesResult> {
  try {
    const auth = await requireAuthStore();
    if (!auth.success) {
      return { success: false, error: auth.error, code: auth.code };
    }
    await assertStoreNotSuspended(auth.store.id);

    const linkId = input.linkId?.trim();
    if (!linkId) {
      return {
        success: false,
        error: "Link id is required.",
        code: "INVALID_INPUT",
      };
    }

    const rl = checkRateLimit(
      "wholesale:recalculate-prices",
      `${auth.store.id}:${linkId}`,
      10,
      60_000,
    );
    if (!rl.allowed) {
      return {
        success: false,
        error: "Too many markup updates. Please wait a moment and try again.",
        code: "RATE_LIMITED",
      };
    }

    const result = await recalculateResellerLinkPrices(
      auth.store.id,
      linkId,
      {
        markupType: input.markupType,
        markupValue: input.markupValue,
        roundTo: input.roundTo,
        autoSyncStock: input.autoSyncStock,
        autoSyncPrice: input.autoSyncPrice,
        overridePerProductOverrides: input.overridePerProductOverrides,
      },
      { invalidationSource: "action" },
    );

    if (result.success) {
      revalidatePath("/dashboard/wholesale");
      revalidatePath("/dashboard/product");
    }

    return result;
  } catch (error) {
    if (error instanceof StoreSuspendedError) {
      return { success: false, error: error.message, code: "STORE_SUSPENDED" };
    }
    console.error("recalculateResellerLinkPricesAction", error);
    return {
      success: false,
      error: errorMessage(error, "Failed to recalculate reseller prices."),
      code: "INTERNAL_ERROR",
    };
  }
}

export async function disconnectWholesaleLinkAction(input: {
  linkId: string;
}): Promise<
  | {
      success: true;
      linkId: string;
      disconnectedProductsCount: number;
      linkDeleted: boolean;
    }
  | { success: false; error: string; code: string }
> {
  try {
    const auth = await requireAuthStore();
    if (!auth.success) {
      return { success: false, error: auth.error, code: auth.code };
    }
    await assertStoreNotSuspended(auth.store.id);

    const linkId = input.linkId?.trim();
    if (!linkId) {
      return {
        success: false,
        error: "Link id is required.",
        code: "INVALID_INPUT",
      };
    }

    const link = await prisma.wholesaleResellerLink.findFirst({
      where: { id: linkId, resellerStoreId: auth.store.id },
      select: {
        id: true,
        wholesalerStoreId: true,
        status: true,
      },
    });
    if (!link) {
      return {
        success: false,
        error: "Wholesale connection not found.",
        code: "LINK_NOT_FOUND",
      };
    }

    // Preserve cloned products (order history & sourceStoreId for fulfillment),
    // disable live sync flags, and only delete ACTIVE links so PAUSED/REVOKED
    // enforcement by the wholesaler cannot be bypassed by disconnecting.
    const outcome = await prisma.$transaction(async (tx) => {
      const affected = await tx.product.findMany({
        where: {
          storeId: auth.store.id,
          sourceStoreId: link.wholesalerStoreId,
        },
        select: { slug: true },
      });

      const updated = await tx.product.updateMany({
        where: {
          storeId: auth.store.id,
          sourceStoreId: link.wholesalerStoreId,
        },
        data: {
          syncStock: false,
          syncPrice: false,
        },
      });

      let linkDeleted = false;
      if (link.status === "ACTIVE") {
        await tx.wholesaleResellerLink.delete({
          where: { id: link.id },
        });
        linkDeleted = true;
      } else {
        await tx.wholesaleResellerLink.updateMany({
          where: { id: link.id, resellerStoreId: auth.store.id },
          data: {
            autoSyncStock: false,
            autoSyncPrice: false,
          },
        });
      }

      return {
        disconnectedProductsCount: updated.count,
        slugs: affected.map((p) => p.slug),
        linkDeleted,
      };
    });

    invalidateProduct(auth.store.id, {
      productSlugs: outcome.slugs,
      source: "action",
    });
    revalidatePath("/dashboard/wholesale");
    revalidatePath("/dashboard/product");

    return {
      success: true,
      linkId: link.id,
      disconnectedProductsCount: outcome.disconnectedProductsCount,
      linkDeleted: outcome.linkDeleted,
    };
  } catch (error) {
    if (error instanceof StoreSuspendedError) {
      return { success: false, error: error.message, code: "STORE_SUSPENDED" };
    }
    console.error("disconnectWholesaleLinkAction", error);
    return {
      success: false,
      error: errorMessage(error, "Failed to disconnect wholesale supplier."),
      code: "INTERNAL_ERROR",
    };
  }
}
