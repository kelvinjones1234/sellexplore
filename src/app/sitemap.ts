import type { MetadataRoute } from "next";
import { prisma } from "@/src/lib/prisma";
import { getApexUrl, getProductUrl, getStoreUrl } from "@/src/lib/site";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const apexUrl = getApexUrl();
  const staticEntries: MetadataRoute.Sitemap = [
    { url: `${apexUrl}/`, changeFrequency: "daily", priority: 1 },
    { url: `${apexUrl}/explore`, changeFrequency: "hourly", priority: 0.9 },
    {
      url: `${apexUrl}/explore/stores`,
      changeFrequency: "daily",
      priority: 0.8,
    },
  ];

  try {
    const [stores, products] = await Promise.all([
      prisma.store.findMany({
        where: { maintenanceMode: false, suspendedAt: null },
        select: { slug: true, updatedAt: true },
        orderBy: { updatedAt: "desc" },
        take: 1000,
      }),
      prisma.product.findMany({
        where: {
          availability: true,
          adminUnlistedAt: null,
          store: { maintenanceMode: false, suspendedAt: null },
        },
        select: {
          slug: true,
          updatedAt: true,
          store: { select: { slug: true } },
        },
        orderBy: { updatedAt: "desc" },
        take: 5000,
      }),
    ]);

    const storeEntries: MetadataRoute.Sitemap = stores.map((store) => ({
      url: getStoreUrl(store.slug),
      lastModified: store.updatedAt,
      changeFrequency: "daily",
      priority: 0.8,
    }));

    const productEntries: MetadataRoute.Sitemap = products.map((product) => ({
      url: getProductUrl(product.store.slug, product.slug),
      lastModified: product.updatedAt,
      changeFrequency: "daily",
      priority: 0.7,
    }));

    return [...staticEntries, ...storeEntries, ...productEntries];
  } catch (error) {
    console.error("Failed to generate dynamic sitemap:", error);
    return staticEntries;
  }
}
