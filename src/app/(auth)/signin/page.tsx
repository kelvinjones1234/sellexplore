import { redirect } from "next/navigation";
import { getServerAuthSession, isAdminRole } from "@/src/lib/auth";
import SigninPage from "./signin-page";

export default async function SigninRoutePage({
  searchParams,
}: {
  searchParams: Promise<{ sessionExpired?: string | string[] }>;
}) {
  const params = await searchParams;
  const isExpired =
    params.sessionExpired === "1" ||
    (Array.isArray(params.sessionExpired) &&
      params.sessionExpired.includes("1"));

  if (!isExpired) {
    const session = await getServerAuthSession();
    if (session?.user?.id) {
      if (isAdminRole(session.user.role)) {
        redirect("/admin/overview");
      }
      redirect(session.user.hasStore ? "/dashboard" : "/onboarding");
    }
  }

  return <SigninPage />;
}
