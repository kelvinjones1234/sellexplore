"use server";

import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { prisma } from "@/src/lib/prisma";
import { authOptions } from "@/src/lib/auth";

// ----------------------------------------------------------------------
// HELPER: Get Authenticated User's Store
// ----------------------------------------------------------------------
async function getAuthStoreId() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    throw new Error("Unauthorized: Please log in.");
  }

  const userStore = await prisma.store.findFirst({
    where: { ownerId: session.user.id },
    select: { id: true },
  });

  if (!userStore) {
    throw new Error("No store found for this user.");
  }

  return userStore.id;
}

function normalizeFee(value: number | string) {
  const fee = Number(value);
  if (Number.isNaN(fee) || fee < 0) {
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

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong.";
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
    const location = input.location.trim();

    if (!location) {
      throw new Error("Location is required.");
    }

    const existing = await prisma.deliveryArea.findFirst({
      where: { id, storeId },
      select: { id: true },
    });

    if (!existing) {
      throw new Error("Delivery area not found or unauthorized.");
    }

    const area = await prisma.deliveryArea.update({
      where: { id },
      data: {
        location,
        deliveryFee: normalizeFee(input.deliveryFee),
        isActive: input.isActive ?? true,
      },
    });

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

    const existing = await prisma.deliveryArea.findFirst({
      where: { id, storeId },
      select: { id: true },
    });

    if (!existing) {
      throw new Error("Delivery area not found or unauthorized.");
    }

    await prisma.deliveryArea.delete({ where: { id } });

    revalidatePath("/dashboard/store-settings/delivery-areas");
    return { success: true as const };
  } catch (error: unknown) {
    return { success: false as const, error: errorMessage(error) };
  }
}
