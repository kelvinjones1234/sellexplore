"use client";

import React, { createContext, useCallback, useContext } from "react";
import { resolveStorefrontPath } from "@/src/lib/site";

interface StorefrontRoutingValue {
  storeSlug: string;
  basePath: string;
}

const StorefrontRoutingContext = createContext<StorefrontRoutingValue | null>(
  null,
);

export function StorefrontRoutingProvider({
  storeSlug,
  basePath,
  children,
}: {
  storeSlug: string;
  basePath: string;
  children: React.ReactNode;
}) {
  return (
    <StorefrontRoutingContext.Provider value={{ storeSlug, basePath }}>
      {children}
    </StorefrontRoutingContext.Provider>
  );
}

export function useStorefrontRouting(): StorefrontRoutingValue | null {
  return useContext(StorefrontRoutingContext);
}

/**
 * Resolves a storefront-relative href cleanly against the active host mode:
 * - On subdomain hosts (`basePath === ""`): `/p/slug`, `/categories`, `/`
 * - On apex preview paths (`basePath === "/{storeSlug}"`): `/{storeSlug}/p/slug`
 * - Outside a provider (e.g. builder canvas): uses `fallbackStoreSlug` when provided.
 */
export function useStorefrontHref(fallbackStoreSlug?: string) {
  const ctx = useContext(StorefrontRoutingContext);
  const basePath =
    ctx !== null
      ? ctx.basePath
      : fallbackStoreSlug
        ? `/${fallbackStoreSlug}`
        : "";

  return useCallback(
    (rawHref: string | undefined, fallback = "/"): string => {
      const target = (rawHref ?? "").trim() || fallback;
      if (
        target.startsWith("http://") ||
        target.startsWith("https://") ||
        target.startsWith("mailto:") ||
        target.startsWith("tel:") ||
        target.startsWith("#")
      ) {
        return target;
      }
      return resolveStorefrontPath(basePath, target);
    },
    [basePath],
  );
}
