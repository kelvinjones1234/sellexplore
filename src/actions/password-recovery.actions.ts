"use server";

import { cookies, headers } from "next/headers";
import { prisma } from "@/src/lib/prisma";
import { errorMessage } from "@/src/lib/error-message";
import { invalidateUserAuthCache } from "@/src/lib/auth/cache";
import { RATE_LIMITS } from "@/src/lib/auth/config";
import { hashPassword } from "@/src/lib/auth/password";
import {
  issuePasswordResetEmail,
  type RequestPasswordResetResult,
  type ResendPasswordResetLinkResult,
} from "@/src/lib/auth/password-recovery";
import {
  parsePendingPasswordResetCookie,
  PENDING_PASSWORD_RESET_COOKIE,
  PENDING_PASSWORD_RESET_COOKIE_MAX_AGE,
  serializePendingPasswordResetCookie,
} from "@/src/lib/auth/password-recovery-state";
import { checkRateLimit, getClientIp } from "@/src/lib/auth/rate-limit";
import { hashOpaqueToken } from "@/src/lib/auth/tokens";
import { validatePassword } from "@/src/lib/auth/validation";
import { sendSecurityAlertEmail } from "@/src/lib/email/notifications";

async function setPendingResetCookie(
  email: string,
  cooldownSeconds: number,
): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set({
    name: PENDING_PASSWORD_RESET_COOKIE,
    value: serializePendingPasswordResetCookie(email, cooldownSeconds),
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/password-recovery",
    maxAge: PENDING_PASSWORD_RESET_COOKIE_MAX_AGE,
  });
}

// Sends the recovery email without leaking whether an account exists while
// enforcing uniform cooldown and window protections.
export async function requestPasswordRecoveryAction(
  email: string,
): Promise<RequestPasswordResetResult> {
  const ip = getClientIp(await headers());
  const result = await issuePasswordResetEmail({
    email,
    ip,
    source: "password_recovery",
    allowCooldownPassThrough: true,
  });

  if (!result.ok) {
    return {
      success: false,
      error: result.error,
      rateLimited: result.rateLimited,
      retryAfterSeconds: result.retryAfterSeconds,
    };
  }

  await setPendingResetCookie(result.email, result.cooldownSeconds);
  return {
    success: true,
    message: result.message,
    cooldownSeconds: result.cooldownSeconds,
  };
}

// Resends a fresh password reset link with 60s cooldown and rate-limit
// protections, falling back to the pending-reset cookie when email is omitted.
export async function resendPasswordRecoveryLinkAction(input?: {
  email?: string;
}): Promise<ResendPasswordResetLinkResult> {
  const trimmedInputEmail =
    typeof input?.email === "string" ? input.email.trim() : "";

  let targetEmail = trimmedInputEmail;
  if (!targetEmail) {
    const cookieStore = await cookies();
    targetEmail =
      parsePendingPasswordResetCookie(
        cookieStore.get(PENDING_PASSWORD_RESET_COOKIE)?.value,
      )?.email ?? "";
  }

  if (!targetEmail) {
    return { ok: false, error: "Email address is required." };
  }

  const ip = getClientIp(await headers());
  const result = await issuePasswordResetEmail({
    email: targetEmail,
    ip,
    source: "resend_password_recovery",
    allowCooldownPassThrough: false,
  });

  if (!result.ok) {
    return {
      ok: false,
      error: result.error,
      rateLimited: result.rateLimited,
      retryAfterSeconds: result.retryAfterSeconds,
    };
  }

  await setPendingResetCookie(result.email, result.cooldownSeconds);
  return {
    ok: true,
    message: result.message,
    cooldownSeconds: result.cooldownSeconds,
  };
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
