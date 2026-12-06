import { redirect } from "next/navigation";
import { isAdminRole, requireSessionOrRedirect } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";
import SessionSync from "@/src/components/session-sync";

export default async function OnboardingLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = await requireSessionOrRedirect({ role: "SELLER" });

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      role: true,
      store: { select: { id: true } },
    },
  });

  if (!user) {
    redirect("/signin?sessionExpired=1");
  }
  if (isAdminRole(user.role)) {
    redirect("/admin");
  }
  if (user.store) {
    if (session.user.hasStore) {
      redirect("/dashboard");
    }
    // DB already has the store while the JWT cookie still has hasStore=false.
    // Sync the cookie on the client before redirecting to avoid a proxy loop.
    return <SessionSync syncAndRedirectTo="/dashboard" respectCallbackUrl />;
  }

  return (
    <>
      <SessionSync />
      {children}
    </>
  );
}
