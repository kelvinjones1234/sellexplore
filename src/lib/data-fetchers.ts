// src/lib/data-fetchers.ts
import { cache } from "react";
import { prisma } from "@/src/lib/prisma";
import { migrateGlobalTemplate, migrateNavigation } from "@/src/lib/schema-version";
import { pickDraftOrLive, pickDraftOrLiveArray } from "@/src/lib/preview";
import type { StorefrontStoreData } from "@/src/templates/template.types";

const STORE_SHELL_SELECT = {
  id: true,
  slug: true,
  store_name: true,
  description: true,
  logo: true,
  phone: true,
  contactEmail: true,
  address: true,
  socialLinks: true,
  ownerId: true,
  maintenanceMode: true,
  configuration: {
    select: {
      templateId: true,
      draftTemplateId: true,
      schemaVersion: true,
      globalTemplate: true,
      navigation: true,
      draftGlobalTemplate: true,
      draftNavigation: true,
      pages: {
        select: {
          route: true,
          name: true,
          layout: true,
          draftLayout: true,
        },
      },
    },
  },
} as const;

const STORE_PRODUCT_SELECT = {
  id: true,
  slug: true,
  name: true,
  description: true,
  price: true,
  discountPrice: true,
  quantity: true,
  availability: true,
  featured: true,
  hotDeal: true,
  recent: true,
  categoryId: true,
  createdAt: true,
  images: {
    orderBy: { order: "asc" as const },
    select: { id: true, url: true, isThumbnail: true, order: true },
  },
  category: {
    select: { id: true, name: true, slug: true },
  },
  options: {
    select: { id: true },
  },
} as const;

const STORE_CATEGORY_SELECT = {
  id: true,
  name: true,
  slug: true,
  description: true,
  image: true,
} as const;

/**
 * Lightweight request-memoized storefront shell lookup strictly by public `slug`.
 * Does NOT fetch catalog products/categories and does NOT swallow DB outages as 404.
 */
export const getCachedStoreShell = cache(async (slug: string) => {
  if (!slug || typeof slug !== "string") return null;
  return prisma.store.findUnique({
    where: { slug },
    select: STORE_SHELL_SELECT,
  });
});

/**
 * Request-memoized storefront shell + available catalog lookup strictly by public `slug`.
 */
export const getCachedStoreCatalog = cache(async (slug: string) => {
  const shell = await getCachedStoreShell(slug);
  if (!shell) return null;

  const [products, categories] = await Promise.all([
    prisma.product.findMany({
      where: { storeId: shell.id, availability: true },
      orderBy: { createdAt: "desc" },
      take: 200,
      select: STORE_PRODUCT_SELECT,
    }),
    prisma.productCategory.findMany({
      where: { storeId: shell.id },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: STORE_CATEGORY_SELECT,
    }),
  ]);

  return {
    ...shell,
    products,
    categories,
  };
});

/**
 * Authenticated seller builder fetch scoped by `ownerId`. Replaces the legacy
 * triple store fetch on `/dashboard/template/[templateId]`.
 */
export async function getStoreForBuilder(
  ownerId: string,
  preferredStoreId?: string | null,
) {
  const builderSelect = {
    id: true,
    slug: true,
    store_name: true,
    description: true,
    logo: true,
    contactEmail: true,
    phone: true,
    address: true,
    socialLinks: true,
    products: {
      orderBy: { createdAt: "desc" as const },
      take: 200,
      select: STORE_PRODUCT_SELECT,
    },
    categories: {
      orderBy: { createdAt: "desc" as const },
      take: 100,
      select: STORE_CATEGORY_SELECT,
    },
  } as const;

  if (preferredStoreId) {
    const matched = await prisma.store.findFirst({
      where: { id: preferredStoreId, ownerId },
      select: builderSelect,
    });
    if (matched) return matched;
  }

  return prisma.store.findFirst({
    where: { ownerId },
    orderBy: { createdAt: "asc" },
    select: builderSelect,
  });
}

type SerializableStoreInput = {
  id: string;
  slug: string;
  store_name: string;
  description?: string | null;
  logo?: string | null;
  phone?: string | null;
  contactEmail?: string | null;
  address?: string | null;
  socialLinks?: unknown;
  maintenanceMode?: boolean;
  configuration?: {
    templateId?: string | null;
    draftTemplateId?: string | null;
    schemaVersion?: number;
    globalTemplate?: unknown;
    navigation?: unknown;
    draftGlobalTemplate?: unknown;
    draftNavigation?: unknown;
  } | null;
  products?: Array<{
    id: string;
    slug?: string | null;
    name: string;
    description?: string | null;
    price?: { toString(): string } | number | null;
    discountPrice?: { toString(): string } | number | null;
    quantity?: number;
    availability?: boolean;
    featured?: boolean;
    hotDeal?: boolean;
    recent?: boolean;
    categoryId?: string | null;
    createdAt?: Date | string;
    images?: Array<{ id?: string; url: string; isThumbnail: boolean; order?: number }>;
    category?: { id?: string; name: string; slug?: string | null } | null;
    options?: Array<{ id?: string }>;
  }>;
  categories?: Array<{
    id: string;
    name: string;
    slug?: string | null;
    description?: string | null;
    image?: string | null;
  }>;
};

/**
 * Strips sensitive owner/internal fields, unpublished draft payloads (when not in
 * owner preview), unavailable products, and Prisma.Decimal instances before passing
 * store data across the RSC -> Client boundary.
 */
export function serializePublicStore(
  store: SerializableStoreInput,
  options: { isDraftPreview: boolean },
): StorefrontStoreData {
  const { isDraftPreview } = options;
  const config = store.configuration;
  const schemaVersion = config?.schemaVersion;

  const resolvedGlobalTemplate = config
    ? migrateGlobalTemplate(
        isDraftPreview
          ? pickDraftOrLive(config.draftGlobalTemplate, config.globalTemplate ?? {})
          : (config.globalTemplate ?? {}),
        schemaVersion,
      )
    : undefined;

  const liveNav = Array.isArray(config?.navigation)
    ? (config.navigation as { label: string; href: string }[])
    : [];
  const draftNav = Array.isArray(config?.draftNavigation)
    ? (config.draftNavigation as { label: string; href: string }[])
    : undefined;

  const resolvedNavigation = config
    ? migrateNavigation(
        isDraftPreview ? pickDraftOrLiveArray(draftNav, liveNav) : liveNav,
        schemaVersion,
      )
    : undefined;

  const activeTemplateId =
    (isDraftPreview
      ? config?.draftTemplateId || config?.templateId
      : config?.templateId) ?? null;

  const safeProducts = Array.isArray(store.products)
    ? store.products
        .filter((p) => isDraftPreview || p.availability !== false)
        .map((p) => ({
          id: p.id,
          slug: p.slug ?? "",
          name: p.name,
          description: p.description ?? null,
          price: p.price != null ? Number(p.price.toString()) : 0,
          discountPrice:
            p.discountPrice != null ? Number(p.discountPrice.toString()) : null,
          quantity: p.quantity ?? 0,
          availability: p.availability ?? true,
          featured: Boolean(p.featured),
          hotDeal: Boolean(p.hotDeal),
          recent: Boolean(p.recent),
          categoryId: p.categoryId ?? "",
          createdAt:
            p.createdAt instanceof Date
              ? p.createdAt.toISOString()
              : (p.createdAt ?? ""),
          images: (p.images ?? []).map((img) => ({
            url: img.url,
            isThumbnail: Boolean(img.isThumbnail),
          })),
          category: p.category
            ? { id: p.category.id, name: p.category.name, slug: p.category.slug ?? null }
            : null,
          options: (p.options ?? []).map((o) => ({ id: o.id ?? "" })),
        }))
    : undefined;

  const safeCategories = Array.isArray(store.categories)
    ? store.categories.map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug ?? null,
        description: c.description ?? null,
        image: c.image ?? null,
      }))
    : undefined;

  return {
    id: store.id,
    slug: store.slug,
    store_name: store.store_name,
    description: store.description ?? null,
    logo: store.logo ?? null,
    phone: store.phone ?? null,
    contactEmail: store.contactEmail ?? null,
    address: store.address ?? null,
    socialLinks: store.socialLinks ?? null,
    maintenanceMode: Boolean(store.maintenanceMode),
    configuration: config
      ? {
          templateId: activeTemplateId,
          schemaVersion,
          globalTemplate: resolvedGlobalTemplate,
          navigation: resolvedNavigation,
        }
      : null,
    ...(safeProducts !== undefined ? { products: safeProducts } : {}),
    ...(safeCategories !== undefined ? { categories: safeCategories } : {}),
  };
}
