"use server";

import { prisma } from "@/src/lib/prisma";
import { revalidatePath } from "next/cache";
import { getAuthStoreId } from "@/src/lib/auth";
import { errorMessage } from "@/src/lib/error-message";
import { assertStoreNotSuspended } from "@/src/lib/store-suspension";

interface CouponPayload {
  code: string;
  discount_amount: number | null;
  discount_percentage: number | null;
  valid_from: string;
  valid_until: string;
  is_active: boolean;
  products: string[];
  usage_limit: number | null;
}

// Serializable shape returned to client components (Decimal -> string, products -> ids)
export interface CouponDTO {
  id: string;
  code: string;
  discount_amount: string | null;
  discount_percentage: string | null;
  valid_from: string;
  valid_until: string;
  is_active: boolean;
  usage_limit: number | null;
  usage_count: number;
  createdAt: string;
  updatedAt: string;
  products: string[];
}

interface CouponRecord {
  id: string;
  code: string;
  discount_amount: { toString(): string } | null;
  discount_percentage: { toString(): string } | null;
  valid_from: Date;
  valid_until: Date;
  is_active: boolean;
  usageLimit: number | null;
  usageCount: number;
  createdAt: Date;
  updatedAt: Date;
  products: { id: string }[];
}

// Validate discount fields and that every linked product belongs to the store.
async function validateAndNormalizeCouponPayload(
  storeId: string,
  payload: CouponPayload,
): Promise<{
  code: string;
  validFrom: Date;
  validUntil: Date;
  productIds: string[];
}> {
  const code = (payload.code || "").trim().toUpperCase();
  if (!code) {
    throw new Error("Coupon code is required.");
  }
  if (payload.discount_amount !== null && payload.discount_percentage !== null) {
    throw new Error("Choose either a fixed amount or a percentage discount, not both.");
  }
  if (
    payload.discount_amount !== null &&
    (!Number.isFinite(payload.discount_amount) || payload.discount_amount < 0)
  ) {
    throw new Error("Discount amount must be a valid non-negative number.");
  }
  if (
    payload.discount_percentage !== null &&
    (!Number.isFinite(payload.discount_percentage) ||
      payload.discount_percentage < 0 ||
      payload.discount_percentage > 100)
  ) {
    throw new Error("Percentage discount must be between 0 and 100.");
  }

  const validFrom = new Date(payload.valid_from);
  const validUntil = new Date(payload.valid_until);
  if (Number.isNaN(validFrom.getTime()) || Number.isNaN(validUntil.getTime())) {
    throw new Error("Enter valid coupon start and end dates.");
  }
  if (validUntil <= validFrom) {
    throw new Error("The end date must be after the start date.");
  }
  if (
    payload.usage_limit !== null &&
    (!Number.isFinite(payload.usage_limit) || payload.usage_limit < 1)
  ) {
    throw new Error("Usage limit must be at least 1.");
  }

  const rawProducts = Array.isArray(payload.products) ? payload.products : [];
  const productIds = Array.from(
    new Set(
      rawProducts
        .filter((id): id is string => typeof id === "string")
        .map((id) => id.trim())
        .filter(Boolean),
    ),
  );

  if (productIds.length > 0) {
    const owned = await prisma.product.count({
      where: { id: { in: productIds }, storeId },
    });
    if (owned !== productIds.length) {
      throw new Error("One or more selected products are invalid.");
    }
  }

  return { code, validFrom, validUntil, productIds };
}

function toCouponDTO(coupon: CouponRecord): CouponDTO {
  return {
    id: coupon.id,
    code: coupon.code,
    discount_amount: coupon.discount_amount
      ? Number(coupon.discount_amount).toString()
      : null,
    discount_percentage: coupon.discount_percentage
      ? Number(coupon.discount_percentage).toString()
      : null,
    valid_from: coupon.valid_from.toISOString(),
    valid_until: coupon.valid_until.toISOString(),
    is_active: coupon.is_active,
    usage_limit: coupon.usageLimit,
    usage_count: coupon.usageCount,
    createdAt: coupon.createdAt.toISOString(),
    updatedAt: coupon.updatedAt.toISOString(),
    products: coupon.products.map((p) => p.id),
  };
}

export async function getCouponsAction(
  page = 1,
  searchQuery = "",
  itemsPerPage = 10,
) {
  try {
    const storeId = await getAuthStoreId();
    const safePage = Math.max(1, Math.floor(Number.isFinite(page) ? page : 1));
    const safeLimit = Math.min(
      100,
      Math.max(1, Math.floor(Number.isFinite(itemsPerPage) ? itemsPerPage : 10)),
    );

    const where = {
      storeId,
      ...(searchQuery.trim()
        ? { code: { contains: searchQuery.trim(), mode: "insensitive" as const } }
        : {}),
    };

    const [coupons, count] = await Promise.all([
      prisma.coupon.findMany({
        where,
        include: { products: { select: { id: true } } },
        orderBy: { createdAt: "desc" },
        skip: (safePage - 1) * safeLimit,
        take: safeLimit,
      }),
      prisma.coupon.count({ where }),
    ]);

    return { results: coupons.map(toCouponDTO), count };
  } catch (error: unknown) {
    console.error("Failed to fetch coupons:", error);
    throw new Error(errorMessage(error, "Failed to fetch coupons"));
  }
}

export async function createCouponAction(payload: CouponPayload) {
  try {
    const storeId = await getAuthStoreId();
    await assertStoreNotSuspended(storeId);
    const { code, validFrom, validUntil, productIds } =
      await validateAndNormalizeCouponPayload(storeId, payload);

    const coupon = await prisma.coupon.create({
      data: {
        code,
        discount_amount: payload.discount_amount,
        discount_percentage: payload.discount_percentage,
        valid_from: validFrom,
        valid_until: validUntil,
        is_active: payload.is_active,
        usageLimit: payload.usage_limit,
        storeId,
        products: {
          connect: productIds.map((id) => ({ id })),
        },
      },
      include: { products: { select: { id: true } } },
    });

    revalidatePath("/dashboard/product");

    return { success: true, data: toCouponDTO(coupon) };
  } catch (error: unknown) {
    console.error("Failed to create coupon:", error);
    throw new Error(errorMessage(error, "Failed to create coupon"));
  }
}

export async function updateCouponAction(id: string, payload: CouponPayload) {
  try {
    const storeId = await getAuthStoreId();
    await assertStoreNotSuspended(storeId);

    const existingCoupon = await prisma.coupon.findFirst({
      where: { id, storeId },
      select: { id: true },
    });

    if (!existingCoupon) {
      throw new Error("Coupon not found or unauthorized");
    }

    const { code, validFrom, validUntil, productIds } =
      await validateAndNormalizeCouponPayload(storeId, payload);

    const coupon = await prisma.$transaction(async (tx) => {
      const updated = await tx.coupon.updateMany({
        where: { id, storeId },
        data: {
          code,
          discount_amount: payload.discount_amount,
          discount_percentage: payload.discount_percentage,
          valid_from: validFrom,
          valid_until: validUntil,
          is_active: payload.is_active,
          usageLimit: payload.usage_limit,
        },
      });
      if (updated.count === 0) {
        throw new Error("Coupon not found or unauthorized");
      }

      return tx.coupon.update({
        where: { id },
        data: {
          products: {
            set: productIds.map((productId) => ({ id: productId })),
          },
        },
        include: { products: { select: { id: true } } },
      });
    });

    revalidatePath("/dashboard/product");

    return { success: true, data: toCouponDTO(coupon) };
  } catch (error: unknown) {
    console.error("Failed to update coupon:", error);
    throw new Error(errorMessage(error, "Failed to update coupon"));
  }
}

export async function deleteCouponAction(id: string) {
  try {
    const storeId = await getAuthStoreId();
    await assertStoreNotSuspended(storeId);

    const deleted = await prisma.coupon.deleteMany({
      where: { id, storeId },
    });

    if (deleted.count === 0) {
      throw new Error("Coupon not found or unauthorized");
    }

    revalidatePath("/dashboard/product");

    return { success: true };
  } catch (error: unknown) {
    console.error("Failed to delete coupon:", error);
    throw new Error(errorMessage(error, "Failed to delete coupon"));
  }
}

export async function deleteCouponsBulkAction(ids: string[]) {
  try {
    const storeId = await getAuthStoreId();
    await assertStoreNotSuspended(storeId);

    if (!ids.length) {
      throw new Error("No coupons selected");
    }

    const result = await prisma.coupon.deleteMany({
      where: {
        id: { in: ids },
        storeId,
      },
    });

    revalidatePath("/dashboard/product");

    return { success: true as const, deletedCount: result.count };
  } catch (error: unknown) {
    console.error("Failed to delete coupons:", error);
    return {
      success: false as const,
      error: errorMessage(error, "Failed to delete coupons"),
    };
  }
}

export async function getProductsForCouponAction() {
  try {
    const storeId = await getAuthStoreId();

    const products = await prisma.product.findMany({
      where: { storeId },
      select: {
        id: true,
        name: true,
      },
      orderBy: {
        createdAt: "desc",
      },
      take: 500,
    });

    return products;
  } catch (error: unknown) {
    console.error("Failed to fetch products:", error);
    throw new Error(errorMessage(error, "Failed to fetch products"));
  }
}
