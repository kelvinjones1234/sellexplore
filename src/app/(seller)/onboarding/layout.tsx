import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isAdminRole, requireSessionOrRedirect } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";
import { NOINDEX_ROBOTS } from "@/src/lib/seo/config";
import SessionSync from "@/src/components/session-sync";

export const metadata: Metadata = {
  title: "Store Setup",
  robots: NOINDEX_ROBOTS,
};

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
    redirect("/admin/overview");
  }
  if (user.store) {
    // Sync the JWT cookie (if stale) and redirect via SessionSync so any
    // ?callbackUrl= (e.g. wholesale clone) is preserved without a proxy loop.
    return <SessionSync syncAndRedirectTo="/dashboard" respectCallbackUrl />;
  }

  return (
    <>
      <SessionSync />
      {children}
    </>
  );
}
