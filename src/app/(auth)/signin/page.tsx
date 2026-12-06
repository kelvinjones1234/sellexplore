import { redirect } from "next/navigation";
import { getServerAuthSession, isAdminRole } from "@/src/lib/auth";
import { sanitizeCallbackUrl } from "@/src/lib/auth/redirect";
import SigninPage from "./signin-page";

export default async function SigninRoutePage({
  searchParams,
}: {
  searchParams: Promise<{
    sessionExpired?: string | string[];
    callbackUrl?: string | string[];
  }>;
}) {
  const params = await searchParams;
  const isExpired =
    params.sessionExpired === "1" ||
    (Array.isArray(params.sessionExpired) &&
      params.sessionExpired.includes("1"));
  const rawCallback = Array.isArray(params.callbackUrl)
    ? params.callbackUrl[0]
    : params.callbackUrl;
  const safeCallback = sanitizeCallbackUrl(rawCallback, "");

  if (!isExpired) {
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
  }

  return <SigninPage />;
}
