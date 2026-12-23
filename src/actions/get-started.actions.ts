"use server";

import { prisma } from "@/src/lib/prisma";
import { errorMessage } from "@/src/lib/error-message";
import { requireAuthStore } from "@/src/lib/auth";
import { splitFullName } from "@/src/lib/auth/validation";

// ----------------------------------------------------------------------
// HELPER: Authenticated user + store
// ----------------------------------------------------------------------
async function getAuthContext() {
  const auth = await requireAuthStore();
  if (!auth.success) {
    throw new Error(auth.error);
  }

  const user = await prisma.user.findUnique({
    where: { id: auth.user.id },
    select: { id: true, name: true, firstName: true, notifications: true },
  });

  if (!user) {
    throw new Error("Account not found.");
  }

  const store = await prisma.store.findFirst({
    where: { id: auth.store.id, ownerId: auth.user.id },
    select: {
      id: true,
      slug: true,
      socialLinks: true,
      paystackSubaccount: { select: { isActive: true, isVerified: true } },
      _count: { select: { products: true } },
      setupProgress: {
        select: { email_verified: true, community_joined: true },
      },
    },
  });

  if (!store) {
    throw new Error("No store found for this user.");
  }

  return { user, store };
}

function hasSocialLinks(socialLinks: unknown): boolean {
  if (typeof socialLinks !== "object" || socialLinks === null) return false;
  return Object.values(socialLinks as Record<string, unknown>).some(
    (v) => typeof v === "string" && v.trim().length > 0,
  );
}

function hasNotifications(notifications: unknown): boolean {
  if (typeof notifications !== "object" || notifications === null) return false;
  return Object.values(notifications as Record<string, unknown>).some(
    (v) => v === true,
  );
}

// ----------------------------------------------------------------------
// READ: Onboarding progress
// ----------------------------------------------------------------------
export interface SetupProgressData {
  email_verified: boolean;
  product_uploaded: boolean;
  identity_verified: boolean;
  notification_enabled: boolean;
  added_socials: boolean;
  joined_community: boolean;
  progress_percentage: number;
  completed_count: number;
  total_steps: number;
  user_name: string;
  store_slug: string;
}

export async function getSetupProgressAction(): Promise<{
  success: boolean;
  data?: SetupProgressData;
  error?: string;
}> {
  try {
    const { user, store } = await getAuthContext();

    const emailVerified = store.setupProgress?.email_verified ?? false;
    const productUploaded = (store._count.products ?? 0) >= 2;
    const identityVerified =
      Boolean(store.paystackSubaccount?.isActive) &&
      Boolean(store.paystackSubaccount?.isVerified);
    const notificationEnabled = hasNotifications(user.notifications);
    const addedSocials = hasSocialLinks(store.socialLinks);
    const joinedCommunity = store.setupProgress?.community_joined ?? false;

    const flags = [
      emailVerified,
      productUploaded,
      identityVerified,
      notificationEnabled,
      addedSocials,
      joinedCommunity,
    ];

    const completedCount = flags.filter(Boolean).length;
    const totalSteps = flags.length;
    const progressPercentage = Math.round(
      (completedCount / totalSteps) * 100,
    );

    return {
      success: true,
      data: {
        email_verified: emailVerified,
        product_uploaded: productUploaded,
        identity_verified: identityVerified,
        notification_enabled: notificationEnabled,
        added_socials: addedSocials,
        joined_community: joinedCommunity,
        progress_percentage: progressPercentage,
        completed_count: completedCount,
        total_steps: totalSteps,
        user_name: user.firstName?.trim() || splitFullName(user.name).firstName,
        store_slug: store.slug,
      },
    };
  } catch (error: unknown) {
    return { success: false, error: errorMessage(error) };
  }
}

// ----------------------------------------------------------------------
// UPDATE: Mark community joined
// ----------------------------------------------------------------------
export async function markCommunityJoinedAction(): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const { store } = await getAuthContext();

    await prisma.storeSetupProgress.upsert({
      where: { storeId: store.id },
      update: { community_joined: true },
      create: { storeId: store.id, community_joined: true },
    });

    return { success: true };
  } catch (error: unknown) {
    return { success: false, error: errorMessage(error) };
  }
}

