// src/app/llms.txt/route.ts
//
// Platform-level AI agent context map served at `/llms.txt`.

import { prisma } from "@/src/lib/prisma";
import { slugify } from "@/src/lib/slugs";
import {
  buildPlatformLlmsTxt,
  LLMS_CACHE_CONTROL,
  LLMS_CONTENT_TYPE,
  LLMS_PLATFORM_MAX_CATEGORIES,
  LLMS_PLATFORM_MAX_STORES,
  type LlmsCategorySummary,
  type LlmsStoreSummary,
} from "@/src/lib/seo/llms";

export const revalidate = 3600;

export async function GET(): Promise<Response> {
  let categories: LlmsCategorySummary[] = [];
  let stores: LlmsStoreSummary[] = [];

  try {
    const [exploreCategories, activeStores] = await Promise.all([
      prisma.exploreCategory.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        take: LLMS_PLATFORM_MAX_CATEGORIES,
        select: {
          name: true,
          slug: true,
          description: true,
          _count: {
            select: {
              products: {
                where: {
                  availability: true,
                  adminUnlistedAt: null,
                  store: { maintenanceMode: false, suspendedAt: null },
                },
              },
            },
          },
        },
      }),
      prisma.store.findMany({
        where: {
          maintenanceMode: false,
          suspendedAt: null,
          products: {
            some: {
              availability: true,
              adminUnlistedAt: null,
            },
          },
        },
        orderBy: [
          { isFeatured: "desc" },
          { isVerified: "desc" },
          { updatedAt: "desc" },
        ],
        take: LLMS_PLATFORM_MAX_STORES,
        select: {
          slug: true,
          store_name: true,
          location: true,
          description: true,
          niche: { select: { name: true } },
          _count: {
            select: {
              products: {
                where: {
                  availability: true,
                  adminUnlistedAt: null,
                },
              },
            },
          },
        },
      }),
    ]);

    if (exploreCategories.length > 0) {
      categories = exploreCategories.map((cat) => ({
        name: cat.name,
        slug: cat.slug,
        description: cat.description,
        productCount: cat._count.products,
      }));
    } else {
      const niches = await prisma.niche.findMany({
        where: {
          stores: {
            some: {
              maintenanceMode: false,
              suspendedAt: null,
            },
          },
        },
        orderBy: { name: "asc" },
        take: LLMS_PLATFORM_MAX_CATEGORIES,
        select: {
          name: true,
          description: true,
        },
      });
      categories = niches.map((niche) => ({
        name: niche.name,
        slug: slugify(niche.name),
        description: niche.description,
      }));
    }

    stores = activeStores.map((store) => ({
      slug: store.slug,
      name: store.store_name,
      location: store.location,
      description: store.description,
      nicheName: store.niche?.name ?? null,
      productCount: store._count.products,
    }));
  } catch (error) {
    console.error("Failed to build dynamic /llms.txt:", error);
  }

  const body = buildPlatformLlmsTxt({ categories, stores });

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": LLMS_CONTENT_TYPE,
      "Cache-Control": LLMS_CACHE_CONTROL,
    },
  });
}
