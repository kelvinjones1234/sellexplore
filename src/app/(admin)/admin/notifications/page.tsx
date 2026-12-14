import type { Metadata } from "next";
import { requireAdminPage } from "@/src/lib/auth";
import { getEmailHealthStatus } from "@/src/lib/email";
import { prisma } from "@/src/lib/prisma";
import AdminNotificationsClient from "./_components/AdminNotificationsClient";
import type {
  AdminVendorOption,
  SerializedEmailLog,
  VendorSegment,
} from "./actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Notifications",
};

const INITIAL_PAGE_SIZE = 25;

export default async function AdminNotificationsPage() {
  const actor = await requireAdminPage(["SUPER_ADMIN", "MODERATOR"]);

  const [health, stores, logRows, totalLogs] = await Promise.all([
    getEmailHealthStatus(),
    prisma.store.findMany({
      select: {
        id: true,
        store_name: true,
        contactEmail: true,
        suspendedAt: true,
        owner: { select: { name: true, email: true } },
        _count: {
          select: {
            products: {
              where: { adminUnlistedAt: { not: null } },
            },
          },
        },
      },
      orderBy: { store_name: "asc" },
    }),
    prisma.emailLog.findMany({
      orderBy: { createdAt: "desc" },
      take: INITIAL_PAGE_SIZE,
    }),
    prisma.emailLog.count(),
  ]);

  const vendors: AdminVendorOption[] = [];
  const allEmails = new Set<string>();
  const activeEmails = new Set<string>();
  const flaggedEmails = new Set<string>();

  for (const store of stores) {
    const email = store.owner.email?.trim() || store.contactEmail?.trim() || "";
    if (!email) continue;

    const isSuspended = Boolean(store.suspendedAt);
    const hasUnlistedProducts = store._count.products > 0;
    const isFlagged = isSuspended || hasUnlistedProducts;
    const status: AdminVendorOption["status"] = isSuspended
      ? "SUSPENDED"
      : hasUnlistedProducts
        ? "FLAGGED"
        : "ACTIVE";

    vendors.push({
      id: store.id,
      email,
      vendorName: store.owner.name?.trim() || store.store_name,
      storeName: store.store_name,
      status,
      isFlagged,
    });

    const emailKey = email.toLowerCase();
    allEmails.add(emailKey);
    if (!isSuspended) {
      activeEmails.add(emailKey);
    }
    if (isFlagged) {
      flaggedEmails.add(emailKey);
    }
  }

  const segmentCounts: Record<VendorSegment, number> = {
    ALL_VENDORS: allEmails.size,
    ACTIVE_VENDORS: activeEmails.size,
    FLAGGED_VENDORS: flaggedEmails.size,
  };

  const initialLogs: SerializedEmailLog[] = logRows.map((row) => ({
    id: row.id,
    category: row.category,
    templateKey: row.templateKey,
    priority: row.priority,
    recipientEmail: row.recipientEmail,
    subject: row.subject,
    status: row.status,
    provider: row.provider,
    providerMessageId: row.providerMessageId,
    errorMessage: row.errorMessage,
    actorId: row.actorId,
    createdAt: row.createdAt.toISOString(),
  }));

  return (
    <AdminNotificationsClient
      adminEmail={actor.email}
      initialHealth={health}
      vendors={vendors}
      segmentCounts={segmentCounts}
      initialLogs={initialLogs}
      initialTotal={totalLogs}
      pageSize={INITIAL_PAGE_SIZE}
    />
  );
}
