// src/lib/preview.ts
// Draft-preview and maintenance-owner verification for the storefront.
// Never relies on exposing `ownerId` inside cached public store objects.

import { getServerAuthSession } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";

type StoreRef = string | { id: string } | null | undefined;

function extractStoreId(storeOrId: StoreRef): string | null {
  if (!storeOrId) return null;
  if (typeof storeOrId === "string") return storeOrId;
  return storeOrId.id || null;
}

/**
 * Verifies whether the current authenticated session owns `storeOrId`.
 */
export async function isStoreOwner(storeOrId: StoreRef): Promise<boolean> {
  const storeId = extractStoreId(storeOrId);
  if (!storeId) return false;

  const session = await getServerAuthSession();
  if (!session?.user?.id) return false;
  if (session.user.storeId && session.user.storeId === storeId) {
    return true;
  }

  const owned = await prisma.store.findFirst({
    where: { id: storeId, ownerId: session.user.id },
    select: { id: true },
  });
  return Boolean(owned);
}

/**
 * Returns true only when `?preview=1` (or `x-draft-preview: 1`) is present AND
 * the caller has a verified owner session for the store.
 */
export async function isPreviewRequest(
  storeOrId: StoreRef,
  previewParam: string | string[] | undefined,
): Promise<boolean> {
  if (previewParam !== "1") return false;
  return isStoreOwner(storeOrId);
}

/**
 * Verifies whether `?previewThemeId=<uuid>` (or `x-preview-theme-id` header)
 * belongs to an authenticated owner session for `storeOrId`.
 */
export async function resolvePreviewThemeId(
  storeOrId: StoreRef,
  previewThemeIdParam: string | string[] | undefined | null,
): Promise<string | null> {
  const raw =
    typeof previewThemeIdParam === "string" ? previewThemeIdParam.trim() : "";
  if (!raw || !/^[a-z0-9-]{8,64}$/i.test(raw)) return null;
  const owned = await isStoreOwner(storeOrId);
  return owned ? raw : null;
}

/** Pick the draft (preview) or live value for a storefront field. */
export function pickDraftOrLive<T>(draft: T | null | undefined, live: T): T {
  const isEmptyObject =
    draft !== null &&
    draft !== undefined &&
    typeof draft === "object" &&
    !Array.isArray(draft) &&
    Object.keys(draft as object).length === 0;
  return draft === null || draft === undefined || isEmptyObject ? live : draft;
}

export function pickDraftOrLiveArray<T>(
  draft: T[] | null | undefined,
  live: T[],
): T[] {
  if (Array.isArray(draft) && draft.length > 0) return draft;
  return live;
}
