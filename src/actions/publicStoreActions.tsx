"use server";

import { prisma } from "@/src/lib/prisma";

export async function getPublicDeliveryAreasAction(storeSlug: string) {
  try {
    // 1. Find the store by its unique slug
    const store = await prisma.store.findUnique({
      where: { slug: storeSlug },
      select: { id: true },
    });

    if (!store) {
      throw new Error("Store not found");
    }

    // 2. Fetch active delivery areas for this store
    const areas = await prisma.deliveryArea.findMany({
      where: { 
        storeId: store.id,
        isActive: true, // Customers should only see active areas
      },
      select: {
        id: true,
        location: true,
        deliveryFee: true,
      },
      orderBy: { location: "asc" },
    });

    // 3. Format data to match your frontend DeliveryOption type
    // Prisma returns Decimal for deliveryFee, which must be converted to a Number for Client Components
    const formattedAreas = areas.map((area) => ({
      id: area.id,
      label: area.location,
      fee: Number(area.deliveryFee),
    }));

    return { success: true, areas: formattedAreas };
  } catch (error) {
    console.error("Error fetching delivery areas:", error);
    return { success: false, error: "Failed to load delivery areas." };
  }
}