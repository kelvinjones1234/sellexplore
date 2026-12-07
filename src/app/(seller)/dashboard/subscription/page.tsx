import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isAdminRole, requireSessionOrRedirect } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";
import { getBachsPlanProductIds } from "@/src/lib/payments/config";
import type { BillingInterval, PaidPlanTier } from "@/src/lib/payments/plans";
import { getStoreBillingSummary } from "@/src/lib/payments/bachs/subscriptions.service";
import SubscriptionPage from "./components/subscription-page";

export const metadata: Metadata = {
  title: "Subscription",
};

export const dynamic = "force-dynamic";

interface SubscriptionRouteProps {
  searchParams: Promise<{ checkout?: string }>;
}

export default async function Subscription({
  searchParams,
}: SubscriptionRouteProps) {
  const session = await requireSessionOrRedirect({ role: "SELLER" });

  const storeSelect = { id: true } as const;
  let store = session.user.storeId
    ? await prisma.store.findFirst({
        where: { id: session.user.storeId, ownerId: session.user.id },
        select: storeSelect,
      })
    : null;

  if (!store) {
    store = await prisma.store.findFirst({
      where: { ownerId: session.user.id },
      orderBy: { createdAt: "asc" },
      select: storeSelect,
    });
  }

  if (!store) {
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, role: true },
    });
    if (!user) {
      redirect("/signin?sessionExpired=1");
    }
    if (isAdminRole(user.role)) {
      redirect("/admin/overview");
    }
    redirect("/onboarding");
  }

  const [{ checkout }, billing] = await Promise.all([
    searchParams,
    getStoreBillingSummary(store.id),
  ]);

  const productIds = getBachsPlanProductIds();
  const configuredProducts: Record<
    PaidPlanTier,
    Record<BillingInterval, boolean>
  > = {
    GROW: {
      quarterly: Boolean(productIds.growQuarterly),
      biannual: Boolean(productIds.growBiannual),
      yearly: Boolean(productIds.growYearly),
    },
    PRO: {
      quarterly: Boolean(productIds.proQuarterly),
      biannual: Boolean(productIds.proBiannual),
      yearly: Boolean(productIds.proYearly),
    },
  };

  const checkoutReturn =
    checkout === "success"
      ? "success"
      : checkout === "cancelled"
        ? "cancelled"
        : null;

  return (
    <SubscriptionPage
      initialBilling={billing}
      checkoutReturn={checkoutReturn}
      configuredProducts={configuredProducts}
    />
  );
}
