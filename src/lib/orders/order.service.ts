// src/lib/orders/order.service.ts
//
// Single source of truth for the order lifecycle and Bachs Connect payment
// reconciliation. Every mutation is idempotent and runs inside a transaction
// so webhooks, the seller dashboard, and the TTL abandonment job can never
// disagree about an order's state, its stock, or its coupon redemption.
//
// ── Fulfillment status (what the seller is doing) ──────────────────────────
//   pending ──► processing ──► fulfilled
//      │            │
//      └───► cancelled ◄──────┘
//      └───► abandoned
//
// ── Payment status (where the money is) ────────────────────────────────────
//   pending ──► paid ──► refunded
//      │        ▲  │
//      │        │  └──► disputed ──► paid / refunded
//      └──► failed ─┘        (failed → paid = retry)

import { prisma } from "@/src/lib/prisma";
import {
  invalidateProduct,
  invalidateVendorAnalytics,
  type InvalidationSource,
} from "@/src/lib/cache/invalidate";
import { nextInvoiceNumber } from "@/src/lib/invoices/invoice-number";
import { syncInvoiceForOrderStatus } from "@/src/lib/invoices/invoice.service";
import { scheduleWholesaleOrderStockSync } from "@/src/lib/wholesale/sync-scheduler";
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
  "disputed",
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PAYMENT_METHODS = ["online", "cash_on_delivery"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  pending: ["processing", "fulfilled", "cancelled", "abandoned"],
  processing: ["fulfilled", "cancelled", "abandoned"],
  fulfilled: ["cancelled"],
  cancelled: [],
  abandoned: [],
};

const PAYMENT_TRANSITIONS: Record<PaymentStatus, readonly PaymentStatus[]> = {
  pending: ["paid", "failed", "refunded"],
  paid: ["refunded", "disputed"],
  failed: ["paid", "refunded"],
  disputed: ["paid", "refunded"],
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
 * Releases the stock an order deducted back to the catalog, exactly once.
 * Only restores stock if it was previously deducted (`stockDeductedAt !== null`)
 * and has not already been restored (`stockRestoredAt === null`).
 */
export interface StockMutationInfo {
  stockChanged: boolean;
  storeId: string;
  productSlugs: string[];
  productIds: string[];
}

export async function releaseOrderStock(
  tx: Prisma.TransactionClient,
  orderId: string,
): Promise<StockMutationInfo> {
  const order = await tx.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      storeId: true,
      stockDeductedAt: true,
      stockRestoredAt: true,
      couponId: true,
      items: {
        select: {
          productId: true,
          quantity: true,
          product: { select: { slug: true } },
        },
      },
    },
  });
  if (!order) throw new Error("Order not found.");
  if (order.stockDeductedAt === null || order.stockRestoredAt !== null) {
    return {
      stockChanged: false,
      storeId: order.storeId,
      productSlugs: [],
      productIds: [],
    };
  }

  const claimed = await tx.order.updateMany({
    where: {
      id: orderId,
      storeId: order.storeId,
      stockDeductedAt: { not: null },
      stockRestoredAt: null,
    },
    data: { stockRestoredAt: new Date() },
  });
  if (claimed.count === 0) {
    return {
      stockChanged: false,
      storeId: order.storeId,
      productSlugs: [],
      productIds: [],
    };
  }

  const productSlugs = new Set<string>();
  const productIds = new Set<string>();
  for (const item of order.items) {
    await tx.product.updateMany({
      where: { id: item.productId, storeId: order.storeId },
      data: { quantity: { increment: item.quantity } },
    });
    productIds.add(item.productId);
    if (item.product?.slug) {
      productSlugs.add(item.product.slug);
    }
  }

  if (order.couponId) {
    await tx.coupon.updateMany({
      where: { id: order.couponId, storeId: order.storeId, usageCount: { gt: 0 } },
      data: { usageCount: { decrement: 1 } },
    });
  }

  return {
    stockChanged: true,
    storeId: order.storeId,
    productSlugs: [...productSlugs],
    productIds: [...productIds],
  };
}

// ----------------------------------------------------------------------
// Fulfillment transitions
// ----------------------------------------------------------------------

export async function transitionOrderStatus(
  orderId: string,
  to: OrderStatus,
  options?: { storeId?: string; source?: InvalidationSource },
): Promise<{ id: string; status: string; paymentStatus: string }> {
  const { updatedOrder, stockInfo } = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: {
        id: orderId,
        ...(options?.storeId ? { storeId: options.storeId } : {}),
      },
      select: {
        id: true,
        storeId: true,
        status: true,
        paymentStatus: true,
        paymentMethod: true,
      },
    });
    if (!order) throw new Error("Order not found.");
    if (order.status === to) {
      return {
        updatedOrder: {
          id: order.id,
          status: order.status,
          paymentStatus: order.paymentStatus,
        },
        stockInfo: {
          stockChanged: false,
          storeId: order.storeId,
          productSlugs: [] as string[],
          productIds: [] as string[],
        },
      };
    }
    assertOrderTransition(order.status as OrderStatus, to);

    const data: {
      status: OrderStatus;
      paymentStatus?: PaymentStatus;
      paidAt?: Date;
    } = {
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
      data.paidAt = new Date();
    }

    let released: StockMutationInfo = {
      stockChanged: false,
      storeId: order.storeId,
      productSlugs: [],
      productIds: [],
    };
    // Cancelling/abandoning returns any deducted stock (and coupon use).
    if (to === "cancelled" || to === "abandoned") {
      released = await releaseOrderStock(tx, orderId);
    }

    const res = await tx.order.updateMany({
      where: { id: orderId, storeId: order.storeId },
      data,
    });
    if (res.count === 0) throw new Error("Order not found.");

    const updated = await tx.order.findUnique({
      where: { id: orderId },
      select: { id: true, status: true, paymentStatus: true },
    });
    if (!updated) throw new Error("Order not found.");
    return { updatedOrder: updated, stockInfo: released };
  });

  if (stockInfo.stockChanged) {
    invalidateProduct(stockInfo.storeId, {
      productSlugs: stockInfo.productSlugs,
      source: options?.source ?? "action",
    });
    scheduleWholesaleOrderStockSync(stockInfo.storeId, stockInfo.productIds);
  }
  invalidateVendorAnalytics(stockInfo.storeId, {
    source: options?.source ?? "action",
  });

  await syncInvoiceForOrderStatus(orderId).catch((error) => {
    console.error("invoice status sync failed", { orderId, error });
  });

  return updatedOrder;
}

// ----------------------------------------------------------------------
// Payment reconciliation (driven by Bachs Connect webhooks)
// ----------------------------------------------------------------------

export interface PaymentConfirmationInput {
  orderId: string;
  paymentProvider?: "bachs" | "paystack";
  platformFeeDecimal?: string;
  bachsPaymentId?: string | null;
  bachsCheckoutSessionId?: string | null;
  amountDecimal?: string;
  currency?: string;
  paidAt?: Date | null;
}

/**
 * Marks an order + its payment record as paid, deducts product inventory
 * atomically (if not already deducted), consumes coupon usage, and ensures
 * the canonical invoice exists — all inside the provided transaction.
 */
export async function confirmPaymentSuccessInTx(
  tx: Prisma.TransactionClient,
  input: PaymentConfirmationInput,
): Promise<{
  success: boolean;
  alreadyPaid: boolean;
  stockChanged: boolean;
  storeId: string;
  productSlugs: string[];
  productIds: string[];
}> {
  const order = await tx.order.findUnique({
    where: { id: input.orderId },
    select: {
      id: true,
      storeId: true,
      customerId: true,
      status: true,
      paymentStatus: true,
      stockDeductedAt: true,
      stockRestoredAt: true,
      couponId: true,
      subtotal: true,
      discount: true,
      deliveryFee: true,
      total: true,
      currency: true,
      orderNotes: true,
      bachsCheckoutSessionId: true,
      items: {
        select: {
          productId: true,
          quantity: true,
          product: { select: { slug: true } },
        },
      },
    },
  });
  if (!order) throw new Error("Order not found.");

  if (order.paymentStatus === "paid") {
    return {
      success: true,
      alreadyPaid: true,
      stockChanged: false,
      storeId: order.storeId,
      productSlugs: [],
      productIds: [],
    };
  }
  if (order.paymentStatus === "refunded") {
    return {
      success: false,
      alreadyPaid: false,
      stockChanged: false,
      storeId: order.storeId,
      productSlugs: [],
      productIds: [],
    };
  }

  const paidAt = input.paidAt ?? new Date();
  const needsStockDeduction =
    order.stockDeductedAt === null || order.stockRestoredAt !== null;

  const claimed = await tx.order.updateMany({
    where: {
      id: input.orderId,
      paymentStatus: { notIn: ["paid", "refunded"] },
    },
    data: {
      paymentStatus: "paid",
      status: "processing",
      paymentProvider: input.paymentProvider ?? "bachs",
      ...(input.bachsPaymentId ? { bachsPaymentId: input.bachsPaymentId } : {}),
      ...(input.bachsCheckoutSessionId
        ? { bachsCheckoutSessionId: input.bachsCheckoutSessionId }
        : {}),
      paidAt,
      stockRestoredAt: null,
      ...(needsStockDeduction ? { stockDeductedAt: paidAt } : {}),
    },
  });

  if (claimed.count === 0) {
    const latest = await tx.order.findUnique({
      where: { id: input.orderId },
      select: { paymentStatus: true },
    });
    const alreadyPaid = latest?.paymentStatus === "paid";
    return {
      success: alreadyPaid,
      alreadyPaid,
      stockChanged: false,
      storeId: order.storeId,
      productSlugs: [],
      productIds: [],
    };
  }

  const productSlugs = new Set<string>();
  const productIds = new Set<string>();
  if (needsStockDeduction) {
    for (const item of order.items) {
      await tx.product.updateMany({
        where: {
          id: item.productId,
          storeId: order.storeId,
          quantity: { gte: item.quantity },
        },
        data: { quantity: { decrement: item.quantity } },
      });
      productIds.add(item.productId);
      if (item.product?.slug) {
        productSlugs.add(item.product.slug);
      }
    }
    if (order.couponId) {
      await tx.coupon.updateMany({
        where: { id: order.couponId, storeId: order.storeId },
        data: { usageCount: { increment: 1 } },
      });
    }
  }

  await tx.payment.upsert({
    where: { orderId: order.id },
    update: {
      paymentStatus: "paid",
      paidAt,
      ...(input.bachsPaymentId ? { bachsPaymentId: input.bachsPaymentId } : {}),
      ...(input.bachsCheckoutSessionId
        ? { bachsCheckoutSessionId: input.bachsCheckoutSessionId }
        : {}),
      ...(input.amountDecimal ? { amount: input.amountDecimal } : {}),
      ...(input.platformFeeDecimal
        ? { platformFeeAmount: input.platformFeeDecimal }
        : {}),
      ...(input.currency ? { currency: input.currency } : {}),
    },
    create: {
      orderId: order.id,
      storeId: order.storeId,
      bachsCheckoutSessionId:
        input.bachsCheckoutSessionId ?? order.bachsCheckoutSessionId ?? null,
      bachsPaymentId: input.bachsPaymentId ?? null,
      paymentStatus: "paid",
      currency: input.currency ?? order.currency ?? "NGN",
      amount: input.amountDecimal ?? order.total.toString(),
      platformFeeAmount: input.platformFeeDecimal ?? "0.00",
      paidAt,
    },
  });

  // Ensure the canonical invoice exists atomically with payment confirmation.
  const existingInvoice = await tx.invoice.findUnique({
    where: { orderId: order.id },
    select: { id: true },
  });
  if (!existingInvoice) {
    const number = await nextInvoiceNumber(tx);
    await tx.invoice.create({
      data: {
        number,
        orderId: order.id,
        storeId: order.storeId,
        customerId: order.customerId,
        currency: order.currency || "NGN",
        status: "issued",
        subtotal: order.subtotal.toFixed(2),
        discount: order.discount.toFixed(2),
        tax: "0.00",
        shippingFee: order.deliveryFee.toFixed(2),
        total: order.total.toFixed(2),
        notes: order.orderNotes ?? null,
      },
    });
  }

  return {
    success: true,
    alreadyPaid: false,
    stockChanged: needsStockDeduction,
    storeId: order.storeId,
    productSlugs: [...productSlugs],
    productIds: [...productIds],
  };
}

export async function confirmPaymentSuccess(
  input: PaymentConfirmationInput,
): Promise<{ success: boolean; alreadyPaid: boolean }> {
  const res = await prisma.$transaction((tx) =>
    confirmPaymentSuccessInTx(tx, input),
  );
  if (res.stockChanged) {
    invalidateProduct(res.storeId, {
      productSlugs: res.productSlugs,
      source: "route",
    });
    scheduleWholesaleOrderStockSync(res.storeId, res.productIds);
  }
  invalidateVendorAnalytics(res.storeId, { source: "route" });
  return { success: res.success, alreadyPaid: res.alreadyPaid };
}

export async function confirmPaymentFailureInTx(
  tx: Prisma.TransactionClient,
  input: PaymentConfirmationInput,
): Promise<{
  success: boolean;
  alreadyPaid: boolean;
  stockChanged: boolean;
  storeId: string;
  productSlugs: string[];
  productIds: string[];
}> {
  const order = await tx.order.findUnique({
    where: { id: input.orderId },
    select: { id: true, storeId: true, paymentStatus: true },
  });
  if (!order) throw new Error("Order not found.");

  if (order.paymentStatus === "paid") {
    return {
      success: true,
      alreadyPaid: true,
      stockChanged: false,
      storeId: order.storeId,
      productSlugs: [],
      productIds: [],
    };
  }
  if (order.paymentStatus === "refunded") {
    return {
      success: true,
      alreadyPaid: false,
      stockChanged: false,
      storeId: order.storeId,
      productSlugs: [],
      productIds: [],
    };
  }

  const claimed = await tx.order.updateMany({
    where: {
      id: input.orderId,
      paymentStatus: { notIn: ["paid", "refunded"] },
    },
    data: {
      paymentStatus: "failed",
      ...(input.bachsPaymentId ? { bachsPaymentId: input.bachsPaymentId } : {}),
    },
  });

  if (claimed.count === 0) {
    const latest = await tx.order.findUnique({
      where: { id: input.orderId },
      select: { paymentStatus: true },
    });
    return {
      success: true,
      alreadyPaid: latest?.paymentStatus === "paid",
      stockChanged: false,
      storeId: order.storeId,
      productSlugs: [],
      productIds: [],
    };
  }

  await tx.payment.updateMany({
    where: {
      orderId: order.id,
      storeId: order.storeId,
      paymentStatus: { not: "paid" },
    },
    data: {
      paymentStatus: "failed",
      ...(input.bachsPaymentId ? { bachsPaymentId: input.bachsPaymentId } : {}),
    },
  });

  const released = await releaseOrderStock(tx, input.orderId);

  return {
    success: true,
    alreadyPaid: false,
    stockChanged: released.stockChanged,
    storeId: released.storeId,
    productSlugs: released.productSlugs,
    productIds: released.productIds,
  };
}

export async function confirmPaymentFailure(
  input: PaymentConfirmationInput,
): Promise<{ success: boolean; alreadyPaid: boolean }> {
  const res = await prisma.$transaction((tx) =>
    confirmPaymentFailureInTx(tx, input),
  );
  if (res.stockChanged) {
    invalidateProduct(res.storeId, {
      productSlugs: res.productSlugs,
      source: "route",
    });
    scheduleWholesaleOrderStockSync(res.storeId, res.productIds);
  }
  invalidateVendorAnalytics(res.storeId, { source: "route" });
  return { success: res.success, alreadyPaid: res.alreadyPaid };
}

export async function markOrderRefundedInTx(
  tx: Prisma.TransactionClient,
  orderId: string,
  options?: { storeId?: string },
): Promise<StockMutationInfo> {
  const order = await tx.order.findFirst({
    where: {
      id: orderId,
      ...(options?.storeId ? { storeId: options.storeId } : {}),
    },
    select: { id: true, storeId: true, paymentStatus: true },
  });
  if (!order) throw new Error("Order not found.");
  if (order.paymentStatus === "refunded") {
    return {
      stockChanged: false,
      storeId: order.storeId,
      productSlugs: [],
      productIds: [],
    };
  }
  assertPaymentTransition(order.paymentStatus as PaymentStatus, "refunded");

  await tx.order.updateMany({
    where: { id: orderId, storeId: order.storeId },
    data: { paymentStatus: "refunded" },
  });

  await tx.payment.updateMany({
    where: { orderId, storeId: order.storeId },
    data: { paymentStatus: "refunded" },
  });

  return releaseOrderStock(tx, orderId);
}

/**
 * Refunds a paid order. Idempotent; releases deducted stock + coupon use.
 */
export async function markOrderRefunded(
  orderId: string,
  options?: { storeId?: string; source?: InvalidationSource },
): Promise<void> {
  const stockInfo = await prisma.$transaction((tx) =>
    markOrderRefundedInTx(tx, orderId, options),
  );
  if (stockInfo.stockChanged) {
    invalidateProduct(stockInfo.storeId, {
      productSlugs: stockInfo.productSlugs,
      source: options?.source ?? "action",
    });
    scheduleWholesaleOrderStockSync(stockInfo.storeId, stockInfo.productIds);
  }
  invalidateVendorAnalytics(stockInfo.storeId, {
    source: options?.source ?? "action",
  });
}

export async function updateOrderDisputeInTx(
  tx: Prisma.TransactionClient,
  orderId: string,
  outcome: "opened" | "won" | "lost",
): Promise<StockMutationInfo> {
  const order = await tx.order.findUnique({
    where: { id: orderId },
    select: { id: true, storeId: true, paymentStatus: true },
  });
  if (!order) throw new Error("Order not found.");

  if (outcome === "opened") {
    if (order.paymentStatus !== "paid") {
      return {
        stockChanged: false,
        storeId: order.storeId,
        productSlugs: [],
        productIds: [],
      };
    }
    await tx.order.update({
      where: { id: orderId },
      data: { paymentStatus: "disputed" },
    });
    await tx.payment.updateMany({
      where: { orderId, storeId: order.storeId },
      data: { paymentStatus: "disputed" },
    });
    return {
      stockChanged: false,
      storeId: order.storeId,
      productSlugs: [],
      productIds: [],
    };
  }

  if (outcome === "won") {
    if (order.paymentStatus !== "disputed") {
      return {
        stockChanged: false,
        storeId: order.storeId,
        productSlugs: [],
        productIds: [],
      };
    }
    await tx.order.update({
      where: { id: orderId },
      data: { paymentStatus: "paid" },
    });
    await tx.payment.updateMany({
      where: { orderId, storeId: order.storeId },
      data: { paymentStatus: "paid" },
    });
    return {
      stockChanged: false,
      storeId: order.storeId,
      productSlugs: [],
      productIds: [],
    };
  }

  // outcome === "lost" -> treat like refunded and restore stock once
  if (order.paymentStatus === "refunded") {
    return {
      stockChanged: false,
      storeId: order.storeId,
      productSlugs: [],
      productIds: [],
    };
  }
  await tx.order.update({
    where: { id: orderId },
    data: { paymentStatus: "refunded" },
  });
  await tx.payment.updateMany({
    where: { orderId, storeId: order.storeId },
    data: { paymentStatus: "refunded" },
  });
  return releaseOrderStock(tx, orderId);
}

// ----------------------------------------------------------------------
// TTL abandonment (inventory timeout)
// ----------------------------------------------------------------------

/**
 * Marks stale unpaid orders as abandoned and returns any deducted stock to
 * the catalog. Called by the cron route (/api/jobs/abandon-orders) and
 * opportunistically by the seller order list.
 */
export async function abandonStaleOrders(options?: {
  storeId?: string;
  limit?: number;
  source?: InvalidationSource;
}): Promise<number> {
  const parsedHours = Number(process.env.ORDER_ABANDONMENT_HOURS);
  const hours =
    Number.isFinite(parsedHours) && parsedHours > 0 ? parsedHours : 24;
  const cutoff = new Date(Date.now() - hours * 3_600_000);

  const stale = await prisma.order.findMany({
    where: {
      ...(options?.storeId ? { storeId: options.storeId } : {}),
      status: "pending",
      paymentStatus: { not: "paid" },
      paymentMethod: { not: "cash_on_delivery" },
      createdAt: { lt: cutoff },
    },
    select: { id: true, storeId: true },
    orderBy: { createdAt: "asc" },
    take: Math.min(100, Math.max(1, options?.limit ?? 100)),
  });

  let abandoned = 0;
  const invalidatedByStore = new Map<string, Set<string>>();
  const productIdsByStore = new Map<string, Set<string>>();
  const touchedStores = new Set<string>();

  for (const order of stale) {
    try {
      const outcome = await prisma.$transaction(async (tx) => {
        const res = await tx.order.updateMany({
          where: {
            id: order.id,
            storeId: order.storeId,
            status: "pending",
            paymentStatus: { not: "paid" },
            paymentMethod: { not: "cash_on_delivery" },
          },
          data: { status: "abandoned" },
        });
        if (res.count === 0) return null;

        const released = await releaseOrderStock(tx, order.id);

        await tx.invoice.updateMany({
          where: {
            orderId: order.id,
            storeId: order.storeId,
            status: { notIn: ["paid", "refunded"] },
          },
          data: { status: "cancelled" },
        });
        return released;
      });
      if (outcome) {
        abandoned++;
        touchedStores.add(order.storeId);
        if (outcome.stockChanged) {
          let bucket = invalidatedByStore.get(outcome.storeId);
          if (!bucket) {
            bucket = new Set<string>();
            invalidatedByStore.set(outcome.storeId, bucket);
          }
          for (const slug of outcome.productSlugs) {
            bucket.add(slug);
          }

          let idBucket = productIdsByStore.get(outcome.storeId);
          if (!idBucket) {
            idBucket = new Set<string>();
            productIdsByStore.set(outcome.storeId, idBucket);
          }
          for (const pid of outcome.productIds) {
            idBucket.add(pid);
          }
        }
      }
    } catch (error) {
      console.error("[abandon] failed to abandon order", {
        orderId: order.id,
        error: error instanceof Error ? error.message : "unknown",
      });
    }
  }

  const invSource = options?.source ?? "route";
  for (const [storeId, slugs] of invalidatedByStore) {
    invalidateProduct(storeId, {
      productSlugs: [...slugs],
      source: invSource,
    });
  }
  for (const [storeId, ids] of productIdsByStore) {
    scheduleWholesaleOrderStockSync(storeId, [...ids]);
  }
  for (const storeId of touchedStores) {
    invalidateVendorAnalytics(storeId, { source: invSource });
  }

  return abandoned;
}
