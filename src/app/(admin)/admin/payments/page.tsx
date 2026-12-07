import type { Metadata } from "next";
import { requireAdminPage } from "@/src/lib/auth";
import { executeGetAdminHybridPaymentsOverview } from "@/src/lib/payments/admin-payments.service";
import type { AdminHybridPaymentsOverviewDTO } from "@/src/lib/payments/admin-payments.service";
import AdminPaymentsHubClient from "./components/admin-payments-hub-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Payments",
};

export default async function AdminPaymentsPage() {
  const actor = await requireAdminPage(["SUPER_ADMIN", "MODERATOR"]);

  let initialOverview: AdminHybridPaymentsOverviewDTO | null = null;
  let initialError: string | null = null;

  try {
    initialOverview = await executeGetAdminHybridPaymentsOverview({
      requireAdmin: async () => actor,
    });
  } catch (err) {
    initialError =
      err instanceof Error
        ? err.message
        : "Unable to load hybrid payments operations overview.";
  }

  return (
    <AdminPaymentsHubClient
      initialOverview={initialOverview}
      initialError={initialError}
      actorRole={actor.role}
    />
  );
}
