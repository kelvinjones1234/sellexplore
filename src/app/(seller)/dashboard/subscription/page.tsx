import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isAdminRole, requireSessionOrRedirect } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";
import { getSellerSubscriptionStatus } from "@/src/lib/admin/subscriptions";
import SubscriptionPage from "./components/subscription-page";

export const metadata: Metadata = {
  title: "Subscription",
};

export const dynamic = "force-dynamic";

export default async function Subscription() {
  const session = await requireSessionOrRedirect({ role: "SELLER" });

  const status = await getSellerSubscriptionStatus({
    userId: session.user.id,
    preferredStoreId: session.user.storeId,
  });

  if (!status.storeFound) {
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, role: true },
    });
    if (!user) {
      redirect("/signin?sessionExpired=1");
    }
    if (isAdminRole(user.role)) {
      redirect("/admin");
    }
    redirect("/onboarding");
  }

  return (
    <SubscriptionPage
      currentPlan={status.currentPlan}
      planStatus={status.planStatus}
      planExpiresAt={status.planExpiresAt}
      isExpired={status.isExpired}
    />
  );
}
