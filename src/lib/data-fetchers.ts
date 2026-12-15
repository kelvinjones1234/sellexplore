// src/lib/data-fetchers.ts
// Focused storefront data access layer:
// - Public traffic reads from `@/src/lib/cache/queries` (tagged, zero cookies/auth).
// - Authenticated owner `?preview=1` traffic bypasses the Data Cache and loads
//   live draft designs/products directly from Prisma.
// - Seller dashboard builder uses `getStoreForBuilder` (uncached).

import { cache } from "react";
import { prisma } from "@/src/lib/prisma";
import {
  applyDefaultTemplateFallback,
  getCachedExploreAllStores as _getCachedExploreAllStores,
  getCachedExploreFallback as _getCachedExploreFallback,
  getCachedExploreFeed as _getCachedExploreFeed,
  getCachedExploreStoresByNiche as _getCachedExploreStoresByNiche,
  getCachedPlatformTemplates as _getCachedPlatformTemplates,
  getCachedStoreCategories as _getCachedStoreCategories,
  getCachedStoreDeliveryAreas as _getCachedStoreDeliveryAreas,
  getCachedStoreDesign as _getCachedStoreDesign,
  getCachedStoreProductBySlug as _getCachedStoreProductBySlug,
  getCachedStoreProducts as _getCachedStoreProducts,
  getCachedStoreShellBySlug as _getCachedStoreShellBySlug,
} from "@/src/lib/cache/queries";
import { migrateGlobalTemplate, migrateNavigation } from "@/src/lib/schema-version";
import { isPreviewRequest, resolvePreviewThemeId } from "@/src/lib/preview";
import { DEFAULT_TEMPLATE_ID, getTemplateManifest } from "@/src/templates/manifests";
import { isOS2Manifest, type StorefrontStoreData } from "@/src/templates/template.types";
import type {
  CachedProductDetailResult,
  PublicStoreCategory,
  PublicStoreDesign,
  PublicStoreProduct,
  PublicStoreShell,
} from "@/src/lib/cache/queries";

export const getCachedStoreShellBySlug = cache(_getCachedStoreShellBySlug);
export const getCachedStoreDesign = cache(_getCachedStoreDesign);
export const getCachedStoreProducts = cache(_getCachedStoreProducts);
export const getCachedStoreProductBySlug = cache(_getCachedStoreProductBySlug);
export const getCachedStoreCategories = cache(_getCachedStoreCategories);
export const getCachedStoreDeliveryAreas = cache(_getCachedStoreDeliveryAreas);
export const getCachedExploreFeed = cache(_getCachedExploreFeed);
export const getCachedExploreFallback = cache(_getCachedExploreFallback);
export const getCachedExploreAllStores = cache(_getCachedExploreAllStores);
export const getCachedExploreStoresByNiche = cache(
  _getCachedExploreStoresByNiche,
);
export const getCachedPlatformTemplates = cache(_getCachedPlatformTemplates);

export type {
  PublicStoreShell,
  PublicStoreDesign,
  PublicStoreProduct,
  PublicStoreCategory,
  PublicDeliveryArea,
  CachedProductDetailResult,
  CachedPlatformTemplate,
} from "@/src/lib/cache/queries";

const BUILDER_PRODUCT_SELECT = {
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
    select: { id: true, options: true },
  },
} as const;

const BUILDER_CATEGORY_SELECT = {
  id: true,
  name: true,
  slug: true,
  description: true,
  image: true,
} as const;

/**
 * Uncached StoreTheme preview loader used when an authenticated store owner
 * opens `/?previewThemeId=<uuid>` for any Draft or Published theme.
 */
export async function getLivePreviewStoreTheme(
  storeId: string,
  storeThemeId: string,
): Promise<PublicStoreDesign | null> {
  const theme = await prisma.storeTheme.findFirst({
    where: { id: storeThemeId, storeId },
    select: {
      id: true,
      templateSlug: true,
      schemaVersion: true,
      settingsData: true,
      navigation: true,
      headerGroup: true,
      footerGroup: true,
      pages: {
        select: {
          pageKey: true,
          route: true,
          title: true,
          isCustom: true,
          isPublished: true,
          templateJson: true,
          schemaVersion: true,
        },
      },
    },
  });

  if (!theme) return null;

  return {
    storeThemeId: theme.id,
    templateId: theme.templateSlug,
    engineVersion: 2,
    schemaVersion: theme.schemaVersion,
    globalTemplate: theme.settingsData ?? {},
    navigation: theme.navigation ?? [],
    headerGroup: theme.headerGroup ?? {},
    footerGroup: theme.footerGroup ?? {},
    pages: theme.pages.map((p) => ({
      pageKey: p.pageKey,
      route: p.route,
      name: p.title,
      layout: p.templateJson ?? {},
      isCustom: p.isCustom,
      isPublished: p.isPublished,
      schemaVersion: p.schemaVersion,
    })),
  };
}

/**
 * Unified storefront design loader resolving either:
 * 1. An owner-verified `?previewThemeId=<uuid>` (specific Draft or Live StoreTheme)
 * 2. Owner-verified `?preview=1` uncached live theme (`getLiveDraftStoreDesign`)
 * 3. Tagged Data Cache public design (`getCachedStoreDesign`)
 */
export async function resolveStorefrontDesign(
  storeId: string,
  options: {
    previewParam?: string | string[] | undefined;
    previewThemeIdParam?: string | string[] | null | undefined;
  },
): Promise<{
  design: PublicStoreDesign;
  isDraftPreview: boolean;
  previewThemeId: string | null;
}> {
  const verifiedThemeId = await resolvePreviewThemeId(
    storeId,
    options.previewThemeIdParam,
  );
  if (verifiedThemeId) {
    const themeDesign = await getLivePreviewStoreTheme(storeId, verifiedThemeId);
    if (themeDesign) {
      return {
        design: themeDesign,
        isDraftPreview: true,
        previewThemeId: verifiedThemeId,
      };
    }
  }

  const isOwnerPreview = await isPreviewRequest(
    storeId,
    options.previewParam,
  );
  let design: PublicStoreDesign = isOwnerPreview
    ? await getLiveDraftStoreDesign(storeId)
    : await getCachedStoreDesign(storeId);

  // Enforce wall-clock Pro plan expiry even if cached entry has not yet been invalidated
  if (
    !isOwnerPreview &&
    design.isProTheme &&
    design.proPlanExpiresAt &&
    new Date(design.proPlanExpiresAt).getTime() <= Date.now()
  ) {
    design = applyDefaultTemplateFallback(design, "PRO_PLAN_EXPIRED");
  }

  return {
    design,
    isDraftPreview: isOwnerPreview,
    previewThemeId: null,
  };
}

/**
 * Uncached live StoreTheme loader used when owner `?preview=1` is verified.
 */
export async function getLiveDraftStoreDesign(
  storeId: string,
): Promise<PublicStoreDesign> {
  const publishedTheme = await prisma.storeTheme.findFirst({
    where: { storeId, status: "PUBLISHED" },
    select: {
      id: true,
      templateSlug: true,
      schemaVersion: true,
      settingsData: true,
      navigation: true,
      headerGroup: true,
      footerGroup: true,
      pages: {
        select: {
          pageKey: true,
          route: true,
          title: true,
          isCustom: true,
          isPublished: true,
          templateJson: true,
          schemaVersion: true,
        },
      },
    },
  });

  if (publishedTheme) {
    return {
      storeThemeId: publishedTheme.id,
      templateId: publishedTheme.templateSlug,
      engineVersion: 2,
      schemaVersion: publishedTheme.schemaVersion,
      globalTemplate: publishedTheme.settingsData ?? {},
      navigation: publishedTheme.navigation ?? [],
      headerGroup: publishedTheme.headerGroup ?? {},
      footerGroup: publishedTheme.footerGroup ?? {},
      pages: publishedTheme.pages.map((p) => ({
        pageKey: p.pageKey,
        route: p.route,
        name: p.title,
        layout: p.templateJson ?? {},
        isCustom: p.isCustom,
        isPublished: p.isPublished,
        schemaVersion: p.schemaVersion,
      })),
    };
  }

  const defaultManifest = getTemplateManifest(DEFAULT_TEMPLATE_ID);
  const os2Default = isOS2Manifest(defaultManifest) ? defaultManifest : null;
  return {
    storeThemeId: null,
    templateId: DEFAULT_TEMPLATE_ID,
    engineVersion: 2,
    schemaVersion: 2,
    globalTemplate: {},
    navigation: [],
    headerGroup: os2Default ? os2Default.defaultHeaderGroup : {},
    footerGroup: os2Default ? os2Default.defaultFooterGroup : {},
    pages: [],
  };
}

/**
 * Uncached product list used strictly when owner `?preview=1` is verified
 * so sellers can preview unavailable/draft items.
 */
async function _getLiveDraftStoreProducts(
  storeId: string,
): Promise<PublicStoreProduct[]> {
  const products = await prisma.product.findMany({
    where: { storeId, adminUnlistedAt: null },
    orderBy: { createdAt: "desc" },
    take: 200,
    select: BUILDER_PRODUCT_SELECT,
  });

  return products.map((p) => ({
    id: p.id,
    slug: p.slug,
    name: p.name,
    description: p.description ?? null,
    price: Number(p.price.toString()),
    discountPrice:
      p.discountPrice != null ? Number(p.discountPrice.toString()) : null,
    quantity: p.quantity,
    availability: p.availability,
    featured: Boolean(p.featured),
    hotDeal: Boolean(p.hotDeal),
    recent: Boolean(p.recent),
    categoryId: p.categoryId,
    createdAt: p.createdAt.toISOString(),
    images: p.images.map((img) => ({
      id: img.id,
      url: img.url,
      isThumbnail: Boolean(img.isThumbnail),
      order: img.order,
    })),
    category: p.category
      ? { id: p.category.id, name: p.category.name, slug: p.category.slug }
      : null,
    options: p.options.map((opt) => ({
      id: opt.id,
      options: [...opt.options],
    })),
  }));
}

export const getLiveDraftStoreProducts = cache(_getLiveDraftStoreProducts);

/**
 * Uncached product detail loader used strictly when owner `?preview=1` is verified.
 */
async function _getLiveDraftProductBySlug(
  storeId: string,
  productSlug: string,
): Promise<CachedProductDetailResult> {
  const product = await prisma.product.findUnique({
    where: { storeId_slug: { storeId, slug: productSlug } },
    select: {
      ...BUILDER_PRODUCT_SELECT,
      adminUnlistedAt: true,
    },
  });

  if (product) {
    if (product.adminUnlistedAt) {
      return { status: "unavailable", productName: product.name };
    }
    return {
      status: "found",
      product: {
        id: product.id,
        slug: product.slug,
        name: product.name,
        description: product.description ?? null,
        price: Number(product.price.toString()),
        discountPrice:
          product.discountPrice != null
            ? Number(product.discountPrice.toString())
            : null,
        quantity: product.quantity,
        availability: product.availability,
        featured: Boolean(product.featured),
        hotDeal: Boolean(product.hotDeal),
        recent: Boolean(product.recent),
        categoryId: product.categoryId,
        createdAt: product.createdAt.toISOString(),
        images: product.images.map((img) => ({
          id: img.id,
          url: img.url,
          isThumbnail: Boolean(img.isThumbnail),
          order: img.order,
        })),
        category: product.category
          ? {
              id: product.category.id,
              name: product.category.name,
              slug: product.category.slug,
            }
          : null,
        options: product.options.map((opt) => ({
          id: opt.id,
          options: [...opt.options],
        })),
      },
    };
  }

  const history = await prisma.productSlugHistory.findUnique({
    where: { storeId_slug: { storeId, slug: productSlug } },
    select: {
      product: {
        select: {
          name: true,
          slug: true,
          availability: true,
          adminUnlistedAt: true,
        },
      },
    },
  });

  if (history?.product?.adminUnlistedAt) {
    return { status: "unavailable", productName: history.product.name };
  }

  if (history?.product) {
    return {
      status: "redirect",
      targetSlug: history.product.slug,
      available: history.product.availability,
    };
  }

  return { status: "not_found" };
}

export const getLiveDraftProductBySlug = cache(_getLiveDraftProductBySlug);

/**
 * Authenticated seller builder fetch scoped by `ownerId`. Uncached.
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
      select: BUILDER_PRODUCT_SELECT,
    },
    categories: {
      orderBy: { createdAt: "desc" as const },
      take: 100,
      select: BUILDER_CATEGORY_SELECT,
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

/**
 * Builds a clean, leak-free `StorefrontStoreData` payload for RSC -> Client props
 * from split public shell, resolved design, and optional catalog collections.
 */
export function serializePublicStore(
  input: {
    shell: PublicStoreShell;
    design?: PublicStoreDesign | null;
    products?: PublicStoreProduct[];
    categories?: PublicStoreCategory[];
  },
  options: { isDraftPreview: boolean },
): StorefrontStoreData {
  const { shell, design, products, categories } = input;
  const { isDraftPreview } = options;

  let configuration: StorefrontStoreData["configuration"] = null;
  if (design) {
    const schemaVersion = design.schemaVersion;
    const activeTemplateId = design.templateId ?? null;
    const resolvedGlobalTemplate = migrateGlobalTemplate(
      design.globalTemplate ?? {},
      schemaVersion,
    );
    const liveNav = Array.isArray(design.navigation)
      ? (design.navigation as { label: string; href: string }[])
      : [];
    const resolvedNavigation = migrateNavigation(liveNav, schemaVersion);

    configuration = {
      templateId: activeTemplateId,
      schemaVersion,
      globalTemplate: resolvedGlobalTemplate,
      navigation: resolvedNavigation,
    };
  }

  const safeProducts = Array.isArray(products)
    ? products
        .filter((p) => isDraftPreview || p.availability !== false)
        .map((p) => ({
          id: p.id,
          slug: p.slug,
          name: p.name,
          description: p.description,
          price: p.price,
          discountPrice: p.discountPrice,
          quantity: p.quantity,
          availability: p.availability,
          featured: p.featured,
          hotDeal: p.hotDeal,
          recent: p.recent,
          categoryId: p.categoryId,
          createdAt: p.createdAt,
          images: p.images.map((img) => ({
            url: img.url,
            isThumbnail: img.isThumbnail,
          })),
          category: p.category
            ? { id: p.category.id, name: p.category.name, slug: p.category.slug }
            : null,
          options: p.options.map((o) => ({ id: o.id })),
        }))
    : undefined;

  const safeCategories = Array.isArray(categories)
    ? categories.map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        description: c.description,
        image: c.image,
      }))
    : undefined;

  return {
    id: shell.id,
    slug: shell.slug,
    store_name: shell.store_name,
    description: shell.description,
    logo: shell.logo,
    phone: shell.phone,
    contactEmail: shell.contactEmail,
    address: shell.address,
    socialLinks: shell.socialLinks,
    maintenanceMode: shell.maintenanceMode,
    configuration,
    ...(safeProducts !== undefined ? { products: safeProducts } : {}),
    ...(safeCategories !== undefined ? { categories: safeCategories } : {}),
  };
}
