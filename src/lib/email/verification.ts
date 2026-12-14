import { prisma } from "@/src/lib/prisma";
import { getAppBaseUrl } from "@/src/lib/auth/config";
import {
  EMAIL_VERIFY_RESEND_MAX_PER_HOUR,
  EMAIL_VERIFY_RESEND_WINDOW_MINUTES,
  EMAIL_VERIFY_TTL_MINUTES,
  GENERIC_VERIFICATION_RESEND_MESSAGE,
  issueEmailVerificationLink,
  resendEmailVerificationLink,
  verifyEmailVerificationToken,
  type ResendVerificationLinkResult,
} from "@/src/lib/auth/email-verification";
import { isUserEmailVerified } from "@/src/lib/auth/session";
import { normalizeEmail } from "@/src/lib/auth/validation";
import { sendWelcomeEmail } from "./notifications";
import type { SendEmailResult } from "./types";

export {
  EMAIL_VERIFY_TTL_MINUTES,
  EMAIL_VERIFY_RESEND_WINDOW_MINUTES,
  EMAIL_VERIFY_RESEND_MAX_PER_HOUR as EMAIL_VERIFY_RESEND_MAX,
  GENERIC_VERIFICATION_RESEND_MESSAGE,
};

export interface IssueEmailVerificationInput {
  userId: string;
  email: string;
  recipientName: string;
  source?: string;
}

export type ResendVerificationResult = ResendVerificationLinkResult;

export interface SendWelcomeEmailOnceInput {
  userId: string;
  email: string;
  recipientName: string;
  storeName?: string;
  source: string;
}

export async function hasUserVerifiedEmail(userId: string): Promise<boolean> {
  return isUserEmailVerified(userId);
}

/**
 * Sends the vendor welcome email at most once per user/email. Safe to invoke
 * non-blockingly (`void sendWelcomeEmailOnce(...)`) — never throws.
 */
export async function sendWelcomeEmailOnce(
  input: SendWelcomeEmailOnceInput,
): Promise<void> {
  try {
    const normalizedEmail = normalizeEmail(input.email);
    if (!normalizedEmail) return;

    const existing = await prisma.emailLog.findFirst({
      where: {
        templateKey: "auth_welcome_vendor",
        status: "SENT",
        OR: [
          { actorId: input.userId },
          { recipientEmail: normalizedEmail },
        ],
      },
      select: { id: true },
    });

    if (existing) return;

    const result = await sendWelcomeEmail({
      to: normalizedEmail,
      toName: input.recipientName,
      recipientName: input.recipientName,
      storeName: input.storeName,
      dashboardUrl: `${getAppBaseUrl()}/dashboard/get-started`,
      actorId: input.userId,
      metadata: { source: input.source },
    });

    if (!result.ok) {
      console.error("[email/welcome] send failed:", result.error);
    }
  } catch (err) {
    console.error(
      "[email/welcome] unexpected error:",
      err instanceof Error ? err.message : "unknown",
    );
  }
}

export function issueAndSendEmailVerification(
  input: IssueEmailVerificationInput,
): Promise<SendEmailResult> {
  return issueEmailVerificationLink(input.userId, input.email, {
    recipientName: input.recipientName,
    source: input.source,
  });
}

export function consumeEmailVerificationToken(rawToken: string) {
  return verifyEmailVerificationToken(rawToken);
}

export function resendVerificationEmail(input: {
  email?: string;
  userId?: string;
}): Promise<ResendVerificationResult> {
  return resendEmailVerificationLink(input);
}
