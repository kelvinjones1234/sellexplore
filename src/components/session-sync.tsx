"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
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

export default function SessionSync({
  syncAndRedirectTo,
  respectCallbackUrl = false,
}: SessionSyncProps) {
  const router = useRouter();
  const { status, update } = useSession();
  const didRedirectSyncRef = useRef(false);
  const didSignOutRef = useRef(false);
  const lastSyncAtRef = useRef(0);

  useEffect(() => {
    if (!syncAndRedirectTo || didRedirectSyncRef.current) return;
    didRedirectSyncRef.current = true;

    let cancelled = false;
    (async () => {
      try {
        await update();
      } finally {
        if (!cancelled) {
          const target =
            respectCallbackUrl && typeof window !== "undefined"
              ? sanitizeCallbackUrl(
                  new URLSearchParams(window.location.search).get("callbackUrl"),
                  syncAndRedirectTo,
                )
              : syncAndRedirectTo;
          router.refresh();
          router.replace(target);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [syncAndRedirectTo, respectCallbackUrl, update, router]);

  useEffect(() => {
    if (syncAndRedirectTo) return;
    if (status === "unauthenticated" && !didSignOutRef.current) {
      didSignOutRef.current = true;
      void signOut({ callbackUrl: "/signin?sessionExpired=1" });
    }
  }, [syncAndRedirectTo, status]);

  useEffect(() => {
    if (syncAndRedirectTo || status !== "authenticated") return;

    lastSyncAtRef.current = Date.now();

    const triggerSync = () => {
      if (document.visibilityState !== "visible") return;
      const now = Date.now();
      if (now - lastSyncAtRef.current < TOKEN_REVALIDATE_MS) return;
      lastSyncAtRef.current = now;
      void update();
    };

    const interval = window.setInterval(triggerSync, TOKEN_REVALIDATE_MS);
    document.addEventListener("visibilitychange", triggerSync);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", triggerSync);
    };
  }, [syncAndRedirectTo, status, update]);

  if (syncAndRedirectTo) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin h-8 w-8 border-2 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  return null;
}
