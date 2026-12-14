import Link from "next/link";
import { redirect } from "next/navigation";
import {
  getServerAuthSession,
  isAdminRole,
  isUserEmailVerified,
} from "@/src/lib/auth";
import { sanitizeCallbackUrl } from "@/src/lib/auth/redirect";
import { getPlatformSettings } from "@/src/lib/platform-settings";
import SignupPage from "./signup-page";

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string | string[] }>;
}) {
  const params = await searchParams;
  const rawCallback = Array.isArray(params.callbackUrl)
    ? params.callbackUrl[0]
    : params.callbackUrl;
  const safeCallback = sanitizeCallbackUrl(rawCallback, "");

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
      redirect(
        safeCallback
          ? `/onboarding?callbackUrl=${encodeURIComponent(safeCallback)}`
          : "/onboarding",
      );
    }
  }

  const platformSettings = await getPlatformSettings();
  if (!platformSettings.allowNewSignups) {
    return (
      <div className="min-h-screen bg-[var(--color-canvas-mist)] flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-[20px] bg-[var(--color-pure-white)] p-6 sm:p-8 text-center space-y-4">
          <h1 className="text-[20px] font-semibold tracking-[-0.03em] text-[var(--color-ink-black)]">
            New signups are temporarily paused
          </h1>
          <p className="text-[14px] leading-relaxed text-[var(--color-muted-gray)]">
            {platformSettings.platformName} has temporarily paused new store
            registrations. Existing merchants can continue signing in below.
          </p>
          {platformSettings.supportEmail && (
            <p className="text-[12px] text-[var(--color-muted-gray)]">
              Questions? Contact{" "}
              <a
                href={`mailto:${platformSettings.supportEmail}`}
                className="font-medium text-[var(--color-brand-primary)] underline"
              >
                {platformSettings.supportEmail}
              </a>
            </p>
          )}
          <div className="pt-2">
            <Link
              href="/signin"
              className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-full bg-[var(--color-brand-primary)] text-white text-[13px] font-medium hover:bg-[var(--color-brand-hover)] transition-colors duration-150"
            >
              Sign in to existing account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <SignupPage />;
}
