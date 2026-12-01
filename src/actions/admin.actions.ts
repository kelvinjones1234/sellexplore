"use server";

import { revalidatePath } from "next/cache";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/src/lib/prisma";
import { requireAdmin } from "@/src/lib/auth";
import {
  ADMIN_AUDIT_ACTIONS,
  ADMIN_AUDIT_TARGETS,
  logAdminAction,
} from "@/src/lib/admin/audit";
import {
  deriveBachsAccountState,
  getConnectedAccount,
} from "@/src/lib/bachs/client";
import type { BachsCapabilitiesMap } from "@/src/lib/bachs/bachs.types";

export interface ConnectedStoreAccountDTO {
  storeId: string;
  storeName: string;
  slug: string;
  contactEmail: string | null;
  bachsAccountId: string | null;
  bachsOnboardingStatus: string;
  bachsChargesEnabled: boolean;
  bachsPayoutsEnabled: boolean;
  updatedAt: string;
}

export async function getConnectedStoresAction(): Promise<
  ConnectedStoreAccountDTO[]
> {
  await requireAdmin(["SUPER_ADMIN", "MODERATOR"]);

  const stores = await prisma.store.findMany({
    where: { bachsAccountId: { not: null } },
    select: {
      id: true,
      store_name: true,
      slug: true,
      contactEmail: true,
      bachsAccountId: true,
      bachsOnboardingStatus: true,
      bachsChargesEnabled: true,
      bachsPayoutsEnabled: true,
      updatedAt: true,
    },
    orderBy: { updatedAt: "desc" },
  });

  return stores.map((s) => ({
    storeId: s.id,
    storeName: s.store_name,
    slug: s.slug,
    contactEmail: s.contactEmail,
    bachsAccountId: s.bachsAccountId,
    bachsOnboardingStatus: s.bachsOnboardingStatus,
    bachsChargesEnabled: s.bachsChargesEnabled,
    bachsPayoutsEnabled: s.bachsPayoutsEnabled,
    updatedAt: s.updatedAt.toISOString(),
  }));
}

export async function syncConnectedStoreAction(storeId: string): Promise<void> {
  const actor = await requireAdmin(["SUPER_ADMIN"]);

  const store = await prisma.store.findUnique({
    where: { id: storeId },
    select: {
      id: true,
      store_name: true,
      bachsAccountId: true,
      bachsCapabilities: true,
      bachsOnboardingStatus: true,
      bachsChargesEnabled: true,
      bachsPayoutsEnabled: true,
    },
  });
  if (!store?.bachsAccountId) return;

  const remote = await getConnectedAccount(store.bachsAccountId);
  const existingCaps =
    store.bachsCapabilities &&
    typeof store.bachsCapabilities === "object" &&
    !Array.isArray(store.bachsCapabilities)
      ? (store.bachsCapabilities as BachsCapabilitiesMap)
      : undefined;

  const derived = deriveBachsAccountState(remote, existingCaps);

  await prisma.store.update({
    where: { id: store.id },
    data: {
      bachsCapabilities: derived.capabilities as Prisma.InputJsonValue,
      bachsChargesEnabled: derived.chargesEnabled,
      bachsPayoutsEnabled: derived.payoutsEnabled,
      bachsOnboardingStatus: derived.onboardingStatus,
    },
  });

  await logAdminAction({
    actorId: actor.id,
    action: ADMIN_AUDIT_ACTIONS.BACHS_ACCOUNT_SYNCED,
    targetType: ADMIN_AUDIT_TARGETS.STORE,
    targetId: store.id,
    metadata: {
      storeName: store.store_name,
      bachsAccountId: store.bachsAccountId,
      before: {
        onboardingStatus: store.bachsOnboardingStatus,
        chargesEnabled: store.bachsChargesEnabled,
        payoutsEnabled: store.bachsPayoutsEnabled,
      },
      after: {
        onboardingStatus: derived.onboardingStatus,
        chargesEnabled: derived.chargesEnabled,
        payoutsEnabled: derived.payoutsEnabled,
      },
    },
  });

  revalidatePath("/admin/overview");
  revalidatePath("/admin/stores");
}
