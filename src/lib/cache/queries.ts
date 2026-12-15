// Pure, tenant-isolated Next.js Data Cache queries (`"use cache"`).
// RULES:
// 1. NEVER import or read cookies(), headers(), or auth/session helpers here.
// 2. Always key by explicit primitive arguments (storeId, slug, productSlug, etc.).
// 3. Strip ownerId, draft* JSON fields, and availability: false on public reads.
// 4. Convert all Prisma.Decimal and Date instances into plain numbers / ISO strings
//    before returning so cached entries are JSON-safe and compact.

import { cacheLife, cacheTag } from "next/cache";
import { prisma } from "@/src/lib/prisma";
import { slugify } from "@/src/lib/slugify";
import {
  DEFAULT_TEMPLATE_ID,
  getTemplateManifest,
  isRegisteredTemplate,
} from "@/src/templates/manifests";
import { isOS2Manifest } from "@/src/templates/template.types";
import type {
  AllStoresData,
  ExploreBannerItem,
  ExploreFeaturedProduct,
  ExploreNiche,
  ExplorePageData,
  ExploreStore,
} from "@/src/actions/explore.actions";
import { CACHE_TAGS } from "./tags";
import { normalizeExploreConfig } from "@/src/lib/admin/explore-shared";
import {
  DEFAULT_PLATFORM_SETTINGS,
  PLATFORM_SETTINGS_ID,
} from "@/src/lib/platform-settings-shared";
import {
  computeSubscriptionStatus,
  type StorePlanStatusValue,
  type StorePlanValue,
} from "@/src/lib/admin/subscriptions-shared";
import {
  validatePixelIds,
  type SanitizedPixelIds,
} from "@/src/lib/analytics/format";

function storeHasActiveProPixels(store: {
  plan: StorePlanValue;
  planStatus: string | null;
  planExpiresAt: Date | null;
}): boolean {
  if (store.plan !== "GROW" && store.plan !== "PRO") return false;
  const status = computeSubscriptionStatus({
    plan: store.plan,
    planStatus: (store.planStatus as StorePlanStatusValue) || "ACTIVE",
    planExpiresAt: store.planExpiresAt ?? null,
  });
  return (
    status === "active" ||
    status === "expiring_soon" ||
    status === "manual_override"
  );
}

export interface PublicStoreShell {
  id: string;
  slug: string;
  store_name: string;
  description: string | null;
  about: string | null;
  location: string | null;
  logo: string | null;
  coverImage: string | null;
  phone: string | null;
  contactEmail: string | null;
  address: string | null;
  socialLinks: unknown;
  maintenanceMode: boolean;
  suspendedAt: string | null;
  isVerified: boolean;
  plan: "FREE" | "GROW" | "PRO";
  pixels: SanitizedPixelIds;
}

export interface PublicStorePageLayout {
  pageKey?: string;
  route: string;
  name: string;
  layout: unknown;
  isCustom?: boolean;
  isPublished?: boolean;
  schemaVersion: number;
}

export interface PublicStoreDesign {
  storeThemeId?: string | null;
  templateId: string | null;
  engineVersion: 1 | 2;
  schemaVersion: number;
  globalTemplate: unknown;
  navigation: unknown;
  headerGroup?: unknown;
  footerGroup?: unknown;
  pages: PublicStorePageLayout[];
  fallbackReason?: "PRO_PLAN_EXPIRED" | "TEMPLATE_UNREGISTERED" | null;
  isProTheme?: boolean;
  proPlanExpiresAt?: string | null;
}

/**
 * Pure runtime fallback to `default-template` preserving the merchant's
 * brand tokens (`globalTemplate`), navigation, and published custom-page routes
 * without mutating database records or throwing on buyer visits.
 */
export function applyDefaultTemplateFallback(
  design: PublicStoreDesign,
  reason: "PRO_PLAN_EXPIRED" | "TEMPLATE_UNREGISTERED",
): PublicStoreDesign {
  const defaultManifest = getTemplateManifest(DEFAULT_TEMPLATE_ID);
  const isV2Default = isOS2Manifest(defaultManifest);

  const preservedCustomPages: PublicStorePageLayout[] = design.pages
    .filter((p) => p.isCustom && p.isPublished !== false)
    .map((p) => ({
      pageKey: p.pageKey,
      route: p.route,
      name: p.name,
      layout: isV2Default ? defaultManifest.defaultCustomPageTemplate : {},
      isCustom: true,
      isPublished: true,
      schemaVersion: 2,
    }));

  return {
    storeThemeId: design.storeThemeId ?? null,
    templateId: DEFAULT_TEMPLATE_ID,
    engineVersion: 2,
    schemaVersion: 2,
    globalTemplate: design.globalTemplate ?? {},
    navigation: design.navigation ?? [],
    headerGroup: isV2Default ? defaultManifest.defaultHeaderGroup : {},
    footerGroup: isV2Default ? defaultManifest.defaultFooterGroup : {},
    pages: preservedCustomPages,
    fallbackReason: reason,
    isProTheme: false,
    proPlanExpiresAt: null,
  };
}

export interface PublicStoreProduct {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  price: number;
  discountPrice: number | null;
  quantity: number;
  availability: boolean;
  featured: boolean;
  hotDeal: boolean;
  recent: boolean;
  categoryId: string;
  createdAt: string;
  images: { id: string; url: string; isThumbnail: boolean; order: number }[];
  category: { id: string; name: string; slug: string } | null;
  options: { id: string; options: string[] }[];
}

export interface PublicStoreCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  image: string | null;
}

export interface PublicDeliveryArea {
  id: string;
  location: string;
  deliveryFee: number;
}

export type CachedProductDetailResult =
  | { status: "not_found" }
  | { status: "unavailable"; productName: string }
  | { status: "redirect"; targetSlug: string; available: boolean }
  | { status: "found"; product: PublicStoreProduct };

export interface CachedPlatformTemplate {
  id: string;
  name: string;
  slug: string;
  category: string;
  thumbnail: string;
  isPro: boolean;
  isNew: boolean;
  engineVersion: 1 | 2;
}

function resolveImageUrl(src: string | null | undefined): string | null {
  if (!src) return null;
  const trimmed = src.trim();
  return trimmed || null;
}

function formatNiche(niche: { name: string; description: string }): string {
  return niche.description
    ? `${niche.name}; ${niche.description}`
    : niche.name;
}

function getThumbnail(
  images: { url: string; isThumbnail: boolean }[],
): string | null {
  const thumbnail = images.find((img) => img.isThumbnail)?.url || images[0]?.url;
  return resolveImageUrl(thumbnail);
}

/**
 * Lightweight slug -> store shell lookup. Strips `ownerId` and all draft fields.
 */
export async function getCachedStoreShellBySlug(
  slug: string,
): Promise<PublicStoreShell | null> {
  "use cache";
  cacheLife("max");
  cacheTag(CACHE_TAGS.storeBySlug(slug));

  if (!slug || typeof slug !== "string") return null;

  const store = await prisma.store.findUnique({
    where: { slug },
    select: {
      id: true,
      slug: true,
      store_name: true,
      description: true,
      about: true,
      location: true,
      logo: true,
      coverImage: true,
      phone: true,
      contactEmail: true,
      address: true,
      socialLinks: true,
      maintenanceMode: true,
      suspendedAt: true,
      isVerified: true,
      plan: true,
      planStatus: true,
      planExpiresAt: true,
      metaPixelId: true,
      tiktokPixelId: true,
      ga4MeasurementId: true,
    },
  });

  if (!store) return null;

  cacheTag(CACHE_TAGS.storeConfig(store.id));

  const hasProPixels = storeHasActiveProPixels({
    plan: store.plan as StorePlanValue,
    planStatus: store.planStatus,
    planExpiresAt: store.planExpiresAt,
  });
  const validatedPixels = validatePixelIds({
    metaPixelId: store.metaPixelId,
    tiktokPixelId: store.tiktokPixelId,
    ga4MeasurementId: store.ga4MeasurementId,
  });

  return {
    id: store.id,
    slug: store.slug,
    store_name: store.store_name,
    description: store.description ?? null,
    about: store.about ?? null,
    location: store.location ?? null,
    logo: store.logo ?? null,
    coverImage: store.coverImage ?? null,
    phone: store.phone ?? null,
    contactEmail: store.contactEmail ?? null,
    address: store.address ?? null,
    socialLinks: store.socialLinks ?? null,
    maintenanceMode: Boolean(store.maintenanceMode),
    suspendedAt: store.suspendedAt ? store.suspendedAt.toISOString() : null,
    isVerified: Boolean(store.isVerified),
    plan: store.plan,
    pixels: hasProPixels
      ? validatedPixels.values
      : { metaPixelId: null, tiktokPixelId: null, ga4MeasurementId: null },
  };
}

/**
 * Published theme, navigation, and page layouts for a store.
 * Reads the active `PUBLISHED` StoreTheme first, gracefully falling back to
 * legacy StoreConfiguration when a store has not yet been backfilled.
 * Excludes all `draft*` columns.
 */
export async function getCachedStoreDesign(
  storeId: string,
): Promise<PublicStoreDesign> {
  "use cache";
  cacheLife("max");
  cacheTag(
    CACHE_TAGS.storeConfig(storeId),
    CACHE_TAGS.storePages(storeId),
    CACHE_TAGS.platformTemplates(),
  );

  const [publishedTheme, storePlan] = await Promise.all([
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
          where: { isPublished: true },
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
    prisma.store.findUnique({
      where: { id: storeId },
      select: {
        plan: true,
        planStatus: true,
        planExpiresAt: true,
      },
    }),
  ]);

  const hasActiveProPlan = storePlan
    ? storeHasActiveProPixels({
        plan: storePlan.plan as StorePlanValue,
        planStatus: storePlan.planStatus,
        planExpiresAt: storePlan.planExpiresAt,
      })
    : false;
  const planExpiresAtIso = storePlan?.planExpiresAt
    ? storePlan.planExpiresAt.toISOString()
    : null;

  if (publishedTheme) {
    const baseDesign: PublicStoreDesign = {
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

    if (!isRegisteredTemplate(publishedTheme.templateSlug)) {
      return applyDefaultTemplateFallback(baseDesign, "TEMPLATE_UNREGISTERED");
    }

    const manifest = getTemplateManifest(publishedTheme.templateSlug);
    const dbTemplate = await prisma.template.findUnique({
      where: { slug: publishedTheme.templateSlug },
      select: { isPro: true },
    });
    const isProTheme = dbTemplate?.isPro ?? manifest.accessTier === "pro";

    if (isProTheme && !hasActiveProPlan) {
      return applyDefaultTemplateFallback(baseDesign, "PRO_PLAN_EXPIRED");
    }

    return {
      ...baseDesign,
      engineVersion: isOS2Manifest(manifest) ? 2 : 1,
      fallbackReason: null,
      isProTheme,
      proPlanExpiresAt: isProTheme ? planExpiresAtIso : null,
    };
  }

  const config = await prisma.storeConfiguration.findUnique({
    where: { storeId },
    select: {
      templateId: true,
      schemaVersion: true,
      globalTemplate: true,
      navigation: true,
      pages: {
        select: {
          route: true,
          name: true,
          layout: true,
          schemaVersion: true,
        },
      },
    },
  });

  if (!config) {
    return {
      storeThemeId: null,
      templateId: DEFAULT_TEMPLATE_ID,
      engineVersion: 2,
      schemaVersion: 1,
      globalTemplate: {},
      navigation: [],
      headerGroup: {},
      footerGroup: {},
      pages: [],
      fallbackReason: null,
      isProTheme: false,
      proPlanExpiresAt: null,
    };
  }

  const legacySlug = config.templateId || DEFAULT_TEMPLATE_ID;
  const legacyDesign: PublicStoreDesign = {
    storeThemeId: null,
    templateId: legacySlug,
    engineVersion: 1,
    schemaVersion: config.schemaVersion,
    globalTemplate: config.globalTemplate ?? {},
    navigation: config.navigation ?? [],
    headerGroup: {},
    footerGroup: {},
    pages: config.pages.map((p) => ({
      route: p.route,
      name: p.name,
      layout: p.layout ?? {},
      schemaVersion: p.schemaVersion,
    })),
  };

  if (!isRegisteredTemplate(legacySlug)) {
    return applyDefaultTemplateFallback(legacyDesign, "TEMPLATE_UNREGISTERED");
  }

  const legacyManifest = getTemplateManifest(legacySlug);
  const legacyDbTemplate = await prisma.template.findUnique({
    where: { slug: legacySlug },
    select: { isPro: true },
  });
  const legacyIsPro =
    legacyDbTemplate?.isPro ?? legacyManifest.accessTier === "pro";

  if (legacyIsPro && !hasActiveProPlan) {
    return applyDefaultTemplateFallback(legacyDesign, "PRO_PLAN_EXPIRED");
  }

  return {
    ...legacyDesign,
    fallbackReason: null,
    isProTheme: legacyIsPro,
    proPlanExpiresAt: legacyIsPro ? planExpiresAtIso : null,
  };
}

/**
 * Available public catalog products for a store (bounded, Decimals converted).
 */
export async function getCachedStoreProducts(
  storeId: string,
): Promise<PublicStoreProduct[]> {
  "use cache";
  cacheLife("max");
  cacheTag(
    CACHE_TAGS.storeProducts(storeId),
    CACHE_TAGS.storeCategories(storeId),
  );

  const products = await prisma.product.findMany({
    where: { storeId, availability: true, adminUnlistedAt: null },
    orderBy: { createdAt: "desc" },
    take: 200,
    select: {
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
        orderBy: { order: "asc" },
        select: { id: true, url: true, isThumbnail: true, order: true },
      },
      category: {
        select: { id: true, name: true, slug: true },
      },
      options: {
        select: { id: true, options: true },
      },
    },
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

/**
 * Single public product detail lookup by (storeId, productSlug) with slug-history fallback.
 * Keyed strictly by its own product tag + category tag so unrelated product writes
 * never evict other product pages.
 */
export async function getCachedStoreProductBySlug(
  storeId: string,
  productSlug: string,
): Promise<CachedProductDetailResult> {
  "use cache";
  cacheLife("max");
  cacheTag(
    CACHE_TAGS.storeProduct(storeId, productSlug),
    CACHE_TAGS.storeCategories(storeId),
  );

  const product = await prisma.product.findUnique({
    where: {
      storeId_slug: { storeId, slug: productSlug },
    },
    select: {
      id: true,
      slug: true,
      name: true,
      description: true,
      price: true,
      discountPrice: true,
      quantity: true,
      availability: true,
      adminUnlistedAt: true,
      featured: true,
      hotDeal: true,
      recent: true,
      categoryId: true,
      createdAt: true,
      images: {
        orderBy: { order: "asc" },
        select: { id: true, url: true, isThumbnail: true, order: true },
      },
      category: { select: { id: true, name: true, slug: true } },
      options: { select: { id: true, options: true } },
    },
  });

  if (product) {
    if (product.adminUnlistedAt) {
      return { status: "unavailable", productName: product.name };
    }
    if (!product.availability) {
      return { status: "not_found" };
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
    where: {
      storeId_slug: { storeId, slug: productSlug },
    },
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

  if (history?.product && history.product.availability) {
    cacheTag(CACHE_TAGS.storeProduct(storeId, history.product.slug));
    return {
      status: "redirect",
      targetSlug: history.product.slug,
      available: history.product.availability,
    };
  }

  return { status: "not_found" };
}

/**
 * Product categories for a store.
 */
export async function getCachedStoreCategories(
  storeId: string,
): Promise<PublicStoreCategory[]> {
  "use cache";
  cacheLife("max");
  cacheTag(CACHE_TAGS.storeCategories(storeId));

  const categories = await prisma.productCategory.findMany({
    where: { storeId },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      image: true,
    },
  });

  return categories.map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    description: c.description ?? null,
    image: c.image ?? null,
  }));
}

/**
 * Active delivery areas for a store's public checkout.
 */
export async function getCachedStoreDeliveryAreas(
  storeId: string,
): Promise<PublicDeliveryArea[]> {
  "use cache";
  cacheLife("max");
  cacheTag(CACHE_TAGS.storeDeliveryAreas(storeId));

  const areas = await prisma.deliveryArea.findMany({
    where: { storeId, isActive: true },
    select: {
      id: true,
      location: true,
      deliveryFee: true,
    },
    orderBy: { location: "asc" },
  });

  return areas.map((area) => ({
    id: area.id,
    location: area.location,
    deliveryFee: Number(area.deliveryFee.toString()),
  }));
}

/**
 * Public Explore homepage feed (curated stores, niches, featured products, banners).
 */
interface ExplorePlatformRules {
  hideEmptyStores: boolean;
  minProductsForExplore: number;
  inactiveStoreHideDays: number;
}

async function readExplorePlatformRules(): Promise<ExplorePlatformRules> {
  try {
    const row = await prisma.platformSettings.findUnique({
      where: { id: PLATFORM_SETTINGS_ID },
      select: {
        hideEmptyStores: true,
        minProductsForExplore: true,
        inactiveStoreHideDays: true,
      },
    });
    if (!row) {
      return {
        hideEmptyStores: DEFAULT_PLATFORM_SETTINGS.hideEmptyStores,
        minProductsForExplore: DEFAULT_PLATFORM_SETTINGS.minProductsForExplore,
        inactiveStoreHideDays: DEFAULT_PLATFORM_SETTINGS.inactiveStoreHideDays,
      };
    }
    return row;
  } catch {
    return {
      hideEmptyStores: DEFAULT_PLATFORM_SETTINGS.hideEmptyStores,
      minProductsForExplore: DEFAULT_PLATFORM_SETTINGS.minProductsForExplore,
      inactiveStoreHideDays: DEFAULT_PLATFORM_SETTINGS.inactiveStoreHideDays,
    };
  }
}

function getInactiveCutoffDate(days: number, now: Date): Date | null {
  return days > 0 ? new Date(now.getTime() - days * 86_400_000) : null;
}

function shouldIncludeStoreInExplore(
  productCount: number,
  rules: ExplorePlatformRules,
): boolean {
  if (!rules.hideEmptyStores && rules.minProductsForExplore <= 1) {
    return true;
  }
  return productCount >= Math.max(1, rules.minProductsForExplore);
}

export async function getCachedExploreFeed(): Promise<ExplorePageData> {
  "use cache";
  cacheLife("max");
  cacheTag(CACHE_TAGS.exploreFeed());
  cacheTag(CACHE_TAGS.platformSettings());

  const now = new Date();
  const rules = await readExplorePlatformRules();
  const inactiveCutoff = getInactiveCutoffDate(rules.inactiveStoreHideDays, now);
  const storeActivityFilter = inactiveCutoff
    ? { updatedAt: { gte: inactiveCutoff } }
    : {};

  const [
    configRow,
    exploreCategoryRows,
    nicheRows,
    featuredStoreRows,
    featuredProductRows,
    bannerRows,
  ] = await Promise.all([
    prisma.exploreConfig.findUnique({ where: { id: "default" } }),
    prisma.exploreCategory.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        icon: true,
        imageUrl: true,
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
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      take: 50,
    }),
    prisma.niche.findMany({
      select: {
        id: true,
        name: true,
        description: true,
        _count: {
          select: {
            stores: {
              where: {
                maintenanceMode: false,
                suspendedAt: null,
                ...storeActivityFilter,
              },
            },
          },
        },
      },
      orderBy: { name: "asc" },
      take: 50,
    }),
    prisma.store.findMany({
      where: {
        isFeatured: true,
        maintenanceMode: false,
        suspendedAt: null,
        ...storeActivityFilter,
        OR: [{ featuredUntil: null }, { featuredUntil: { gt: now } }],
      },
      select: {
        id: true,
        store_name: true,
        slug: true,
        logo: true,
        location: true,
        niche: { select: { name: true, description: true } },
        products: {
          where: {
            availability: true,
            adminUnlistedAt: null,
            images: { some: {} },
          },
          select: {
            images: {
              orderBy: [{ isThumbnail: "desc" }, { order: "asc" }],
              take: 1,
              select: { url: true },
            },
          },
          orderBy: { createdAt: "desc" },
          take: 4,
        },
        _count: {
          select: {
            products: { where: { availability: true, adminUnlistedAt: null } },
          },
        },
      },
      orderBy: [
        { featuredOrder: { sort: "asc", nulls: "last" } },
        { createdAt: "desc" },
      ],
      take: 30,
    }),
    prisma.product.findMany({
      where: {
        availability: true,
        adminUnlistedAt: null,
        isFeatured: true,
        OR: [{ featuredUntil: null }, { featuredUntil: { gt: now } }],
        images: { some: {} },
        store: { maintenanceMode: false, suspendedAt: null },
      },
      select: {
        id: true,
        slug: true,
        name: true,
        price: true,
        discountPrice: true,
        exploreCategory: { select: { slug: true } },
        images: { select: { url: true, isThumbnail: true } },
        store: {
          select: {
            store_name: true,
            slug: true,
            niche: { select: { name: true } },
          },
        },
      },
      orderBy: [
        { featuredOrder: { sort: "asc", nulls: "last" } },
        { createdAt: "desc" },
      ],
      take: 24,
    }),
    prisma.exploreBanner.findMany({
      where: {
        is_active: true,
        AND: [
          { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
          { OR: [{ endsAt: null }, { endsAt: { gt: now } }] },
        ],
      },
      select: {
        id: true,
        media_type: true,
        file_url: true,
        caption: true,
        subcaption: true,
        ctaLabel: true,
        link: true,
        placement: true,
        order: true,
        startsAt: true,
        endsAt: true,
        caption_color: true,
        subcaption_color: true,
        button_color: true,
        text_color: true,
      },
      orderBy: { order: "asc" },
      take: 50,
    }),
  ]);

  const config = normalizeExploreConfig(
    configRow as unknown as Record<string, unknown> | null,
  );

  let combinedStoreRows = featuredStoreRows.filter((row) =>
    shouldIncludeStoreInExplore(row._count.products, rules),
  );
  if (
    config.autoBackfillStores &&
    combinedStoreRows.length < config.maxFeaturedStores
  ) {
    const needed = config.maxFeaturedStores - combinedStoreRows.length;
    const backfillStores = await prisma.store.findMany({
      where: {
        maintenanceMode: false,
        suspendedAt: null,
        ...storeActivityFilter,
        id: { notIn: combinedStoreRows.map((s) => s.id) },
      },
      select: {
        id: true,
        store_name: true,
        slug: true,
        logo: true,
        location: true,
        niche: { select: { name: true, description: true } },
        products: {
          where: {
            availability: true,
            adminUnlistedAt: null,
            images: { some: {} },
          },
          select: {
            images: {
              orderBy: [{ isThumbnail: "desc" }, { order: "asc" }],
              take: 1,
              select: { url: true },
            },
          },
          orderBy: { createdAt: "desc" },
          take: 4,
        },
        _count: {
          select: {
            products: { where: { availability: true, adminUnlistedAt: null } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: needed * 2,
    });
    const eligibleBackfill = backfillStores
      .filter((row) => shouldIncludeStoreInExplore(row._count.products, rules))
      .slice(0, needed);
    combinedStoreRows = [...combinedStoreRows, ...eligibleBackfill];
  }

  const productPoolTarget = Math.max(
    config.maxHeroProducts,
    config.maxSpotlightProducts,
    8,
  );
  let combinedProductRows = featuredProductRows;
  if (
    config.autoBackfillProducts &&
    combinedProductRows.length < productPoolTarget
  ) {
    const needed = productPoolTarget - combinedProductRows.length;
    const backfillProducts = await prisma.product.findMany({
      where: {
        availability: true,
        adminUnlistedAt: null,
        images: { some: {} },
        store: { maintenanceMode: false, suspendedAt: null },
        id: { notIn: combinedProductRows.map((p) => p.id) },
      },
      select: {
        id: true,
        slug: true,
        name: true,
        price: true,
        discountPrice: true,
        exploreCategory: { select: { slug: true } },
        images: { select: { url: true, isThumbnail: true } },
        store: {
          select: {
            store_name: true,
            slug: true,
            niche: { select: { name: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: needed,
    });
    combinedProductRows = [...combinedProductRows, ...backfillProducts];
  }

  const niches: ExploreNiche[] =
    exploreCategoryRows.length > 0
      ? exploreCategoryRows.map((row) => ({
          niche: row.description
            ? `${row.name}; ${row.description}`
            : row.name,
          total: row._count.products,
          slug: row.slug,
          icon: row.icon ?? null,
          imageUrl: resolveImageUrl(row.imageUrl),
        }))
      : nicheRows.map((row) => ({
          niche: formatNiche(row),
          total: row._count.stores,
          slug: slugify(row.name),
          icon: null,
          imageUrl: null,
        }));

  const stores: ExploreStore[] = combinedStoreRows.map((row) => ({
    id: row.id,
    store_name: row.store_name,
    slug: row.slug,
    logo: resolveImageUrl(row.logo),
    location: row.location,
    niche: formatNiche(row.niche),
    products_count: row._count.products,
    swatches: row.products
      .map((p) => resolveImageUrl(p.images[0]?.url))
      .filter((u): u is string => Boolean(u)),
  }));

  const featuredProducts: ExploreFeaturedProduct[] = combinedProductRows
    .filter((product) => product.images.length > 0)
    .map((product) => {
      const thumbnail = getThumbnail(product.images);
      const price = Number(product.price.toString());
      const discountPrice = product.discountPrice
        ? Number(product.discountPrice.toString())
        : null;
      const has_discount =
        discountPrice !== null && discountPrice > 0 && discountPrice < price;

      return {
        id: product.id,
        slug: product.slug,
        name: product.name,
        store_name: product.store.store_name,
        store_slug: product.store.slug,
        thumbnail: thumbnail || "",
        price: price.toFixed(2),
        discount_price: discountPrice !== null ? discountPrice.toFixed(2) : null,
        has_discount,
        discount_percentage: has_discount
          ? Math.round(((price - (discountPrice as number)) / price) * 100)
          : 0,
        category_slug:
          product.exploreCategory?.slug ?? slugify(product.store.niche.name),
      };
    });

  const banners: ExploreBannerItem[] = bannerRows.map((row) => ({
    id: row.id,
    media_type: row.media_type,
    file_url: resolveImageUrl(row.file_url) || "",
    caption: row.caption,
    subcaption: row.subcaption ?? undefined,
    cta_label: row.ctaLabel ?? null,
    link: row.link ?? "/explore",
    placement: row.placement,
    order: row.order,
    starts_at: row.startsAt ? row.startsAt.toISOString() : null,
    ends_at: row.endsAt ? row.endsAt.toISOString() : null,
    caption_color: row.caption_color ?? undefined,
    subcaption_color: row.subcaption_color ?? undefined,
    button_color: row.button_color ?? undefined,
    text_color: row.text_color ?? undefined,
  }));

  return {
    config,
    featuredStores: stores.slice(0, config.maxFeaturedStores),
    niches,
    totalStores: stores.length,
    stores: combinedStoreRows.map((row) => ({
      store_name: row.store_name,
      slug: row.slug,
      logo: resolveImageUrl(row.logo),
    })),
    featuredProducts,
    banners,
  };
}

/**
 * Fallback Explore recent stores/products when featured sets are empty.
 */
export async function getCachedExploreFallback(options: {
  needStores: boolean;
  needProducts: boolean;
}): Promise<{
  recentStores: ExploreStore[];
  recentProducts: ExploreFeaturedProduct[];
}> {
  "use cache";
  cacheLife("max");
  cacheTag(CACHE_TAGS.exploreFeed());
  cacheTag(CACHE_TAGS.platformSettings());

  const now = new Date();
  const rules = await readExplorePlatformRules();
  const inactiveCutoff = getInactiveCutoffDate(rules.inactiveStoreHideDays, now);
  const storeActivityFilter = inactiveCutoff
    ? { updatedAt: { gte: inactiveCutoff } }
    : {};

  const [storeRows, productRows] = await Promise.all([
    options.needStores
      ? prisma.store.findMany({
          where: {
            maintenanceMode: false,
            suspendedAt: null,
            ...storeActivityFilter,
          },
          select: {
            id: true,
            store_name: true,
            slug: true,
            logo: true,
            location: true,
            niche: { select: { name: true, description: true } },
            _count: {
              select: {
                products: { where: { availability: true, adminUnlistedAt: null } },
              },
            },
          },
          orderBy: { createdAt: "desc" },
          take: 16,
        })
      : Promise.resolve([]),
    options.needProducts
      ? prisma.product.findMany({
          where: {
            availability: true,
            adminUnlistedAt: null,
            images: { some: {} },
            store: { maintenanceMode: false, suspendedAt: null },
          },
          select: {
            id: true,
            slug: true,
            name: true,
            price: true,
            discountPrice: true,
            exploreCategory: { select: { slug: true } },
            images: { select: { url: true, isThumbnail: true } },
            store: {
              select: {
                store_name: true,
                slug: true,
                niche: { select: { name: true } },
              },
            },
          },
          orderBy: { createdAt: "desc" },
          take: 10,
        })
      : Promise.resolve([]),
  ]);

  return {
    recentStores: storeRows
      .filter((row) => shouldIncludeStoreInExplore(row._count.products, rules))
      .slice(0, 8)
      .map((row) => ({
        id: row.id,
        store_name: row.store_name,
        slug: row.slug,
        logo: resolveImageUrl(row.logo),
        location: row.location,
        niche: formatNiche(row.niche),
        products_count: row._count.products,
      })),
    recentProducts: productRows.map((product) => {
      const thumbnail =
        product.images.find((img) => img.isThumbnail)?.url ||
        product.images[0]?.url ||
        "";
      const price = Number(product.price.toString());
      const discountPrice = product.discountPrice
        ? Number(product.discountPrice.toString())
        : null;
      const has_discount =
        discountPrice !== null && discountPrice > 0 && discountPrice < price;

      return {
        id: product.id,
        slug: product.slug,
        name: product.name,
        store_name: product.store.store_name,
        store_slug: product.store.slug,
        thumbnail: thumbnail.trim(),
        price: price.toFixed(2),
        discount_price:
          discountPrice !== null ? discountPrice.toFixed(2) : null,
        has_discount,
        discount_percentage: has_discount
          ? Math.round(((price - (discountPrice as number)) / price) * 100)
          : 0,
        category_slug:
          product.exploreCategory?.slug ?? slugify(product.store.niche.name),
      };
    }),
  };
}

const EXPLORE_STORE_CARD_SELECT = {
  id: true,
  store_name: true,
  slug: true,
  logo: true,
  location: true,
  niche: { select: { name: true, description: true } },
  products: {
    where: {
      availability: true,
      adminUnlistedAt: null,
      images: { some: {} },
    },
    select: {
      images: {
        orderBy: [{ isThumbnail: "desc" as const }, { order: "asc" as const }],
        take: 1,
        select: { url: true },
      },
    },
    orderBy: { createdAt: "desc" as const },
    take: 4,
  },
  _count: {
    select: {
      products: { where: { availability: true, adminUnlistedAt: null } },
    },
  },
};

function mapExploreStoreRow(row: {
  id: string;
  store_name: string;
  slug: string;
  logo: string | null;
  location: string;
  niche: { name: string; description: string };
  products: { images: { url: string }[] }[];
  _count: { products: number };
}): ExploreStore {
  return {
    id: row.id,
    store_name: row.store_name,
    slug: row.slug,
    logo: resolveImageUrl(row.logo),
    location: row.location,
    niche: formatNiche(row.niche),
    products_count: row._count.products,
    swatches: row.products
      .map((p) => resolveImageUrl(p.images[0]?.url))
      .filter((u): u is string => Boolean(u)),
  };
}

export async function getCachedExploreAllStores(): Promise<AllStoresData> {
  "use cache";
  cacheLife("max");
  cacheTag(CACHE_TAGS.exploreFeed());
  cacheTag(CACHE_TAGS.platformSettings());

  const now = new Date();
  const rules = await readExplorePlatformRules();
  const inactiveCutoff = getInactiveCutoffDate(rules.inactiveStoreHideDays, now);
  const rows = await prisma.store.findMany({
    where: {
      isFeatured: true,
      maintenanceMode: false,
      suspendedAt: null,
      ...(inactiveCutoff ? { updatedAt: { gte: inactiveCutoff } } : {}),
      OR: [{ featuredUntil: null }, { featuredUntil: { gt: now } }],
    },
    select: EXPLORE_STORE_CARD_SELECT,
    orderBy: [{ featuredOrder: { sort: "asc", nulls: "last" } }, { store_name: "asc" }],
    take: 60,
  });

  const filteredRows = rows.filter((row) =>
    shouldIncludeStoreInExplore(row._count.products, rules),
  );

  return {
    totalStores: filteredRows.length,
    stores: filteredRows.map(mapExploreStoreRow),
  };
}

export async function getCachedExploreStoresByNiche(
  nicheSlug: string,
  location?: string,
): Promise<{
  success: boolean;
  stores: ExploreStore[];
  nicheName?: string;
  nicheDescription?: string | null;
  error?: string;
}> {
  "use cache";
  cacheLife("max");
  cacheTag(CACHE_TAGS.exploreFeed());
  cacheTag(CACHE_TAGS.platformSettings());

  const [niches, rules] = await Promise.all([
    prisma.niche.findMany({
      select: { id: true, name: true, description: true },
      take: 50,
    }),
    readExplorePlatformRules(),
  ]);

  const niche = niches.find((row) => slugify(row.name) === nicheSlug);
  if (!niche) {
    return { success: false, stores: [], error: "Niche not found." };
  }

  const now = new Date();
  const inactiveCutoff = getInactiveCutoffDate(rules.inactiveStoreHideDays, now);
  const normalizedLocation = location?.trim() || undefined;
  const rows = await prisma.store.findMany({
    where: {
      nicheId: niche.id,
      isFeatured: true,
      maintenanceMode: false,
      suspendedAt: null,
      ...(inactiveCutoff ? { updatedAt: { gte: inactiveCutoff } } : {}),
      OR: [{ featuredUntil: null }, { featuredUntil: { gt: now } }],
      ...(normalizedLocation
        ? {
            location: {
              contains: normalizedLocation,
              mode: "insensitive" as const,
            },
          }
        : {}),
    },
    select: EXPLORE_STORE_CARD_SELECT,
    orderBy: [{ featuredOrder: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }],
    take: 60,
  });

  const filteredRows = rows.filter((row) =>
    shouldIncludeStoreInExplore(row._count.products, rules),
  );

  return {
    success: true,
    nicheName: niche.name,
    nicheDescription: niche.description,
    stores: filteredRows.map(mapExploreStoreRow),
  };
}

/**
 * Active platform templates registered in the template registry.
 */
export async function getCachedPlatformTemplates(): Promise<
  CachedPlatformTemplate[]
> {
  "use cache";
  cacheLife("max");
  cacheTag(CACHE_TAGS.platformTemplates());

  const templates = await prisma.template.findMany({
    where: { isActive: true },
    select: {
      id: true,
      name: true,
      slug: true,
      thumbnail: true,
      isPro: true,
      isNew: true,
      category: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return templates
    .filter((template) => isRegisteredTemplate(template.slug))
    .map((template) => ({
      id: template.id,
      name: template.name,
      slug: template.slug,
      category: template.category?.name || "Uncategorized",
      thumbnail: template.thumbnail || "",
      isPro: template.isPro,
      isNew: template.isNew,
      engineVersion: isOS2Manifest(getTemplateManifest(template.slug)) ? 2 : 1,
    }));
}
