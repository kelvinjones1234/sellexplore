// src/lib/data-fetchers.ts
import { cache } from "react";
import { prisma } from "@/src/lib/prisma";

// React cache() dedupes concurrent calls within a single request, so the
// storefront layout, page, and generateMetadata share one DB query per load.
export const getCachedStoreData = cache(async (slugOrId: string) => {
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
});


