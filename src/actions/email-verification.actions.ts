"use server";

import { headers } from "next/headers";
import { RATE_LIMITS } from "@/src/lib/auth/config";
import {
  resendEmailVerificationLink,
  verifyEmailVerificationToken,
  type ResendVerificationLinkResult,
  type VerifyEmailTokenResult,
} from "@/src/lib/auth/email-verification";
import { checkRateLimit, getClientIp } from "@/src/lib/auth/rate-limit";
import { getServerAuthSession } from "@/src/lib/auth/session";

/**
 * Server Action (POST only — never called on GET).
 * Verifies a clickable email verification link token and prepares the session
 * so `/onboarding` (or `/dashboard`) opens immediately.
 */
export async function verifyEmailTokenAction(
  rawToken: string,
): Promise<VerifyEmailTokenResult> {
  const ip = getClientIp(await headers());
  const ipRate = checkRateLimit(
    "auth:verify-token:ip",
    ip,
    RATE_LIMITS.verifyTokenIp.max,
    RATE_LIMITS.verifyTokenIp.windowMs,
  );
  if (!ipRate.allowed) {
    return { ok: false, reason: "INVALID" };
  }

  return verifyEmailVerificationToken(rawToken);
}

/**
 * Server Action (POST only).
 * Resends a fresh verification link enforcing a 60s cooldown and max 3 resends
 * per hour per email without leaking whether unknown emails exist.
 */
export async function resendVerificationLinkAction(input?: {
  email?: string;
}): Promise<ResendVerificationLinkResult> {
  const ip = getClientIp(await headers());
  const ipRate = checkRateLimit(
    "auth:verify-resend:ip",
    ip,
    RATE_LIMITS.verifyResendIp.max,
    RATE_LIMITS.verifyResendIp.windowMs,
  );
  if (!ipRate.allowed) {
    return {
      ok: false,
      rateLimited: true,
      retryAfterSeconds: ipRate.retryAfterSeconds,
      error:
        "Too many verification requests. Please wait a few minutes and try again.",
    };
  }

  const trimmedEmail =
    typeof input?.email === "string" ? input.email.trim() : "";

  if (trimmedEmail) {
    return resendEmailVerificationLink({ email: trimmedEmail });
  }

  const session = await getServerAuthSession();
  if (session?.user?.id) {
    return resendEmailVerificationLink({ userId: session.user.id });
  }

  return { ok: false, error: "Email address is required." };
}
