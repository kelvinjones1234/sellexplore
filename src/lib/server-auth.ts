"use server";

import { cache } from "react";
import { getServerSession } from "next-auth";
import { prisma } from "@/src/lib/prisma";
import { authOptions } from "@/src/lib/auth";

// Shared server-only helper for resolving the authenticated seller's store.
// Consolidates the getAuthStoreId / getAuthStore / getSellerStoreId copies
// that previously lived in several server actions.

export async function getAuthStoreId(): Promise<string> {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    throw new Error("Unauthorized: Please log in.");
  }

  const userStore = await prisma.store.findFirst({
    where: { ownerId: session.user.id },
    select: { id: true },
  });

  if (!userStore) {
    throw new Error("No store found for this user.");
  }

  return userStore.id;
}

export const getAuthUserId = cache(async (): Promise<string> => {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    throw new Error("Unauthorized: Please log in.");
  }
  return session.user.id;
});

export async function requireAuthUserId(): Promise<
  { ok: true; userId: string } | { ok: false; message: string }
> {
  try {
    const userId = await getAuthUserId();
    return { ok: true, userId };
  } catch (e) {
    return {
      ok: false,
      message: e instanceof Error ? e.message : "Unauthorized: Please log in.",
    };
  }
}
