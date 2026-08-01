// src/lib/data-fetchers.ts
import { prisma } from "@/src/lib/prisma";

export async function getCachedStoreData(slugOrId: string) {
  try {
    const store = await prisma.store.findFirst({
      where: {
        OR: [{ slug: slugOrId }, { id: slugOrId }],
      },
      include: {
        configuration: {
          include: {
            pages: true, // Pages are now nested inside configuration!
          },
        },
        products: {
          include: {
            images: true,
            category: true,
          },
        },
        categories: true,
      },
    });
 
    return store;
  } catch (error) {
    console.error("Error fetching store data:", error);
    return null;
  }
}


