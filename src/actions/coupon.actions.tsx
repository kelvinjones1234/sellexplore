"use server";

import { getServerSession } from "next-auth";
import { authOptions } from "@/src/lib/auth"; // Adjust path as needed
import { prisma } from "@/src/lib/prisma"; // Adjust path as needed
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

export async function createCouponAction(payload: CouponPayload) {
  try {
    const storeId = await getAuthStore();

    const newCoupon = await prisma.coupon.create({
      data: {
        code: payload.code,
        discount_amount: payload.discount_amount,
        discount_percentage: payload.discount_percentage,
        valid_from: new Date(payload.valid_from),
        valid_until: new Date(payload.valid_until),
        is_active: payload.is_active,
        storeId: storeId,
        // Connect the selected products to this coupon using their string IDs
        products: {
          connect: payload.products.map((id) => ({ id })),
        },
      },
    });

    // Revalidate the route where coupons are displayed to update the UI instantly
    revalidatePath("/dashboard/coupons");

    return { success: true, data: newCoupon };
  } catch (error: any) {
    console.error("Failed to create coupon:", error);
    throw new Error(error.message || "Failed to create coupon");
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

    const updatedCoupon = await prisma.coupon.update({
      where: { id },
      data: {
        code: payload.code,
        discount_amount: payload.discount_amount,
        discount_percentage: payload.discount_percentage,
        valid_from: new Date(payload.valid_from),
        valid_until: new Date(payload.valid_until),
        is_active: payload.is_active,
        // Using 'set' replaces the existing relationships with the new array of IDs
        products: {
          set: payload.products.map((productId) => ({ id: productId })),
        },
      },
    });

    revalidatePath("/dashboard/coupons");

    return { success: true, data: updatedCoupon };
  } catch (error: any) {
    console.error("Failed to update coupon:", error);
    throw new Error(error.message || "Failed to update coupon");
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

    revalidatePath("/dashboard/coupons");

    return { success: true };
  } catch (error: any) {
    console.error("Failed to delete coupon:", error);
    throw new Error(error.message || "Failed to delete coupon");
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

    // Fetch only the necessary fields for the modal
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
  } catch (error: any) {
    console.error("Failed to fetch products:", error);
    throw new Error(error.message || "Failed to fetch products");
  }
}
