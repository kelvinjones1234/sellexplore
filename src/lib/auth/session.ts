import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { prisma } from "@/src/lib/prisma";
import { requireAdmin } from "@/src/lib/admin/auth";
import { SESSION_COOKIE_NAMES } from "./config";
import { authOptions } from "./options";
import { isAdminRole } from "./roles";

export type AuthErrorCode = "UNAUTHENTICATED" | "FORBIDDEN" | "NO_STORE";

export class AuthError extends Error {
  readonly code: AuthErrorCode;
  readonly status: 401 | 403;

  constructor(code: AuthErrorCode, message: string) {
    super(message);
    this.name = "AuthError";
    this.code = code;
    this.status = code === "UNAUTHENTICATED" ? 401 : 403;
  }
}

export function isAuthError(err: unknown): err is AuthError {
  return err instanceof AuthError;
}

/** Returns true if the request carries a NextAuth session cookie (including chunked cookies). */
export async function hasSessionCookie(): Promise<boolean> {
  const cookieStore = await cookies();
  return cookieStore.getAll().some((cookie) =>
    SESSION_COOKIE_NAMES.some(
      (name) => cookie.name === name || cookie.name.startsWith(`${name}.`),
    ),
  );
}

/** Request-scoped cached server session that rejects revoked/invalid sessions. */
export const getServerAuthSession = cache(async () => {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return null;
  }
  return session;
});

/**
 * Server-component layout/page guard that validates the live session (and
 * optional role) and redirects appropriately without causing auth loops.
 */
export async function requireSessionOrRedirect(options?: {
  role?: "SELLER" | "SUPER_ADMIN";
}) {
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    const expired = await hasSessionCookie();
    redirect(expired ? "/signin?sessionExpired=1" : "/signin");
  }

  if (options?.role === "SUPER_ADMIN" && !isAdminRole(session.user.role)) {
    redirect(session.user.hasStore ? "/dashboard" : "/onboarding");
  }

  if (options?.role === "SELLER" && isAdminRole(session.user.role)) {
    redirect("/admin/overview");
  }

  return session;
}

/** Returns the authenticated user id or throws AuthError. */
export const getAuthUserId = cache(async (): Promise<string> => {
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    throw new AuthError("UNAUTHENTICATED", "Unauthorized: Please log in.");
  }
  return session.user.id;
});

const resolveUserStore = cache(
  async (
    userId: string,
  ): Promise<{ id: string; slug: string | null } | null> => {
    return prisma.store.findFirst({
      where: { ownerId: userId },
      orderBy: { createdAt: "asc" },
      select: { id: true, slug: true },
    });
  },
);

/** Returns the authenticated seller's store id (using cached JWT claim first). */
export const getAuthStoreId = cache(async (): Promise<string> => {
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    throw new AuthError("UNAUTHENTICATED", "Unauthorized: Please log in.");
  }

  if (session.user.storeId) {
    return session.user.storeId;
  }

  const userStore = await resolveUserStore(session.user.id);
  if (!userStore) {
    throw new AuthError("NO_STORE", "No store found for this user.");
  }

  return userStore.id;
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

export async function requireAuthUser(): Promise<
  | { success: true; userId: string }
  | { success: false; error: string; code: AuthErrorCode }
> {
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized", code: "UNAUTHENTICATED" };
  }
  return { success: true, userId: session.user.id };
}

export const requireAuthStore = cache(
  async (): Promise<
    | {
        success: true;
        user: { id: string };
        store: { id: string; slug: string | null };
      }
    | { success: false; error: string; code: AuthErrorCode }
  > => {
    const session = await getServerAuthSession();
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized", code: "UNAUTHENTICATED" };
    }

    if (session.user.storeId) {
      return {
        success: true,
        user: { id: session.user.id },
        store: {
          id: session.user.storeId,
          slug: session.user.storeSlug ?? null,
        },
      };
    }

    const store = await resolveUserStore(session.user.id);
    if (!store) {
      return {
        success: false,
        error: "No store found for this user.",
        code: "NO_STORE",
      };
    }

    return {
      success: true,
      user: { id: session.user.id },
      store,
    };
  },
);

export const requireSuperAdmin = cache(
  async (): Promise<
    | { success: true }
    | { success: false; error: string; code: AuthErrorCode }
  > => {
    try {
      await requireAdmin(["SUPER_ADMIN"]);
      return { success: true };
    } catch (error) {
      if (isAuthError(error)) {
        return { success: false, error: error.message, code: error.code };
      }
      return { success: false, error: "Forbidden", code: "FORBIDDEN" };
    }
  },
);
