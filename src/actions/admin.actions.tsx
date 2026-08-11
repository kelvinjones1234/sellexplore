"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/src/lib/prisma";
import { requireSuperAdmin } from "@/src/lib/auth-guard";

export interface LockedWalletDTO {
  id: string;
  storeId: string;
  storeName: string;
  slug: string;
  contactEmail: string | null;
  activated: boolean;
  disabled: boolean;
  attempts: number;
  updatedAt: string;
}

export async function getLockedWalletsAction(): Promise<LockedWalletDTO[]> {
  const auth = await requireSuperAdmin();
  if (!auth.success) throw new Error(auth.error || "Forbidden");

  const wallets = await prisma.wallet.findMany({
    where: { OR: [{ disabled: true }, { attempts: { gt: 0 } }] },
    include: {
      store: {
        select: { store_name: true, slug: true, contactEmail: true },
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  return wallets.map((w) => ({
    id: w.id,
    storeId: w.storeId,
    storeName: w.store.store_name,
    slug: w.store.slug,
    contactEmail: w.store.contactEmail,
    activated: w.activated,
    disabled: w.disabled,
    attempts: w.attempts,
    updatedAt: w.updatedAt.toISOString(),
  }));
}

// Re-enable a wallet disabled after too many wrong-PIN attempts.
export async function reenableWalletAction(storeId: string): Promise<void> {
  const auth = await requireSuperAdmin();
  if (!auth.success) throw new Error(auth.error || "Forbidden");

  await prisma.wallet.update({
    where: { storeId },
    data: { disabled: false, attempts: 0 },
  });

  revalidatePath("/admin/dashboard");
}

// Force-reset a wallet's PIN so the seller can set a fresh one (also unlocks it).
export async function resetWalletPinAction(storeId: string): Promise<void> {
  const auth = await requireSuperAdmin();
  if (!auth.success) throw new Error(auth.error || "Forbidden");

  await prisma.wallet.update({
    where: { storeId },
    data: { disabled: false, attempts: 0, pinHash: null },
  });

  revalidatePath("/admin/dashboard");
}
