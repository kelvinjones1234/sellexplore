"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { initStoreTracker, trackStoreEvent } from "./track";
import { initStorePixels, type StorefrontPixelConfig } from "./pixels";

export { trackStoreEvent } from "./track";

const WHATSAPP_HREF_RE = /^(https?:\/\/(wa\.me|api\.whatsapp\.com|web\.whatsapp\.com|chat\.whatsapp\.com)\b|whatsapp:)/i;

interface StorefrontTrackerProps {
  storeSlug: string;
  isPreview?: boolean;
  isDesignMode?: boolean;
  isOwner?: boolean;
  pixels?: StorefrontPixelConfig | null;
}

/**
 * Mounted once in the storefront layout. Captures PAGE_VIEW on every
 * client navigation and WHATSAPP_CLICK for any WhatsApp link in any template
 * via a single delegated listener. Completely inert in previews/editor/owner mode.
 */
export function StorefrontTracker({
  storeSlug,
  isPreview = false,
  isDesignMode = false,
  isOwner = false,
  pixels = null,
}: StorefrontTrackerProps) {
  const pathname = usePathname();
  const disabled = isPreview || isDesignMode || isOwner;
  const lastTrackedPath = useRef<string | null>(null);
  const metaPixelId = pixels?.metaPixelId ?? null;
  const tiktokPixelId = pixels?.tiktokPixelId ?? null;
  const ga4MeasurementId = pixels?.ga4MeasurementId ?? null;

  // Initialise synchronously (idempotent) so child effects such as
  // PRODUCT_VIEW from the theme renderer never run before the config exists.
  if (!disabled && typeof window !== "undefined") {
    initStoreTracker({ storeSlug });
  }

  useEffect(() => {
    if (disabled) {
      initStoreTracker(null);
      initStorePixels(null);
      return;
    }
    initStoreTracker({ storeSlug });
    initStorePixels({ metaPixelId, tiktokPixelId, ga4MeasurementId });
    return () => {
      initStoreTracker(null);
      initStorePixels(null);
    };
  }, [disabled, storeSlug, metaPixelId, tiktokPixelId, ga4MeasurementId]);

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
