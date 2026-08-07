"use server";

import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { prisma } from "@/src/lib/prisma";
import { authOptions } from "@/src/lib/auth";

// ----------------------------------------------------------------------
// HELPERS
// ----------------------------------------------------------------------

async function getAuthUser() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    throw new Error("Unauthorized: Please log in.");
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
  });

  if (!user) {
    throw new Error("Account not found.");
  }

  return user;
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong.";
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
}): Promise<{ success: boolean; error?: string }> {
  try {
    const user = await getAuthUser();

    if (input.newPassword.length < 8) {
      throw new Error("New password must be at least 8 characters long.");
    }
    if (input.newPassword === input.currentPassword) {
      throw new Error("New password must be different from your current password.");
    }

    const isValid = await bcrypt.compare(input.currentPassword, user.password);
    if (!isValid) {
      throw new Error("Your current password is incorrect.");
    }

    const hashed = await bcrypt.hash(input.newPassword, 12);
    await prisma.user.update({
      where: { id: user.id },
      data: { password: hashed },
    });

    return { success: true };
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
