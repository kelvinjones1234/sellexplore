"use server";

import { prisma } from "@/src/lib/prisma";
import { findOrCreateCustomer } from "@/src/lib/customers";
import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { getAuthStoreId } from "@/src/lib/auth";
import { signScopedToken } from "@/src/lib/auth/tokens";
import { errorMessage } from "@/src/lib/error-message";
import { buildOrderPaymentUrl } from "@/src/lib/site";
import { resolveWholesaleBasePrice } from "@/src/lib/wholesale/pricing";
import {
  abandonStaleOrders,
  markOrderRefunded,
  ORDER_STATUSES,
  transitionOrderStatus,
} from "@/src/lib/orders/order.service";

const ALLOWED_STATUSES = ORDER_STATUSES;

// ----------------------------------------------------------------------
// HELPER: Authenticated Seller's Store
// ----------------------------------------------------------------------

// ----------------------------------------------------------------------
// READ: Order Stats for Dashboard
// ----------------------------------------------------------------------
export async function getOrderStatsAction() {
  try {
    const storeId = await getAuthStoreId();

    // Opportunistically release stock for this store's stale unpaid orders so
    // reservations never hold inventory indefinitely (the cron job covers all
    // stores; this is the belt-and-suspenders for the seller dashboard).
    await abandonStaleOrders({
      storeId,
      limit: 25,
      source: "action",
    }).catch((error) => {
      console.error("opportunistic abandonment failed", error);
    });

    const [totalOrders, volume, customerCount, fulfilled, statusCounts] =
      await Promise.all([
        prisma.order.count({ where: { storeId } }),
        prisma.order.aggregate({
          where: { storeId },
          _sum: { total: true },
        }),
        prisma.customer.count({ where: { storeId } }),
        prisma.order.count({ where: { storeId, status: "fulfilled" } }),
        prisma.order.groupBy({
          by: ["status"],
          where: { storeId },
          _count: { _all: true },
        }),
      ]);

    return {
      totalOrders,
      totalVolume: volume._sum.total ? Number(volume._sum.total) : 0,
      customers: customerCount,
      fulfilled,
      statusCounts: statusCounts.reduce<Record<string, number>>(
        (acc, s) => ({ ...acc, [s.status]: s._count._all }),
        {},
      ),
    };
  } catch (error) {
    console.error("getOrderStats", error);
    throw new Error(errorMessage(error, "Failed to load order statistics."));
  }
}

// ----------------------------------------------------------------------
// READ: Orders (Paginated, Searchable, Status Filterable)
// ----------------------------------------------------------------------
export async function getOrdersAction(params: {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: string;
}) {
  try {
    const storeId = await getAuthStoreId();
    const page = Math.max(1, params.page || 1);
    const pageSize = Math.min(50, Math.max(1, params.pageSize || 10));
    const search = (params.search || "").trim();
    const status = params.status || "";

    const where: Prisma.OrderWhereInput = { storeId };

    if (status && (ALLOWED_STATUSES as readonly string[]).includes(status)) {
      where.status = status;
    }

    if (search) {
      where.OR = [
        { reference: { contains: search, mode: "insensitive" } },
        { id: { contains: search, mode: "insensitive" } },
        {
          customer: {
            name: { contains: search, mode: "insensitive" },
          },
        },
      ];
    }

    const [orders, count] = await Promise.all([
      prisma.order.findMany({
        where,
        include: {
          customer: true,
          deliveryArea: true,
          _count: { select: { items: true } },
          invoice: { select: { id: true, number: true, status: true } },
        },
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { createdAt: "desc" },
      }),
      prisma.order.count({ where }),
    ]);

    const results = orders.map((o) => ({
      id: o.id,
      reference: o.reference,
      status: o.status,
      recipientType: o.recipientType,
      orderNotes: o.orderNotes,
      subtotal: o.subtotal.toString(),
      discount: o.discount.toString(),
      deliveryFee: o.deliveryFee.toString(),
      total: o.total.toString(),
      paymentStatus: o.paymentStatus,
      createdAt: o.createdAt.toISOString(),
      updatedAt: o.updatedAt.toISOString(),
      customer: o.customer
        ? {
            id: o.customer.id,
            name: o.customer.name,
            phone: o.customer.phone,
            email: o.customer.email,
            address: o.customer.address,
          }
        : null,
      deliveryArea: o.deliveryArea
        ? {
            id: o.deliveryArea.id,
            location: o.deliveryArea.location,
            deliveryFee: o.deliveryArea.deliveryFee.toString(),
          }
        : null,
      itemsCount: o._count.items,
      invoice: o.invoice
        ? {
            id: o.invoice.id,
            number: o.invoice.number,
            status: o.invoice.status,
          }
        : null,
    }));

    return { results, count };
  } catch (error) {
    console.error("getOrders", error);
    throw new Error(errorMessage(error, "Failed to load orders."));
  }
}

// ----------------------------------------------------------------------
// READ: Single Order Detail
// ----------------------------------------------------------------------
export async function getOrderByIdAction(orderId: string) {
  try {
    if (!orderId) throw new Error("Order id is required.");
    const storeId = await getAuthStoreId();

    const order = await prisma.order.findFirst({
      where: { id: orderId, storeId },
      include: {
        store: {
          select: {
            slug: true,
            store_name: true,
            paystackSubaccount: {
              select: {
                subaccountCode: true,
                isActive: true,
              },
            },
          },
        },
        customer: true,
        deliveryArea: true,
        coupon: true,
        items: {
          include: {
            product: {
              include: {
                images: true,
                sourceProduct: {
                  select: {
                    id: true,
                    name: true,
                    price: true,
                    wholesalePrice: true,
                  },
                },
                sourceStore: {
                  select: {
                    id: true,
                    store_name: true,
                    slug: true,
                    phone: true,
                    socialLinks: true,
                  },
                },
              },
            },
          },
        },
        invoice: { select: { id: true, number: true, status: true } },
      },
    });

    if (!order) throw new Error("Order not found.");

    const canSendPaymentLink =
      order.paymentMethod !== "cash_on_delivery" &&
      order.paymentStatus !== "paid" &&
      order.paymentStatus !== "refunded" &&
      order.status !== "cancelled" &&
      order.status !== "abandoned" &&
      Boolean(
        order.store.paystackSubaccount?.isActive &&
          order.store.paystackSubaccount.subaccountCode,
      );

    const paymentLink = canSendPaymentLink
      ? buildOrderPaymentUrl(
          order.store.slug,
          order.id,
          signScopedToken("order-pay", order.id),
        )
      : null;

    const wholesaleGroupMap = new Map<
      string,
      {
        sourceStoreId: string;
        wholesalerStoreName: string;
        wholesalerStoreSlug: string;
        wholesalerPhone: string;
        items: Array<{
          orderItemId: string;
          productName: string;
          sourceProductTitle: string;
          variant: string | null;
          quantity: number;
          wholesaleUnitCost: number;
          retailUnitPrice: number;
          wholesaleLineTotal: number;
          retailLineTotal: number;
        }>;
        wholesaleSubtotal: number;
        retailSubtotal: number;
        estimatedProfit: number;
      }
    >();

    for (const item of order.items) {
      if (
        item.product.sourceProductId == null ||
        item.product.sourceStoreId == null ||
        !item.product.sourceStore
      ) {
        continue;
      }

      const sourceStore = item.product.sourceStore;
      const socialLinks =
        sourceStore.socialLinks &&
        typeof sourceStore.socialLinks === "object" &&
        !Array.isArray(sourceStore.socialLinks)
          ? (sourceStore.socialLinks as Record<string, unknown>)
          : null;
      const whatsappSocial =
        typeof socialLinks?.whatsapp === "string"
          ? socialLinks.whatsapp.trim()
          : "";
      const wholesalerPhone = whatsappSocial || sourceStore.phone || "";

      const wholesaleUnitCost = item.product.sourceProduct
        ? resolveWholesaleBasePrice(
            item.product.sourceProduct.price,
            item.product.sourceProduct.wholesalePrice,
          )
        : resolveWholesaleBasePrice(
            item.product.price,
            item.product.wholesalePrice,
          );
      const retailUnitPrice = item.discountPrice
        ? Number(item.discountPrice)
        : Number(item.price);
      const wholesaleLineTotal = wholesaleUnitCost * item.quantity;
      const retailLineTotal = retailUnitPrice * item.quantity;

      const existing = wholesaleGroupMap.get(sourceStore.id);
      const entry = {
        orderItemId: item.id,
        productName: item.product.name,
        sourceProductTitle:
          item.product.sourceProduct?.name ?? item.product.name,
        variant: item.option,
        quantity: item.quantity,
        wholesaleUnitCost,
        retailUnitPrice,
        wholesaleLineTotal,
        retailLineTotal,
      };

      if (existing) {
        existing.items.push(entry);
        existing.wholesaleSubtotal += wholesaleLineTotal;
        existing.retailSubtotal += retailLineTotal;
        existing.estimatedProfit =
          existing.retailSubtotal - existing.wholesaleSubtotal;
      } else {
        wholesaleGroupMap.set(sourceStore.id, {
          sourceStoreId: sourceStore.id,
          wholesalerStoreName: sourceStore.store_name,
          wholesalerStoreSlug: sourceStore.slug,
          wholesalerPhone,
          items: [entry],
          wholesaleSubtotal: wholesaleLineTotal,
          retailSubtotal: retailLineTotal,
          estimatedProfit: retailLineTotal - wholesaleLineTotal,
        });
      }
    }

    return {
      id: order.id,
      reference: order.reference,
      status: order.status,
      recipientType: order.recipientType,
      orderNotes: order.orderNotes,
      subtotal: order.subtotal.toString(),
      discount: order.discount.toString(),
      deliveryFee: order.deliveryFee.toString(),
      total: order.total.toString(),
      currency: order.currency,
      paymentStatus: order.paymentStatus,
      paymentProvider: order.paymentProvider,
      paymentMethod: order.paymentMethod,
      bachsCheckoutSessionId: order.bachsCheckoutSessionId,
      bachsPaymentId: order.bachsPaymentId,
      paidAt: order.paidAt ? order.paidAt.toISOString() : null,
      paymentLink,
      storeName: order.store.store_name,
      createdAt: order.createdAt.toISOString(),
      updatedAt: order.updatedAt.toISOString(),
      itemsCount: order.items.length,
      customer: order.customer
        ? {
            id: order.customer.id,
            name: order.customer.name,
            phone: order.customer.phone,
            email: order.customer.email,
            address: order.customer.address,
          }
        : null,
      deliveryArea: order.deliveryArea
        ? {
            id: order.deliveryArea.id,
            location: order.deliveryArea.location,
            deliveryFee: order.deliveryArea.deliveryFee.toString(),
          }
        : null,
      coupon: order.coupon
        ? { id: order.coupon.id, code: order.coupon.code }
        : null,
      invoice: order.invoice
        ? {
            id: order.invoice.id,
            number: order.invoice.number,
            status: order.invoice.status,
          }
        : null,
      items: order.items.map((item) => ({
        id: item.id,
        option: item.option,
        quantity: item.quantity,
        price: item.price.toString(),
        discountPrice: item.discountPrice?.toString() || null,
        product: {
          id: item.product.id,
          name: item.product.name,
          price: item.product.price.toString(),
          discountPrice: item.product.discountPrice?.toString() || null,
          images: item.product.images.map((img) => img.url),
        },
      })),
      wholesaleGroups: Array.from(wholesaleGroupMap.values()),
    };
  } catch (error) {
    console.error("getOrderById", error);
    throw new Error(errorMessage(error, "Failed to load order."));
  }
}

// ----------------------------------------------------------------------
// UPDATE: Order Status (state-machine enforced)
// ----------------------------------------------------------------------
export async function updateOrderStatusAction(
  orderId: string,
  status: string,
) {
  try {
    if (!ALLOWED_STATUSES.includes(status as (typeof ALLOWED_STATUSES)[number])) {
      throw new Error("Invalid order status.");
    }

    const storeId = await getAuthStoreId();
    const existing = await prisma.order.findFirst({
      where: { id: orderId, storeId },
      select: { id: true },
    });

    if (!existing) throw new Error("Order not found.");

    // Enforces legal transitions, releases reserved stock + coupon use on
    // cancel/abandon, and keeps the invoice lifecycle in sync.
    const order = await transitionOrderStatus(
      orderId,
      status as (typeof ALLOWED_STATUSES)[number],
      { storeId, source: "action" },
    );

    revalidatePath("/dashboard/order");
    revalidatePath(`/dashboard/order/${orderId}`);
    return order;
  } catch (error) {
    console.error("updateOrderStatus", error);
    throw new Error(errorMessage(error, "Failed to update order status."));
  }
}

// ----------------------------------------------------------------------
// REFUND: Mark a paid order as refunded
// ----------------------------------------------------------------------
export async function refundOrderAction(orderId: string) {
  try {
    const storeId = await getAuthStoreId();
    const existing = await prisma.order.findFirst({
      where: { id: orderId, storeId },
      select: { id: true },
    });

    if (!existing) throw new Error("Order not found.");

    await markOrderRefunded(orderId, { storeId, source: "action" });

    revalidatePath("/dashboard/order");
    revalidatePath(`/dashboard/order/${orderId}`);
    return { success: true };
  } catch (error) {
    console.error("refundOrder", error);
    throw new Error(errorMessage(error, "Failed to refund order."));
  }
}

// ----------------------------------------------------------------------
// READ: Customers
// ----------------------------------------------------------------------
export async function getCustomersAction(
  search: string = "",
  options?: { page?: number; pageSize?: number },
) {
  try {
    const storeId = await getAuthStoreId();
    const query = (search || "").trim();
    const page = Math.max(
      1,
      Math.floor(Number.isFinite(options?.page) ? (options?.page as number) : 1),
    );
    const pageSize = Math.min(
      200,
      Math.max(
        1,
        Math.floor(
          Number.isFinite(options?.pageSize) ? (options?.pageSize as number) : 200,
        ),
      ),
    );

    const where: Prisma.CustomerWhereInput = { storeId };
    if (query) {
      where.OR = [
        { name: { contains: query, mode: "insensitive" } },
        { phone: { contains: query, mode: "insensitive" } },
        { email: { contains: query, mode: "insensitive" } },
      ];
    }

    const customers = await prisma.customer.findMany({
      where,
      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
        address: true,
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });

    if (customers.length === 0) return [];

    const customerIds = customers.map((c) => c.id);
    const aggregates = await prisma.order.groupBy({
      by: ["customerId"],
      where: {
        storeId,
        customerId: { in: customerIds },
        status: { not: "abandoned" },
      },
      _count: { id: true },
      _sum: { total: true },
    });

    const statsByCustomer = new Map(
      aggregates.map((agg) => [
        agg.customerId,
        {
          purchases: agg._count.id,
          volume: agg._sum.total ? Number(agg._sum.total) : 0,
        },
      ]),
    );

    return customers.map((c) => {
      const stats = statsByCustomer.get(c.id);
      return {
        id: c.id,
        name: c.name,
        phone: c.phone,
        email: c.email,
        address: c.address,
        purchases: stats?.purchases ?? 0,
        volume: stats?.volume ?? 0,
      };
    });
  } catch (error) {
    console.error("getCustomers", error);
    throw new Error(errorMessage(error, "Failed to load customers."));
  }
}

// ----------------------------------------------------------------------
// CREATE: Customer
// ----------------------------------------------------------------------
export async function createCustomerAction(data: {
  name: string;
  phone: string;
  email?: string;
  address?: string;
}) {
  try {
    const storeId = await getAuthStoreId();
    if (!data.name || !data.phone) {
      throw new Error("Name and phone are required.");
    }

    const customer = await findOrCreateCustomer({
      storeId,
      name: data.name,
      phone: data.phone,
      email: data.email,
      address: data.address,
    });

    revalidatePath("/dashboard/order/customers");
    return customer;
  } catch (error) {
    console.error("createCustomer", error);
    throw new Error(errorMessage(error, "Failed to create customer."));
  }
}

// ----------------------------------------------------------------------
// UPDATE: Customer
// ----------------------------------------------------------------------
export async function updateCustomerAction(
  id: string,
  data: { name: string; phone: string; email?: string; address?: string },
) {
  try {
    const storeId = await getAuthStoreId();
    if (!data.name || !data.phone) {
      throw new Error("Name and phone are required.");
    }

    const updated = await prisma.customer.updateMany({
      where: { id, storeId },
      data: {
        name: data.name,
        phone: data.phone,
        email: data.email || null,
        address: data.address || "",
      },
    });

    if (updated.count === 0) throw new Error("Customer not found.");

    const customer = await prisma.customer.findFirst({
      where: { id, storeId },
    });
    if (!customer) throw new Error("Customer not found.");

    revalidatePath("/dashboard/order/customers");
    return customer;
  } catch (error) {
    console.error("updateCustomer", error);
    throw new Error(errorMessage(error, "Failed to update customer."));
  }
}

// ----------------------------------------------------------------------
// DELETE: Customer
// ----------------------------------------------------------------------
export async function deleteCustomerAction(id: string) {
  try {
    const storeId = await getAuthStoreId();

    const outcome = await prisma.$transaction(async (tx) => {
      const existing = await tx.customer.findFirst({
        where: { id, storeId },
        include: {
          _count: {
            select: { orders: true, invoices: true },
          },
        },
      });

      if (!existing) return { kind: "not_found" as const };
      if (existing._count.orders > 0 || existing._count.invoices > 0) {
        return { kind: "has_history" as const };
      }

      const deleted = await tx.customer.deleteMany({
        where: { id, storeId },
      });

      return deleted.count > 0
        ? { kind: "deleted" as const }
        : { kind: "not_found" as const };
    });

    if (outcome.kind === "not_found") {
      throw new Error("Customer not found.");
    }
    if (outcome.kind === "has_history") {
      throw new Error(
        "This customer has existing orders or invoices and cannot be deleted.",
      );
    }

    revalidatePath("/dashboard/order/customers");
    return { success: true };
  } catch (error) {
    console.error("deleteCustomer", error);
    throw new Error(errorMessage(error, "Failed to delete customer."));
  }
}