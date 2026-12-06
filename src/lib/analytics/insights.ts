// Pure "Next Best Action" insights engine for vendor analytics.
// Evaluates deterministic rules over KPIs, product performance, and traffic
// channels; safe for both server and client use.

import { formatCompactNaira } from "./format";
import type {
  AnalyticsProductRow,
  AnalyticsTrafficChannelRow,
  TrafficSource,
} from "./shared";

export const MAX_NEXT_BEST_ACTIONS = 3;

export type NextBestActionKind =
  | "RECOVER_PENDING_CHECKOUTS"
  | "LOW_STOCK"
  | "HIGH_CLICKS_LOW_ORDERS"
  | "HIGH_VIEWS_LOW_CLICKS"
  | "TOP_CONVERTING_CHANNEL";

export type NextBestActionSeverity = "urgent" | "warning" | "positive";

export interface NextBestAction {
  id: string;
  kind: NextBestActionKind;
  severity: NextBestActionSeverity;
  title: string;
  description: string;
  metricLabel?: string;
  productId?: string;
  productSlug?: string;
  source?: TrafficSource;
}

export interface AnalyticsInsightsInput {
  kpis: {
    sessions: { value: number };
    whatsappClicks: { value: number };
    orders: { value: number };
  };
  products: {
    items: ReadonlyArray<
      Pick<
        AnalyticsProductRow,
        | "productId"
        | "name"
        | "slug"
        | "views"
        | "whatsappClicks"
        | "unitsSold"
        | "stockQuantity"
        | "availability"
      >
    >;
  };
  traffic: {
    channels: ReadonlyArray<
      Pick<
        AnalyticsTrafficChannelRow,
        "source" | "label" | "sessions" | "whatsappClicks" | "orders" | "conversionRate"
      >
    >;
  } | null;
  recovery?: {
    count: number;
    totalUnpaidAmount: number;
  } | null;
  funnel?: {
    stages: ReadonlyArray<{ key: string; count: number }>;
  } | null;
}

function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return count === 1 ? singular : pluralForm;
}

function findRecoverPendingCheckoutsAction(
  recovery: AnalyticsInsightsInput["recovery"],
): NextBestAction | null {
  if (!recovery || recovery.count < 1 || recovery.totalUnpaidAmount <= 0) {
    return null;
  }
  const count = Math.round(recovery.count);
  const amountLabel = formatCompactNaira(recovery.totalUnpaidAmount);
  return {
    id: "recover-pending-checkouts",
    kind: "RECOVER_PENDING_CHECKOUTS",
    severity: "urgent",
    title: "Recover pending checkouts",
    description: `${count} unpaid online ${plural(count, "order")} (${amountLabel}) waiting — send instant payment links on WhatsApp to close the sale.`,
    metricLabel: `${count} unpaid · ${amountLabel}`,
  };
}

function findLowStockAction(
  items: AnalyticsInsightsInput["products"]["items"],
): NextBestAction | null {
  const matches = items
    .filter(
      (item) =>
        item.availability &&
        item.views >= 20 &&
        item.stockQuantity >= 0 &&
        item.stockQuantity <= 3,
    )
    .sort(
      (a, b) =>
        a.stockQuantity - b.stockQuantity ||
        b.views - a.views ||
        a.productId.localeCompare(b.productId),
    );

  const top = matches[0];
  if (!top) return null;

  const extra = matches.length - 1;
  const stockText =
    top.stockQuantity === 0 ? "Out of stock" : `Only ${top.stockQuantity} left`;
  const extraText =
    extra > 0
      ? ` (${extra} other ${plural(extra, "item")} also low)`
      : "";

  return {
    id: `low-stock:${top.productId}`,
    kind: "LOW_STOCK",
    severity: "urgent",
    title: `Restock ${top.name}`,
    description: `${stockText} after ${top.views} views${extraText} — restock before buyers bounce.`,
    metricLabel: `${top.stockQuantity} left`,
    productId: top.productId,
    productSlug: top.slug,
  };
}

function findHighClicksLowOrdersAction(
  items: AnalyticsInsightsInput["products"]["items"],
  kpis: AnalyticsInsightsInput["kpis"],
): NextBestAction | null {
  const matches = items
    .filter(
      (item) =>
        item.whatsappClicks >= 5 && item.unitsSold / item.whatsappClicks < 0.15,
    )
    .sort(
      (a, b) =>
        b.whatsappClicks - a.whatsappClicks ||
        a.unitsSold - b.unitsSold ||
        b.views - a.views ||
        a.productId.localeCompare(b.productId),
    );

  const top = matches[0];
  if (top) {
    return {
      id: `clicks-low-orders:${top.productId}`,
      kind: "HIGH_CLICKS_LOW_ORDERS",
      severity: "warning",
      title: `Turn ${top.name} taps into orders`,
      description: `${top.whatsappClicks} WhatsApp ${plural(top.whatsappClicks, "click")} but ${top.unitsSold} confirmed ${plural(top.unitsSold, "order")} — check pricing, delivery fee clarity, or reply speed.`,
      metricLabel: `${top.whatsappClicks} clicks · ${top.unitsSold} orders`,
      productId: top.productId,
      productSlug: top.slug,
    };
  }

  const clicks = Math.round(kpis.whatsappClicks.value);
  const orders = Math.round(kpis.orders.value);
  if (clicks >= 8 && orders / clicks < 0.15) {
    return {
      id: "clicks-low-orders:store",
      kind: "HIGH_CLICKS_LOW_ORDERS",
      severity: "warning",
      title: "Follow up on WhatsApp enquiries",
      description: `${clicks} WhatsApp ${plural(clicks, "click")} led to ${orders} confirmed ${plural(orders, "order")} — reply faster and share direct payment links.`,
      metricLabel: `${clicks} clicks · ${orders} orders`,
    };
  }

  return null;
}

function findHighViewsLowClicksAction(
  items: AnalyticsInsightsInput["products"]["items"],
  kpis: AnalyticsInsightsInput["kpis"],
  funnel: AnalyticsInsightsInput["funnel"],
): NextBestAction | null {
  const matches = items
    .filter((item) => {
      const intent = item.whatsappClicks + item.unitsSold;
      return (
        (item.views >= 25 && intent === 0) ||
        (item.views >= 30 && intent / item.views < 0.02)
      );
    })
    .sort(
      (a, b) =>
        b.views - a.views ||
        a.whatsappClicks - b.whatsappClicks ||
        a.productId.localeCompare(b.productId),
    );

  const top = matches[0];
  if (top) {
    return {
      id: `views-low-clicks:${top.productId}`,
      kind: "HIGH_VIEWS_LOW_CLICKS",
      severity: "warning",
      title: `Boost clicks on ${top.name}`,
      description: `${top.views} views with ${top.whatsappClicks} WhatsApp ${plural(top.whatsappClicks, "click")} — review pricing, cover photos, or description.`,
      metricLabel: `${top.views} views · ${top.whatsappClicks} clicks`,
      productId: top.productId,
      productSlug: top.slug,
    };
  }

  const productViewsStage = funnel?.stages.find(
    (s) => s.key === "product_views",
  );
  const whatsappStage = funnel?.stages.find(
    (s) => s.key === "whatsapp_checkout",
  );
  if (
    productViewsStage &&
    whatsappStage &&
    productViewsStage.count >= 30 &&
    whatsappStage.count / productViewsStage.count < 0.05
  ) {
    return {
      id: "views-low-clicks:funnel",
      kind: "HIGH_VIEWS_LOW_CLICKS",
      severity: "warning",
      title: "Review pricing or product photos",
      description: `${productViewsStage.count} product views led to ${whatsappStage.count} WhatsApp/checkout ${plural(whatsappStage.count, "tap")} — sharpen photos, pricing, or product details.`,
      metricLabel: `${productViewsStage.count} views · ${whatsappStage.count} taps`,
    };
  }

  const sessions = Math.round(kpis.sessions.value);
  const clicks = Math.round(kpis.whatsappClicks.value);
  const orders = Math.round(kpis.orders.value);
  if (
    sessions >= 30 &&
    orders === 0 &&
    (clicks === 0 || (clicks / sessions) * 100 < 2)
  ) {
    return {
      id: "views-low-clicks:store",
      kind: "HIGH_VIEWS_LOW_CLICKS",
      severity: "warning",
      title: "Improve storefront click-through",
      description: `${sessions} sessions with ${clicks} WhatsApp ${plural(clicks, "click")} — feature your best sellers and clear pricing upfront.`,
      metricLabel: `${sessions} sessions · ${clicks} clicks`,
    };
  }

  return null;
}

function findTopConvertingChannelAction(
  traffic: AnalyticsInsightsInput["traffic"],
): NextBestAction | null {
  if (!traffic?.channels.length) return null;

  const top = [...traffic.channels]
    .filter((channel) => channel.sessions >= 5 && channel.orders >= 1)
    .sort(
      (a, b) =>
        b.conversionRate - a.conversionRate ||
        b.orders - a.orders ||
        b.sessions - a.sessions ||
        a.source.localeCompare(b.source),
    )[0];

  if (!top) return null;

  return {
    id: `top-channel:${top.source}`,
    kind: "TOP_CONVERTING_CHANNEL",
    severity: "positive",
    title: `Double down on ${top.label}`,
    description: `${top.label} converts at ${top.conversionRate.toFixed(1)}% (${top.orders} ${plural(top.orders, "order")} from ${top.sessions} sessions) — share more product links there.`,
    metricLabel: `${top.conversionRate.toFixed(1)}% conv.`,
    source: top.source,
  };
}

/**
 * Derives up to `MAX_NEXT_BEST_ACTIONS` (3) deterministic, prioritised next
 * best actions for the vendor dashboard.
 */
export function deriveNextBestActions(
  input: AnalyticsInsightsInput,
): NextBestAction[] {
  const candidates = [
    findRecoverPendingCheckoutsAction(input.recovery),
    findLowStockAction(input.products.items),
    findHighClicksLowOrdersAction(input.products.items, input.kpis),
    findHighViewsLowClicksAction(input.products.items, input.kpis, input.funnel),
    findTopConvertingChannelAction(input.traffic),
  ].filter((action): action is NextBestAction => action !== null);

  return candidates.slice(0, MAX_NEXT_BEST_ACTIONS);
}
