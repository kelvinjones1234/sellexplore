"use server";

import { headers } from "next/headers";
import { prisma } from "@/src/lib/prisma";
import { errorMessage } from "@/src/lib/error-message";
import { invalidateUserAuthCache } from "@/src/lib/auth/cache";
import { getAppBaseUrl, RATE_LIMITS } from "@/src/lib/auth/config";
import { hashPassword } from "@/src/lib/auth/password";
import { checkRateLimit, getClientIp } from "@/src/lib/auth/rate-limit";
import { generateOpaqueToken, hashOpaqueToken } from "@/src/lib/auth/tokens";
import {
  isValidEmail,
  normalizeEmail,
  validatePassword,
} from "@/src/lib/auth/validation";
import {
  sendPasswordResetEmail,
  sendSecurityAlertEmail,
} from "@/src/lib/email/notifications";

const PASSWORD_RESET_EXPIRY_MINUTES = 30;
const PASSWORD_RESET_EXPIRY_MS = PASSWORD_RESET_EXPIRY_MINUTES * 60 * 1000;
const GENERIC_RECOVERY_MESSAGE =
  "If an account exists for that email, a reset link has been sent.";

// Sends the recovery email. Always returns success to the browser so we don't
// leak whether an email is registered or throttled.
export async function requestPasswordRecoveryAction(email: string) {
  const normalized = normalizeEmail(email);
  if (!isValidEmail(normalized)) {
    return { success: false, error: "Enter a valid email address." };
  }

  const ip = getClientIp(await headers());
  const ipRate = checkRateLimit(
    "auth:recovery:ip",
    ip,
    RATE_LIMITS.recoveryIp.max,
    RATE_LIMITS.recoveryIp.windowMs,
  );
  if (!ipRate.allowed) {
    return { success: true, message: GENERIC_RECOVERY_MESSAGE };
  }

  const emailRate = checkRateLimit(
    "auth:recovery",
    normalized,
    RATE_LIMITS.recoveryEmail.max,
    RATE_LIMITS.recoveryEmail.windowMs,
  );
  if (!emailRate.allowed) {
    return { success: true, message: GENERIC_RECOVERY_MESSAGE };
  }

  try {
    const user = await prisma.user.findUnique({
      where: { email: normalized },
      select: { id: true, email: true, name: true },
    });

    if (!user) {
      return { success: true, message: GENERIC_RECOVERY_MESSAGE };
    }

    const token = generateOpaqueToken(32);
    const tokenHash = hashOpaqueToken(token);
    const expiresAt = new Date(Date.now() + PASSWORD_RESET_EXPIRY_MS);

    await prisma.$transaction([
      prisma.passwordResetToken.deleteMany({ where: { userId: user.id } }),
      prisma.passwordResetToken.create({
        data: {
          tokenHash,
          userId: user.id,
          expiresAt,
        },
      }),
    ]);

    const resetUrl = `${getAppBaseUrl()}/password-recovery/reset?token=${encodeURIComponent(token)}`;

    const delivery = await sendPasswordResetEmail({
      to: user.email,
      toName: user.name,
      recipientName: user.name,
      resetUrl,
      expiresMinutes: PASSWORD_RESET_EXPIRY_MINUTES,
      actorId: user.id,
      metadata: { source: "password_recovery" },
    });

    if (!delivery.ok) {
      console.error("[password-recovery] email failed:", delivery.error);
    }

    return { success: true, message: GENERIC_RECOVERY_MESSAGE };
  } catch (error: unknown) {
    console.error("requestPasswordRecoveryAction", error);
    return { success: false, error: errorMessage(error) };
  }
}

// Validates the password and verifies the token exists before hashing, then
// atomically consumes the single-use token and updates the password.
export async function resetPasswordAction(token: string, password: string) {
  const ip = getClientIp(await headers());
  const ipRate = checkRateLimit(
    "auth:reset:ip",
    ip,
    RATE_LIMITS.resetIp.max,
    RATE_LIMITS.resetIp.windowMs,
  );
  if (!ipRate.allowed) {
    return {
      success: false,
      error: "Too many reset attempts. Please try again later.",
    };
  }

  if (!token) return { success: false, error: "Missing reset token." };

  const passwordCheck = validatePassword(password);
  if (!passwordCheck.valid) {
    return { success: false, error: passwordCheck.error };
  }

  try {
    const tokenHash = hashOpaqueToken(token);
    const existing = await prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      select: { id: true, userId: true, expiresAt: true, usedAt: true },
    });

    if (
      !existing ||
      existing.usedAt ||
      existing.expiresAt.getTime() < Date.now()
    ) {
      return {
        success: false,
        error: "This reset link is invalid or expired.",
      };
    }

    const hashed = await hashPassword(password);

    const outcome = await prisma.$transaction(async (tx) => {
      const now = new Date();
      const deleted = await tx.passwordResetToken.deleteMany({
        where: {
          id: existing.id,
          usedAt: null,
          expiresAt: { gt: now },
        },
      });

      if (deleted.count === 0) {
        return {
          ok: false as const,
          error: "This reset link has expired or already been used.",
        };
      }

      const updatedUser = await tx.user.update({
        where: { id: existing.userId },
        data: { password: hashed },
        select: { id: true, email: true, name: true },
      });

      await tx.passwordResetToken.deleteMany({
        where: { userId: existing.userId },
      });

      return {
        ok: true as const,
        userId: updatedUser.id,
        email: updatedUser.email,
        name: updatedUser.name,
      };
    });

    if (!outcome.ok) {
      return { success: false, error: outcome.error };
    }

    invalidateUserAuthCache(outcome.userId);

    try {
      const alertResult = await sendSecurityAlertEmail({
        to: outcome.email,
        toName: outcome.name,
        recipientName: outcome.name,
        eventTitle: "Your Riff password was reset",
        occurredAt: new Date(),
        actorId: outcome.userId,
        metadata: { source: "password_reset" },
      });
      if (!alertResult.ok) {
        console.error(
          "[password-recovery] security alert email failed:",
          alertResult.error,
        );
      }
    } catch (emailErr: unknown) {
      console.error(
        "[password-recovery] security alert email error:",
        emailErr instanceof Error ? emailErr.message : "unknown",
      );
    }

    return { success: true };
  } catch (error: unknown) {
    console.error("resetPasswordAction", error);
    return { success: false, error: errorMessage(error) };
  }
}
