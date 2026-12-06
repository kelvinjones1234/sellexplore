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
  MAX_WHOLESALE_PRICE,
  minorUnitsToNumber,
  parseNonNegativeMinorUnits,
  type NumericPriceInput,
  type WholesaleMarkupType,
  type WholesaleRoundTo,
} from "@/src/lib/wholesale/pricing";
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

const WHOLESALE_CODE_RE = /^[A-Za-z0-9_-]{3,32}$/;
const MAX_WHOLESALE_NOTE_LEN = 500;
const MAX_BULK_STOCK_UPDATES = 50;

export async function getWholesaleAccessAction(): Promise<
  | {
      success: true;
      storeId: string;
      resellerAccess: WholesaleResellerAccess;
      wholesalerAccess: WholesaleWholesalerAccess;
    }
  | { success: false; error: string; code: string }
> {
  try {
    const auth = await requireAuthStore();
    if (!auth.success) {
      return { success: false, error: auth.error, code: auth.code };
    }

    const [store, resellerAccess] = await Promise.all([
      prisma.store.findUnique({
        where: { id: auth.store.id },
        select: { plan: true, planStatus: true, planExpiresAt: true },
      }),
      getWholesaleResellerAccess(auth.store.id),
    ]);

    const wholesalerAccess = evaluateWholesalerAccess({
      plan: (store?.plan ?? "FREE") as StorePlanValue,
      planStatus: store?.planStatus,
      planExpiresAt: store?.planExpiresAt,
    });

    return {
      success: true,
      storeId: auth.store.id,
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

export interface UpdateWholesalerSettingsInput {
  isWholesaleSource?: boolean;
  wholesaleCode?: string | null;
  wholesaleNote?: string | null;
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
  | { success: false; error: string; code: string }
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
      };
    }

    const current = await prisma.store.findUnique({
      where: { id: auth.store.id },
      select: {
        id: true,
        slug: true,
        isWholesaleSource: true,
        wholesaleCode: true,
        wholesaleNote: true,
      },
    });
    if (!current) {
      return {
        success: false,
        error: "Store not found.",
        code: "NO_STORE",
      };
    }

    let nextWholesaleCode = current.wholesaleCode;
    if (input.wholesaleCode !== undefined) {
      const trimmed = (input.wholesaleCode ?? "").trim();
      if (!trimmed) {
        nextWholesaleCode = null;
      } else if (!WHOLESALE_CODE_RE.test(trimmed)) {
        return {
          success: false,
          error:
            "Invite code must be 3–32 characters using letters, numbers, hyphens, or underscores.",
          code: "INVALID_WHOLESALE_CODE",
        };
      } else {
        nextWholesaleCode = trimmed;
      }
    }

    let nextWholesaleNote = current.wholesaleNote;
    if (input.wholesaleNote !== undefined) {
      const trimmed = (input.wholesaleNote ?? "").trim();
      if (!trimmed) {
        nextWholesaleNote = null;
      } else if (trimmed.length > MAX_WHOLESALE_NOTE_LEN) {
        return {
          success: false,
          error: `Wholesale note must be ${MAX_WHOLESALE_NOTE_LEN} characters or fewer.`,
          code: "INVALID_WHOLESALE_NOTE",
        };
      } else {
        nextWholesaleNote = trimmed;
      }
    }

    const nextIsWholesaleSource =
      typeof input.isWholesaleSource === "boolean"
        ? input.isWholesaleSource
        : current.isWholesaleSource;

    const updated = await prisma.store.update({
      where: { id: current.id },
      data: {
        isWholesaleSource: nextIsWholesaleSource,
        wholesaleCode: nextWholesaleCode,
        wholesaleNote: nextWholesaleNote,
      },
      select: {
        isWholesaleSource: true,
        wholesaleCode: true,
        wholesaleNote: true,
      },
    });

    invalidateStoreShell(current.id, current.slug, { source: "action" });
    revalidatePath("/dashboard/wholesale");
    revalidatePath(`/wholesale/${current.slug}`);
    revalidatePath(`/clone/${current.slug}`);

    if (nextIsWholesaleSource !== current.isWholesaleSource) {
      scheduleWholesalerCatalogSync(current.id);
    }

    return {
      success: true,
      isWholesaleSource: updated.isWholesaleSource,
      wholesaleCode: updated.wholesaleCode,
      wholesaleNote: updated.wholesaleNote,
    };
  } catch (error) {
    if (error instanceof StoreSuspendedError) {
      return { success: false, error: error.message, code: "STORE_SUSPENDED" };
    }
    console.error("updateWholesalerSettingsAction", error);
    return {
      success: false,
      error: errorMessage(error, "Failed to update wholesale settings."),
      code: "INTERNAL_ERROR",
    };
  }
}

export interface UpdateProductWholesaleConfigInput {
  productId: string;
  allowResellerClone?: boolean;
  wholesalePrice?: NumericPriceInput | null;
  quantity?: number;
  availability?: boolean;
}

function parseOptionalWholesalePrice(
  raw: NumericPriceInput | null | undefined,
): { ok: true; value: number | null } | { ok: false; error: string } {
  if (raw === null) return { ok: true, value: null };
  if (raw === undefined) return { ok: true, value: null };
  if (typeof raw === "string" && raw.trim().length === 0) {
    return { ok: true, value: null };
  }
  const minor = parseNonNegativeMinorUnits(raw);
  if (minor === null) {
    return { ok: false, error: "Wholesale price must be a non-negative number." };
  }
  const num = minorUnitsToNumber(minor);
  if (num > MAX_WHOLESALE_PRICE) {
    return {
      ok: false,
      error: `Wholesale price cannot exceed ${MAX_WHOLESALE_PRICE}.`,
    };
  }
  return { ok: true, value: num };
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
  | { success: false; error: string; code: string }
> {
  try {
    const auth = await requireAuthStore();
    if (!auth.success) {
      return { success: false, error: auth.error, code: auth.code };
    }
    await assertStoreNotSuspended(auth.store.id);

    const productId = input.productId?.trim();
    if (!productId) {
      return {
        success: false,
        error: "Product id is required.",
        code: "INVALID_INPUT",
      };
    }

    const existing = await prisma.product.findFirst({
      where: { id: productId, storeId: auth.store.id },
      select: {
        id: true,
        slug: true,
        sourceProductId: true,
        allowResellerClone: true,
        wholesalePrice: true,
        quantity: true,
        availability: true,
        adminUnlistedAt: true,
      },
    });
    if (!existing) {
      return {
        success: false,
        error: "Product not found.",
        code: "NOT_FOUND",
      };
    }

    if (existing.sourceProductId !== null && input.allowResellerClone === true) {
      return {
        success: false,
        error: "Imported products cannot be shared for wholesale by another store.",
        code: "DAISY_CHAIN_NOT_ALLOWED",
      };
    }

    const data: Record<string, unknown> = {};
    if (typeof input.allowResellerClone === "boolean") {
      data.allowResellerClone =
        existing.sourceProductId !== null ? false : input.allowResellerClone;
    }

    let priceChanged = false;
    if (input.wholesalePrice !== undefined) {
      const parsed = parseOptionalWholesalePrice(input.wholesalePrice);
      if (!parsed.ok) {
        return {
          success: false,
          error: parsed.error,
          code: "INVALID_WHOLESALE_PRICE",
        };
      }
      data.wholesalePrice = parsed.value;
      const prevNum =
        existing.wholesalePrice != null ? Number(existing.wholesalePrice) : null;
      priceChanged = prevNum !== parsed.value;
    }

    if (input.quantity !== undefined) {
      if (!Number.isInteger(input.quantity) || input.quantity < 0) {
        return {
          success: false,
          error: "Quantity must be a non-negative integer.",
          code: "INVALID_QUANTITY",
        };
      }
      data.quantity = input.quantity;
    }

    if (typeof input.availability === "boolean") {
      if (existing.adminUnlistedAt && input.availability) {
        return {
          success: false,
          error:
            "This product was unlisted by an administrator and cannot be re-published.",
          code: "PRODUCT_UNLISTED",
        };
      }
      data.availability = existing.adminUnlistedAt ? false : input.availability;
    }

    const updated = await prisma.product.update({
      where: { id: existing.id },
      data,
      select: {
        id: true,
        slug: true,
        allowResellerClone: true,
        wholesalePrice: true,
        quantity: true,
        availability: true,
      },
    });

    invalidateProduct(auth.store.id, {
      productSlug: updated.slug,
      affectsExplore: true,
      source: "action",
    });
    revalidatePath("/dashboard/wholesale");
    revalidatePath("/dashboard/product");

    if (existing.sourceProductId === null) {
      scheduleWholesaleProductSync(existing.id, {
        includePriceSync: priceChanged,
        invalidationSource: "route",
      });
    }

    return {
      success: true,
      productId: updated.id,
      allowResellerClone: updated.allowResellerClone,
      wholesalePrice: updated.wholesalePrice
        ? updated.wholesalePrice.toString()
        : null,
      quantity: updated.quantity,
      availability: updated.availability,
    };
  } catch (error) {
    if (error instanceof StoreSuspendedError) {
      return { success: false, error: error.message, code: "STORE_SUSPENDED" };
    }
    console.error("updateProductWholesaleConfigAction", error);
    return {
      success: false,
      error: errorMessage(error, "Failed to update wholesale product settings."),
      code: "INTERNAL_ERROR",
    };
  }
}

export interface BulkWholesaleStockUpdateItem {
  productId: string;
  quantity?: number;
  availability?: boolean;
  allowResellerClone?: boolean;
  wholesalePrice?: NumericPriceInput | null;
}

export async function bulkUpdateWholesaleStockAction(input: {
  updates: BulkWholesaleStockUpdateItem[];
}): Promise<
  | { success: true; updatedCount: number; updatedProductIds: string[] }
  | { success: false; error: string; code: string }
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
      };
    }

    if (!Array.isArray(input?.updates) || input.updates.length === 0) {
      return {
        success: false,
        error: "At least one product update is required.",
        code: "INVALID_INPUT",
      };
    }
    if (input.updates.length > MAX_BULK_STOCK_UPDATES) {
      return {
        success: false,
        error: `You can update up to ${MAX_BULK_STOCK_UPDATES} products at a time.`,
        code: "INVALID_INPUT",
      };
    }

    const dedupedIds = [
      ...new Set(input.updates.map((u) => u.productId?.trim()).filter(Boolean)),
    ] as string[];

    const ownedProducts = await prisma.product.findMany({
      where: { id: { in: dedupedIds }, storeId: auth.store.id },
      select: {
        id: true,
        slug: true,
        sourceProductId: true,
        adminUnlistedAt: true,
      },
    });
    const ownedMap = new Map(ownedProducts.map((p) => [p.id, p]));

    const validUpdates: Array<{
      id: string;
      slug: string;
      isSource: boolean;
      data: Record<string, unknown>;
      priceUpdated: boolean;
    }> = [];

    for (const item of input.updates) {
      const id = item.productId?.trim();
      if (!id) continue;
      const owned = ownedMap.get(id);
      if (!owned) {
        return {
          success: false,
          error: `Product ${id} was not found in your store.`,
          code: "NOT_FOUND",
        };
      }

      const data: Record<string, unknown> = {};
      if (item.quantity !== undefined) {
        if (!Number.isInteger(item.quantity) || item.quantity < 0) {
          return {
            success: false,
            error: "Quantity must be a non-negative integer.",
            code: "INVALID_QUANTITY",
          };
        }
        data.quantity = item.quantity;
      }

      if (typeof item.availability === "boolean") {
        if (owned.adminUnlistedAt && item.availability) {
          return {
            success: false,
            error:
              "An unlisted product cannot be marked available.",
            code: "PRODUCT_UNLISTED",
          };
        }
        data.availability = owned.adminUnlistedAt ? false : item.availability;
      }

      if (typeof item.allowResellerClone === "boolean") {
        if (owned.sourceProductId !== null && item.allowResellerClone) {
          return {
            success: false,
            error: "Imported products cannot be enabled for wholesale reselling.",
            code: "DAISY_CHAIN_NOT_ALLOWED",
          };
        }
        data.allowResellerClone =
          owned.sourceProductId !== null ? false : item.allowResellerClone;
      }

      let priceUpdated = false;
      if (item.wholesalePrice !== undefined) {
        const parsed = parseOptionalWholesalePrice(item.wholesalePrice);
        if (!parsed.ok) {
          return {
            success: false,
            error: parsed.error,
            code: "INVALID_WHOLESALE_PRICE",
          };
        }
        data.wholesalePrice = parsed.value;
        priceUpdated = true;
      }

      if (Object.keys(data).length > 0) {
        validUpdates.push({
          id: owned.id,
          slug: owned.slug,
          isSource: owned.sourceProductId === null,
          data,
          priceUpdated,
        });
      }
    }

    if (validUpdates.length === 0) {
      return {
        success: true,
        updatedCount: 0,
        updatedProductIds: [],
      };
    }

    await prisma.$transaction(
      validUpdates.map((u) =>
        prisma.product.updateMany({
          where: { id: u.id, storeId: auth.store.id },
          data: u.data,
        }),
      ),
    );

    invalidateProduct(auth.store.id, {
      productSlugs: validUpdates.map((u) => u.slug),
      affectsExplore: true,
      source: "action",
    });
    revalidatePath("/dashboard/wholesale");
    revalidatePath("/dashboard/product");

    const sourceIds = validUpdates
      .filter((u) => u.isSource)
      .map((u) => u.id);
    if (sourceIds.length > 0) {
      const anyPriceUpdated = validUpdates.some(
        (u) => u.isSource && u.priceUpdated,
      );
      scheduleWholesaleProductsSync(sourceIds, {
        includePriceSync: anyPriceUpdated,
        invalidationSource: "route",
      });
    }

    return {
      success: true,
      updatedCount: validUpdates.length,
      updatedProductIds: validUpdates.map((u) => u.id),
    };
  } catch (error) {
    if (error instanceof StoreSuspendedError) {
      return { success: false, error: error.message, code: "STORE_SUSPENDED" };
    }
    console.error("bulkUpdateWholesaleStockAction", error);
    return {
      success: false,
      error: errorMessage(error, "Failed to update wholesale stock."),
      code: "INTERNAL_ERROR",
    };
  }
}

export async function updateResellerLinkStatusAction(input: {
  linkId: string;
  status: WholesaleLinkStatusValue;
}): Promise<
  | { success: true; linkId: string; status: WholesaleLinkStatusValue }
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
    if (
      input.status !== "ACTIVE" &&
      input.status !== "PAUSED" &&
      input.status !== "REVOKED"
    ) {
      return {
        success: false,
        error: "Invalid reseller link status.",
        code: "INVALID_STATUS",
      };
    }

    const updated = await prisma.wholesaleResellerLink.updateMany({
      where: { id: linkId, wholesalerStoreId: auth.store.id },
      data: { status: input.status },
    });

    if (updated.count === 0) {
      return {
        success: false,
        error: "Reseller link not found.",
        code: "LINK_NOT_FOUND",
      };
    }

    revalidatePath("/dashboard/wholesale");
    return {
      success: true,
      linkId,
      status: input.status,
    };
  } catch (error) {
    if (error instanceof StoreSuspendedError) {
      return { success: false, error: error.message, code: "STORE_SUSPENDED" };
    }
    console.error("updateResellerLinkStatusAction", error);
    return {
      success: false,
      error: errorMessage(error, "Failed to update reseller link status."),
      code: "INTERNAL_ERROR",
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
