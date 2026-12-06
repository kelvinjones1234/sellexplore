// Lightweight first-party storefront analytics client (~2 KB min+gz).
// No cookies, no third-party scripts. All calls are fire-and-forget and
// silently no-op until <StorefrontTracker> has initialised a live (non-preview,
// non-design-mode) storefront config — so components shared with the Theme
// Editor (cart, quick view) never emit events from the dashboard.

import { getLagosDateKey } from "@/src/lib/analytics/timezone";
import {
  dispatchPixelEvent,
  type PixelEventPayload,
  type StandardPixelEvent,
} from "./pixels";

export type StoreTrackEventType =
  | "PAGE_VIEW"
  | "PRODUCT_VIEW"
  | "CATEGORY_VIEW"
  | "ADD_TO_CART"
  | "WHATSAPP_CLICK"
  | "CHECKOUT_START"
  | "STORE_SEARCH";

export interface TrackOptions {
  productId?: string | null;
  categoryId?: string | null;
  path?: string;
  metadata?: Record<string, string | number | boolean>;
  /** Optional e-commerce payload forwarded only to configured ad pixels. */
  pixel?: PixelEventPayload;
}

interface TrackerConfig {
  storeSlug: string;
}

interface Attribution {
  referrer: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
}

const ENDPOINT = "/api/analytics/collect";
let config: TrackerConfig | null = null;

function storageKey(kind: string): string {
  return `se_an_${kind}:${config?.storeSlug ?? ""}`;
}

function safeSession(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function randomId(): string {
  try {
    return crypto.randomUUID().replace(/-/g, "");
  } catch {
    return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
  }
}

/**
 * Anonymous per-tab session id that also rotates at the Africa/Lagos (WAT)
 * midnight boundary so client rotation matches server daily rollups.
 */
function getSessionId(): string {
  const store = safeSession();
  const day = getLagosDateKey();
  const key = storageKey("sid");
  if (store) {
    try {
      const raw = store.getItem(key);
      if (raw) {
        const [savedDay, id] = raw.split("|");
        if (savedDay === day && id) return id;
      }
      const id = randomId();
      store.setItem(key, `${day}|${id}`);
      return id;
    } catch {
      // fall through to an ephemeral id
    }
  }
  return randomId();
}

function readAttribution(): Attribution {
  const empty: Attribution = {
    referrer: null,
    utmSource: null,
    utmMedium: null,
    utmCampaign: null,
  };
  const store = safeSession();
  const key = storageKey("src");
  try {
    const saved = store?.getItem(key);
    if (saved) return { ...empty, ...(JSON.parse(saved) as Attribution) };
  } catch {
    // ignore corrupt storage
  }

  // First touch in this session: capture UTMs + external referrer once.
  const params = new URLSearchParams(window.location.search);
  let referrer: string | null = null;
  try {
    if (document.referrer) {
      const ref = new URL(document.referrer);
      if (ref.host !== window.location.host) referrer = document.referrer;
    }
  } catch {
    referrer = null;
  }
  const first: Attribution = {
    referrer,
    utmSource: params.get("utm_source"),
    utmMedium: params.get("utm_medium"),
    utmCampaign: params.get("utm_campaign"),
  };
  try {
    store?.setItem(key, JSON.stringify(first));
  } catch {
    // storage unavailable
  }
  return first;
}

export function initStoreTracker(next: TrackerConfig | null): void {
  if (next && config?.storeSlug === next.storeSlug) return;
  config = next;
  if (next && typeof window !== "undefined") readAttribution();
}

export function isStoreTrackerActive(): boolean {
  return config !== null;
}

/** Returns true only once per session for the given key (dedupe helper). */
export function oncePerSession(key: string): boolean {
  const store = safeSession();
  const fullKey = storageKey(`once_${key}`);
  try {
    if (store?.getItem(fullKey)) return false;
    store?.setItem(fullKey, "1");
  } catch {
    // if storage fails, allow the event
  }
  return true;
}

function forwardPixelFromEvent(
  eventType: StoreTrackEventType,
  options: TrackOptions,
): void {
  const isOrderMarker =
    eventType === "CHECKOUT_START" && options.metadata?.stage === "order_created";
  if (isOrderMarker) return;

  let pixelEvent: StandardPixelEvent | null = null;
  switch (eventType) {
    case "PAGE_VIEW":
      pixelEvent = "PageView";
      break;
    case "PRODUCT_VIEW":
      pixelEvent = "ViewContent";
      break;
    case "ADD_TO_CART":
      pixelEvent = "AddToCart";
      break;
    case "CHECKOUT_START":
      pixelEvent = "InitiateCheckout";
      break;
    default:
      break;
  }

  if (!pixelEvent) return;
  dispatchPixelEvent(pixelEvent, {
    contentId: options.productId ?? undefined,
    ...options.pixel,
  });
}

export function trackStoreEvent(
  eventType: StoreTrackEventType,
  options: TrackOptions = {},
): void {
  if (!config || typeof window === "undefined") return;
  try {
    const body = JSON.stringify({
      eventType,
      storeSlug: config.storeSlug,
      sessionId: getSessionId(),
      path: options.path ?? window.location.pathname,
      productId: options.productId ?? undefined,
      categoryId: options.categoryId ?? undefined,
      metadata: options.metadata,
      ...readAttribution(),
    });

    if (typeof navigator.sendBeacon === "function") {
      const blob = new Blob([body], { type: "application/json" });
      if (navigator.sendBeacon(ENDPOINT, blob)) {
        forwardPixelFromEvent(eventType, options);
        return;
      }
    }
    void fetch(ENDPOINT, {
      method: "POST",
      body,
      keepalive: true,
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
    }).catch(() => undefined);
    forwardPixelFromEvent(eventType, options);
  } catch {
    // analytics must never break the storefront
  }
}

/**
 * Dispatches a deduplicated `Purchase` pixel event once per session/order.
 */
export function trackPurchaseEvent(params: {
  orderId: string;
  value: number;
  currency?: string;
  numItems?: number;
}): void {
  if (!config || typeof window === "undefined" || !params.orderId) return;
  if (!oncePerSession(`purchase_${params.orderId}`)) return;
  dispatchPixelEvent("Purchase", {
    orderId: params.orderId,
    value: params.value,
    currency: params.currency ?? "NGN",
    numItems: params.numItems,
  });
}

/**
 * Links a freshly created order to this session's first-touch attribution so
 * the dashboard can attribute confirmed orders to channels/campaigns. Sent as
 * a CHECKOUT_START marker with `stage=order_created`; the collector stores it
 * in the raw ledger without incrementing any funnel counters.
 */
export function linkOrderAttribution(orderId: string | null | undefined): void {
  if (!orderId) return;
  trackStoreEvent("CHECKOUT_START", {
    metadata: { stage: "order_created", orderId },
  });
}
