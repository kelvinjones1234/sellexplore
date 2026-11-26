import { redirect } from "next/navigation";
import { requireSessionOrRedirect } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";
import SessionSync from "@/src/components/SessionSync";

export default async function OnboardingLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = await requireSessionOrRedirect({ role: "SELLER" });

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      role: true,
      stores: { select: { id: true }, take: 1 },
    },
  });

  if (!user) {
    redirect("/signin?sessionExpired=1");
  }
  if (user.role === "SUPER_ADMIN") {
    redirect("/admin/dashboard");
  }
  if (user.stores.length > 0) {
    if (session.user.hasStore) {
      redirect("/dashboard");
    }
    // DB already has the store while the JWT cookie still has hasStore=false.
    // Sync the cookie on the client before redirecting to avoid a proxy loop.
    return <SessionSync syncAndRedirectTo="/dashboard" />;
  }

  return (
    <>
      <SessionSync />
      {children}
    </>
  );
}
