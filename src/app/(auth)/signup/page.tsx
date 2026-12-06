import { redirect } from "next/navigation";
import { getServerAuthSession, isAdminRole } from "@/src/lib/auth";
import { sanitizeCallbackUrl } from "@/src/lib/auth/redirect";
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
    if (session.user.hasStore) {
      redirect(safeCallback || "/dashboard");
    }
    redirect(
      safeCallback
        ? `/onboarding?callbackUrl=${encodeURIComponent(safeCallback)}`
        : "/onboarding",
    );
  }

  return <SignupPage />;
}
