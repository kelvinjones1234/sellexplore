"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/src/lib/prisma";
import { requireAdmin } from "@/src/lib/auth";
import {
  ADMIN_AUDIT_ACTIONS,
  ADMIN_AUDIT_TARGETS,
  logAdminAction,
} from "@/src/lib/admin/audit";
import { syncSubaccountVerificationStatus } from "@/src/lib/payments/paystack/subaccounts.service";
import {
  adminPayoutSubaccountSelect,
  derivePayoutStatus,
} from "@/src/lib/admin/payout-status";

export interface ConnectedStoreAccountDTO {
  storeId: string;
  storeName: string;
  slug: string;
  contactEmail: string | null;
  payoutAccountCode: string | null;
  payoutStatus: string;
  payoutActive: boolean;
  payoutVerified: boolean;
  updatedAt: string;
}

export async function getConnectedStoresAction(): Promise<
  ConnectedStoreAccountDTO[]
> {
  await requireAdmin(["SUPER_ADMIN", "MODERATOR"]);

  const stores = await prisma.store.findMany({
    where: { paystackSubaccount: { isNot: null } },
    select: {
      id: true,
      store_name: true,
      slug: true,
      contactEmail: true,
      paystackSubaccount: adminPayoutSubaccountSelect,
      updatedAt: true,
    },
    orderBy: { updatedAt: "desc" },
  });

  return stores.map((s) => ({
    storeId: s.id,
    storeName: s.store_name,
    slug: s.slug,
    contactEmail: s.contactEmail,
    payoutAccountCode: s.paystackSubaccount?.subaccountCode ?? null,
    payoutStatus: derivePayoutStatus(s.paystackSubaccount),
    payoutActive: s.paystackSubaccount?.isActive ?? false,
    payoutVerified: s.paystackSubaccount?.isVerified ?? false,
    updatedAt: s.updatedAt.toISOString(),
  }));
}

/** Re-syncs a store's Paystack subaccount verification state (admin only). */
export async function syncConnectedStoreAction(storeId: string): Promise<void> {
  const actor = await requireAdmin(["SUPER_ADMIN"]);

  const store = await prisma.store.findUnique({
    where: { id: storeId },
    select: {
      id: true,
      store_name: true,
      paystackSubaccount: adminPayoutSubaccountSelect,
    },
  });
  if (!store?.paystackSubaccount) return;

  const before = store.paystackSubaccount;
  const after = await syncSubaccountVerificationStatus(store.id);

  await logAdminAction({
    actorId: actor.id,
    action: ADMIN_AUDIT_ACTIONS.PAYSTACK_SUBACCOUNT_SYNCED,
    targetType: ADMIN_AUDIT_TARGETS.STORE,
    targetId: store.id,
    metadata: {
      storeName: store.store_name,
      subaccountCode: before.subaccountCode,
      before: { isActive: before.isActive, isVerified: before.isVerified },
      after: { isActive: after.isActive, isVerified: after.isVerified },
    },
  });

  revalidatePath("/admin/overview");
  revalidatePath("/admin/stores");
}
