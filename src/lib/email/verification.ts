import { prisma } from "@/src/lib/prisma";
import { getAppBaseUrl } from "@/src/lib/auth/config";
import { generateOpaqueToken, hashOpaqueToken } from "@/src/lib/auth/tokens";
import { isValidEmail, normalizeEmail } from "@/src/lib/auth/validation";
import { sendVerificationEmail, sendWelcomeEmail } from "./notifications";
import type { SendEmailResult } from "./types";

export const EMAIL_VERIFY_TTL_MINUTES = 60;
export const EMAIL_VERIFY_RESEND_WINDOW_MINUTES = 10;
export const EMAIL_VERIFY_RESEND_MAX = 3;
export const GENERIC_VERIFICATION_RESEND_MESSAGE =
  "If an unverified account exists for that email, a verification link has been sent.";

export interface IssueEmailVerificationInput {
  userId: string;
  email: string;
  recipientName: string;
  source?: string;
}

export type ConsumeEmailVerificationResult =
  | { ok: true; userId: string }
  | { ok: false; error: string };

export type ResendVerificationResult =
  | { ok: true; message: string }
  | { ok: false; rateLimited?: boolean; error: string };

export async function issueAndSendEmailVerification(
  input: IssueEmailVerificationInput,
): Promise<SendEmailResult> {
  const token = generateOpaqueToken(32);
  const tokenHash = hashOpaqueToken(token);
  const expiresAt = new Date(Date.now() + EMAIL_VERIFY_TTL_MINUTES * 60_000);

  await prisma.$transaction([
    prisma.authActionToken.deleteMany({
      where: {
        userId: input.userId,
        type: "EMAIL_VERIFY",
        consumedAt: null,
      },
    }),
    prisma.authActionToken.create({
      data: {
        userId: input.userId,
        type: "EMAIL_VERIFY",
        tokenHash,
        expiresAt,
      },
    }),
  ]);

  const verifyUrl = `${getAppBaseUrl()}/api/auth/verify-email?token=${encodeURIComponent(token)}`;

  return sendVerificationEmail({
    to: input.email,
    toName: input.recipientName,
    recipientName: input.recipientName,
    verifyUrl,
    expiresMinutes: EMAIL_VERIFY_TTL_MINUTES,
    actorId: input.userId,
    metadata: { source: input.source ?? "email_verification" },
  });
}

export async function consumeEmailVerificationToken(
  rawToken: string,
): Promise<ConsumeEmailVerificationResult> {
  const trimmed = rawToken.trim();
  if (!trimmed) {
    return { ok: false, error: "Missing verification token." };
  }

  const tokenHash = hashOpaqueToken(trimmed);
  const record = await prisma.authActionToken.findUnique({
    where: { tokenHash },
    select: {
      id: true,
      userId: true,
      type: true,
      expiresAt: true,
      consumedAt: true,
      user: {
        select: {
          id: true,
          email: true,
          name: true,
          store: {
            select: {
              id: true,
              store_name: true,
            },
          },
        },
      },
    },
  });

  if (
    !record ||
    record.type !== "EMAIL_VERIFY" ||
    record.consumedAt !== null ||
    record.expiresAt.getTime() < Date.now()
  ) {
    return {
      ok: false,
      error: "This verification link is invalid or has expired.",
    };
  }

  const outcome = await prisma.$transaction(async (tx) => {
    const now = new Date();
    const consumed = await tx.authActionToken.updateMany({
      where: {
        id: record.id,
        consumedAt: null,
        expiresAt: { gt: now },
      },
      data: { consumedAt: now },
    });

    if (consumed.count === 0) {
      return {
        ok: false as const,
        error: "This verification link has expired or already been used.",
      };
    }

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

    return { ok: true as const, userId: record.user.id };
  });

  if (!outcome.ok) {
    return outcome;
  }

  try {
    const welcomeResult = await sendWelcomeEmail({
      to: record.user.email,
      toName: record.user.name,
      recipientName: record.user.name,
      storeName: record.user.store?.store_name,
      dashboardUrl: `${getAppBaseUrl()}/dashboard`,
      actorId: record.user.id,
      metadata: { source: "email_verified" },
    });
    if (!welcomeResult.ok) {
      console.error("[email/verification] welcome email failed:", welcomeResult.error);
    }
  } catch (err) {
    console.error(
      "[email/verification] welcome email error:",
      err instanceof Error ? err.message : "unknown",
    );
  }

  return { ok: true, userId: outcome.userId };
}

export async function resendVerificationEmail(input: {
  email?: string;
  userId?: string;
}): Promise<ResendVerificationResult> {
  let user: {
    id: string;
    email: string;
    name: string;
    store: { setupProgress: { email_verified: boolean } | null } | null;
  } | null = null;
  let targetEmail: string | null = null;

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

  const windowStart = new Date(
    Date.now() - EMAIL_VERIFY_RESEND_WINDOW_MINUTES * 60_000,
  );
  const recentCount = await prisma.emailLog.count({
    where: {
      recipientEmail: targetEmail,
      templateKey: "auth_verify_email",
      createdAt: { gte: windowStart },
    },
  });

  if (recentCount >= EMAIL_VERIFY_RESEND_MAX) {
    return {
      ok: false,
      rateLimited: true,
      error:
        "Too many verification emails sent recently. Please wait 10 minutes before trying again.",
    };
  }

  if (!user) {
    user = await prisma.user.findUnique({
      where: { email: targetEmail },
      select: {
        id: true,
        email: true,
        name: true,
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

  if (!user || user.store?.setupProgress?.email_verified === true) {
    return { ok: true, message: GENERIC_VERIFICATION_RESEND_MESSAGE };
  }

  try {
    const sent = await issueAndSendEmailVerification({
      userId: user.id,
      email: user.email,
      recipientName: user.name,
      source: "resend_verification",
    });
    if (!sent.ok) {
      console.error("[email/verification] resend failed:", sent.error);
    }
  } catch (err) {
    console.error(
      "[email/verification] resend error:",
      err instanceof Error ? err.message : "unknown",
    );
  }

  return { ok: true, message: GENERIC_VERIFICATION_RESEND_MESSAGE };
}
