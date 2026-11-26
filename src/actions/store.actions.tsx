"use server";

import { prisma } from "@/src/lib/prisma";
import { revalidatePath } from "next/cache";
import { getAuthUserId } from "@/src/lib/auth";
import { invalidateUserAuthCache } from "@/src/lib/auth/cache";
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

    const slugValidation = validateStoreSlug(input.slug || input.storeName);
    if (!slugValidation.valid) {
      return {
        success: false,
        message: slugValidation.error,
      };
    }
    const normalizedSlug = slugValidation.slug;

    // Check if slug already exists
    const existingStore = await prisma.store.findUnique({
      where: { slug: normalizedSlug },
    });

    if (existingStore) {
      return {
        success: false,
        message: "A store with this name already exists. Please choose a different name.",
      };
    }

    // Check if user already has a store
    const userStores = await prisma.store.findMany({
      where: { ownerId },
    });

    if (userStores.length > 0) {
      return {
        success: false,
        message: "You already have a store. Each user can only create one store.",
      };
    }

    // Create the store
    const store = await prisma.store.create({
      data: {
        store_name: input.storeName.trim(),
        slug: normalizedSlug,
        description: input.description?.trim() || null,
        nicheId: input.nicheId,
        location: input.location,
        ownerId,
      },
    });

    invalidateUserAuthCache(ownerId);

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
    console.error("[CREATE_STORE_ERROR]", error);
    return {
      success: false,
      message: "Something went wrong while creating your store. Please try again.",
    };
  }
}