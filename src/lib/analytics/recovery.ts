// Unpaid / ghost-buyer recovery service for vendor analytics.
// Surfaces online-payment orders unpaid for > 20 minutes within the last 7 days
// (excluding COD, cancelled, abandoned, and refunded orders) with pre-built
// signed payment retry URLs and 1-tap `wa.me` follow-up links.

import { prisma } from "@/src/lib/prisma";
import { signScopedToken } from "@/src/lib/auth/tokens";
import { buildOrderPaymentUrl } from "@/src/lib/site";
import {
  buildWhatsAppOrderPaymentMessage,
  buildWhatsAppShareUrl,
} from "@/src/lib/whatsapp";
import { formatExactNaira } from "./format";
import { LAGOS_DAY_MS } from "./timezone";
import {
  roundMetric,
  type AnalyticsRecoveryOrder,
  type AnalyticsRecoveryPayload,
} from "./shared";

export const RECOVERY_LOOKBACK_DAYS = 7;
export const RECOVERY_MIN_AGE_MINUTES = 20;
export const RECOVERY_ORDER_LIMIT = 10;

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
  const minCreatedAtMs = now.getTime() - RECOVERY_LOOKBACK_DAYS * LAGOS_DAY_MS;
  const maxCreatedAtMs = now.getTime() - RECOVERY_MIN_AGE_MINUTES * 60_000;

  const eligible: AnalyticsRecoveryOrder[] = [];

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
      totalFormatted: formatExactNaira(total),
      paymentUrl,
      customerName: row.customer.name,
    });
    const whatsappUrl = buildWhatsAppShareUrl(row.customer.phone, message);
    const itemCount = row.items.reduce((sum, item) => sum + item.quantity, 0);

    eligible.push({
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
    orders: eligible.slice(0, RECOVERY_ORDER_LIMIT),
    totalUnpaidAmount: roundMetric(
      eligible.reduce((sum, o) => sum + o.total, 0),
      2,
    ),
    count: eligible.length,
  };
}

/**
 * Fetches top 10 recoverable unpaid/failed online orders + total recoverable
 * revenue for one store, aligned to `@@index([storeId, createdAt(sort: Desc)])`.
 */
export async function fetchRecoveryOrders(params: {
  storeId: string;
  storeName: string;
  storeSlug: string;
  now?: Date;
}): Promise<AnalyticsRecoveryPayload> {
  const now = params.now ?? new Date();
  const windowStart = new Date(now.getTime() - RECOVERY_LOOKBACK_DAYS * LAGOS_DAY_MS);
  const windowEnd = new Date(
    now.getTime() - RECOVERY_MIN_AGE_MINUTES * 60_000,
  );

  const where = {
    storeId: params.storeId,
    createdAt: {
      gte: windowStart,
      lte: windowEnd,
    },
    paymentMethod: "online",
    paymentStatus: { in: ["pending", "failed"] },
    status: { notIn: ["cancelled", "abandoned", "refunded"] },
  };

  const [rows, agg] = await Promise.all([
    prisma.order.findMany({
      where,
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
    }),
    prisma.order.aggregate({
      where,
      _sum: { total: true },
      _count: { _all: true },
    }),
  ]);

  const payload = buildRecoveryPayload(
    rows,
    { name: params.storeName, slug: params.storeSlug },
    now,
  );

  return {
    orders: payload.orders,
    totalUnpaidAmount: roundMetric(Number(agg._sum.total ?? payload.totalUnpaidAmount), 2),
    count: Math.max(payload.count, agg._count._all),
  };
}
