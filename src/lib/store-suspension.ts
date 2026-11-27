import { prisma } from "@/src/lib/prisma";

export class StoreSuspendedError extends Error {
  readonly reason: string | null;

  constructor(reason?: string | null) {
    super(
      "This store is currently suspended. Editing and publishing are disabled until the suspension is lifted.",
    );
    this.name = "StoreSuspendedError";
    this.reason = reason ?? null;
  }
}

/**
 * Throws StoreSuspendedError if the target store is currently suspended by an admin.
 * Used at the top of seller write/publish Server Actions.
 */
export async function assertStoreNotSuspended(storeId: string): Promise<void> {
  const store = await prisma.store.findUnique({
    where: { id: storeId },
    select: {
      suspendedAt: true,
      suspendedReason: true,
    },
  });

  if (store?.suspendedAt) {
    throw new StoreSuspendedError(store.suspendedReason);
  }
}
