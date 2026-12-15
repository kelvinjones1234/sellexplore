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
import { getTemplateManifest } from "@/src/templates/manifests";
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

export interface LiveDraftDesign extends PublicStoreDesign {
  draftTemplateId: string | null;
  draftGlobalTemplate: unknown;
  draftNavigation: unknown;
  pages: {
    pageKey?: string;
    route: string;
    name: string;
    layout: unknown;
    draftLayout: unknown;
    isCustom?: boolean;
    isPublished?: boolean;
    schemaVersion: number;
  }[];
}

export function isLiveDraftDesign(
  design: PublicStoreDesign | LiveDraftDesign,
): design is LiveDraftDesign {
  return "draftTemplateId" in design;
}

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
      engineVersion: true,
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

  const manifest = getTemplateManifest(theme.templateSlug);
  return {
    storeThemeId: theme.id,
    templateId: theme.templateSlug,
    engineVersion: isOS2Manifest(manifest)
      ? 2
      : theme.engineVersion === 2
        ? 2
        : 1,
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
 * 2. Legacy owner-verified `?preview=1` draft (`getLiveDraftStoreDesign`)
 * 3. Tagged Data Cache public design (`getCachedStoreDesign`)
 */
export async function resolveStorefrontDesign(
  storeId: string,
  options: {
    previewParam?: string | string[] | undefined;
    previewThemeIdParam?: string | string[] | null | undefined;
  },
): Promise<{
  design: PublicStoreDesign | LiveDraftDesign;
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

  const isLegacyDraftPreview = await isPreviewRequest(
    storeId,
    options.previewParam,
  );
  let design: PublicStoreDesign | LiveDraftDesign = isLegacyDraftPreview
    ? await getLiveDraftStoreDesign(storeId)
    : await getCachedStoreDesign(storeId);

  // Enforce wall-clock Pro plan expiry even if cached entry has not yet been invalidated
  if (
    !isLegacyDraftPreview &&
    design.isProTheme &&
    design.proPlanExpiresAt &&
    new Date(design.proPlanExpiresAt).getTime() <= Date.now()
  ) {
    design = applyDefaultTemplateFallback(design, "PRO_PLAN_EXPIRED");
  }

  return {
    design,
    isDraftPreview: isLegacyDraftPreview,
    previewThemeId: null,
  };
}

/**
 * Uncached live draft design loader used strictly when owner `?preview=1` is verified.
 */
export async function getLiveDraftStoreDesign(
  storeId: string,
): Promise<LiveDraftDesign> {
  const [config, publishedTheme] = await Promise.all([
    prisma.storeConfiguration.findUnique({
      where: { storeId },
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
            schemaVersion: true,
          },
        },
      },
    }),
    prisma.storeTheme.findFirst({
      where: { storeId, status: "PUBLISHED" },
      select: {
        id: true,
        templateSlug: true,
        engineVersion: true,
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
    }),
  ]);

  const publishedThemeIsOS2 =
    Boolean(publishedTheme) &&
    isOS2Manifest(getTemplateManifest(publishedTheme!.templateSlug));

  if (publishedTheme && publishedThemeIsOS2) {
    return {
      storeThemeId: publishedTheme.id,
      templateId: publishedTheme.templateSlug,
      draftTemplateId: publishedTheme.templateSlug,
      engineVersion: 2,
      schemaVersion: publishedTheme.schemaVersion,
      globalTemplate: publishedTheme.settingsData ?? {},
      draftGlobalTemplate: publishedTheme.settingsData ?? {},
      navigation: publishedTheme.navigation ?? [],
      draftNavigation: publishedTheme.navigation ?? [],
      headerGroup: publishedTheme.headerGroup ?? {},
      footerGroup: publishedTheme.footerGroup ?? {},
      pages: publishedTheme.pages.map((p) => ({
        pageKey: p.pageKey,
        route: p.route,
        name: p.title,
        layout: p.templateJson ?? {},
        draftLayout: p.templateJson ?? {},
        isCustom: p.isCustom,
        isPublished: p.isPublished,
        schemaVersion: p.schemaVersion,
      })),
    };
  }

  if (!config) {
    return {
      storeThemeId: null,
      templateId: null,
      engineVersion: 1,
      draftTemplateId: null,
      schemaVersion: 1,
      globalTemplate: {},
      navigation: [],
      headerGroup: {},
      footerGroup: {},
      draftGlobalTemplate: {},
      draftNavigation: [],
      pages: [],
    };
  }

  return {
    storeThemeId: null,
    templateId: config.templateId ?? null,
    engineVersion: 1,
    draftTemplateId: config.draftTemplateId ?? null,
    schemaVersion: config.schemaVersion,
    globalTemplate: config.globalTemplate ?? {},
    navigation: config.navigation ?? [],
    headerGroup: {},
    footerGroup: {},
    draftGlobalTemplate: config.draftGlobalTemplate ?? {},
    draftNavigation: config.draftNavigation ?? [],
    pages: config.pages.map((p) => ({
      route: p.route,
      name: p.name,
      layout: p.layout ?? {},
      draftLayout: p.draftLayout ?? {},
      schemaVersion: p.schemaVersion,
    })),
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
    design?: PublicStoreDesign | LiveDraftDesign | null;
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
    const isLiveDraftDesign =
      isDraftPreview && "draftTemplateId" in design;

    const activeTemplateId =
      (isLiveDraftDesign
        ? design.draftTemplateId || design.templateId
        : design.templateId) ?? null;

    const liveGlobal = design.globalTemplate ?? {};
    const draftGlobal =
      isLiveDraftDesign && "draftGlobalTemplate" in design
        ? design.draftGlobalTemplate
        : undefined;
    const hasNonEmptyDraftGlobal =
      draftGlobal &&
      typeof draftGlobal === "object" &&
      !Array.isArray(draftGlobal) &&
      Object.keys(draftGlobal as object).length > 0;

    const resolvedGlobalTemplate = migrateGlobalTemplate(
      isLiveDraftDesign && hasNonEmptyDraftGlobal ? draftGlobal : liveGlobal,
      schemaVersion,
    );

    const liveNav = Array.isArray(design.navigation)
      ? (design.navigation as { label: string; href: string }[])
      : [];
    const draftNav =
      isLiveDraftDesign &&
      "draftNavigation" in design &&
      Array.isArray(design.draftNavigation) &&
      design.draftNavigation.length > 0
        ? (design.draftNavigation as { label: string; href: string }[])
        : undefined;

    const resolvedNavigation = migrateNavigation(
      draftNav ?? liveNav,
      schemaVersion,
    );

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
