import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireSessionOrRedirect } from "@/src/lib/auth";
import { sanitizeCallbackUrl } from "@/src/lib/auth/redirect";
import { splitFullName } from "@/src/lib/auth/validation";
import { prisma } from "@/src/lib/prisma";
import OnboardingClient, { type OnboardingNiche } from "./onboarding-client";

export const metadata: Metadata = {
  title: "Store Setup",
};

export const dynamic = "force-dynamic";

function firstString(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [session, query] = await Promise.all([
    requireSessionOrRedirect({ role: "SELLER", requireVerifiedEmail: true }),
    searchParams,
  ]);

  const safeCallback = sanitizeCallbackUrl(firstString(query.callbackUrl), "");
  const emailVerifiedParam = firstString(query.emailVerified) === "1";

  const [user, verifiedToken, nichesResult] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        email: true,
        name: true,
        firstName: true,
        emailVerifiedAt: true,
      },
    }),
    prisma.authActionToken.findFirst({
      where: {
        userId: session.user.id,
        type: "EMAIL_VERIFY",
        consumedAt: { not: null },
      },
      select: { id: true },
    }),
    prisma.niche
      .findMany({
        select: { id: true, name: true },
        orderBy: { name: "asc" },
      })
      .then((niches): { niches: OnboardingNiche[]; error: string | null } => ({
        niches,
        error: null,
      }))
      .catch((): { niches: OnboardingNiche[]; error: string | null } => ({
        niches: [],
        error: "Unable to load business niches. Please retry.",
      })),
  ]);

  if (!user) {
    redirect("/signin?sessionExpired=1");
  }

  return (
    <OnboardingClient
      userId={user.id}
      userEmail={user.email}
      userFirstName={user.firstName?.trim() || splitFullName(user.name).firstName}
      initialEmailVerified={
        Boolean(user.emailVerifiedAt || verifiedToken) || emailVerifiedParam
      }
      emailJustVerified={emailVerifiedParam}
      initialNiches={nichesResult.niches}
      initialNichesError={nichesResult.error}
      safeCallback={safeCallback}
    />
  );
}
