"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/src/lib/prisma";
import { errorMessage } from "@/src/lib/error-message";
import { getAuthUserId } from "@/src/lib/server-auth";

// ----------------------------------------------------------------------
// HELPER: Get Authenticated User's Store (full detail columns)
// ----------------------------------------------------------------------
async function getAuthStore() {
  const userId = await getAuthUserId();

  const store = await prisma.store.findFirst({
    where: { ownerId: userId },
    select: {
      id: true,
      store_name: true,
      slug: true,
      description: true,
      location: true,
      about: true,
      phone: true,
      contactEmail: true,
      address: true,
      socialLinks: true,
      logo: true,
      coverImage: true,
      maintenanceMode: true,
    },
  });

  if (!store) {
    throw new Error("No store found for this user.");
  }

  return store;
}

// ----------------------------------------------------------------------
// READ: Get Store Details
// ----------------------------------------------------------------------
export interface StoreDetailsData {
  storeName: string;
  description: string;
  location: string;
  about: string;
  phone: string;
  contactEmail: string;
  address: string;
  socialLinks: {
    instagram?: string;
    facebook?: string;
    twitter?: string;
    tiktok?: string;
    whatsapp?: string;
    youtube?: string;
    linkedin?: string;
  };
}

function toStoreDetails(store: Awaited<ReturnType<typeof getAuthStore>>): StoreDetailsData {
  return {
    storeName: store.store_name,
    description: store.description ?? "",
    location: store.location,
    about: store.about ?? "",
    phone: store.phone ?? "",
    contactEmail: store.contactEmail ?? "",
    address: store.address ?? "",
    socialLinks:
      typeof store.socialLinks === "object" &&
      store.socialLinks !== null &&
      !Array.isArray(store.socialLinks)
        ? (store.socialLinks as StoreDetailsData["socialLinks"])
        : {},
  };
}

export async function getStoreDetailsAction() {
  try {
    const store = await getAuthStore();
    return { success: true as const, store: toStoreDetails(store) };
  } catch (error: unknown) {
    return { success: false as const, error: errorMessage(error) };
  }
}

// ----------------------------------------------------------------------
// UPDATE: Update Store Details
// ----------------------------------------------------------------------
export interface UpdateStoreDetailsInput {
  storeName?: string;
  description?: string;
  location?: string;
  about?: string;
  phone?: string;
  contactEmail?: string;
  address?: string;
  socialLinks?: StoreDetailsData["socialLinks"];
}

export async function updateStoreDetailsAction(input: UpdateStoreDetailsInput) {
  try {
    const store = await getAuthStore();

    if (input.storeName !== undefined && input.storeName.trim().length < 2) {
      throw new Error("Store name must be at least 2 characters long.");
    }

    if (input.contactEmail !== undefined) {
      const email = input.contactEmail.trim();
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new Error("Enter a valid email address.");
      }
    }

    if (input.phone !== undefined && !/^[0-9+()\-\s]{7,20}$/.test(input.phone.trim())) {
      throw new Error("Enter a valid phone number.");
    }

    const updateData: {
      store_name?: string;
      description?: string | null;
      location?: string;
      about?: string | null;
      phone?: string | null;
      contactEmail?: string | null;
      address?: string | null;
      socialLinks?: object;
    } = {};

    const setOptional = (
      key: "description" | "about" | "phone" | "contactEmail" | "address",
      value: string | undefined,
    ) => {
      if (value !== undefined) updateData[key] = value.trim() || null;
    };

    if (input.storeName !== undefined) {
      updateData.store_name = input.storeName.trim();
    }
    setOptional("description", input.description);
    if (input.location !== undefined) {
      updateData.location = input.location.trim();
    }
    setOptional("about", input.about);
    setOptional("phone", input.phone);
    setOptional("contactEmail", input.contactEmail);
    setOptional("address", input.address);
    if (input.socialLinks !== undefined) {
      const cleaned: Record<string, string> = {};
      for (const [key, value] of Object.entries(input.socialLinks)) {
        const link = (value ?? "").trim();
        if (link) cleaned[key] = link;
      }
      updateData.socialLinks = cleaned;
    }

    const updated = await prisma.store.update({
      where: { id: store.id },
      data: updateData,
      select: {
        store_name: true,
        description: true,
        location: true,
        about: true,
        phone: true,
        contactEmail: true,
        address: true,
        socialLinks: true,
      },
    });

    revalidatePath("/dashboard/store-details");

    return {
      success: true as const,
      store: {
        storeName: updated.store_name,
        description: updated.description ?? "",
        location: updated.location,
        about: updated.about ?? "",
        phone: updated.phone ?? "",
        contactEmail: updated.contactEmail ?? "",
        address: updated.address ?? "",
        socialLinks:
          typeof updated.socialLinks === "object" &&
          updated.socialLinks !== null &&
          !Array.isArray(updated.socialLinks)
            ? (updated.socialLinks as StoreDetailsData["socialLinks"])
            : {},
      } satisfies StoreDetailsData,
    };
  } catch (error: unknown) {
    return { success: false as const, error: errorMessage(error) };
  }
}

// ----------------------------------------------------------------------
// BRANDING: Logo + Cover Image
// ----------------------------------------------------------------------
export interface StoreBrandingData {
  slug: string;
  logo: string | null;
  coverImage: string | null;
  maintenanceMode: boolean;
}

export interface StoreBrandingResult {
  success: boolean;
  store?: StoreBrandingData;
  error?: string;
}

export async function getStoreBrandingAction(): Promise<StoreBrandingResult> {
  try {
    const store = await getAuthStore();
    return {
      success: true,
      store: {
        slug: store.slug,
        logo: store.logo ?? null,
        coverImage: store.coverImage ?? null,
        maintenanceMode: store.maintenanceMode,
      },
    };
  } catch (error: unknown) {
    return { success: false, error: errorMessage(error) };
  }
}

export async function updateStoreBrandingAction(input: {
  logo?: string | null;
  coverImage?: string | null;
}): Promise<StoreBrandingResult> {
  try {
    const { id: storeId } = await getAuthStore();

    const updateData: { logo?: string | null; coverImage?: string | null } = {};

    if (input.logo !== undefined) {
      updateData.logo = input.logo?.trim() || null;
    }
    if (input.coverImage !== undefined) {
      updateData.coverImage = input.coverImage?.trim() || null;
    }

    const updated = await prisma.store.update({
      where: { id: storeId },
      data: updateData,
      select: { slug: true, logo: true, coverImage: true, maintenanceMode: true },
    });

    revalidatePath("/dashboard/store-settings");
    revalidatePath("/dashboard/store-details");

    return {
      success: true,
      store: {
        slug: updated.slug,
        logo: updated.logo,
        coverImage: updated.coverImage,
        maintenanceMode: updated.maintenanceMode,
      },
    };
  } catch (error: unknown) {
    return { success: false, error: errorMessage(error) };
  }
}

// ----------------------------------------------------------------------
// MAINTENANCE MODE
// ----------------------------------------------------------------------
export interface MaintenanceModeResult {
  success: boolean;
  maintenanceMode?: boolean;
  error?: string;
}

export async function setStoreMaintenanceModeAction(
  enabled: boolean,
): Promise<MaintenanceModeResult> {
  try {
    const store = await getAuthStore();

    await prisma.store.update({
      where: { id: store.id },
      data: { maintenanceMode: enabled },
    });

    revalidatePath("/dashboard/store-settings");
    // Storefront is served under both /[slug] and (via proxy) subdomains.
    revalidatePath(`/${store.slug}`);

    return { success: true, maintenanceMode: enabled };
  } catch (error: unknown) {
    return { success: false, error: errorMessage(error) };
  }
}

// ----------------------------------------------------------------------
// SIDEBAR: Store name + logo (desktop sidebar and mobile menu)
// ----------------------------------------------------------------------
export interface DashboardStoreInfo {
  storeName: string;
  logo: string | null;
}

export async function getDashboardStoreInfoAction(): Promise<{
  success: boolean;
  store?: DashboardStoreInfo;
  error?: string;
}> {
  try {
    const store = await getAuthStore();
    return {
      success: true,
      store: {
        storeName: store.store_name,
        logo: store.logo ?? null,
      },
    };
  } catch (error: unknown) {
    return { success: false, error: errorMessage(error) };
  }
}
