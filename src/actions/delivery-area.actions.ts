"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/src/lib/prisma";
import { getAuthStoreId } from "@/src/lib/auth";
import { invalidateDeliveryAreas } from "@/src/lib/cache/invalidate";
import { errorMessage } from "@/src/lib/error-message";
import { assertStoreNotSuspended } from "@/src/lib/store-suspension";

// ----------------------------------------------------------------------
// HELPER: Get Authenticated User's Store
// ----------------------------------------------------------------------

function normalizeFee(value: number | string) {
  const fee = Number(value);
  if (!Number.isFinite(fee) || fee < 0) {
    throw new Error("Enter a valid delivery fee.");
  }
  return fee;
}

function isPrismaUniqueError(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "P2002"
  );
}

// ----------------------------------------------------------------------
// CREATE: Add a Delivery Area
// ----------------------------------------------------------------------
export interface DeliveryAreaInput {
  location: string;
  deliveryFee: number | string;
  isActive?: boolean;
}

export async function createDeliveryAreaAction(input: DeliveryAreaInput) {
  try {
    const storeId = await getAuthStoreId();
    await assertStoreNotSuspended(storeId);
    const location = input.location.trim();

    if (!location) {
      throw new Error("Location is required.");
    }

    const area = await prisma.deliveryArea.create({
      data: {
        location,
        deliveryFee: normalizeFee(input.deliveryFee),
        isActive: input.isActive ?? true,
        storeId,
      },
    });

    invalidateDeliveryAreas(storeId, { source: "action" });
    revalidatePath("/dashboard/store-settings/delivery-areas");
    return { success: true as const, area };
  } catch (error: unknown) {
    if (isPrismaUniqueError(error)) {
      return {
        success: false as const,
        error: "This delivery area already exists.",
      };
    }
    return { success: false as const, error: errorMessage(error) };
  }
}

// ----------------------------------------------------------------------
// READ: Get All Delivery Areas (with order counts)
// ----------------------------------------------------------------------
export async function getDeliveryAreasAction() {
  try {
    const storeId = await getAuthStoreId();

    const areas = await prisma.deliveryArea.findMany({
      where: { storeId },
      include: {
        _count: { select: { orders: true } },
      },
      orderBy: [{ isActive: "desc" }, { createdAt: "asc" }],
    });

    return { success: true as const, areas };
  } catch (error: unknown) {
    return { success: false as const, error: errorMessage(error) };
  }
}

// ----------------------------------------------------------------------
// UPDATE: Update a Delivery Area
// ----------------------------------------------------------------------
export async function updateDeliveryAreaAction(
  id: string,
  input: DeliveryAreaInput,
) {
  try {
    const storeId = await getAuthStoreId();
    await assertStoreNotSuspended(storeId);
    const location = input.location.trim();

    if (!location) {
      throw new Error("Location is required.");
    }

    const updated = await prisma.deliveryArea.updateMany({
      where: { id, storeId },
      data: {
        location,
        deliveryFee: normalizeFee(input.deliveryFee),
        isActive: input.isActive ?? true,
      },
    });

    if (updated.count === 0) {
      throw new Error("Delivery area not found or unauthorized.");
    }

    const area = await prisma.deliveryArea.findFirst({
      where: { id, storeId },
    });
    if (!area) {
      throw new Error("Delivery area not found or unauthorized.");
    }

    invalidateDeliveryAreas(storeId, { source: "action" });
    revalidatePath("/dashboard/store-settings/delivery-areas");
    return { success: true as const, area };
  } catch (error: unknown) {
    if (isPrismaUniqueError(error)) {
      return {
        success: false as const,
        error: "This delivery area already exists.",
      };
    }
    return { success: false as const, error: errorMessage(error) };
  }
}

// ----------------------------------------------------------------------
// DELETE: Delete a Delivery Area
// ----------------------------------------------------------------------
export async function deleteDeliveryAreaAction(id: string) {
  try {
    const storeId = await getAuthStoreId();
    await assertStoreNotSuspended(storeId);

    const deleted = await prisma.deliveryArea.deleteMany({
      where: { id, storeId },
    });

    if (deleted.count === 0) {
      throw new Error("Delivery area not found or unauthorized.");
    }

    invalidateDeliveryAreas(storeId, { source: "action" });
    revalidatePath("/dashboard/store-settings/delivery-areas");
    return { success: true as const };
  } catch (error: unknown) {
    return { success: false as const, error: errorMessage(error) };
  }
}
