import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireSessionOrRedirect } from "@/src/lib/auth";
import { loadSellerWholesaleHubData } from "@/src/lib/wholesale/hub-data";
import WholesaleHubClient from "./components/wholesale-hub-client";

export const metadata: Metadata = {
  title: "Wholesale",
};

export const dynamic = "force-dynamic";

function firstString(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export default async function SellerWholesalePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [session, query] = await Promise.all([
    requireSessionOrRedirect({ role: "SELLER" }),
    searchParams,
  ]);

  const data = await loadSellerWholesaleHubData({
    userId: session.user.id,
    preferredStoreId: session.user.storeId,
  });

  if (!data) {
    redirect("/onboarding");
  }

  const rawTab = firstString(query.tab).trim().toLowerCase();
  const initialTab: "wholesaler" | "reseller" = !data.store.isApprovedWholesaler
    ? "reseller"
    : rawTab === "reseller"
      ? "reseller"
      : rawTab === "wholesaler"
        ? "wholesaler"
        : !data.store.isWholesaleSource && data.connectedWholesalers.length > 0
          ? "reseller"
          : "wholesaler";

  return <WholesaleHubClient initialData={data} initialTab={initialTab} />;
}
