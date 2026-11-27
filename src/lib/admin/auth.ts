import { notFound, redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { prisma } from "@/src/lib/prisma";
import { invalidateUserAuthCache } from "@/src/lib/auth/cache";
import {
  ADMIN_ROLES,
  hasAllowedAdminRole,
  type AdminRole,
} from "@/src/lib/auth/roles";
import {
  AuthError,
  getServerAuthSession,
  hasSessionCookie,
  isAuthError,
} from "@/src/lib/auth/session";

export interface AdminActor {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
}

/**
 * Fail-closed server guard for admin Server Actions, API routes, and Server
 * Components. Always re-verifies the caller's role directly against PostgreSQL
 * so revoked admins lose access immediately.
 */
export async function requireAdmin(
  allowedRoles: readonly AdminRole[] = ADMIN_ROLES,
): Promise<AdminActor> {
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    throw new AuthError("UNAUTHENTICATED", "Unauthorized: Please sign in.");
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
    },
  });

  if (!dbUser) {
    invalidateUserAuthCache(session.user.id);
    throw new AuthError("UNAUTHENTICATED", "Session is no longer valid.");
  }

  if (!hasAllowedAdminRole(dbUser.role, allowedRoles)) {
    invalidateUserAuthCache(dbUser.id);
    throw new AuthError("FORBIDDEN", "Forbidden: Insufficient permissions.");
  }

  return {
    id: dbUser.id,
    name: dbUser.name,
    email: dbUser.email,
    role: dbUser.role,
  };
}

/**
 * Page/Layout guard for `/admin/*` routes.
 * - Unauthenticated visitors redirect to `/signin`.
 * - Authenticated users without an allowed admin role receive a stealth 404.
 */
export async function requireAdminPage(
  allowedRoles: readonly AdminRole[] = ADMIN_ROLES,
): Promise<AdminActor> {
  try {
    return await requireAdmin(allowedRoles);
  } catch (error) {
    if (isAuthError(error) && error.code === "UNAUTHENTICATED") {
      const expired = await hasSessionCookie();
      redirect(expired ? "/signin?sessionExpired=1" : "/signin");
    }
    notFound();
  }
}

export function handleAdminApiError(error: unknown): NextResponse {
  if (isAuthError(error)) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: error.status },
    );
  }

  console.error(
    "[admin/api] unexpected error:",
    error instanceof Error ? error.message : "unknown",
  );
  return NextResponse.json(
    { error: "Internal Server Error" },
    { status: 500 },
  );
}
