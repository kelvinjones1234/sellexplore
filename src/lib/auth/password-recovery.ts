import { prisma } from "@/src/lib/prisma";
import { errorMessage } from "@/src/lib/error-message";
import { sendPasswordResetEmail } from "@/src/lib/email/notifications";
import { getAppBaseUrl, RATE_LIMITS } from "./config";
import {
  GENERIC_RECOVERY_MESSAGE,
  PASSWORD_RESET_EXPIRY_MINUTES,
  PASSWORD_RESET_EXPIRY_MS,
  PASSWORD_RESET_RESEND_COOLDOWN_MS,
  PASSWORD_RESET_RESEND_COOLDOWN_SECONDS,
} from "./password-recovery-state";
import { peekRateLimit, recordRateLimitAttempt } from "./rate-limit";
import { generateOpaqueToken, hashOpaqueToken } from "./tokens";
import { isValidEmail, normalizeEmail } from "./validation";

export type RequestPasswordResetResult =
  | {
      success: true;
      message: string;
      cooldownSeconds: number;
    }
  | {
      success: false;
      error: string;
      rateLimited?: boolean;
      retryAfterSeconds?: number;
    };

export type ResendPasswordResetLinkResult =
  | {
      ok: true;
      message: string;
      cooldownSeconds: number;
    }
  | {
      ok: false;
      error: string;
      rateLimited?: boolean;
      retryAfterSeconds?: number;
    };

export type IssuePasswordResetOutcome =
  | {
      ok: true;
      email: string;
      message: string;
      cooldownSeconds: number;
    }
  | {
      ok: false;
      error: string;
      rateLimited?: boolean;
      retryAfterSeconds?: number;
    };

export interface IssuePasswordResetEmailInput {
  email: string;
  ip: string;
  source: "password_recovery" | "resend_password_recovery";
  allowCooldownPassThrough?: boolean;
}

/**
 * Issues a single-use password reset link with uniform IP, cooldown, and
 * sliding-window rate limiting so unknown emails cannot be enumerated.
 */
export async function issuePasswordResetEmail(
  input: IssuePasswordResetEmailInput,
): Promise<IssuePasswordResetOutcome> {
  const normalized = normalizeEmail(input.email);
  if (!isValidEmail(normalized)) {
    return { ok: false, error: "Enter a valid email address." };
  }

  const ipCheck = peekRateLimit(
    "auth:recovery:ip",
    input.ip,
    RATE_LIMITS.recoveryIp.max,
    RATE_LIMITS.recoveryIp.windowMs,
  );
  if (!ipCheck.allowed) {
    return {
      ok: false,
      rateLimited: true,
      retryAfterSeconds: ipCheck.retryAfterSeconds,
      error:
        "Too many password reset requests. Please wait a few minutes and try again.",
    };
  }

  const memCooldown = peekRateLimit(
    "auth:recovery:cooldown",
    normalized,
    1,
    PASSWORD_RESET_RESEND_COOLDOWN_MS,
  );
  if (!memCooldown.allowed) {
    if (input.allowCooldownPassThrough) {
      return {
        ok: true,
        email: normalized,
        message: GENERIC_RECOVERY_MESSAGE,
        cooldownSeconds: memCooldown.retryAfterSeconds,
      };
    }
    return {
      ok: false,
      rateLimited: true,
      retryAfterSeconds: memCooldown.retryAfterSeconds,
      error: `Please wait ${memCooldown.retryAfterSeconds}s before requesting another reset link.`,
    };
  }

  const memWindow = peekRateLimit(
    "auth:recovery",
    normalized,
    RATE_LIMITS.recoveryEmail.max,
    RATE_LIMITS.recoveryEmail.windowMs,
  );
  if (!memWindow.allowed) {
    return {
      ok: false,
      rateLimited: true,
      retryAfterSeconds: memWindow.retryAfterSeconds,
      error:
        "You have reached the limit for password reset links. Please wait a few minutes and try again.",
    };
  }

  try {
    const nowMs = Date.now();
    const recentLogs = await prisma.emailLog.findMany({
      where: {
        recipientEmail: normalized,
        templateKey: "auth_password_reset",
        status: "SENT",
        createdAt: {
          gte: new Date(nowMs - RATE_LIMITS.recoveryEmail.windowMs),
        },
      },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: { createdAt: true },
    });

    const latestSent = recentLogs[0];
    if (latestSent) {
      const elapsedMs = nowMs - latestSent.createdAt.getTime();
      if (elapsedMs < PASSWORD_RESET_RESEND_COOLDOWN_MS) {
        const retryAfterSeconds = Math.max(
          1,
          Math.ceil((PASSWORD_RESET_RESEND_COOLDOWN_MS - elapsedMs) / 1000),
        );
        if (input.allowCooldownPassThrough) {
          return {
            ok: true,
            email: normalized,
            message: GENERIC_RECOVERY_MESSAGE,
            cooldownSeconds: retryAfterSeconds,
          };
        }
        return {
          ok: false,
          rateLimited: true,
          retryAfterSeconds,
          error: `Please wait ${retryAfterSeconds}s before requesting another reset link.`,
        };
      }
    }

    if (recentLogs.length >= RATE_LIMITS.recoveryEmail.max) {
      const oldestInWindow =
        recentLogs[RATE_LIMITS.recoveryEmail.max - 1]?.createdAt.getTime() ??
        nowMs;
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil(
          (oldestInWindow + RATE_LIMITS.recoveryEmail.windowMs - nowMs) / 1000,
        ),
      );
      return {
        ok: false,
        rateLimited: true,
        retryAfterSeconds,
        error:
          "You have reached the limit for password reset links. Please wait a few minutes and try again.",
      };
    }

    // Record attempts uniformly before DB user lookup so unknown emails
    // experience identical cooldown and window behavior.
    recordRateLimitAttempt(
      "auth:recovery:ip",
      input.ip,
      RATE_LIMITS.recoveryIp.windowMs,
    );
    recordRateLimitAttempt(
      "auth:recovery:cooldown",
      normalized,
      PASSWORD_RESET_RESEND_COOLDOWN_MS,
    );
    recordRateLimitAttempt(
      "auth:recovery",
      normalized,
      RATE_LIMITS.recoveryEmail.windowMs,
    );

    const user = await prisma.user.findUnique({
      where: { email: normalized },
      select: { id: true, email: true, name: true },
    });

    if (!user) {
      return {
        ok: true,
        email: normalized,
        message: GENERIC_RECOVERY_MESSAGE,
        cooldownSeconds: PASSWORD_RESET_RESEND_COOLDOWN_SECONDS,
      };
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
      metadata: { source: input.source },
    });

    if (!delivery.ok) {
      console.error("[password-recovery] email failed:", delivery.error);
    }

    return {
      ok: true,
      email: normalized,
      message: GENERIC_RECOVERY_MESSAGE,
      cooldownSeconds: PASSWORD_RESET_RESEND_COOLDOWN_SECONDS,
    };
  } catch (error: unknown) {
    console.error("issuePasswordResetEmail", error);
    return { ok: false, error: errorMessage(error) };
  }
}
