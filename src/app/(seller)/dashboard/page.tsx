import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireSessionOrRedirect } from "@/src/lib/auth";
import {
  getSellerDashboardData,
  parseSellerDashboardRange,
} from "@/src/lib/seller/dashboard-overview";
import SellerDashboardClient from "./components/seller-dashboard-client";

export const metadata: Metadata = {
  title: "Dashboard",
};

export const dynamic = "force-dynamic";

function firstString(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export default async function SellerDashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await requireSessionOrRedirect({ role: "SELLER" });
  const params = await searchParams;
  const range = parseSellerDashboardRange(firstString(params.range));

  const data = await getSellerDashboardData({
    userId: session.user.id,
    preferredStoreId: session.user.storeId,
    range,
  });

  if (!data) {
    redirect("/onboarding");
  }

  return <SellerDashboardClient initialData={data} />;
}
