import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isAdminRole, requireSessionOrRedirect } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";
import { getVendorPaystackSubaccount } from "@/src/lib/payments/paystack/subaccounts.service";
import { getVendorSettlementSummary } from "@/src/lib/payments/paystack/settlements.query";
import VendorPaymentsHub from "./components/vendor-payments-hub";

export const metadata: Metadata = {
  title: "Bank & Payouts",
};

export const dynamic = "force-dynamic";

export default async function VendorPaymentsPage() {
  const session = await requireSessionOrRedirect({ role: "SELLER" });

  const storeSelect = { id: true, store_name: true } as const;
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

  const [subaccount, settlements] = await Promise.all([
    getVendorPaystackSubaccount(store.id),
    getVendorSettlementSummary(store.id),
  ]);

  return (
    <VendorPaymentsHub
      initialSubaccount={subaccount}
      initialSettlements={settlements}
      storeName={store.store_name}
    />
  );
}
