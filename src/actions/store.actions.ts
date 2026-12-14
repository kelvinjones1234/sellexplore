"use server";

import { Prisma } from "@prisma/client";
import { prisma } from "@/src/lib/prisma";
import { revalidatePath } from "next/cache";
import { getAuthUserId } from "@/src/lib/auth";
import { invalidateUserAuthCache } from "@/src/lib/auth/cache";
import { invalidateStoreShell } from "@/src/lib/cache/invalidate";
import { getPlatformSettings } from "@/src/lib/platform-settings";
import { validateStoreSlug } from "@/src/lib/slugs";

interface CreateStoreInput {
  storeName: string;
  slug: string;
  description?: string;
  nicheId: string;
  location: string;
}

interface CreateStoreResult {
  success: boolean;
  message: string;
  store?: {
    id: string;
    store_name: string;
    slug: string;
  };
} 

export async function createStoreAction(
  input: CreateStoreInput
): Promise<CreateStoreResult> {
  try {
    const ownerId = await getAuthUserId();

    if (!input.storeName || input.storeName.trim().length < 2) {
      return {
        success: false,
        message: "Store name must be at least 2 characters long.",
      };
    }

    if (!input.nicheId) {
      return {
        success: false,
        message: "Please select a business niche.",
      };
    }

    if (!input.location) {
      return {
        success: false,
        message: "Please select a location.",
      };
    }

    const platformSettings = await getPlatformSettings();
    const slugValidation = validateStoreSlug(
      input.slug || input.storeName,
      platformSettings.reservedSlugs,
    );
    if (!slugValidation.valid) {
      return {
        success: false,
        message: slugValidation.error,
      };
    }
    const normalizedSlug = slugValidation.slug;

    // Run uniqueness checks + store creation inside a single transaction guarded
    // by an owner advisory lock to eliminate the 1-store-per-user TOCTOU race.
    const txResult = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${ownerId}))`;

      const existingStore = await tx.store.findUnique({
        where: { slug: normalizedSlug },
        select: { id: true },
      });

      if (existingStore) {
        return {
          ok: false as const,
          message:
            "A store with this name already exists. Please choose a different name.",
        };
      }

      const existingUserStore = await tx.store.findUnique({
        where: { ownerId },
        select: { id: true },
      });

      if (existingUserStore) {
        return {
          ok: false as const,
          message:
            "You already have a store. Each user can only create one store.",
        };
      }

      const store = await tx.store.create({
        data: {
          store_name: input.storeName.trim(),
          slug: normalizedSlug,
          description: input.description?.trim() || null,
          nicheId: input.nicheId,
          location: input.location,
          ownerId,
        },
        select: {
          id: true,
          store_name: true,
          slug: true,
        },
      });

      return { ok: true as const, store };
    });

    if (!txResult.ok) {
      return {
        success: false,
        message: txResult.message,
      };
    }

    const store = txResult.store;

    invalidateUserAuthCache(ownerId);
    invalidateStoreShell(store.id, store.slug, {
      affectsExplore: true,
      source: "action",
    });

    revalidatePath("/dashboard");
    revalidatePath("/onboarding");

    return {
      success: true,
      message: "Store created successfully!",
      store: {
        id: store.id,
        store_name: store.store_name,
        slug: store.slug,
      },
    };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const target = error.meta?.target;
      const isOwnerConflict =
        (Array.isArray(target) && target.includes("ownerId")) ||
        (typeof target === "string" && target.includes("ownerId"));
      return {
        success: false,
        message: isOwnerConflict
          ? "You already have a store. Each user can only create one store."
          : "A store with this name already exists. Please choose a different name.",
      };
    }
    console.error(
      "[CREATE_STORE_ERROR]",
      error instanceof Error ? error.message : "unknown",
    );
    return {
      success: false,
      message: "Something went wrong while creating your store. Please try again.",
    };
  }
}