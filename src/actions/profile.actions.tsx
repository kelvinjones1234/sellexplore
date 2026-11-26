"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/src/lib/prisma";
import { errorMessage } from "@/src/lib/error-message";
import { getAuthUserId } from "@/src/lib/auth";
import { invalidateUserAuthCache } from "@/src/lib/auth/cache";
import {
  hashPassword,
  passwordFingerprint,
  validatePassword,
  verifyPassword,
} from "@/src/lib/auth/password";
import { signPasswordRotationToken } from "@/src/lib/auth/tokens";

// ----------------------------------------------------------------------
// HELPERS
// ----------------------------------------------------------------------

async function getAuthUser() {
  const userId = await getAuthUserId();

  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user) {
    throw new Error("Account not found.");
  }

  return user;
}

function splitName(fullName: string, firstName?: string | null, lastName?: string | null) {
  if (firstName || lastName) {
    return `${firstName ?? ""} ${lastName ?? ""}`.trim();
  }
  return fullName;
}

// ----------------------------------------------------------------------
// READ: Profile
// ----------------------------------------------------------------------

export interface ProfileData {
  firstName: string;
  lastName: string;
  bio: string;
  notifications: Record<string, boolean>;
}

export async function getProfileAction(): Promise<{
  success: boolean;
  profile?: ProfileData;
  error?: string;
}> {
  try {
    const user = await getAuthUser();
    const notifications =
      typeof user.notifications === "object" &&
      user.notifications !== null &&
      !Array.isArray(user.notifications)
        ? (user.notifications as Record<string, boolean>)
        : {};

    return {
      success: true,
      profile: {
        // Default the first name to the store name (set at registration).
        firstName: user.firstName ?? user.name ?? "",
        lastName: user.lastName ?? "",
        bio: user.bio ?? "",
        notifications,
      },
    };
  } catch (error: unknown) {
    return { success: false, error: errorMessage(error) };
  }
}

// ----------------------------------------------------------------------
// UPDATE: Basic information
// ----------------------------------------------------------------------

export interface UpdateProfileInput {
  firstName?: string;
  lastName?: string;
  bio?: string;
}

export async function updateProfileAction(
  input: UpdateProfileInput,
): Promise<{ success: boolean; profile?: ProfileData; error?: string }> {
  try {
    const user = await getAuthUser();

    const firstName = input.firstName?.trim();
    const lastName = input.lastName?.trim();
    const bio = input.bio?.trim() || null;

    if (firstName !== undefined && firstName.length < 1) {
      throw new Error("First name is required.");
    }

    const data: {
      firstName?: string;
      lastName?: string;
      bio?: string | null;
      name?: string;
    } = {};

    if (firstName !== undefined) data.firstName = firstName;
    if (lastName !== undefined) data.lastName = lastName;
    if (bio !== undefined) data.bio = bio;

    data.name = splitName(user.name, data.firstName ?? user.firstName, data.lastName ?? user.lastName);

    const updated = await prisma.user.update({
      where: { id: user.id },
      data,
    });
    invalidateUserAuthCache(user.id);

    revalidatePath("/dashboard/profile-settings");

    return {
      success: true,
      profile: {
        firstName: updated.firstName ?? updated.name ?? "",
        lastName: updated.lastName ?? "",
        bio: updated.bio ?? "",
        notifications:
          typeof updated.notifications === "object" &&
          updated.notifications !== null &&
          !Array.isArray(updated.notifications)
            ? (updated.notifications as Record<string, boolean>)
            : {},
      },
    };
  } catch (error: unknown) {
    return { success: false, error: errorMessage(error) };
  }
}

// ----------------------------------------------------------------------
// UPDATE: Password
// ----------------------------------------------------------------------

export async function changePasswordAction(input: {
  currentPassword: string;
  newPassword: string;
}): Promise<{
  success: boolean;
  sessionRotationToken?: string;
  error?: string;
}> {
  try {
    const user = await getAuthUser();

    const passwordCheck = validatePassword(input.newPassword);
    if (!passwordCheck.valid) {
      throw new Error(passwordCheck.error);
    }
    if (input.newPassword === input.currentPassword) {
      throw new Error("New password must be different from your current password.");
    }

    const isValid = await verifyPassword(input.currentPassword, user.password);
    if (!isValid) {
      throw new Error("Your current password is incorrect.");
    }

    const oldPwdFp = passwordFingerprint(user.password);
    const hashed = await hashPassword(input.newPassword);
    await prisma.user.update({
      where: { id: user.id },
      data: { password: hashed },
    });
    invalidateUserAuthCache(user.id);

    const sessionRotationToken = signPasswordRotationToken(
      user.id,
      oldPwdFp,
      passwordFingerprint(hashed),
    );

    return { success: true, sessionRotationToken };
  } catch (error: unknown) {
    return { success: false, error: errorMessage(error) };
  }
}

// ----------------------------------------------------------------------
// UPDATE: Notification preferences
// ----------------------------------------------------------------------

export async function updateNotificationsAction(input: {
  notifications: Record<string, boolean>;
}): Promise<{ success: boolean; profile?: ProfileData; error?: string }> {
  try {
    const user = await getAuthUser();
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { notifications: input.notifications },
    });

    revalidatePath("/dashboard/profile-settings");

    return {
      success: true,
      profile: {
        firstName: updated.firstName ?? updated.name ?? "",
        lastName: updated.lastName ?? "",
        bio: updated.bio ?? "",
        notifications: input.notifications,
      },
    };
  } catch (error: unknown) {
    return { success: false, error: errorMessage(error) };
  }
}
