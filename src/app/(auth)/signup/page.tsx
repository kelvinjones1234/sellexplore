import { redirect } from "next/navigation";
import { getServerAuthSession } from "@/src/lib/auth";
import SignupPage from "./signup-page";

export default async function RegisterPage() {
  const session = await getServerAuthSession();
  if (session?.user?.id) {
    if (session.user.role === "SUPER_ADMIN") {
      redirect("/admin/dashboard");
    }
    redirect(session.user.hasStore ? "/dashboard" : "/onboarding");
  }

  return <SignupPage />;
}
