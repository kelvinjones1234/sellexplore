import crypto from "crypto";
import { prisma } from "@/src/lib/prisma";
import { invalidateUserAuthCache } from "./cache";
import { getAppBaseUrl } from "./config";
import { peekRateLimit, recordRateLimitAttempt } from "./rate-limit";
import { isAdminRole } from "./roles";
import {
  getServerAuthSession,
  issueServerSessionCookieForUser,
} from "./session";
import { isValidEmail, normalizeEmail } from "./validation";
import { sendVerificationEmail } from "@/src/lib/email/notifications";
import { sendWelcomeEmailOnce } from "@/src/lib/email/verification";
import type { SendEmailResult } from "@/src/lib/email/types";

export const EMAIL_VERIFY_TTL_HOURS = 24;
export const EMAIL_VERIFY_TTL_MINUTES = EMAIL_VERIFY_TTL_HOURS * 60;
export const EMAIL_VERIFY_TTL_MS = EMAIL_VERIFY_TTL_HOURS * 60 * 60 * 1000;

export const EMAIL_VERIFY_RESEND_COOLDOWN_SECONDS = 60;
export const EMAIL_VERIFY_RESEND_COOLDOWN_MS =
  EMAIL_VERIFY_RESEND_COOLDOWN_SECONDS * 1000;
export const EMAIL_VERIFY_RESEND_WINDOW_MINUTES = 60;
export const EMAIL_VERIFY_RESEND_WINDOW_MS =
  EMAIL_VERIFY_RESEND_WINDOW_MINUTES * 60 * 1000;
export const EMAIL_VERIFY_RESEND_MAX_PER_HOUR = 3;

export const GENERIC_VERIFICATION_RESEND_MESSAGE =
  "If an unverified account exists for that email, a verification link has been sent.";

export interface IssueEmailVerificationLinkOptions {
  recipientName?: string;
  source?: string;
}

export type VerifyEmailTokenResult =
  | { ok: true; redirectTo: string; alreadyVerified?: boolean }
  | { ok: false; reason: "INVALID" | "EXPIRED"; email?: string };

export type ResendVerificationLinkResult =
  | {
      ok: true;
      message: string;
      alreadyVerified?: boolean;
      cooldownSeconds?: number;
    }
  | {
      ok: false;
      error: string;
      rateLimited?: boolean;
      retryAfterSeconds?: number;
    };

function hashVerificationToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

function getMetadataSource(metadata: unknown): string | undefined {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    return undefined;
  }
  const source = (metadata as { source?: unknown }).source;
  return typeof source === "string" ? source : undefined;
}

function getPostVerifyDestination(role: string, hasStore: boolean): string {
  if (isAdminRole(role)) {
    return "/admin/overview";
  }
  return hasStore ? "/dashboard" : "/onboarding";
}

/**
 * Issues a single-use clickable email verification link (24h TTL) for `userId`.
 * Invalidates all prior unconsumed EMAIL_VERIFY tokens for that user atomically,
 * stores only the SHA-256 hash, and dispatches via Brevo (P0_CRITICAL).
 */
export async function issueEmailVerificationLink(
  userId: string,
  email: string,
  options?: IssueEmailVerificationLinkOptions,
): Promise<SendEmailResult> {
  const normalizedEmail = normalizeEmail(email);
  let recipientName = options?.recipientName?.trim();

  if (!recipientName) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { name: true },
    });
    recipientName = user?.name?.trim() || "there";
  }

  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashVerificationToken(rawToken);
  const expiresAt = new Date(Date.now() + EMAIL_VERIFY_TTL_MS);

  await prisma.$transaction([
    prisma.authActionToken.deleteMany({
      where: {
        userId,
        type: "EMAIL_VERIFY",
        consumedAt: null,
      },
    }),
    prisma.authActionToken.create({
      data: {
        userId,
        email: normalizedEmail,
        type: "EMAIL_VERIFY",
        tokenHash,
        expiresAt,
      },
    }),
  ]);

  const verifyUrl = `${getAppBaseUrl()}/verify-email?token=${encodeURIComponent(rawToken)}`;

  return sendVerificationEmail({
    to: normalizedEmail,
    toName: recipientName,
    recipientName,
    verifyUrl,
    expiresMinutes: EMAIL_VERIFY_TTL_MINUTES,
    actorId: userId,
    metadata: { source: options?.source ?? "email_verification" },
  });
}

/**
 * Verifies a clickable-link token (must ONLY be invoked via POST / Server Action).
 * Atomically marks the token consumed + sets User.emailVerifiedAt, and mints or
 * refreshes the server-side session cookie so `/onboarding` opens immediately.
 */
export async function verifyEmailVerificationToken(
  rawToken: string,
): Promise<VerifyEmailTokenResult> {
  const trimmed = typeof rawToken === "string" ? rawToken.trim() : "";
  if (!trimmed) {
    return { ok: false, reason: "INVALID" };
  }

  const tokenHash = hashVerificationToken(trimmed);
  const record = await prisma.authActionToken.findUnique({
    where: { tokenHash },
    select: {
      id: true,
      userId: true,
      email: true,
      type: true,
      expiresAt: true,
      consumedAt: true,
      user: {
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          emailVerifiedAt: true,
          store: {
            select: {
              id: true,
              store_name: true,
              setupProgress: {
                select: { email_verified: true },
              },
            },
          },
        },
      },
    },
  });

  if (!record || record.type !== "EMAIL_VERIFY") {
    return { ok: false, reason: "INVALID" };
  }

  const hasStore = Boolean(record.user.store);
  const destination = getPostVerifyDestination(record.user.role, hasStore);
  const alreadyVerified = Boolean(
    record.user.emailVerifiedAt ||
      record.user.store?.setupProgress?.email_verified,
  );

  if (alreadyVerified) {
    if (!record.user.emailVerifiedAt) {
      await prisma.user
        .update({
          where: { id: record.user.id },
          data: { emailVerifiedAt: record.consumedAt ?? new Date() },
        })
        .catch(() => null);
      invalidateUserAuthCache(record.user.id);
    }

    // Only refresh the cookie when the caller already has an active session for
    // this exact user (never mint a brand-new session from an already-used token).
    const activeSession = await getServerAuthSession().catch(() => null);
    if (activeSession?.user?.id === record.user.id) {
      await issueServerSessionCookieForUser(record.user.id).catch(() => false);
    }

    return {
      ok: true,
      redirectTo: destination,
      alreadyVerified: true,
    };
  }

  const tokenEmail = record.email ?? record.user.email;

  if (record.consumedAt !== null) {
    return { ok: false, reason: "INVALID", email: tokenEmail };
  }

  if (record.expiresAt.getTime() <= Date.now()) {
    return { ok: false, reason: "EXPIRED", email: tokenEmail };
  }

  if (
    record.email &&
    normalizeEmail(record.email) !== normalizeEmail(record.user.email)
  ) {
    return { ok: false, reason: "INVALID", email: record.user.email };
  }

  const txOutcome = await prisma.$transaction(async (tx) => {
    const now = new Date();
    const claimed = await tx.authActionToken.updateMany({
      where: {
        id: record.id,
        consumedAt: null,
        expiresAt: { gt: now },
      },
      data: { consumedAt: now },
    });

    if (claimed.count === 0) {
      const latestUser = await tx.user.findUnique({
        where: { id: record.userId },
        select: {
          emailVerifiedAt: true,
          role: true,
          store: { select: { id: true } },
        },
      });
      if (latestUser?.emailVerifiedAt) {
        return {
          ok: true as const,
          alreadyVerified: true as const,
          destination: getPostVerifyDestination(
            latestUser.role,
            Boolean(latestUser.store),
          ),
        };
      }
      return {
        ok: false as const,
        reason:
          record.expiresAt.getTime() <= Date.now()
            ? ("EXPIRED" as const)
            : ("INVALID" as const),
      };
    }

    await tx.user.update({
      where: { id: record.userId },
      data: { emailVerifiedAt: now },
    });

    await tx.authActionToken.deleteMany({
      where: {
        userId: record.userId,
        type: "EMAIL_VERIFY",
        consumedAt: null,
      },
    });

    if (record.user.store) {
      await tx.storeSetupProgress.upsert({
        where: { storeId: record.user.store.id },
        create: {
          storeId: record.user.store.id,
          email_verified: true,
        },
        update: { email_verified: true },
      });
    }

    return {
      ok: true as const,
      alreadyVerified: false as const,
      destination,
    };
  });

  if (!txOutcome.ok) {
    return {
      ok: false,
      reason: txOutcome.reason,
      email: tokenEmail,
    };
  }

  invalidateUserAuthCache(record.userId);

  let sessionReady = false;
  if (!txOutcome.alreadyVerified) {
    sessionReady = await issueServerSessionCookieForUser(record.userId).catch(
      () => false,
    );
  }
  if (!sessionReady) {
    const activeSession = await getServerAuthSession().catch(() => null);
    sessionReady = activeSession?.user?.id === record.userId;
  }

  if (hasStore && !txOutcome.alreadyVerified) {
    void sendWelcomeEmailOnce({
      userId: record.user.id,
      email: record.user.email,
      recipientName: record.user.name,
      storeName: record.user.store?.store_name,
      source: "email_verified",
    });
  }

  return {
    ok: true,
    redirectTo: sessionReady
      ? txOutcome.destination
      : `/signin?verified=1&callbackUrl=${encodeURIComponent(txOutcome.destination)}`,
    ...(txOutcome.alreadyVerified ? { alreadyVerified: true } : {}),
  };
}

/**
 * Resends a fresh 24h verification link with 60s cooldown + max 3 resends/hour
 * per email. Invalidates prior tokens and returns generic success for unknown emails.
 */
export async function resendEmailVerificationLink(input: {
  email?: string;
  userId?: string;
}): Promise<ResendVerificationLinkResult> {
  let user: {
    id: string;
    email: string;
    name: string;
    emailVerifiedAt: Date | null;
    store: { setupProgress: { email_verified: boolean } | null } | null;
  } | null = null;
  let targetEmail: string | null = null;
  const isSelfAuthenticatedLookup = Boolean(input.userId && !input.email?.trim());

  if (typeof input.email === "string" && input.email.trim()) {
    const normalized = normalizeEmail(input.email);
    if (!isValidEmail(normalized)) {
      return { ok: false, error: "Enter a valid email address." };
    }
    targetEmail = normalized;
  } else if (input.userId) {
    user = await prisma.user.findUnique({
      where: { id: input.userId },
      select: {
        id: true,
        email: true,
        name: true,
        emailVerifiedAt: true,
        store: {
          select: {
            setupProgress: {
              select: { email_verified: true },
            },
          },
        },
      },
    });
    if (!user) {
      return { ok: true, message: GENERIC_VERIFICATION_RESEND_MESSAGE };
    }
    targetEmail = normalizeEmail(user.email);
  } else {
    return { ok: false, error: "Email address is required." };
  }

  // Uniform per-email in-memory cooldown & hourly cap (prevents unknown-email timing/oracle leaks).
  const memCooldown = peekRateLimit(
    "auth:verify-resend:cooldown",
    targetEmail,
    1,
    EMAIL_VERIFY_RESEND_COOLDOWN_MS,
  );
  if (!memCooldown.allowed) {
    return {
      ok: false,
      rateLimited: true,
      retryAfterSeconds: memCooldown.retryAfterSeconds,
      error: `Please wait ${memCooldown.retryAfterSeconds}s before requesting another verification link.`,
    };
  }

  const memHourly = peekRateLimit(
    "auth:verify-resend:hourly",
    targetEmail,
    EMAIL_VERIFY_RESEND_MAX_PER_HOUR,
    EMAIL_VERIFY_RESEND_WINDOW_MS,
  );
  if (!memHourly.allowed) {
    return {
      ok: false,
      rateLimited: true,
      retryAfterSeconds: memHourly.retryAfterSeconds,
      error:
        "You have reached the hourly limit for verification links. Please wait before trying again.",
    };
  }

  // Persistent DB check across restarts / serverless instances.
  const nowMs = Date.now();
  const oneHourAgo = new Date(nowMs - EMAIL_VERIFY_RESEND_WINDOW_MS);
  const recentLogs = await prisma.emailLog.findMany({
    where: {
      recipientEmail: targetEmail,
      templateKey: "auth_verify_email",
      status: "SENT",
      createdAt: { gte: oneHourAgo },
    },
    orderBy: { createdAt: "desc" },
    take: 10,
    select: { createdAt: true, metadata: true },
  });

  const latestSent = recentLogs[0];
  if (latestSent) {
    const elapsedMs = nowMs - latestSent.createdAt.getTime();
    if (elapsedMs < EMAIL_VERIFY_RESEND_COOLDOWN_MS) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((EMAIL_VERIFY_RESEND_COOLDOWN_MS - elapsedMs) / 1000),
      );
      return {
        ok: false,
        rateLimited: true,
        retryAfterSeconds,
        error: `Please wait ${retryAfterSeconds}s before requesting another verification link.`,
      };
    }
  }

  const recentResends = recentLogs.filter(
    (entry) => getMetadataSource(entry.metadata) !== "signup",
  );
  if (recentResends.length >= EMAIL_VERIFY_RESEND_MAX_PER_HOUR) {
    const oldestResend =
      recentResends[EMAIL_VERIFY_RESEND_MAX_PER_HOUR - 1]?.createdAt.getTime() ??
      nowMs;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldestResend + EMAIL_VERIFY_RESEND_WINDOW_MS - nowMs) / 1000),
    );
    return {
      ok: false,
      rateLimited: true,
      retryAfterSeconds,
      error:
        "You have reached the hourly limit for verification links. Please wait before trying again.",
    };
  }

  // Record attempt uniformly before DB user lookup so unknown emails experience
  // identical cooldown & hourly rate-limiting behavior.
  recordRateLimitAttempt(
    "auth:verify-resend:cooldown",
    targetEmail,
    EMAIL_VERIFY_RESEND_COOLDOWN_MS,
  );
  recordRateLimitAttempt(
    "auth:verify-resend:hourly",
    targetEmail,
    EMAIL_VERIFY_RESEND_WINDOW_MS,
  );

  if (!user) {
    user = await prisma.user.findUnique({
      where: { email: targetEmail },
      select: {
        id: true,
        email: true,
        name: true,
        emailVerifiedAt: true,
        store: {
          select: {
            setupProgress: {
              select: { email_verified: true },
            },
          },
        },
      },
    });
  }

  if (!user) {
    return {
      ok: true,
      message: GENERIC_VERIFICATION_RESEND_MESSAGE,
      cooldownSeconds: EMAIL_VERIFY_RESEND_COOLDOWN_SECONDS,
    };
  }

  const alreadyVerified = Boolean(
    user.emailVerifiedAt || user.store?.setupProgress?.email_verified,
  );
  if (alreadyVerified) {
    if (isSelfAuthenticatedLookup) {
      return {
        ok: true,
        alreadyVerified: true,
        message: "Your email is already verified.",
      };
    }
    return {
      ok: true,
      message: GENERIC_VERIFICATION_RESEND_MESSAGE,
      cooldownSeconds: EMAIL_VERIFY_RESEND_COOLDOWN_SECONDS,
    };
  }

  try {
    const sent = await issueEmailVerificationLink(user.id, user.email, {
      recipientName: user.name,
      source: "resend_verification",
    });
    if (!sent.ok) {
      console.error("[auth/email-verification] resend failed:", sent.error);
    }
  } catch (err) {
    console.error(
      "[auth/email-verification] resend error:",
      err instanceof Error ? err.message : "unknown",
    );
  }

  return {
    ok: true,
    message: GENERIC_VERIFICATION_RESEND_MESSAGE,
    cooldownSeconds: EMAIL_VERIFY_RESEND_COOLDOWN_SECONDS,
  };
}
