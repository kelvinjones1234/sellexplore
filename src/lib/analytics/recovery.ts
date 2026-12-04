// Server-only recovery feed for unpaid/failed online orders (GROW/PRO only).
// Surfaces orders unpaid for > 20 minutes within the last 7 days so vendors
// can follow up via WhatsApp with a direct signed payment link.

import { prisma } from "@/src/lib/prisma";
import { signScopedToken } from "@/src/lib/auth/tokens";
import { buildOrderPaymentUrl } from "@/src/lib/site";
import {
  buildWhatsAppOrderPaymentMessage,
  buildWhatsAppShareUrl,
} from "@/src/lib/whatsapp";
import { DAY_MS } from "./range";
import {
  formatExactCurrencyNGN,
  roundMetric,
  type AnalyticsRecoveryOrder,
  type AnalyticsRecoveryPayload,
} from "./shared";

export const RECOVERY_LOOKBACK_DAYS = 7;
export const RECOVERY_MIN_AGE_MINUTES = 20;
export const RECOVERY_ORDER_LIMIT = 8;

export interface RecoveryOrderRow {
  id: string;
  reference: string | null;
  total: number | string | { toString(): string };
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  createdAt: Date;
  customer: {
    name: string;
    phone: string;
  };
  items: Array<{
    quantity: number;
    product: { name: string } | null;
  }>;
}

const EXCLUDED_ORDER_STATUSES = new Set(["cancelled", "abandoned", "refunded"]);

/**
 * Pure transformer that enforces the recovery eligibility rules (> 20m old,
 * <= 7d old, online payment, pending/failed, not cancelled/abandoned/refunded)
 * and builds server-signed payment + WhatsApp follow-up links.
 */
export function buildRecoveryPayload(
  rows: ReadonlyArray<RecoveryOrderRow>,
  store: { name: string; slug: string },
  now: Date = new Date(),
): AnalyticsRecoveryPayload {
  const minCreatedAtMs = now.getTime() - RECOVERY_LOOKBACK_DAYS * DAY_MS;
  const maxCreatedAtMs = now.getTime() - RECOVERY_MIN_AGE_MINUTES * 60_000;

  const orders: AnalyticsRecoveryOrder[] = [];

  for (const row of rows) {
    const createdMs = row.createdAt.getTime();
    if (createdMs < minCreatedAtMs || createdMs > maxCreatedAtMs) continue;
    if (row.paymentMethod !== "online") continue;
    if (row.paymentStatus !== "pending" && row.paymentStatus !== "failed") continue;
    if (EXCLUDED_ORDER_STATUSES.has(row.status)) continue;

    const total = roundMetric(Number(row.total), 2);
    const reference = row.reference || row.id.slice(-8).toUpperCase();
    const paymentUrl = buildOrderPaymentUrl(
      store.slug,
      row.id,
      signScopedToken("order-pay", row.id),
    );
    const message = buildWhatsAppOrderPaymentMessage({
      storeName: store.name,
      orderRef: reference,
      totalFormatted: formatExactCurrencyNGN(total),
      paymentUrl,
      customerName: row.customer.name,
    });
    const whatsappUrl = buildWhatsAppShareUrl(row.customer.phone, message);
    const itemCount = row.items.reduce((sum, item) => sum + item.quantity, 0);

    orders.push({
      orderId: row.id,
      reference,
      customerName: row.customer.name,
      customerPhone: row.customer.phone,
      total,
      paymentStatus: row.paymentStatus,
      itemCount,
      primaryItemName: row.items[0]?.product?.name ?? null,
      createdAt: row.createdAt.toISOString(),
      minutesUnpaid: Math.max(
        RECOVERY_MIN_AGE_MINUTES,
        Math.floor((now.getTime() - createdMs) / 60_000),
      ),
      paymentUrl,
      whatsappUrl,
    });
  }

  return {
    orders: orders.slice(0, RECOVERY_ORDER_LIMIT),
    totalUnpaidAmount: roundMetric(
      orders.slice(0, RECOVERY_ORDER_LIMIT).reduce((sum, o) => sum + o.total, 0),
      2,
    ),
    count: Math.min(orders.length, RECOVERY_ORDER_LIMIT),
  };
}

/**
 * Fetches recent unpaid/failed online orders for one store, aligned to the
 * `@@index([storeId, createdAt(sort: Desc)])` index.
 */
export async function fetchRecoveryOrders(params: {
  storeId: string;
  storeName: string;
  storeSlug: string;
  now?: Date;
}): Promise<AnalyticsRecoveryPayload> {
  const now = params.now ?? new Date();
  const windowStart = new Date(now.getTime() - RECOVERY_LOOKBACK_DAYS * DAY_MS);
  const windowEnd = new Date(
    now.getTime() - RECOVERY_MIN_AGE_MINUTES * 60_000,
  );

  const rows = await prisma.order.findMany({
    where: {
      storeId: params.storeId,
      createdAt: {
        gte: windowStart,
        lte: windowEnd,
      },
      paymentMethod: "online",
      paymentStatus: { in: ["pending", "failed"] },
      status: { notIn: ["cancelled", "abandoned", "refunded"] },
    },
    orderBy: { createdAt: "desc" },
    take: RECOVERY_ORDER_LIMIT,
    select: {
      id: true,
      reference: true,
      total: true,
      status: true,
      paymentMethod: true,
      paymentStatus: true,
      createdAt: true,
      customer: {
        select: {
          name: true,
          phone: true,
        },
      },
      items: {
        select: {
          quantity: true,
          product: { select: { name: true } },
        },
        orderBy: { id: "asc" },
      },
    },
  });

  return buildRecoveryPayload(
    rows,
    { name: params.storeName, slug: params.storeSlug },
    now,
  );
}
