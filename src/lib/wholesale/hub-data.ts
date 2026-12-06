// src/lib/wholesale/hub-data.ts
// Server-side data loader for `/dashboard/wholesale`.

import type { MarkupPreviewSample } from "@/src/components/wholesale/markup-calculator";
import { prisma } from "@/src/lib/prisma";
import { getApexUrl } from "@/src/lib/site";
import {
  getWholesaleResellerAccess,
  type WholesaleResellerAccess,
} from "./access";
import {
  isValidWholesaleRoundTo,
  resolveWholesaleBasePrice,
  type WholesaleMarkupType,
  type WholesaleRoundTo,
} from "./pricing";
import type { WholesaleLinkStatusValue } from "./validation";

export interface WholesalerProductRow {
  id: string;
  name: string;
  slug: string;
  categoryName: string | null;
  thumbnailUrl: string | null;
  price: number;
  wholesalePrice: number | null;
  quantity: number;
  availability: boolean;
  allowResellerClone: boolean;
  adminUnlistedAt: string | null;
  cloneCount: number;
}

export interface ConnectedResellerRow {
  linkId: string;
  resellerStoreId: string;
  resellerStoreName: string;
  resellerStoreSlug: string;
  resellerStoreLogo: string | null;
  status: WholesaleLinkStatusValue;
  clonedCount: number;
  lastSyncedAt: string | null;
  createdAt: string;
}

export interface ConnectedWholesalerRow {
  linkId: string;
  wholesalerStoreId: string;
  wholesalerStoreName: string;
  wholesalerStoreSlug: string;
  wholesalerStoreLogo: string | null;
  wholesalerLocation: string;
  wholesalerIsVerified: boolean;
  wholesalerIsActive: boolean;
  status: WholesaleLinkStatusValue;
  markupType: WholesaleMarkupType;
  markupValue: number;
  roundTo: WholesaleRoundTo;
  autoSyncStock: boolean;
  autoSyncPrice: boolean;
  clonedCount: number;
  lastSyncedAt: string | null;
  sampleProducts: MarkupPreviewSample[];
}

export interface SellerWholesaleHubData {
  store: {
    id: string;
    storeName: string;
    slug: string;
    logo: string | null;
    isSuspended: boolean;
    isApprovedWholesaler: boolean;
    isWholesaleSource: boolean;
    wholesaleCode: string | null;
    wholesaleNote: string | null;
  };
  cloneUrl: string;
  clonePath: string;
  serverNowIso: string;
  resellerAccess: WholesaleResellerAccess;
  wholesalerProducts: WholesalerProductRow[];
  connectedResellers: ConnectedResellerRow[];
  connectedWholesalers: ConnectedWholesalerRow[];
}

const STORE_SELECT = {
  id: true,
  store_name: true,
  slug: true,
  logo: true,
  suspendedAt: true,
  isApprovedWholesaler: true,
  isWholesaleSource: true,
  wholesaleCode: true,
  wholesaleNote: true,
} as const;

export async function loadSellerWholesaleHubData(params: {
  userId: string;
  preferredStoreId?: string | null;
}): Promise<SellerWholesaleHubData | null> {
  let store = params.preferredStoreId
    ? await prisma.store.findFirst({
        where: { id: params.preferredStoreId, ownerId: params.userId },
        select: STORE_SELECT,
      })
    : null;

  if (!store) {
    store = await prisma.store.findFirst({
      where: { ownerId: params.userId },
      orderBy: { createdAt: "asc" },
      select: STORE_SELECT,
    });
  }

  if (!store) {
    return null;
  }

  const [
    resellerAccess,
    rawOwnProducts,
    rawResellerLinks,
    resellerCloneCounts,
    rawWholesalerLinks,
    wholesalerCloneCounts,
  ] = await Promise.all([
    getWholesaleResellerAccess(store.id),
    prisma.product.findMany({
      where: {
        storeId: store.id,
        sourceProductId: null,
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        slug: true,
        price: true,
        wholesalePrice: true,
        quantity: true,
        availability: true,
        allowResellerClone: true,
        adminUnlistedAt: true,
        category: { select: { name: true } },
        images: {
          orderBy: [{ isThumbnail: "desc" }, { order: "asc" }],
          take: 1,
          select: { url: true },
        },
        _count: {
          select: { clonedProducts: true },
        },
      },
    }),
    prisma.wholesaleResellerLink.findMany({
      where: { wholesalerStoreId: store.id },
      orderBy: { createdAt: "desc" },
      include: {
        resellerStore: {
          select: {
            id: true,
            store_name: true,
            slug: true,
            logo: true,
          },
        },
      },
    }),
    prisma.product.groupBy({
      by: ["storeId"],
      where: {
        sourceStoreId: store.id,
        sourceProductId: { not: null },
      },
      _count: { _all: true },
    }),
    prisma.wholesaleResellerLink.findMany({
      where: { resellerStoreId: store.id },
      orderBy: { createdAt: "desc" },
      include: {
        wholesalerStore: {
          select: {
            id: true,
            store_name: true,
            slug: true,
            logo: true,
            location: true,
            isVerified: true,
            isApprovedWholesaler: true,
            isWholesaleSource: true,
            suspendedAt: true,
            maintenanceMode: true,
          },
        },
      },
    }),
    prisma.product.groupBy({
      by: ["sourceStoreId"],
      where: {
        storeId: store.id,
        sourceStoreId: { not: null },
        sourceProductId: { not: null },
      },
      _count: { _all: true },
    }),
  ]);

  const resellerCountMap = new Map(
    resellerCloneCounts.map((row) => [row.storeId, row._count._all]),
  );

  const wholesalerCountMap = new Map<string, number>();
  for (const row of wholesalerCloneCounts) {
    if (row.sourceStoreId) {
      wholesalerCountMap.set(row.sourceStoreId, row._count._all);
    }
  }

  const wholesalerIds = rawWholesalerLinks.map((l) => l.wholesalerStoreId);
  const sampleMap = new Map<string, MarkupPreviewSample[]>();

  if (wholesalerIds.length > 0) {
    const rawSampleClones = await prisma.product.findMany({
      where: {
        storeId: store.id,
        sourceStoreId: { in: wholesalerIds },
        sourceProductId: { not: null },
      },
      orderBy: { createdAt: "desc" },
      take: Math.min(40, wholesalerIds.length * 4),
      select: {
        id: true,
        name: true,
        price: true,
        sourceStoreId: true,
        sourceProduct: {
          select: {
            price: true,
            wholesalePrice: true,
          },
        },
        images: {
          orderBy: [{ isThumbnail: "desc" }, { order: "asc" }],
          take: 1,
          select: { url: true },
        },
      },
    });

    for (const item of rawSampleClones) {
      if (!item.sourceStoreId) continue;
      const existing = sampleMap.get(item.sourceStoreId) ?? [];
      if (existing.length >= 2) continue;
      const wholesalePrice = item.sourceProduct
        ? resolveWholesaleBasePrice(
            item.sourceProduct.price,
            item.sourceProduct.wholesalePrice,
          )
        : Number(item.price);
      existing.push({
        id: item.id,
        name: item.name,
        wholesalePrice,
        thumbnailUrl: item.images[0]?.url ?? null,
      });
      sampleMap.set(item.sourceStoreId, existing);
    }
  }

  const clonePath = `/wholesale/${encodeURIComponent(store.slug)}`;
  const cloneUrl = `${getApexUrl()}${clonePath}`;

  return {
    store: {
      id: store.id,
      storeName: store.store_name,
      slug: store.slug,
      logo: store.logo ?? null,
      isSuspended: Boolean(store.suspendedAt),
      isApprovedWholesaler: store.isApprovedWholesaler,
      isWholesaleSource: store.isWholesaleSource,
      wholesaleCode: store.wholesaleCode ?? null,
      wholesaleNote: store.wholesaleNote ?? null,
    },
    cloneUrl,
    clonePath,
    serverNowIso: new Date().toISOString(),
    resellerAccess,
    wholesalerProducts: rawOwnProducts.map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      categoryName: p.category?.name ?? null,
      thumbnailUrl: p.images[0]?.url ?? null,
      price: Number(p.price),
      wholesalePrice: p.wholesalePrice != null ? Number(p.wholesalePrice) : null,
      quantity: p.quantity,
      availability: p.availability,
      allowResellerClone: p.allowResellerClone,
      adminUnlistedAt: p.adminUnlistedAt ? p.adminUnlistedAt.toISOString() : null,
      cloneCount: p._count.clonedProducts,
    })),
    connectedResellers: rawResellerLinks.map((link) => ({
      linkId: link.id,
      resellerStoreId: link.resellerStore.id,
      resellerStoreName: link.resellerStore.store_name,
      resellerStoreSlug: link.resellerStore.slug,
      resellerStoreLogo: link.resellerStore.logo ?? null,
      status: link.status as WholesaleLinkStatusValue,
      clonedCount: resellerCountMap.get(link.resellerStore.id) ?? 0,
      lastSyncedAt: link.lastSyncedAt ? link.lastSyncedAt.toISOString() : null,
      createdAt: link.createdAt.toISOString(),
    })),
    connectedWholesalers: rawWholesalerLinks.map((link) => ({
      linkId: link.id,
      wholesalerStoreId: link.wholesalerStore.id,
      wholesalerStoreName: link.wholesalerStore.store_name,
      wholesalerStoreSlug: link.wholesalerStore.slug,
      wholesalerStoreLogo: link.wholesalerStore.logo ?? null,
      wholesalerLocation: link.wholesalerStore.location,
      wholesalerIsVerified: link.wholesalerStore.isVerified,
      wholesalerIsActive:
        link.wholesalerStore.isApprovedWholesaler &&
        link.wholesalerStore.isWholesaleSource &&
        link.wholesalerStore.suspendedAt === null &&
        !link.wholesalerStore.maintenanceMode,
      status: link.status as WholesaleLinkStatusValue,
      markupType: link.markupType as WholesaleMarkupType,
      markupValue: Number(link.markupValue),
      roundTo: isValidWholesaleRoundTo(link.roundTo) ? link.roundTo : 0,
      autoSyncStock: link.autoSyncStock,
      autoSyncPrice: link.autoSyncPrice,
      clonedCount: wholesalerCountMap.get(link.wholesalerStore.id) ?? 0,
      lastSyncedAt: link.lastSyncedAt ? link.lastSyncedAt.toISOString() : null,
      sampleProducts: sampleMap.get(link.wholesalerStore.id) ?? [],
    })),
  };
}
