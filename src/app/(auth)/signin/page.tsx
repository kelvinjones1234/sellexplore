import { redirect } from "next/navigation";
import {
  getServerAuthSession,
  isAdminRole,
  isUserEmailVerified,
} from "@/src/lib/auth";
import { sanitizeCallbackUrl } from "@/src/lib/auth/redirect";
import SigninPage from "./signin-page";

function firstString(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

function buildOnboardingDestination(safeCallback: string): string {
  if (!safeCallback) return "/onboarding";
  if (safeCallback === "/onboarding" || safeCallback.startsWith("/onboarding?")) {
    return safeCallback;
  }
  return `/onboarding?callbackUrl=${encodeURIComponent(safeCallback)}`;
}

export default async function SigninRoutePage({
  searchParams,
}: {
  searchParams: Promise<{
    sessionExpired?: string | string[];
    callbackUrl?: string | string[];
    next?: string | string[];
  }>;
}) {
  const params = await searchParams;
  const isExpired =
    params.sessionExpired === "1" ||
    (Array.isArray(params.sessionExpired) &&
      params.sessionExpired.includes("1"));
  const rawCallback =
    firstString(params.callbackUrl) || firstString(params.next);
  const safeCallback = sanitizeCallbackUrl(rawCallback, "");

  if (!isExpired) {
    const session = await getServerAuthSession();
    if (session?.user?.id) {
      if (isAdminRole(session.user.role)) {
        redirect("/admin/overview");
      }
      const isVerified =
        Boolean(session.user.emailVerified) ||
        (await isUserEmailVerified(session.user.id));
      if (isVerified) {
        if (session.user.hasStore) {
          redirect(safeCallback || "/dashboard");
        }
        redirect(buildOnboardingDestination(safeCallback));
      }
    }
  }

  return <SigninPage />;
}
