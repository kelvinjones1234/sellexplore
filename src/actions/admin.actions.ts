"use server";

import { revalidatePath } from "next/cache";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/src/lib/prisma";
import { requireSuperAdmin } from "@/src/lib/auth";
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
  const auth = await requireSuperAdmin();
  if (!auth.success) throw new Error(auth.error || "Forbidden");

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
  const auth = await requireSuperAdmin();
  if (!auth.success) throw new Error(auth.error || "Forbidden");

  const store = await prisma.store.findUnique({
    where: { id: storeId },
    select: {
      id: true,
      bachsAccountId: true,
      bachsCapabilities: true,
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

  revalidatePath("/admin/dashboard");
}
