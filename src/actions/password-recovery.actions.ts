"use server";

import { headers } from "next/headers";
import { prisma } from "@/src/lib/prisma";
import { sendMail } from "@/src/lib/email/mailer";
import { errorMessage } from "@/src/lib/error-message";
import { invalidateUserAuthCache } from "@/src/lib/auth/cache";
import {
  getAppBaseUrl,
  PASSWORD_RESET_TTL_MS,
  RATE_LIMITS,
} from "@/src/lib/auth/config";
import { hashPassword } from "@/src/lib/auth/password";
import { checkRateLimit, getClientIp } from "@/src/lib/auth/rate-limit";
import { generateOpaqueToken, hashOpaqueToken } from "@/src/lib/auth/tokens";
import {
  isValidEmail,
  normalizeEmail,
  validatePassword,
} from "@/src/lib/auth/validation";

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
    return { success: true };
  }

  const emailRate = checkRateLimit(
    "auth:recovery",
    normalized,
    RATE_LIMITS.recoveryEmail.max,
    RATE_LIMITS.recoveryEmail.windowMs,
  );
  if (!emailRate.allowed) {
    return { success: true };
  }

  try {
    const user = await prisma.user.findUnique({
      where: { email: normalized },
      select: { id: true },
    });

    if (!user) {
      return { success: true };
    }

    const token = generateOpaqueToken(32);
    const tokenHash = hashOpaqueToken(token);
    const expiresAt = new Date(Date.now() + PASSWORD_RESET_TTL_MS);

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

    const delivered = await sendMail({
      to: normalized,
      subject: "Reset your Sellexplore password",
      text: `We received a request to reset your password.\n\nOpen this link to choose a new one (valid for 1 hour):\n${resetUrl}\n\nIf you didn't request this, you can safely ignore this email.`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px;">
          <h2 style="color: #0f0e0d;">Reset your Sellexplore password</h2>
          <p style="color: #332f2d;">We received a request to reset your password. Tap the button below to choose a new one. This link expires in 1 hour.</p>
          <p style="margin: 24px 0;">
            <a href="${resetUrl}" style="background:#BC5633;color:#ffffff;padding:12px 24px;border-radius:9999px;text-decoration:none;font-weight:600;">Reset password</a>
          </p>
          <p style="color: #6e6a68; font-size: 13px;">If you didn't request this, you can safely ignore this email.</p>
        </div>
      `,
    });

    if (!delivered.delivered) {
      console.error("[password-recovery] email failed:", delivered.error);
    }

    return { success: true };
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

      await tx.user.update({
        where: { id: existing.userId },
        data: { password: hashed },
      });

      await tx.passwordResetToken.deleteMany({
        where: { userId: existing.userId },
      });

      return { ok: true as const, userId: existing.userId };
    });

    if (!outcome.ok) {
      return { success: false, error: outcome.error };
    }

    invalidateUserAuthCache(outcome.userId);
    return { success: true };
  } catch (error: unknown) {
    console.error("resetPasswordAction", error);
    return { success: false, error: errorMessage(error) };
  }
}
