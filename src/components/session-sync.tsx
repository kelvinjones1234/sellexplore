"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  getCsrfToken,
  getSession,
  signOut,
  useSession,
} from "next-auth/react";
import { TOKEN_REVALIDATE_MS } from "@/src/lib/auth/constants";
import { sanitizeCallbackUrl } from "@/src/lib/auth/redirect";

interface SessionSyncProps {
  /**
   * When set, triggers a one-shot JWT cookie refresh (e.g. when DB state has
   * already advanced ahead of the cookie) and redirects to this route.
   */
  syncAndRedirectTo?: string;
  respectCallbackUrl?: boolean;
}

async function refreshSessionCookie(
  updateFn: () => Promise<unknown>,
): Promise<void> {
  try {
    const updated = (await updateFn()) as
      | { user?: { id?: string; hasStore?: boolean } }
      | null
      | undefined;
    if (updated?.user?.id) {
      return;
    }
  } catch {
    // Fall back to direct POST /api/auth/session below
  }

  try {
    const csrfToken = await getCsrfToken();
    if (!csrfToken) return;

    await fetch("/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ csrfToken }),
    });
    await getSession();
  } catch {
    // Do not block navigation if session refresh fails transiently
  }
}

export default function SessionSync({
  syncAndRedirectTo,
  respectCallbackUrl = false,
}: SessionSyncProps) {
  const router = useRouter();
  const { status, update } = useSession();
  const isMountedRef = useRef(true);
  const updateRef = useRef(update);
  const routerRef = useRef(router);
  const didRedirectSyncRef = useRef(false);
  const didSignOutRef = useRef(false);
  const lastSyncAtRef = useRef(0);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    updateRef.current = update;
  }, [update]);

  useEffect(() => {
    routerRef.current = router;
  }, [router]);

  useEffect(() => {
    if (!syncAndRedirectTo || didRedirectSyncRef.current) return;
    didRedirectSyncRef.current = true;

    (async () => {
      try {
        await refreshSessionCookie(() => updateRef.current());
      } finally {
        if (!isMountedRef.current) {
          didRedirectSyncRef.current = false;
          return;
        }
        const target =
          respectCallbackUrl && typeof window !== "undefined"
            ? sanitizeCallbackUrl(
                new URLSearchParams(window.location.search).get("callbackUrl"),
                syncAndRedirectTo,
              )
            : syncAndRedirectTo;
        if (typeof window !== "undefined") {
          window.location.replace(target);
        } else {
          routerRef.current.replace(target);
        }
      }
    })();
  }, [syncAndRedirectTo, respectCallbackUrl]);

  useEffect(() => {
    if (syncAndRedirectTo) return;
    if (status !== "unauthenticated" || didSignOutRef.current) return;

    let cancelled = false;

    (async () => {
      try {
        const res = await fetch("/api/auth/session", {
          cache: "no-store",
          credentials: "same-origin",
        });
        if (!res.ok || cancelled || !isMountedRef.current) return;
        const data = (await res.json().catch(() => null)) as {
          user?: { id?: string };
        } | null;
        if (
          !cancelled &&
          isMountedRef.current &&
          !data?.user?.id &&
          !didSignOutRef.current
        ) {
          didSignOutRef.current = true;
          void signOut({ callbackUrl: "/signin?sessionExpired=1" });
        }
      } catch {
        // Ignore transient network failures
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [syncAndRedirectTo, status]);

  useEffect(() => {
    if (syncAndRedirectTo || status !== "authenticated") return;

    lastSyncAtRef.current = Date.now();

    const triggerSync = () => {
      if (document.visibilityState !== "visible") return;
      const now = Date.now();
      if (now - lastSyncAtRef.current < TOKEN_REVALIDATE_MS) return;
      lastSyncAtRef.current = now;
      void updateRef.current();
    };

    const interval = window.setInterval(triggerSync, TOKEN_REVALIDATE_MS);
    document.addEventListener("visibilitychange", triggerSync);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", triggerSync);
    };
  }, [syncAndRedirectTo, status]);

  if (syncAndRedirectTo) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin h-8 w-8 border-2 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  return null;
}
