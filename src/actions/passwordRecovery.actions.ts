"use server";

import { randomBytes, createHash } from "crypto";
import bcrypt from "bcryptjs";
import { prisma } from "@/src/lib/prisma";
import { sendMail } from "@/src/lib/email/mailer";
import { errorMessage } from "@/src/lib/error-message";

// One-time reset tokens are stored hashed (sha-256) so a DB leak never yields
// working recovery links. They expire after 1 hour and are single-use.

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hour

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function resetBaseUrl(): string {
  return process.env.NEXT_PUBLIC_APP_URL || "https://sellexplore.shop";
}

// Sends the recovery email. Always returns success to the browser so we don't
// leak whether an email is registered. Failures are logged server-side.
export async function requestPasswordRecoveryAction(email: string) {
  const normalized = (email ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    return { success: false, error: "Enter a valid email address." };
  }

  try {
    const user = await prisma.user.findUnique({
      where: { email: normalized },
      select: { id: true },
    });

    if (!user) {
      // Silently succeed (no enumeration), but skip token creation.
      return { success: true };
    }

    // Invalidate any prior pending tokens for this user.
    await prisma.passwordResetToken.deleteMany({ where: { userId: user.id } });

    const token = randomBytes(32).toString("base64url");
    const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);

    await prisma.passwordResetToken.create({
      data: {
        tokenHash: hashToken(token),
        userId: user.id,
        expiresAt,
      },
    });

    const resetUrl = `${resetBaseUrl()}/password-recovery/reset?token=${encodeURIComponent(token)}`;

    const delivered = await sendMail({
      to: normalized,
      subject: "Reset your Sellexplore password",
      text: `We received a request to reset your password.\n\nOpen this link to choose a new one (valid for 1 hour):\n${resetUrl}\n\nIf you didn't request this, you can safely ignore this email.`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px;">
          <h2 style="color: #111827;">Reset your Sellexplore password</h2>
          <p style="color: #374151;">We received a request to reset your password. Tap the button below to choose a new one. This link expires in 1 hour.</p>
          <p style="margin: 24px 0;">
            <a href="${resetUrl}" style="background:#f97316;color:#ffffff;padding:12px 24px;border-radius:9999px;text-decoration:none;font-weight:600;">Reset password</a>
          </p>
          <p style="color: #6b7280; font-size: 13px;">If you didn't request this, you can safely ignore this email.</p>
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

// Validates the token and sets a new password. The token is single-use: it is
// deleted on success and on expiry/mismatch alike.
export async function resetPasswordAction(token: string, password: string) {
  if (!token) return { success: false, error: "Missing reset token." };

  const trimmedPassword = (password ?? "").trim();
  if (trimmedPassword.length < 8) {
    return { success: false, error: "Password must be at least 8 characters." };
  }

  try {
    const tokenHash = hashToken(token);
    const record = await prisma.passwordResetToken.findUnique({
      where: { tokenHash },
    });

    if (!record) {
      return { success: false, error: "This reset link is invalid or expired." };
    }

    const expired = record.expiresAt.getTime() < Date.now();
    const used = !!record.usedAt;

    // Clean up regardless of validity so a stale link can't be retried.
    await prisma.passwordResetToken.delete({ where: { id: record.id } });

    if (expired || used) {
      return { success: false, error: "This reset link has expired or already been used." };
    }

    const hashed = await bcrypt.hash(trimmedPassword, 10);
    await prisma.user.update({
      where: { id: record.userId },
      data: { password: hashed },
    });

    return { success: true };
  } catch (error: unknown) {
    console.error("resetPasswordAction", error);
    return { success: false, error: errorMessage(error) };
  }
}
