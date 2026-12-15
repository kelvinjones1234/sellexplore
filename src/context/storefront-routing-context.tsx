"use client";

import React, { createContext, useCallback, useContext } from "react";
import { resolveStorefrontPath } from "@/src/lib/site";
import { sanitizeStorefrontUrl } from "@/src/templates/os2-normalizer";

interface StorefrontRoutingValue {
  storeSlug: string;
  basePath: string;
  previewQuery?: string | null;
}

const StorefrontRoutingContext = createContext<StorefrontRoutingValue | null>(
  null,
);

export function StorefrontRoutingProvider({
  storeSlug,
  basePath,
  previewQuery = null,
  children,
}: {
  storeSlug: string;
  basePath: string;
  previewQuery?: string | null;
  children: React.ReactNode;
}) {
  return (
    <StorefrontRoutingContext.Provider value={{ storeSlug, basePath, previewQuery }}>
      {children}
    </StorefrontRoutingContext.Provider>
  );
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
  const previewQuery = ctx?.previewQuery ?? null;

  return useCallback(
    (rawHref: string | undefined, fallback = "/"): string => {
      const target = sanitizeStorefrontUrl(rawHref, fallback) || fallback;
      const lower = target.toLowerCase();
      if (
        lower.startsWith("http://") ||
        lower.startsWith("https://") ||
        lower.startsWith("mailto:") ||
        lower.startsWith("tel:") ||
        target.startsWith("#")
      ) {
        return target;
      }
      const resolved = resolveStorefrontPath(basePath, target);
      if (
        !previewQuery ||
        resolved.includes("preview=") ||
        resolved.includes("previewThemeId=")
      ) {
        return resolved;
      }
      const hashIdx = resolved.indexOf("#");
      const base = hashIdx === -1 ? resolved : resolved.slice(0, hashIdx);
      const hash = hashIdx === -1 ? "" : resolved.slice(hashIdx);
      const sep = base.includes("?") ? "&" : "?";
      return `${base}${sep}${previewQuery}${hash}`;
    },
    [basePath, previewQuery],
  );
}
