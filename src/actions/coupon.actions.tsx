"use server";

import { prisma } from "@/src/lib/prisma";
import { revalidatePath } from "next/cache";
import { getAuthStoreId } from "@/src/lib/auth";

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

function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

// Validate discount fields and that every linked product belongs to the store.
async function validateCouponPayload(
  storeId: string,
  payload: CouponPayload,
) {
  if (payload.discount_amount !== null && payload.discount_percentage !== null) {
    throw new Error("Choose either a fixed amount or a percentage discount, not both.");
  }
  if (payload.discount_amount !== null && payload.discount_amount < 0) {
    throw new Error("Discount amount cannot be negative.");
  }
  if (
    payload.discount_percentage !== null &&
    (payload.discount_percentage < 0 || payload.discount_percentage > 100)
  ) {
    throw new Error("Percentage discount must be between 0 and 100.");
  }
  if (new Date(payload.valid_until) <= new Date(payload.valid_from)) {
    throw new Error("The end date must be after the start date.");
  }
  if (payload.usage_limit !== null && payload.usage_limit < 1) {
    throw new Error("Usage limit must be at least 1.");
  }

  const productIds = payload.products.filter(Boolean);
  if (productIds.length > 0) {
    const owned = await prisma.product.count({
      where: { id: { in: productIds }, storeId },
    });
    if (owned !== new Set(productIds).size) {
      throw new Error("One or more selected products are invalid.");
    }
  }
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

// Helper to authenticate and get the user's store

export async function getCouponsAction(
  page = 1,
  searchQuery = "",
  itemsPerPage = 10,
) {
  try {
    const storeId = await getAuthStoreId();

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
        skip: (page - 1) * itemsPerPage,
        take: itemsPerPage,
      }),
      prisma.coupon.count({ where }),
    ]);

    return { results: coupons.map(toCouponDTO), count };
  } catch (error: unknown) {
    console.error("Failed to fetch coupons:", error);
    throw new Error(getErrorMessage(error, "Failed to fetch coupons"));
  }
}

export async function createCouponAction(payload: CouponPayload) {
  try {
    const storeId = await getAuthStoreId();
    await validateCouponPayload(storeId, payload);

    const coupon = await prisma.coupon.create({
      data: {
        code: payload.code.toUpperCase(),
        discount_amount: payload.discount_amount,
        discount_percentage: payload.discount_percentage,
        valid_from: new Date(payload.valid_from),
        valid_until: new Date(payload.valid_until),
        is_active: payload.is_active,
        usageLimit: payload.usage_limit,
        storeId: storeId,
        products: {
          connect: payload.products.map((id) => ({ id })),
        },
      },
      include: { products: { select: { id: true } } },
    });

    revalidatePath("/dashboard/product");

    return { success: true, data: toCouponDTO(coupon) };
  } catch (error: unknown) {
    console.error("Failed to create coupon:", error);
    throw new Error(getErrorMessage(error, "Failed to create coupon"));
  }
}

export async function updateCouponAction(id: string, payload: CouponPayload) {
  try {
    const storeId = await getAuthStoreId();

    // Verify the coupon belongs to the user's store before updating
    const existingCoupon = await prisma.coupon.findUnique({
      where: { id },
    });

    if (!existingCoupon || existingCoupon.storeId !== storeId) {
      throw new Error("Coupon not found or unauthorized");
    }

    await validateCouponPayload(storeId, payload);

    const coupon = await prisma.coupon.update({
      where: { id },
      data: {
        code: payload.code.toUpperCase(),
        discount_amount: payload.discount_amount,
        discount_percentage: payload.discount_percentage,
        valid_from: new Date(payload.valid_from),
        valid_until: new Date(payload.valid_until),
        is_active: payload.is_active,
        usageLimit: payload.usage_limit,
        products: {
          set: payload.products.map((productId) => ({ id: productId })),
        },
      },
      include: { products: { select: { id: true } } },
    });

    revalidatePath("/dashboard/product");

    return { success: true, data: toCouponDTO(coupon) };
  } catch (error: unknown) {
    console.error("Failed to update coupon:", error);
    throw new Error(getErrorMessage(error, "Failed to update coupon"));
  }
}

export async function deleteCouponAction(id: string) {
  try {
    const storeId = await getAuthStoreId();

    const existingCoupon = await prisma.coupon.findUnique({
      where: { id },
    });

    if (!existingCoupon || existingCoupon.storeId !== storeId) {
      throw new Error("Coupon not found or unauthorized");
    }

    await prisma.coupon.delete({
      where: { id },
    });

    revalidatePath("/dashboard/product");

    return { success: true };
  } catch (error: unknown) {
    console.error("Failed to delete coupon:", error);
    throw new Error(getErrorMessage(error, "Failed to delete coupon"));
  }
}

export async function deleteCouponsBulkAction(ids: string[]) {
  try {
    const storeId = await getAuthStoreId();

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
      error: getErrorMessage(error, "Failed to delete coupons"),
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
    });

    return products;
  } catch (error: unknown) {
    console.error("Failed to fetch products:", error);
    throw new Error(getErrorMessage(error, "Failed to fetch products"));
  }
}