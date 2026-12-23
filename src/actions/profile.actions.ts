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
import { combineFullName, resolveUserNames } from "@/src/lib/auth/validation";
import { sendSecurityAlertEmail } from "@/src/lib/email/notifications";
import { normalizeSellerNotifications } from "@/src/lib/whatsapp/cloud-order-alert";

// ----------------------------------------------------------------------
// HELPERS
// ----------------------------------------------------------------------

const SAFE_USER_SELECT = {
  id: true,
  name: true,
  firstName: true,
  lastName: true,
  bio: true,
  notifications: true,
} as const;

async function getAuthUser() {
  const userId = await getAuthUserId();

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: SAFE_USER_SELECT,
  });

  if (!user) {
    throw new Error("Account not found.");
  }

  return user;
}

function toProfileData(
  user: {
    name: string;
    firstName: string | null;
    lastName: string | null;
    bio: string | null;
  },
  notifications: Record<string, boolean>,
): ProfileData {
  const { firstName, lastName } = resolveUserNames(user);
  return {
    firstName,
    lastName,
    bio: user.bio ?? "",
    notifications,
  };
}

function parseSafeNotifications(input: unknown): Record<string, boolean> {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    throw new Error("Invalid notification settings payload.");
  }
  const entries = Object.entries(input as Record<string, unknown>);
  if (entries.length > 20) {
    throw new Error("Too many notification preference keys.");
  }
  const sanitized: Record<string, boolean> = {};
  for (const [key, value] of entries) {
    if (key === "__proto__" || key === "constructor" || key === "prototype") {
      continue;
    }
    if (!key || key.length > 64 || typeof value !== "boolean") {
      throw new Error("Invalid notification preference value.");
    }
    sanitized[key] = value;
  }
  return sanitized;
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
    const notifications = normalizeSellerNotifications(user.notifications);

    return {
      success: true,
      profile: toProfileData(user, notifications),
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

    const firstName =
      input.firstName !== undefined
        ? input.firstName.trim().replace(/\s+/g, " ")
        : undefined;
    const lastName =
      input.lastName !== undefined
        ? input.lastName.trim().replace(/\s+/g, " ")
        : undefined;
    const bio = input.bio !== undefined ? input.bio.trim() || null : undefined;

    if (firstName !== undefined && firstName.length < 1) {
      throw new Error("First name is required.");
    }

    const data: {
      firstName?: string;
      lastName?: string | null;
      bio?: string | null;
      name?: string;
    } = {};

    if (firstName !== undefined) data.firstName = firstName;
    if (lastName !== undefined) data.lastName = lastName || null;
    if (bio !== undefined) data.bio = bio;

    const nextFirstName = firstName !== undefined ? firstName : user.firstName;
    const nextLastName =
      lastName !== undefined ? lastName || null : user.lastName;
    data.name = combineFullName(user.name, nextFirstName, nextLastName);

    const updated = await prisma.user.update({
      where: { id: user.id },
      data,
      select: SAFE_USER_SELECT,
    });
    invalidateUserAuthCache(user.id);

    revalidatePath("/dashboard/profile-settings");

    return {
      success: true,
      profile: toProfileData(
        updated,
        normalizeSellerNotifications(updated.notifications),
      ),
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
    const userId = await getAuthUserId();
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, name: true, password: true },
    });
    if (!user) {
      throw new Error("Account not found.");
    }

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
      select: { id: true },
    });
    invalidateUserAuthCache(user.id);

    try {
      const alertResult = await sendSecurityAlertEmail({
        to: user.email,
        toName: user.name,
        recipientName: user.name,
        eventTitle: "Your Riff password was changed",
        occurredAt: new Date(),
        actorId: user.id,
        metadata: { source: "password_change" },
      });
      if (!alertResult.ok) {
        console.error(
          "[profile/changePassword] security alert email failed:",
          alertResult.error,
        );
      }
    } catch (emailErr: unknown) {
      console.error(
        "[profile/changePassword] security alert email error:",
        emailErr instanceof Error ? emailErr.message : "unknown",
      );
    }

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
    const userId = await getAuthUserId();
    const sanitizedNotifications = parseSafeNotifications(input?.notifications);
    const updated = await prisma.user.update({
      where: { id: userId },
      data: { notifications: sanitizedNotifications },
      select: SAFE_USER_SELECT,
    });

    revalidatePath("/dashboard/profile-settings");

    return {
      success: true,
      profile: toProfileData(updated, sanitizedNotifications),
    };
  } catch (error: unknown) {
    return { success: false, error: errorMessage(error) };
  }
}
