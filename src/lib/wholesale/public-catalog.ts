// src/lib/wholesale/public-catalog.ts
// Server-only loader for the public /clone/[storeSlug] wholesale catalog preview
// and reseller viewer context. Never exposes private wholesaleCode or catalog
// items before invite-code validation succeeds.

import { isAdminRole } from "@/src/lib/auth/roles";
import { prisma } from "@/src/lib/prisma";
import { getStoreUrl } from "@/src/lib/site";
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

export interface WholesalePreviewProduct {
  id: string;
  name: string;
  slug: string;
  wholesalePrice: number;
  hasDedicatedWholesalePrice: boolean;
  quantity: number;
  availability: boolean;
  categoryName: string | null;
  thumbnailUrl: string | null;
  alreadyCloned: boolean;
}

export interface PublicWholesalerPreview {
  id: string;
  slug: string;
  storeName: string;
  logo: string | null;
  location: string;
  nicheName: string | null;
  isVerified: boolean;
  wholesaleNote: string | null;
  requiresInviteCode: boolean;
  eligibleProductCount: number;
}

export type CloneViewerContext =
  | { authState: "signed_out" }
  | { authState: "admin" }
  | { authState: "no_store" }
  | {
      authState: "has_store";
      storeId: string;
      storeSlug: string;
      storeName: string;
      liveStoreUrl: string;
      isSuspended: boolean;
      isSelfClone: boolean;
      existingLinkStatus: WholesaleLinkStatusValue | null;
      existingLinkMarkup: {
        markupType: WholesaleMarkupType;
        markupValue: number;
        roundTo: WholesaleRoundTo;
        autoSyncPrice: boolean;
      } | null;
      access: WholesaleResellerAccess;
    };

export type PublicWholesaleCloneData =
  | {
      status: "unavailable";
      reason: "not_found" | "suspended" | "maintenance" | "disabled";
      storeName?: string;
    }
  | {
      status: "ready";
      wholesaler: PublicWholesalerPreview;
      isUnlocked: boolean;
      initialCodeError: string | null;
      products: WholesalePreviewProduct[];
      viewer: CloneViewerContext;
    };

/**
 * Fetches all clone-eligible products for an active wholesaler store, matching
 * the exact eligibility filters enforced by `clone.service.ts`.
 */
export async function fetchEligibleWholesalePreviewProducts(
  wholesalerStoreId: string,
  resellerStoreId?: string | null,
): Promise<WholesalePreviewProduct[]> {
  const rows = await prisma.product.findMany({
    where: {
      storeId: wholesalerStoreId,
      allowResellerClone: true,
      sourceProductId: null,
      adminUnlistedAt: null,
    },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      name: true,
      slug: true,
      price: true,
      wholesalePrice: true,
      quantity: true,
      availability: true,
      category: { select: { name: true } },
      images: {
        orderBy: { order: "asc" },
        select: { url: true, isThumbnail: true },
      },
    },
  });

  if (rows.length === 0) {
    return [];
  }

  let clonedSourceIds = new Set<string>();
  if (resellerStoreId && resellerStoreId !== wholesalerStoreId) {
    const existing = await prisma.product.findMany({
      where: {
        storeId: resellerStoreId,
        sourceProductId: { in: rows.map((r) => r.id) },
      },
      select: { sourceProductId: true },
    });
    clonedSourceIds = new Set(
      existing
        .map((item) => item.sourceProductId)
        .filter((id): id is string => Boolean(id)),
    );
  }

  return rows.map((row) => {
    const preferredImage =
      row.images.find((img) => img.isThumbnail) ?? row.images[0] ?? null;

    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      wholesalePrice: resolveWholesaleBasePrice(row.price, row.wholesalePrice),
      hasDedicatedWholesalePrice: row.wholesalePrice !== null,
      quantity: Math.max(0, row.quantity),
      availability: row.availability && row.quantity > 0,
      categoryName: row.category?.name ?? null,
      thumbnailUrl: preferredImage?.url ?? null,
      alreadyCloned: clonedSourceIds.has(row.id),
    };
  });
}

export function evaluatePublicWholesalerAvailability(
  wholesaler: {
    store_name: string;
    suspendedAt: Date | null;
    maintenanceMode: boolean;
    isApprovedWholesaler: boolean;
    isWholesaleSource: boolean;
  } | null,
):
  | { available: true }
  | {
      available: false;
      reason: "not_found" | "suspended" | "maintenance" | "disabled";
      storeName?: string;
    } {
  if (!wholesaler) {
    return { available: false, reason: "not_found" };
  }
  if (wholesaler.suspendedAt !== null) {
    return {
      available: false,
      reason: "suspended",
      storeName: wholesaler.store_name,
    };
  }
  if (wholesaler.maintenanceMode) {
    return {
      available: false,
      reason: "maintenance",
      storeName: wholesaler.store_name,
    };
  }
  if (!wholesaler.isApprovedWholesaler || !wholesaler.isWholesaleSource) {
    return {
      available: false,
      reason: "disabled",
      storeName: wholesaler.store_name,
    };
  }
  return { available: true };
}

/**
 * Loads the public wholesaler preview, invite-code lock state, eligible
 * products (only once unlocked), and current viewer context for `/clone/[storeSlug]`.
 */
export async function loadPublicWholesaleCloneData(params: {
  storeSlug: string;
  providedCode?: string | null;
  viewerUserId?: string | null;
  viewerRole?: string | null;
}): Promise<PublicWholesaleCloneData> {
  const normalizedSlug = params.storeSlug.trim().toLowerCase();
  if (!normalizedSlug) {
    return { status: "unavailable", reason: "not_found" };
  }

  const wholesaler = await prisma.store.findUnique({
    where: { slug: normalizedSlug },
    select: {
      id: true,
      slug: true,
      store_name: true,
      logo: true,
      location: true,
      isVerified: true,
      isApprovedWholesaler: true,
      isWholesaleSource: true,
      wholesaleCode: true,
      wholesaleNote: true,
      suspendedAt: true,
      maintenanceMode: true,
      niche: { select: { name: true } },
    },
  });

  const availability = evaluatePublicWholesalerAvailability(wholesaler);
  if (!availability.available || !wholesaler) {
    return {
      status: "unavailable",
      reason: availability.available ? "not_found" : availability.reason,
      ...(availability.available || !availability.storeName
        ? {}
        : { storeName: availability.storeName }),
    };
  }

  const eligibleProductCount = await prisma.product.count({
    where: {
      storeId: wholesaler.id,
      allowResellerClone: true,
      sourceProductId: null,
      adminUnlistedAt: null,
    },
  });

  let viewer: CloneViewerContext;
  let resellerStoreId: string | null = null;
  let isSelfClone = false;

  if (!params.viewerUserId) {
    viewer = { authState: "signed_out" };
  } else if (isAdminRole(params.viewerRole)) {
    viewer = { authState: "admin" };
  } else {
    const viewerStore = await prisma.store.findFirst({
      where: { ownerId: params.viewerUserId },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        slug: true,
        store_name: true,
        suspendedAt: true,
      },
    });

    if (!viewerStore) {
      viewer = { authState: "no_store" };
    } else {
      resellerStoreId = viewerStore.id;
      isSelfClone = viewerStore.id === wholesaler.id;

      const [access, existingLink] = await Promise.all([
        getWholesaleResellerAccess(viewerStore.id),
        isSelfClone
          ? Promise.resolve(null)
          : prisma.wholesaleResellerLink.findUnique({
              where: {
                wholesalerStoreId_resellerStoreId: {
                  wholesalerStoreId: wholesaler.id,
                  resellerStoreId: viewerStore.id,
                },
              },
              select: {
                status: true,
                markupType: true,
                markupValue: true,
                roundTo: true,
                autoSyncPrice: true,
              },
            }),
      ]);

      viewer = {
        authState: "has_store",
        storeId: viewerStore.id,
        storeSlug: viewerStore.slug,
        storeName: viewerStore.store_name,
        liveStoreUrl: getStoreUrl(viewerStore.slug),
        isSuspended: viewerStore.suspendedAt !== null,
        isSelfClone,
        existingLinkStatus: existingLink?.status ?? null,
        existingLinkMarkup: existingLink
          ? {
              markupType: existingLink.markupType,
              markupValue: Number(existingLink.markupValue),
              roundTo: isValidWholesaleRoundTo(existingLink.roundTo)
                ? existingLink.roundTo
                : 0,
              autoSyncPrice: existingLink.autoSyncPrice,
            }
          : null,
        access,
      };
    }
  }

  const expectedCode = wholesaler.wholesaleCode?.trim() ?? "";
  const requiresInviteCode = expectedCode.length > 0;
  const providedTrimmed = params.providedCode?.trim() ?? "";
  const isUnlocked =
    !requiresInviteCode ||
    isSelfClone ||
    (providedTrimmed.length > 0 &&
      providedTrimmed.toUpperCase() === expectedCode.toUpperCase());

  const initialCodeError =
    requiresInviteCode && !isUnlocked && providedTrimmed.length > 0
      ? "Invalid invite code. Check with the supplier and try again."
      : null;

  const products = isUnlocked
    ? await fetchEligibleWholesalePreviewProducts(wholesaler.id, resellerStoreId)
    : [];

  return {
    status: "ready",
    wholesaler: {
      id: wholesaler.id,
      slug: wholesaler.slug,
      storeName: wholesaler.store_name,
      logo: wholesaler.logo,
      location: wholesaler.location,
      nicheName: wholesaler.niche?.name ?? null,
      isVerified: wholesaler.isVerified,
      wholesaleNote: wholesaler.wholesaleNote,
      requiresInviteCode,
      eligibleProductCount,
    },
    isUnlocked,
    initialCodeError,
    products,
    viewer,
  };
}
