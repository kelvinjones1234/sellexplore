"use server";

import { cache } from "react";
import { getServerSession } from "next-auth";
import { prisma } from "@/src/lib/prisma";
import { authOptions } from "@/src/lib/auth";

export async function requireAuthUser(): Promise<
  { success: true; userId: string } | { success: false; error: string }
> {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return { success: false, error: "Unauthorized" };
  return { success: true, userId: session.user.id };
}

export const requireAuthStore = cache(async (): Promise<
  | { success: true; user: { id: string }; store: { id: string } }
  | { success: false; error: string }
> => {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return { success: false, error: "Unauthorized" };

  const store = await prisma.store.findFirst({
    where: { ownerId: session.user.id },
    select: { id: true },
  });
  if (!store) return { success: false, error: "No store found for this user." };

  return { success: true, user: { id: session.user.id }, store };
});

export async function requireSuperAdmin(): Promise<{
  success: boolean;
  error?: string;
}> {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return { success: false, error: "Unauthorized" };
  if (session.user.role !== "SUPER_ADMIN")
    return { success: false, error: "Forbidden" };
  return { success: true };
}