"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { initStoreTracker, trackStoreEvent } from "./track";

export { trackStoreEvent } from "./track";

const WHATSAPP_HREF_RE = /^(https?:\/\/(wa\.me|api\.whatsapp\.com|web\.whatsapp\.com|chat\.whatsapp\.com)\b|whatsapp:)/i;

interface StorefrontTrackerProps {
  storeSlug: string;
  isPreview?: boolean;
  isDesignMode?: boolean;
}

/**
 * Mounted once in the storefront layout. Captures PAGE_VIEW on every
 * client navigation and WHATSAPP_CLICK for any WhatsApp link in any template
 * via a single delegated listener. Completely inert in previews/editor.
 */
export function StorefrontTracker({
  storeSlug,
  isPreview = false,
  isDesignMode = false,
}: StorefrontTrackerProps) {
  const pathname = usePathname();
  const disabled = isPreview || isDesignMode;
  const lastTrackedPath = useRef<string | null>(null);

  // Initialise synchronously (idempotent) so child effects such as
  // PRODUCT_VIEW from the theme renderer never run before the config exists.
  if (!disabled && typeof window !== "undefined") {
    initStoreTracker({ storeSlug });
  }

  useEffect(() => {
    if (disabled) {
      initStoreTracker(null);
      return;
    }
    initStoreTracker({ storeSlug });
    return () => initStoreTracker(null);
  }, [disabled, storeSlug]);

  useEffect(() => {
    if (disabled || !pathname) return;
    // Dedupe StrictMode double-invocation and same-path re-renders.
    if (lastTrackedPath.current === pathname) return;
    lastTrackedPath.current = pathname;
    trackStoreEvent("PAGE_VIEW", { path: pathname });
  }, [disabled, pathname]);

  useEffect(() => {
    if (disabled) return;
    const onClick = (event: MouseEvent) => {
      const target = event.target as Element | null;
      const anchor = target?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      const href = anchor.getAttribute("href") ?? "";
      if (!WHATSAPP_HREF_RE.test(href)) return;
      const productEl = anchor.closest("[data-analytics-product-id]");
      trackStoreEvent("WHATSAPP_CLICK", {
        productId: productEl?.getAttribute("data-analytics-product-id") ?? null,
      });
    };
    document.addEventListener("click", onClick, { capture: true });
    return () =>
      document.removeEventListener("click", onClick, { capture: true });
  }, [disabled]);

  return null;
}
