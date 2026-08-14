// src/lib/preview.ts
// Draft-preview support for the storefront. A seller can view their
// unpublished draft at `/{storeSlug}?preview=1`, gated to the store owner's
// session (mirrors the existing maintenance-mode owner preview). Non-owners
// and requests without the flag always get the live storefront.

import { getServerSession } from "next-auth";
import { authOptions } from "@/src/lib/auth";

type StoreLike = {
  ownerId: string;
  configuration?: {
    draftGlobalTemplate?: unknown;
    draftNavigation?: unknown;
    globalTemplate?: unknown;
    navigation?: unknown;
    pages?: {
      route: string;
      layout: unknown;
      draftLayout?: unknown;
      name: string;
    }[];
  } | null;
};

export async function isPreviewRequest(
  storeData: StoreLike | null | undefined,
  previewParam: string | string[] | undefined,
): Promise<boolean> {
  if (previewParam !== "1") return false;
  if (!storeData) return false;

  const session = await getServerSession(authOptions);
  return !!session?.user?.id && session.user.id === storeData.ownerId;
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