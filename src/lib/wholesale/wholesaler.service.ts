// src/lib/wholesale/wholesaler.service.ts
// DB-injectable wholesaler mutation handlers that enforce admin-granted
// `isApprovedWholesaler === true` server-side before allowing any wholesaler
// setting, product wholesale config, bulk stock/config, or reseller link status update.
// Isolated from Next.js server/navigation imports so Node tests can exercise
// every server-side guard directly.

import { prisma } from "@/src/lib/prisma";
import {
  requireApprovedWholesalerStore,
  WHOLESALER_NOT_APPROVED_CODE,
  WHOLESALER_NOT_APPROVED_ERROR,
} from "./access";
import {
  MAX_WHOLESALE_PRICE,
  minorUnitsToNumber,
  parseNonNegativeMinorUnits,
  type NumericPriceInput,
} from "./pricing";
import type { WholesaleLinkStatusValue } from "./validation";

const WHOLESALE_CODE_RE = /^[A-Za-z0-9_-]{3,32}$/;
const MAX_WHOLESALE_NOTE_LEN = 500;
const MAX_BULK_STOCK_UPDATES = 50;

export interface UpdateWholesalerSettingsInput {
  isWholesaleSource?: boolean;
  wholesaleCode?: string | null;
  wholesaleNote?: string | null;
}

export interface UpdateProductWholesaleConfigInput {
  productId: string;
  allowResellerClone?: boolean;
  wholesalePrice?: NumericPriceInput | null;
  quantity?: number;
  availability?: boolean;
}

export interface BulkWholesaleStockUpdateItem {
  productId: string;
  quantity?: number;
  availability?: boolean;
  allowResellerClone?: boolean;
  wholesalePrice?: NumericPriceInput | null;
}

export interface WholesalerServiceDbClient {
  store: {
    findUnique(args: Record<string, unknown>): Promise<{
      id?: string;
      slug?: string;
      isApprovedWholesaler?: boolean;
      isWholesaleSource?: boolean;
      wholesaleCode?: string | null;
      wholesaleNote?: string | null;
    } | null>;
    update(args: Record<string, unknown>): Promise<{
      isWholesaleSource: boolean;
      wholesaleCode: string | null;
      wholesaleNote: string | null;
    }>;
  };
  product: {
    findFirst(args: Record<string, unknown>): Promise<{
      id: string;
      slug: string;
      sourceProductId: string | null;
      allowResellerClone: boolean;
      wholesalePrice: NumericPriceInput | null;
      quantity: number;
      availability: boolean;
      adminUnlistedAt: Date | null;
    } | null>;
    findMany(args: Record<string, unknown>): Promise<
      Array<{
        id: string;
        slug: string;
        sourceProductId: string | null;
        adminUnlistedAt: Date | null;
      }>
    >;
    update(args: Record<string, unknown>): Promise<{
      id: string;
      slug: string;
      allowResellerClone: boolean;
      wholesalePrice: NumericPriceInput | null;
      quantity: number;
      availability: boolean;
    }>;
    updateMany(args: Record<string, unknown>): Promise<{ count: number }>;
  };
  wholesaleResellerLink: {
    updateMany(args: Record<string, unknown>): Promise<{ count: number }>;
  };
  $transaction(ops: Promise<unknown>[]): Promise<unknown[]>;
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

export async function updateWholesalerSettingsForStore(
  storeId: string,
  input: UpdateWholesalerSettingsInput,
  db: WholesalerServiceDbClient = prisma as unknown as WholesalerServiceDbClient,
): Promise<
  | {
      success: true;
      storeId: string;
      slug: string;
      isWholesaleSource: boolean;
      wholesaleCode: string | null;
      wholesaleNote: string | null;
      wholesaleSourceChanged: boolean;
    }
  | { success: false; error: string; code: string; status?: number }
> {
  const current = await db.store.findUnique({
    where: { id: storeId },
    select: {
      id: true,
      slug: true,
      isApprovedWholesaler: true,
      isWholesaleSource: true,
      wholesaleCode: true,
      wholesaleNote: true,
    },
  });

  if (!current || !current.id || !current.slug) {
    return {
      success: false,
      error: "Store not found.",
      code: "NO_STORE",
      status: 404,
    };
  }

  if (current.isApprovedWholesaler !== true) {
    return {
      success: false,
      error: WHOLESALER_NOT_APPROVED_ERROR,
      code: WHOLESALER_NOT_APPROVED_CODE,
      status: 403,
    };
  }

  let nextWholesaleCode = current.wholesaleCode ?? null;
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
        status: 400,
      };
    } else {
      nextWholesaleCode = trimmed;
    }
  }

  let nextWholesaleNote = current.wholesaleNote ?? null;
  if (input.wholesaleNote !== undefined) {
    const trimmed = (input.wholesaleNote ?? "").trim();
    if (!trimmed) {
      nextWholesaleNote = null;
    } else if (trimmed.length > MAX_WHOLESALE_NOTE_LEN) {
      return {
        success: false,
        error: `Wholesale note must be ${MAX_WHOLESALE_NOTE_LEN} characters or fewer.`,
        code: "INVALID_WHOLESALE_NOTE",
        status: 400,
      };
    } else {
      nextWholesaleNote = trimmed;
    }
  }

  const prevIsWholesaleSource = current.isWholesaleSource === true;
  const nextIsWholesaleSource =
    typeof input.isWholesaleSource === "boolean"
      ? input.isWholesaleSource
      : prevIsWholesaleSource;

  const updated = await db.store.update({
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

  return {
    success: true,
    storeId: current.id,
    slug: current.slug,
    isWholesaleSource: updated.isWholesaleSource,
    wholesaleCode: updated.wholesaleCode,
    wholesaleNote: updated.wholesaleNote,
    wholesaleSourceChanged: nextIsWholesaleSource !== prevIsWholesaleSource,
  };
}

export async function updateProductWholesaleConfigForStore(
  storeId: string,
  input: UpdateProductWholesaleConfigInput,
  db: WholesalerServiceDbClient = prisma as unknown as WholesalerServiceDbClient,
): Promise<
  | {
      success: true;
      productId: string;
      slug: string;
      allowResellerClone: boolean;
      wholesalePrice: string | null;
      quantity: number;
      availability: boolean;
      isSourceProduct: boolean;
      priceChanged: boolean;
    }
  | { success: false; error: string; code: string; status?: number }
> {
  const approval = await requireApprovedWholesalerStore(storeId, db);
  if (!approval.approved) {
    return {
      success: false,
      error: approval.error,
      code: approval.code,
      status: approval.status,
    };
  }

  const productId = input.productId?.trim();
  if (!productId) {
    return {
      success: false,
      error: "Product id is required.",
      code: "INVALID_INPUT",
      status: 400,
    };
  }

  const existing = await db.product.findFirst({
    where: { id: productId, storeId },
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
      status: 404,
    };
  }

  if (existing.sourceProductId !== null && input.allowResellerClone === true) {
    return {
      success: false,
      error: "Imported products cannot be shared for wholesale by another store.",
      code: "DAISY_CHAIN_NOT_ALLOWED",
      status: 400,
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
        status: 400,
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
        status: 400,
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
        status: 400,
      };
    }
    data.availability = existing.adminUnlistedAt ? false : input.availability;
  }

  const updated = await db.product.update({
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

  return {
    success: true,
    productId: updated.id,
    slug: updated.slug,
    allowResellerClone: updated.allowResellerClone,
    wholesalePrice:
      updated.wholesalePrice != null ? updated.wholesalePrice.toString() : null,
    quantity: updated.quantity,
    availability: updated.availability,
    isSourceProduct: existing.sourceProductId === null,
    priceChanged,
  };
}

export async function bulkUpdateWholesaleStockForStore(
  storeId: string,
  input: { updates: BulkWholesaleStockUpdateItem[] },
  db: WholesalerServiceDbClient = prisma as unknown as WholesalerServiceDbClient,
): Promise<
  | {
      success: true;
      updatedCount: number;
      updatedProductIds: string[];
      updatedSlugs: string[];
      sourceIds: string[];
      anyPriceUpdated: boolean;
    }
  | { success: false; error: string; code: string; status?: number }
> {
  const approval = await requireApprovedWholesalerStore(storeId, db);
  if (!approval.approved) {
    return {
      success: false,
      error: approval.error,
      code: approval.code,
      status: approval.status,
    };
  }

  if (!Array.isArray(input?.updates) || input.updates.length === 0) {
    return {
      success: false,
      error: "At least one product update is required.",
      code: "INVALID_INPUT",
      status: 400,
    };
  }
  if (input.updates.length > MAX_BULK_STOCK_UPDATES) {
    return {
      success: false,
      error: `You can update up to ${MAX_BULK_STOCK_UPDATES} products at a time.`,
      code: "INVALID_INPUT",
      status: 400,
    };
  }

  const dedupedIds = [
    ...new Set(input.updates.map((u) => u.productId?.trim()).filter(Boolean)),
  ] as string[];

  const ownedProducts = await db.product.findMany({
    where: { id: { in: dedupedIds }, storeId },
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
        status: 404,
      };
    }

    const data: Record<string, unknown> = {};
    if (item.quantity !== undefined) {
      if (!Number.isInteger(item.quantity) || item.quantity < 0) {
        return {
          success: false,
          error: "Quantity must be a non-negative integer.",
          code: "INVALID_QUANTITY",
          status: 400,
        };
      }
      data.quantity = item.quantity;
    }

    if (typeof item.availability === "boolean") {
      if (owned.adminUnlistedAt && item.availability) {
        return {
          success: false,
          error: "An unlisted product cannot be marked available.",
          code: "PRODUCT_UNLISTED",
          status: 400,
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
          status: 400,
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
          status: 400,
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
      updatedSlugs: [],
      sourceIds: [],
      anyPriceUpdated: false,
    };
  }

  await db.$transaction(
    validUpdates.map((u) =>
      db.product.updateMany({
        where: { id: u.id, storeId },
        data: u.data,
      }),
    ),
  );

  const sourceIds = validUpdates
    .filter((u) => u.isSource)
    .map((u) => u.id);
  const anyPriceUpdated = validUpdates.some(
    (u) => u.isSource && u.priceUpdated,
  );

  return {
    success: true,
    updatedCount: validUpdates.length,
    updatedProductIds: validUpdates.map((u) => u.id),
    updatedSlugs: validUpdates.map((u) => u.slug),
    sourceIds,
    anyPriceUpdated,
  };
}

export async function updateResellerLinkStatusForStore(
  storeId: string,
  input: {
    linkId: string;
    status: WholesaleLinkStatusValue;
  },
  db: WholesalerServiceDbClient = prisma as unknown as WholesalerServiceDbClient,
): Promise<
  | { success: true; linkId: string; status: WholesaleLinkStatusValue }
  | { success: false; error: string; code: string; status?: number }
> {
  const approval = await requireApprovedWholesalerStore(storeId, db);
  if (!approval.approved) {
    return {
      success: false,
      error: approval.error,
      code: approval.code,
      status: approval.status,
    };
  }

  const linkId = input.linkId?.trim();
  if (!linkId) {
    return {
      success: false,
      error: "Link id is required.",
      code: "INVALID_INPUT",
      status: 400,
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
      status: 400,
    };
  }

  const updated = await db.wholesaleResellerLink.updateMany({
    where: { id: linkId, wholesalerStoreId: storeId },
    data: { status: input.status },
  });

  if (updated.count === 0) {
    return {
      success: false,
      error: "Reseller link not found.",
      code: "LINK_NOT_FOUND",
      status: 404,
    };
  }

  return {
    success: true,
    linkId,
    status: input.status,
  };
}
