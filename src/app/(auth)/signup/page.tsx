import { redirect } from "next/navigation";
import { getServerAuthSession, isAdminRole } from "@/src/lib/auth";
import SignupPage from "./signup-page";

export default async function RegisterPage() {
  const session = await getServerAuthSession();
  if (session?.user?.id) {
    if (isAdminRole(session.user.role)) {
      redirect("/admin/overview");
    }
    redirect(session.user.hasStore ? "/dashboard" : "/onboarding");
  }

  return <SignupPage />;
}
