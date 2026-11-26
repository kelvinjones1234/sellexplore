// src/lib/orders/order.service.ts
//
// Single source of truth for the order lifecycle and payment reconciliation.
// Every mutation is idempotent and runs inside a transaction so the webhook,
// the client-side verification fallback, the seller dashboard and the TTL
// abandonment job can never disagree about an order's state, its stock, or its
// coupon redemption.
//
// ── Fulfillment status (what the seller is doing) ──────────────────────────
//   pending ──► processing ──► fulfilled
//      │            │
//      └───► cancelled ◄──────┘
//      └───► abandoned
//
// ── Payment status (where the money is) ────────────────────────────────────
//   pending ──► paid ──► refunded
//      │        ▲
//      └──► failed ─┘        (failed → paid = retry)

import { prisma } from "@/src/lib/prisma";
import { syncInvoiceForOrderStatus } from "@/src/lib/invoices/invoice.service";
import type { Prisma } from "@prisma/client";

// ----------------------------------------------------------------------
// State vocabulary + valid transitions
// ----------------------------------------------------------------------

export const ORDER_STATUSES = [
  "pending",
  "processing",
  "fulfilled",
  "cancelled",
  "abandoned",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_STATUSES = [
  "pending",
  "paid",
  "failed",
  "refunded",
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PAYMENT_METHODS = ["online", "cash_on_delivery"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

// Fulfillment statuses are terminal once cancelled/abandoned; refunds are a
// payment-level concept and never resurrect fulfillment.
const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  pending: ["processing", "fulfilled", "cancelled", "abandoned"],
  processing: ["fulfilled", "cancelled", "abandoned"],
  fulfilled: ["cancelled"],
  cancelled: [],
  abandoned: [],
};

const PAYMENT_TRANSITIONS: Record<PaymentStatus, readonly PaymentStatus[]> = {
  pending: ["paid", "failed", "refunded"],
  paid: ["refunded"],
  failed: ["paid", "refunded"],
  refunded: [],
};

export function assertOrderTransition(from: OrderStatus, to: OrderStatus): void {
  if (from === to) return;
  if (!ORDER_TRANSITIONS[from]?.includes(to)) {
    throw new Error(`Cannot change an order from "${from}" to "${to}".`);
  }
}

export function assertPaymentTransition(
  from: PaymentStatus,
  to: PaymentStatus,
): void {
  if (from === to) return;
  if (!PAYMENT_TRANSITIONS[from]?.includes(to)) {
    throw new Error(`Cannot change payment status from "${from}" to "${to}".`);
  }
}

// ----------------------------------------------------------------------
// Stock + coupon release (idempotent)
// ----------------------------------------------------------------------

/**
 * Releases the stock an order reserved back to the catalog, exactly once.
 * The claim is made atomically via the `stockRestoredAt` guard, so concurrent
 * cancellation + abandonment + webhook paths can never double-return stock.
 * Also releases the coupon redemption the order consumed, if any.
 *
 * Returns true when this call performed the release (first claim).
 */
export async function releaseOrderStock(
  tx: Prisma.TransactionClient,
  orderId: string,
): Promise<boolean> {
  const order = await tx.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      stockRestoredAt: true,
      couponId: true,
      items: { select: { productId: true, quantity: true } },
    },
  });
  if (!order) throw new Error("Order not found.");
  if (order.stockRestoredAt !== null) return false;

  const claimed = await tx.order.updateMany({
    where: { id: orderId, stockRestoredAt: null },
    data: { stockRestoredAt: new Date() },
  });
  if (claimed.count === 0) return false;

  for (const item of order.items) {
    await tx.product.updateMany({
      where: { id: item.productId },
      data: { quantity: { increment: item.quantity } },
    });
  }

  if (order.couponId) {
    await tx.coupon.updateMany({
      where: { id: order.couponId, usageCount: { gt: 0 } },
      data: { usageCount: { decrement: 1 } },
    });
  }

  return true;
}

// ----------------------------------------------------------------------
// Fulfillment transitions
// ----------------------------------------------------------------------

export async function transitionOrderStatus(
  orderId: string,
  to: OrderStatus,
): Promise<{ id: string; status: string; paymentStatus: string }> {
  const updated = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        status: true,
        paymentStatus: true,
        paymentMethod: true,
      },
    });
    if (!order) throw new Error("Order not found.");
    if (order.status === to) {
      return { id: order.id, status: order.status, paymentStatus: order.paymentStatus };
    }
    assertOrderTransition(order.status as OrderStatus, to);

    const data: { status: OrderStatus; paymentStatus?: PaymentStatus } = {
      status: to,
    };

    // Cash-on-delivery orders are paid in cash at the door: fulfilling the
    // order is the moment the money is collected, so mark it paid here.
    if (
      to === "fulfilled" &&
      order.paymentMethod === "cash_on_delivery" &&
      order.paymentStatus !== "paid"
    ) {
      data.paymentStatus = "paid";
    }

    // Cancelling/abandoning returns the reserved stock (and coupon use).
    if (to === "cancelled" || to === "abandoned") {
      await releaseOrderStock(tx, orderId);
    }

    const updatedOrder = await tx.order.update({
      where: { id: orderId },
      data,
      select: { id: true, status: true, paymentStatus: true },
    });
    return updatedOrder;
  });

  // Keep the canonical invoice lifecycle status in lockstep (best effort).
  await syncInvoiceForOrderStatus(orderId).catch((error) => {
    console.error("invoice status sync failed", { orderId, error });
  });

  return updated;
}

// ----------------------------------------------------------------------
// Payment reconciliation (shared by webhook + client verify fallback)
// ----------------------------------------------------------------------

export interface PaymentConfirmationInput {
  orderId: string;
  reference?: string;
  /** Amount actually charged, in naira. */
  amount?: string | number;
  fees?: string | number | null;
  paidAt?: Date | null;
}

/**
 * Marks an order + its payment transaction as paid. Idempotent. If the order
 * was cancelled/abandoned while the payment was in flight, it is resurrected
 * to `processing` so the seller can still fulfill the paid sale.
 */
export async function confirmPaymentSuccess(
  input: PaymentConfirmationInput,
): Promise<{ success: boolean; alreadyPaid: boolean }> {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: input.orderId },
      select: { id: true, status: true, paymentStatus: true },
    });
    if (!order) throw new Error("Order not found.");

    if (order.paymentStatus === "paid") {
      return { success: true, alreadyPaid: true };
    }

    // Money actually moved — activate (or reactivate) the fulfillment track so
    // the seller can fulfill a sale that was paid for.
    const status: OrderStatus = "processing";

    await tx.order.update({
      where: { id: input.orderId },
      data: { paymentStatus: "paid", status },
    });

    if (input.reference) {
      await tx.paymentTransaction.updateMany({
        where: { reference: input.reference },
        data: {
          status: "success",
          paidAt: input.paidAt ?? new Date(),
          amount: input.amount != null ? String(input.amount) : undefined,
          fees: input.fees != null ? String(input.fees) : undefined,
        },
      });
    }

    return { success: true, alreadyPaid: false };
  });
}

/**
 * Records a failed payment: marks the transaction failed, downgrades the
 * order to `failed` (never downgrades a paid order), and releases reserved
 * stock + coupon use exactly once.
 */
export async function confirmPaymentFailure(
  input: PaymentConfirmationInput,
): Promise<{ success: boolean; alreadyPaid: boolean }> {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: input.orderId },
      select: { id: true, paymentStatus: true },
    });
    if (!order) throw new Error("Order not found.");

    if (order.paymentStatus === "paid") {
      return { success: true, alreadyPaid: true };
    }

    await tx.order.update({
      where: { id: input.orderId },
      data: { paymentStatus: "failed" },
    });

    if (input.reference) {
      await tx.paymentTransaction.updateMany({
        where: { reference: input.reference },
        data: {
          status: "failed",
          amount: input.amount != null ? String(input.amount) : undefined,
          fees: input.fees != null ? String(input.fees) : undefined,
        },
      });
    }

    await releaseOrderStock(tx, input.orderId);

    return { success: true, alreadyPaid: false };
  });
}

/**
 * Refunds a paid order. Idempotent; releases reserved stock + coupon use.
 * Fulfillment status is left untouched — the seller decides what happens to
 * the goods.
 */
export async function markOrderRefunded(orderId: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      select: { id: true, paymentStatus: true },
    });
    if (!order) throw new Error("Order not found.");
    if (order.paymentStatus === "refunded") return;
    assertPaymentTransition(
      order.paymentStatus as PaymentStatus,
      "refunded",
    );

    await tx.order.update({
      where: { id: orderId },
      data: { paymentStatus: "refunded" },
    });

    await releaseOrderStock(tx, orderId);
  });
}

// ----------------------------------------------------------------------
// TTL abandonment (inventory timeout)
// ----------------------------------------------------------------------

/**
 * Marks stale unpaid orders as abandoned and returns their stock to the
 * catalog. Called by the cron route (/api/jobs/abandon-orders) and opportunistically
 * by the seller order list so unpaid reservations never hold stock forever.
 */
export async function abandonStaleOrders(options?: {
  storeId?: string;
  limit?: number;
}): Promise<number> {
  const hours = Number(process.env.ORDER_ABANDONMENT_HOURS || 24);
  const cutoff = new Date(Date.now() - hours * 3_600_000);

  const stale = await prisma.order.findMany({
    where: {
      ...(options?.storeId ? { storeId: options.storeId } : {}),
      status: "pending",
      paymentStatus: { not: "paid" },
      // Cash-on-delivery orders are paid at the door — they are not waiting on
      // an online payment and must never be auto-abandoned.
      paymentMethod: { not: "cash_on_delivery" },
      createdAt: { lt: cutoff },
    },
    select: { id: true },
    take: options?.limit ?? 100,
  });

  let abandoned = 0;
  for (const order of stale) {
    try {
      await transitionOrderStatus(order.id, "abandoned");
      abandoned++;
    } catch (error) {
      console.error("[abandon] failed to abandon order", {
        orderId: order.id,
        error,
      });
    }
  }
  return abandoned;
}