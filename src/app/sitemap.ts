import type { MetadataRoute } from "next";
import { prisma } from "@/src/lib/prisma";
import {
  productCanonicalUrl,
  storeCanonicalUrl,
} from "@/src/lib/seo/config";
import {
  buildCoreSitemapEntries,
  computeRemainingSitemapBudget,
  enforceSitemapUrlCap,
  SITEMAP_MAX_URLS,
} from "@/src/lib/seo/sitemap";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const coreEntries = buildCoreSitemapEntries();

  try {
    const storeBudget = computeRemainingSitemapBudget(
      coreEntries.length,
      SITEMAP_MAX_URLS,
    );

    const stores =
      storeBudget > 0
        ? await prisma.store.findMany({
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
            select: { slug: true, updatedAt: true },
            orderBy: { updatedAt: "desc" },
            take: storeBudget,
          })
        : [];

    const storeEntries: MetadataRoute.Sitemap = stores.map((store) => ({
      url: storeCanonicalUrl(store.slug),
      lastModified: store.updatedAt,
      changeFrequency: "daily",
      priority: 0.8,
    }));

    const productBudget = computeRemainingSitemapBudget(
      coreEntries.length + storeEntries.length,
      SITEMAP_MAX_URLS,
    );

    const products =
      productBudget > 0
        ? await prisma.product.findMany({
            where: {
              availability: true,
              adminUnlistedAt: null,
              store: {
                maintenanceMode: false,
                suspendedAt: null,
              },
            },
            select: {
              slug: true,
              updatedAt: true,
              store: { select: { slug: true } },
            },
            orderBy: { updatedAt: "desc" },
            take: productBudget,
          })
        : [];

    const productEntries: MetadataRoute.Sitemap = products.map((product) => ({
      url: productCanonicalUrl(product.store.slug, product.slug),
      lastModified: product.updatedAt,
      changeFrequency: "daily",
      priority: 0.7,
    }));

    return enforceSitemapUrlCap(
      [...coreEntries, ...storeEntries, ...productEntries],
      SITEMAP_MAX_URLS,
    );
  } catch (error) {
    console.error("Failed to generate dynamic sitemap:", error);
    return enforceSitemapUrlCap(coreEntries, SITEMAP_MAX_URLS);
  }
}
