// Lightweight, XSS-safe storefront ad-pixel injector & event forwarder
// for Meta Pixel (`fbq`), TikTok Pixel (`ttq`), and GA4 (`gtag`).
// Zero third-party React wrappers, strictly validates IDs with `validatePixelIds`
// before touching the DOM, and stays completely inert when unconfigured or
// disabled (preview/design/store-owner mode).

import {
  validatePixelIds,
  type PixelIdsInput,
  type SanitizedPixelIds,
} from "@/src/lib/analytics/format";

export type StorefrontPixelConfig = PixelIdsInput;

export type StandardPixelEvent =
  | "PageView"
  | "ViewContent"
  | "AddToCart"
  | "InitiateCheckout"
  | "Purchase";

export interface PixelEventPayload {
  contentId?: string | null;
  contentName?: string | null;
  value?: number | null;
  currency?: string | null;
  quantity?: number | null;
  numItems?: number | null;
  orderId?: string | null;
}

export interface BuiltPixelPayloads {
  meta: {
    event: StandardPixelEvent;
    params?: Record<string, unknown>;
  };
  tiktok: {
    event: StandardPixelEvent;
    params?: Record<string, unknown>;
  };
  ga4: {
    event: "page_view" | "view_item" | "add_to_cart" | "begin_checkout" | "purchase";
    params?: Record<string, unknown>;
  };
}

type PixelWindow = Window & {
  fbq?: ((...args: unknown[]) => void) & {
    callMethod?: (...args: unknown[]) => void;
    queue?: unknown[][];
    push?: (...args: unknown[]) => void;
    loaded?: boolean;
    version?: string;
  };
  _fbq?: unknown;
  ttq?: {
    methods?: string[];
    setAndDefer?: (target: Record<string, unknown>, method: string) => void;
    instance?: (id: string) => Record<string, unknown>;
    load?: (id: string) => void;
    page?: () => void;
    track?: (event: string, params?: Record<string, unknown>) => void;
    push?: (...args: unknown[]) => void;
    _i?: Record<string, unknown>;
    _t?: Record<string, number>;
    _o?: Record<string, unknown>;
    [key: string]: unknown;
  };
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
};

let activePixels: SanitizedPixelIds | null = null;
const initializedMetaIds = new Set<string>();
const initializedTikTokIds = new Set<string>();
const initializedGa4Ids = new Set<string>();

/**
 * Validates pixel configuration and returns `null` if no valid pixel ID is active.
 * Rejects any payload containing invalid characters or injection vectors.
 */
export function sanitizeStorefrontPixels(
  config: StorefrontPixelConfig | null | undefined,
): SanitizedPixelIds | null {
  if (!config) return null;
  const validated = validatePixelIds(config);
  const { metaPixelId, tiktokPixelId, ga4MeasurementId } = validated.values;
  if (!metaPixelId && !tiktokPixelId && !ga4MeasurementId) {
    return null;
  }
  return { metaPixelId, tiktokPixelId, ga4MeasurementId };
}

function cleanNumber(value: number | null | undefined): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? Math.round(value * 100) / 100
    : undefined;
}

function cleanText(value: string | null | undefined): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim().slice(0, 120);
  return trimmed || undefined;
}

/**
 * Pure mapper converting a standard storefront e-commerce event into the
 * native Meta, TikTok, and GA4 payloads.
 */
export function buildPixelPayloads(
  event: StandardPixelEvent,
  payload: PixelEventPayload = {},
): BuiltPixelPayloads {
  const currency = cleanText(payload.currency)?.toUpperCase() || "NGN";
  const value = cleanNumber(payload.value);
  const contentId = cleanText(payload.contentId);
  const contentName = cleanText(payload.contentName);
  const quantity = cleanNumber(payload.quantity);
  const numItems = cleanNumber(payload.numItems);
  const orderId = cleanText(payload.orderId);

  if (event === "PageView") {
    return {
      meta: { event: "PageView" },
      tiktok: { event: "PageView" },
      ga4: { event: "page_view" },
    };
  }

  const metaParams: Record<string, unknown> = { currency };
  if (value !== undefined) metaParams.value = value;
  if (contentId) {
    metaParams.content_ids = [contentId];
    metaParams.content_type = "product";
  }
  if (contentName) metaParams.content_name = contentName;
  if (numItems !== undefined) metaParams.num_items = numItems;
  else if (quantity !== undefined) metaParams.num_items = quantity;

  const tiktokParams: Record<string, unknown> = { currency };
  if (value !== undefined) tiktokParams.value = value;
  if (contentId) {
    tiktokParams.content_id = contentId;
    tiktokParams.content_type = "product";
  }
  if (contentName) tiktokParams.content_name = contentName;
  if (quantity !== undefined) tiktokParams.quantity = quantity;

  const ga4EventMap = {
    ViewContent: "view_item",
    AddToCart: "add_to_cart",
    InitiateCheckout: "begin_checkout",
    Purchase: "purchase",
  } as const;

  const ga4Params: Record<string, unknown> = { currency };
  if (value !== undefined) ga4Params.value = value;
  if (orderId && event === "Purchase") ga4Params.transaction_id = orderId;
  if (contentId || contentName) {
    ga4Params.items = [
      {
        ...(contentId ? { item_id: contentId } : {}),
        ...(contentName ? { item_name: contentName } : {}),
        ...(value !== undefined ? { price: value } : {}),
        ...(quantity !== undefined ? { quantity } : {}),
      },
    ];
  }

  return {
    meta: { event, params: metaParams },
    tiktok: { event, params: tiktokParams },
    ga4: { event: ga4EventMap[event], params: ga4Params },
  };
}

function appendScriptOnce(id: string, src: string): void {
  if (typeof document === "undefined") return;
  if (document.getElementById(id)) return;
  const script = document.createElement("script");
  script.id = id;
  script.async = true;
  script.src = src;
  document.head.appendChild(script);
}

function ensureMetaPixel(win: PixelWindow, pixelId: string): void {
  if (!win.fbq) {
    const fn = function (...args: unknown[]) {
      if (fn.callMethod) {
        fn.callMethod(...args);
      } else {
        fn.queue?.push(args);
      }
    } as NonNullable<PixelWindow["fbq"]>;
    fn.push = fn;
    fn.loaded = true;
    fn.version = "2.0";
    fn.queue = [];
    win.fbq = fn;
    win._fbq ??= fn;
  }
  appendScriptOnce(
    "riffcommerce-meta-pixel",
    "https://connect.facebook.net/en_US/fbevents.js",
  );
  if (!initializedMetaIds.has(pixelId)) {
    initializedMetaIds.add(pixelId);
    win.fbq("init", pixelId);
  }
}

function ensureTikTokPixel(win: PixelWindow, pixelId: string): void {
  if (!win.ttq) {
    const methods = [
      "page",
      "track",
      "identify",
      "instances",
      "debug",
      "on",
      "off",
      "once",
      "ready",
      "alias",
      "group",
      "enableCookie",
      "disableCookie",
    ];
    const queue: unknown[] & {
      methods?: string[];
      setAndDefer?: (target: Record<string, unknown>, method: string) => void;
      instance?: (id: string) => Record<string, unknown>;
      load?: (id: string) => void;
      page?: () => void;
      track?: (event: string, params?: Record<string, unknown>) => void;
      _i?: Record<string, unknown>;
      _t?: Record<string, number>;
      _o?: Record<string, unknown>;
    } = [];
    const setAndDefer = (target: Record<string, unknown>, method: string) => {
      target[method] = (...args: unknown[]) => {
        queue.push([method, ...args]);
      };
    };
    for (const m of methods) {
      setAndDefer(queue as unknown as Record<string, unknown>, m);
    }
    queue.methods = methods;
    queue.setAndDefer = setAndDefer;
    queue.instance = (id: string) => {
      const existing = (queue._i?.[id] as Record<string, unknown>) ?? {};
      for (const m of methods) setAndDefer(existing, m);
      return existing;
    };
    queue.load = (id: string) => {
      queue._i ??= {};
      queue._i[id] = [];
      queue._t ??= {};
      queue._t[id] = Date.now();
      queue._o ??= {};
      queue._o[id] = {};
      appendScriptOnce(
        `riffcommerce-tiktok-pixel-${id}`,
        `https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=${encodeURIComponent(id)}&lib=ttq`,
      );
    };
    win.ttq = queue as unknown as NonNullable<PixelWindow["ttq"]>;
  }
  if (!initializedTikTokIds.has(pixelId)) {
    initializedTikTokIds.add(pixelId);
    win.ttq.load?.(pixelId);
  }
}

function ensureGa4Pixel(win: PixelWindow, measurementId: string): void {
  win.dataLayer = win.dataLayer ?? [];
  if (!win.gtag) {
    win.gtag = function (...args: unknown[]) {
      win.dataLayer?.push(args);
    };
    win.gtag("js", new Date());
  }
  appendScriptOnce(
    `riffcommerce-ga4-${measurementId}`,
    `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`,
  );
  if (!initializedGa4Ids.has(measurementId)) {
    initializedGa4Ids.add(measurementId);
    win.gtag("config", measurementId, { send_page_view: false });
  }
}

/**
 * Initializes validated ad pixels on the storefront document. Passing `null`
 * disables all third-party pixel forwarding (e.g. preview or store owner view).
 */
export function initStorePixels(
  config: StorefrontPixelConfig | null,
): SanitizedPixelIds | null {
  const sanitized = sanitizeStorefrontPixels(config);
  activePixels = sanitized;

  if (!sanitized || typeof window === "undefined") {
    return sanitized;
  }

  try {
    const win = window as PixelWindow;
    if (sanitized.metaPixelId) ensureMetaPixel(win, sanitized.metaPixelId);
    if (sanitized.tiktokPixelId) ensureTikTokPixel(win, sanitized.tiktokPixelId);
    if (sanitized.ga4MeasurementId) ensureGa4Pixel(win, sanitized.ga4MeasurementId);
  } catch {
    // Pixel initialization must never disrupt storefront rendering.
  }

  return sanitized;
}

/**
 * Forwards a standard e-commerce event to active validated pixels.
 * Silently no-ops when pixels are disabled, unconfigured, or on SSR.
 */
export function dispatchPixelEvent(
  event: StandardPixelEvent,
  payload?: PixelEventPayload,
): void {
  if (!activePixels || typeof window === "undefined") return;
  try {
    const win = window as PixelWindow;
    const built = buildPixelPayloads(event, payload);

    if (activePixels.metaPixelId && win.fbq) {
      if (built.meta.params) {
        win.fbq("track", built.meta.event, built.meta.params);
      } else {
        win.fbq("track", built.meta.event);
      }
    }

    if (activePixels.tiktokPixelId && win.ttq) {
      if (built.tiktok.event === "PageView") {
        win.ttq.page?.();
      } else {
        win.ttq.track?.(built.tiktok.event, built.tiktok.params);
      }
    }

    if (activePixels.ga4MeasurementId && win.gtag) {
      win.gtag("event", built.ga4.event, {
        send_to: activePixels.ga4MeasurementId,
        ...(built.ga4.params ?? {}),
      });
    }
  } catch {
    // Never break storefront checkout or navigation on third-party pixel errors.
  }
}
