import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  getServerAuthSession,
  isAdminRole,
  isUserEmailVerified,
} from "@/src/lib/auth";
import {
  EMAIL_VERIFY_RESEND_COOLDOWN_MS,
  EMAIL_VERIFY_RESEND_COOLDOWN_SECONDS,
} from "@/src/lib/auth/email-verification";
import { sanitizeCallbackUrl } from "@/src/lib/auth/redirect";
import { isValidEmail, normalizeEmail } from "@/src/lib/auth/validation";
import { prisma } from "@/src/lib/prisma";
import { NOINDEX_ROBOTS, SITE_NAME } from "@/src/lib/seo/config";
import VerifyEmailClient from "./_components/VerifyEmailClient";

export const metadata: Metadata = {
  title: `Verify Email | ${SITE_NAME}`,
  robots: NOINDEX_ROBOTS,
};

export const dynamic = "force-dynamic";

function firstString(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

function normalizeValidEmail(raw: string | undefined): string {
  if (!raw) return "";
  const normalized = normalizeEmail(raw);
  return isValidEmail(normalized) ? normalized : "";
}

function buildOnboardingDestination(safeCallback: string): string {
  if (!safeCallback) return "/onboarding";
  if (safeCallback === "/onboarding" || safeCallback.startsWith("/onboarding?")) {
    return safeCallback;
  }
  return `/onboarding?callbackUrl=${encodeURIComponent(safeCallback)}`;
}

async function getInitialResendCooldownSeconds(email: string): Promise<number> {
  const nowMs = Date.now();
  const recentSent = await prisma.emailLog
    .findFirst({
      where: {
        recipientEmail: email,
        templateKey: "auth_verify_email",
        status: "SENT",
        createdAt: {
          gte: new Date(nowMs - EMAIL_VERIFY_RESEND_COOLDOWN_MS),
        },
      },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    })
    .catch(() => null);

  if (!recentSent) return 0;

  const remaining = Math.ceil(
    (recentSent.createdAt.getTime() +
      EMAIL_VERIFY_RESEND_COOLDOWN_MS -
      nowMs) /
      1000,
  );
  if (remaining <= 0) return 0;
  return Math.min(EMAIL_VERIFY_RESEND_COOLDOWN_SECONDS, remaining);
}

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;

  const token = firstString(query.token).trim();
  const queryEmail = normalizeValidEmail(firstString(query.email));
  const initialSendFailed = firstString(query.sent) === "0";
  const safeCallback = sanitizeCallbackUrl(
    firstString(query.callbackUrl) || firstString(query.next),
    "",
  );

  // CRITICAL: Never verify or consume `token` during GET Server Component render.
  if (token) {
    return (
      <VerifyEmailClient
        token={token}
        initialEmail={queryEmail}
        safeCallback={safeCallback}
      />
    );
  }

  const [session, cookieStore] = await Promise.all([
    getServerAuthSession(),
    cookies(),
  ]);

  if (session?.user?.id) {
    const alreadyVerified =
      Boolean(session.user.emailVerified) ||
      (await isUserEmailVerified(session.user.id));

    if (alreadyVerified) {
      if (isAdminRole(session.user.role)) {
        redirect("/admin/overview");
      }
      if (session.user.hasStore) {
        redirect(safeCallback || "/dashboard");
      }
      redirect(buildOnboardingDestination(safeCallback));
    }
  }

  const sessionEmail = normalizeValidEmail(session?.user?.email ?? undefined);
  const cookieEmail = normalizeValidEmail(
    cookieStore.get("riff_pending_verify_email")?.value,
  );
  const displayEmail = sessionEmail || cookieEmail || queryEmail;

  const initialCooldownSeconds = sessionEmail
    ? await getInitialResendCooldownSeconds(sessionEmail)
    : 0;

  return (
    <VerifyEmailClient
      initialEmail={displayEmail}
      initialSendFailed={initialSendFailed}
      initialCooldownSeconds={initialCooldownSeconds}
      hasActiveSession={Boolean(session?.user?.id)}
      safeCallback={safeCallback}
    />
  );
}
