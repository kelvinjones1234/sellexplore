"use server";

import { prisma } from "@/src/lib/prisma";
import { findOrCreateCustomer } from "@/src/lib/customers";
import { errorMessage } from "@/src/lib/error-message";
import { createInvoiceForOrder } from "@/src/lib/invoices/invoice.service";
import { buildBuyerInvoiceUrl } from "@/src/lib/invoices/auth";
import { getStoreUrl } from "@/src/lib/site";
import {
  syncInvoiceAfterPayment,
  syncInvoiceForOrderStatus,
} from "@/src/lib/invoices/invoice.service";
import type {
  CouponData,
  OrderItemInput,
  OrderResult,
} from "@/src/templates/default-template/storefront/sections/checkout/types";
import { sendWhatsAppOrderNotification } from "@/src/lib/whatsapp";
import {
  confirmPaymentFailure,
  confirmPaymentSuccess,
} from "@/src/lib/orders/order.service";

async function getStoreId(storeSlug: string) {
  const store = await prisma.store.findUnique({
    where: { slug: storeSlug },
    select: {
      id: true,
      slug: true,
      store_name: true,
      phone: true,
      logo: true,
      owner: { select: { notifications: true } },
    },
  });

  if (!store) throw new Error("Store not found.");
  return store;
}

// True when the store owner enabled the "New orders" notification toggle
// (Profile → Notifications). WhatsApp order alerts respect this preference.
function wantsNewOrderNotifications(notifications: unknown): boolean {
  if (typeof notifications !== "object" || notifications === null) return false;
  return (notifications as Record<string, boolean>)["new_order"] === true;
}

// Builds the human-readable "2x Leather Jackets, 1x Shoes" summary from the
// confirmed order items + product names, then dispatches the WhatsApp
// 'new_order_alert' template to the seller. Never throws to the caller; any
// error is caught inside sendWhatsAppOrderNotification and logged.
// Skips dispatch when the store has no phone number or the owner has not
// enabled the "New orders" notification preference.
async function dispatchWhatsAppOrderAlert({
  store,
  order,
  orderItems,
  productMap,
}: {
  store: { store_name: string; phone: string | null; logo: string | null; owner: { notifications: unknown } };
  order: { id: string; total: unknown };
  orderItems: { productId: string; quantity: number }[];
  productMap: Map<string, { id: string; name: string }>;
}) {
  if (!store.phone) return;
  if (!wantsNewOrderNotifications(store.owner.notifications)) return;

  const itemsSummary = orderItems
    .map((item) => {
      const product = productMap.get(item.productId);
      return `${item.quantity}x ${product?.name ?? "Item"}`;
    })
    .join(", ");

  const totalAmount = new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
  }).format(Number(order.total));

  await sendWhatsAppOrderNotification({
    sellerPhone: store.phone,
    orderId: order.id,
    storeName: store.store_name,
    itemsSummary,
    totalAmount,
    headerImageUrl: store.logo ?? undefined,
  });
}

export async function applyCouponAction(
  storeSlug: string,
  code: string,
): Promise<CouponData> {
  try {
    const store = await getStoreId(storeSlug);
    const storeId = store.id;

    if (!code) throw new Error("Coupon code is invalid.");

    const now = new Date();
    const coupon = await prisma.coupon.findUnique({
      where: { storeId_code: { storeId, code: code.toUpperCase() } },
    });

    if (!coupon) throw new Error("Coupon code is invalid.");
    if (!coupon.is_active || now < coupon.valid_from || now > coupon.valid_until) {
      throw new Error("This coupon has expired or is inactive.");
    }
    if (coupon.usageLimit != null && coupon.usageCount >= coupon.usageLimit) {
      throw new Error("This coupon has reached its usage limit.");
    }

    return {
      id: coupon.id,
      code: coupon.code,
      discount_amount: coupon.discount_amount
        ? Number(coupon.discount_amount)
        : null,
      discount_percentage: coupon.discount_percentage
        ? Number(coupon.discount_percentage)
        : null,
      usage_limit: coupon.usageLimit ?? null,
      usage_count: coupon.usageCount,
    };
  } catch (error) {
    console.error("applyCoupon", error);
    throw new Error(errorMessage(error, "Failed to apply coupon."));
  }
}

export async function createCheckoutCustomerAction(payload: {
  storeSlug: string;
  name: string;
  phone: string;
  email?: string;
  address: string;
}): Promise<{ customer: { id: string } }> {
  try {
    const { storeSlug, name, phone, email, address } = payload;

    if (!storeSlug || !name || !phone || !address) {
      throw new Error("storeSlug, name, phone and address are required.");
    }

    const store = await getStoreId(storeSlug);
    const storeId = store.id;

    const customer = await findOrCreateCustomer({
      storeId,
      name,
      phone,
      email,
      address,
    });

    return { customer: { id: customer.id } };
  } catch (error) {
    console.error("createCustomer", error);
    throw new Error(errorMessage(error, "Could not save your info."));
  }
}

export async function createOrderAction(payload: {
  storeSlug: string;
  items: OrderItemInput[];
  customerId: string;
  deliveryAreaId?: string;
  couponId?: string;
  recipientType?: string;
  orderNotes?: string;
  reference?: string;
  paymentMethod?: "online" | "cash_on_delivery";
}): Promise<OrderResult> {
  try {
    const {
      storeSlug,
      items,
      customerId,
      deliveryAreaId,
      couponId,
      recipientType,
      orderNotes,
      reference,
      paymentMethod,
    } = payload;

    if (!storeSlug || !items?.length || !customerId) {
      throw new Error("storeSlug, items and customerId are required.");
    }

    const store = await getStoreId(storeSlug);
    const storeId = store.id;

    if (reference) {
      const existing = await prisma.order.findUnique({
        where: { reference },
      });
      if (existing) {
        return {
          id: existing.id,
          reference: existing.reference,
          status: existing.status,
          paymentStatus: existing.paymentStatus,
          paymentMethod: existing.paymentMethod,
          subtotal: String(existing.subtotal),
          discount: String(existing.discount),
          deliveryFee: String(existing.deliveryFee),
          total: String(existing.total),
        };
      }
    }

    const productIds = items.map((i) => i.id);
    const products = await prisma.product.findMany({
      where: { id: { in: productIds }, storeId },
      select: { id: true, name: true, price: true, discountPrice: true, quantity: true },
    });
    if (products.length !== productIds.length) {
      throw new Error("One or more products are not available from this store.");
    }
    const productMap = new Map(products.map((p) => [p.id, p]));

    let subtotal = 0;
    const orderItems = items.map((item) => {
      const product = productMap.get(item.id);
      if (!product) throw new Error(`Product ${item.id} not found`);
      if (product.quantity < item.quantity)
        throw new Error(`Insufficient stock for ${item.id}`);

      const price = product.discountPrice
        ? Number(product.discountPrice)
        : Number(product.price);
      const lineTotal = price * item.quantity;
      subtotal += lineTotal;

      return {
        productId: product.id,
        option: item.option || null,
        quantity: item.quantity,
        price: product.price,
        discountPrice: product.discountPrice,
      };
    });

    let discount = 0;
    let appliedCouponId: string | null = null;
    if (couponId) {
      // Re-validate on the server: only an active, in-window coupon with
      // remaining redemptions may discount the order, even if the client
      // passes a stale coupon id.
      const now = new Date();
      const coupon = await prisma.coupon.findFirst({
        where: {
          id: couponId,
          storeId,
          is_active: true,
          valid_from: { lte: now },
          valid_until: { gte: now },
        },
      });
      if (coupon) {
        if (
          coupon.usageLimit != null &&
          coupon.usageCount >= coupon.usageLimit
        ) {
          throw new Error("This coupon has reached its usage limit.");
        }
        if (coupon.discount_amount) {
          discount = Number(coupon.discount_amount);
        } else if (coupon.discount_percentage) {
          discount = (subtotal * Number(coupon.discount_percentage)) / 100;
        }
        appliedCouponId = coupon.id;
      }
    }

    const deliveryFee = deliveryAreaId
      ? await prisma.deliveryArea
          .findFirst({ where: { id: deliveryAreaId, storeId } })
          .then((area) => Number(area?.deliveryFee ?? 0))
      : 0;

    const total = Math.max(0, subtotal - discount) + deliveryFee;

    const isPod = (paymentMethod || "online") === "cash_on_delivery";

    const order = await prisma.$transaction(async (tx) => {
      // Decrement stock atomically, refusing to oversell.
      for (const item of orderItems) {
        const decremented = await tx.product.updateMany({
          where: {
            id: item.productId,
            storeId,
            quantity: { gte: item.quantity },
          },
          data: { quantity: { decrement: item.quantity } },
        });
        if (decremented.count === 0) {
          throw new Error(`Insufficient stock for ${item.productId}`);
        }
      }

      const created = await tx.order.create({
        data: {
          reference: reference || null,
          // Online orders wait on payment (pending → abandoned via TTL); POD
          // orders are paid at the door so they go straight to "needs a
          // decision" so the seller can cancel or fulfill them.
          status: isPod ? "processing" : "pending",
          paymentMethod: paymentMethod || "online",
          recipientType: recipientType || "home",
          orderNotes: orderNotes || null,
          subtotal: subtotal.toFixed(2),
          discount: discount.toFixed(2),
          deliveryFee: deliveryFee.toFixed(2),
          total: total.toFixed(2),
          storeId,
          customerId,
          deliveryAreaId: deliveryAreaId || null,
          couponId: appliedCouponId,
          items: { create: orderItems },
        },
        include: { items: true },
      });

      // Consume one redemption of the coupon inside the same transaction as
      // the order, so an order that fails mid-way never burns a redemption.
      if (appliedCouponId) {
        await tx.coupon.update({
          where: { id: appliedCouponId },
          data: { usageCount: { increment: 1 } },
        });
      }

      if (created.reference) {
        // Link the payment transaction to the order inside the same
        // transaction. A failure here must abort the order — otherwise an
        // order could exist with no way to match its payment later.
        const linked = await tx.paymentTransaction.updateMany({
          where: { reference: created.reference },
          data: { orderId: created.id },
        });
        if (linked.count === 0) {
          throw new Error(
            `No payment transaction found for reference ${created.reference}`,
          );
        }
      }

      // Generate the canonical invoice for this order inside the same
      // transaction as the order insert, so the money snapshot and the invoice
      // are always consistent and no retry can produce a duplicate.
      await createInvoiceForOrder(tx, {
        orderId: created.id,
        storeId,
        customerId,
        subtotal: subtotal.toFixed(2),
        discount: discount.toFixed(2),
        deliveryFee: deliveryFee.toFixed(2),
        total: total.toFixed(2),
        notes: orderNotes || null,
      });

      return created;
    });

    const invoice = await prisma.invoice.findUnique({
      where: { orderId: order.id },
      select: { id: true },
    });

    // Best-effort WhatsApp seller alert. Runs AFTER the order + invoice are
    // committed so a Meta failure can never roll back or block the checkout.
    dispatchWhatsAppOrderAlert({
      store,
      order,
      orderItems,
      productMap,
    }).catch((error) => {
      console.error("[checkout] WhatsApp alert dispatch failed:", error);
    });

    return {
      id: order.id,
      reference: order.reference,
      status: order.status,
      paymentStatus: order.paymentStatus,
      paymentMethod: order.paymentMethod,
      subtotal: String(order.subtotal),
      discount: String(order.discount),
      deliveryFee: String(order.deliveryFee),
      total: String(order.total),
      invoiceId: invoice?.id ?? null,
      invoiceUrl: invoice
        ? buildBuyerInvoiceUrl(invoice.id, getStoreUrl(store.slug))
        : null,
    };
  } catch (error) {
    console.error("createOrder", error);
    throw new Error(errorMessage(error, "Could not place your order."));
  }
}

// Links a payment transaction to an already-created order and adopts its
// reference. Used when the order is placed BEFORE the payment is initialized
// (order-first checkout), so a successful payment can still be reconciled.
export async function linkOrderToPaymentAction(
  orderId: string,
  reference: string,
): Promise<{ success: boolean }> {
  try {
    if (!orderId || !reference) {
      throw new Error("orderId and reference are required.");
    }

    await prisma.$transaction(async (tx) => {
      await tx.order.update({
        where: { id: orderId },
        data: { reference },
      });
      await tx.paymentTransaction.updateMany({
        where: { reference },
        data: { orderId },
      });
    });

    return { success: true };
  } catch (error) {
    console.error("linkOrderToPayment", error);
    throw new Error(errorMessage(error, "Could not link payment to order."));
  }
}

export async function verifyPaymentAction(
  reference: string,
): Promise<{ success: boolean }> {
  try {
    if (!reference) throw new Error("reference is required.");

    const order = await prisma.order.findUnique({
      where: { reference },
      select: {
        id: true,
        total: true,
        paymentStatus: true,
        status: true,
      },
    });

    if (!order) throw new Error("Order not found.");

    if (order.paymentStatus === "paid") {
      return { success: true };
    }

    const PAYSTACK_SECRET = process.env.PAYSTACK_SECRET_KEY;
    if (!PAYSTACK_SECRET) {
      throw new Error("PAYSTACK_SECRET_KEY is not configured.");
    }

    const response = await fetch(
      `https://api.paystack.co/transaction/verify/${reference}`,
      { headers: { Authorization: `Bearer ${PAYSTACK_SECRET}` } },
    );

    if (!response.ok) {
      throw new Error("Payment verification failed.");
    }

    const data = await response.json();
    const isSuccess = data?.status === true && data?.data?.status === "success";

    // The charged amount is the source of truth. Never confirm an order for a
    // different amount than the server-computed order total.
    const expectedKobo = Math.round(Number(order.total) * 100);
    const chargedKobo = Number(data?.data?.amount);
    const amountMatches =
      Number.isFinite(chargedKobo) && chargedKobo === expectedKobo;

    const chargedNaira = Number.isFinite(chargedKobo)
      ? String(chargedKobo / 100)
      : undefined;
    const feesNaira = Number.isFinite(Number(data?.data?.fees))
      ? String(Number(data.data.fees) / 100)
      : undefined;

    if (isSuccess && !amountMatches) {
      // Money moved at Paystack but not for this order's total — record the
      // real charge as failed, keep the order unpaid, release its stock, and
      // surface it to the seller.
      await confirmPaymentFailure({
        orderId: order.id,
        reference,
        amount: chargedNaira,
        fees: feesNaira,
      });
      throw new Error(
        "Payment amount did not match the order total. The store has been notified.",
      );
    }

    if (isSuccess) {
      // Money confirmed at Paystack and the amount matches: mark the order +
      // transaction paid in one idempotent transaction.
      await confirmPaymentSuccess({
        orderId: order.id,
        reference,
        amount: chargedNaira,
        fees: feesNaira,
        paidAt: data?.data?.paid_at ? new Date(data.data.paid_at) : new Date(),
      });

      // Keep the canonical invoice in lockstep with the confirmed payment
      // (idempotent; delivers the invoice email exactly once on success).
      await syncInvoiceAfterPayment(order.id).catch((error) => {
        console.error("invoice sync after payment failed", {
          orderId: order.id,
          error,
        });
      });

      return { success: true };
    }

    // Payment failed or was abandoned — mark it failed, release the reserved
    // stock + coupon use exactly once, and keep the invoice lifecycle in sync.
    await confirmPaymentFailure({
      orderId: order.id,
      reference,
      amount: chargedNaira,
      fees: feesNaira,
    });
    await syncInvoiceForOrderStatus(order.id).catch((error) => {
      console.error("invoice status sync failed", {
        orderId: order.id,
        error,
      });
    });

    return { success: false };
  } catch (error) {
    console.error("verifyPayment", error);
    throw new Error(errorMessage(error, "Payment verification failed."));
  }
}
