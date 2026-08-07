"use server";

import { getServerSession } from "next-auth";
import { authOptions } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";
import { revalidatePath } from "next/cache";

interface CouponPayload {
  code: string;
  discount_amount: number | null;
  discount_percentage: number | null;
  valid_from: string;
  valid_until: string;
  is_active: boolean;
  products: string[];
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
  createdAt: Date;
  updatedAt: Date;
  products: { id: string }[];
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message;
  return fallback;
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
    createdAt: coupon.createdAt.toISOString(),
    updatedAt: coupon.updatedAt.toISOString(),
    products: coupon.products.map((p) => p.id),
  };
}

// Helper to authenticate and get the user's store
async function getAuthStore() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }

  const userStore = await prisma.store.findFirst({
    where: { ownerId: session.user.id },
  });

  if (!userStore) {
    throw new Error("No store found for this user.");
  }

  return userStore.id;
}

export async function getCouponsAction(
  page = 1,
  searchQuery = "",
  itemsPerPage = 10,
) {
  try {
    const storeId = await getAuthStore();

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

export async function getCouponAction(id: string) {
  try {
    const storeId = await getAuthStore();

    const coupon = await prisma.coupon.findFirst({
      where: { id, storeId },
      include: { products: { select: { id: true } } },
    });

    if (!coupon) {
      throw new Error("Coupon not found");
    }

    return toCouponDTO(coupon);
  } catch (error: unknown) {
    console.error("Failed to fetch coupon:", error);
    throw new Error(getErrorMessage(error, "Failed to fetch coupon"));
  }
}

export async function createCouponAction(payload: CouponPayload) {
  try {
    const storeId = await getAuthStore();

    const coupon = await prisma.coupon.create({
      data: {
        code: payload.code.toUpperCase(),
        discount_amount: payload.discount_amount,
        discount_percentage: payload.discount_percentage,
        valid_from: new Date(payload.valid_from),
        valid_until: new Date(payload.valid_until),
        is_active: payload.is_active,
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
    const storeId = await getAuthStore();

    // Verify the coupon belongs to the user's store before updating
    const existingCoupon = await prisma.coupon.findUnique({
      where: { id },
    });

    if (!existingCoupon || existingCoupon.storeId !== storeId) {
      throw new Error("Coupon not found or unauthorized");
    }

    const coupon = await prisma.coupon.update({
      where: { id },
      data: {
        code: payload.code.toUpperCase(),
        discount_amount: payload.discount_amount,
        discount_percentage: payload.discount_percentage,
        valid_from: new Date(payload.valid_from),
        valid_until: new Date(payload.valid_until),
        is_active: payload.is_active,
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
    const storeId = await getAuthStore();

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
    const storeId = await getAuthStore();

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
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      throw new Error("Unauthorized");
    }

    const userStore = await prisma.store.findFirst({
      where: { ownerId: session.user.id },
      select: { id: true },
    });

    if (!userStore) {
      throw new Error("No store found");
    }

    const products = await prisma.product.findMany({
      where: { storeId: userStore.id },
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