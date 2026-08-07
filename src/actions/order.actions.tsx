"use server";

import { getServerSession } from "next-auth";
import { authOptions } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";
import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";

const ALLOWED_STATUSES = [
  "pending",
  "processing",
  "fulfilled",
  "cancelled",
  "abandoned",
];

// ----------------------------------------------------------------------
// HELPER: Authenticated Seller's Store
// ----------------------------------------------------------------------
async function getAuthStoreId() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    throw new Error("Unauthorized: Please log in.");
  }

  const userStore = await prisma.store.findFirst({
    where: { ownerId: session.user.id },
    select: { id: true },
  });

  if (!userStore) {
    throw new Error("No store found for this user.");
  }

  return userStore.id;
}

function errorMessage(error: unknown, fallback: string) {
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

// ----------------------------------------------------------------------
// READ: Order Stats for Dashboard
// ----------------------------------------------------------------------
export async function getOrderStatsAction() {
  try {
    const storeId = await getAuthStoreId();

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

    if (status && ALLOWED_STATUSES.includes(status)) {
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
          items: { select: { id: true } },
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
      itemsCount: o.items.length,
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
        customer: true,
        deliveryArea: true,
        coupon: true,
        items: {
          include: {
            product: { include: { images: true } },
          },
        },
      },
    });

    if (!order) throw new Error("Order not found.");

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
      paymentStatus: order.paymentStatus,
      paymentProvider: order.paymentProvider,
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
    };
  } catch (error) {
    console.error("getOrderById", error);
    throw new Error(errorMessage(error, "Failed to load order."));
  }
}

// ----------------------------------------------------------------------
// UPDATE: Order Status
// ----------------------------------------------------------------------
export async function updateOrderStatusAction(
  orderId: string,
  status: string,
) {
  try {
    if (!ALLOWED_STATUSES.includes(status)) {
      throw new Error("Invalid order status.");
    }

    const storeId = await getAuthStoreId();
    const existing = await prisma.order.findFirst({
      where: { id: orderId, storeId },
      select: { id: true },
    });

    if (!existing) throw new Error("Order not found.");

    const order = await prisma.order.update({
      where: { id: orderId },
      data: { status },
      select: { id: true, status: true },
    });

    revalidatePath("/dashboard/order");
    revalidatePath(`/dashboard/order/${orderId}`);
    return order;
  } catch (error) {
    console.error("updateOrderStatus", error);
    throw new Error(errorMessage(error, "Failed to update order status."));
  }
}

// ----------------------------------------------------------------------
// READ: Customers
// ----------------------------------------------------------------------
export async function getCustomersAction(search: string = "") {
  try {
    const storeId = await getAuthStoreId();
    const query = (search || "").trim();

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
      include: {
        orders: {
          select: { id: true, total: true },
          where: { status: { not: "abandoned" } },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return customers.map((c) => ({
      id: c.id,
      name: c.name,
      phone: c.phone,
      email: c.email,
      address: c.address,
      purchases: c.orders.length,
      volume: c.orders.reduce((sum, o) => sum + Number(o.total), 0),
    }));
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

    const existing = await prisma.customer.findFirst({
      where: { storeId, phone: data.phone },
      select: { id: true },
    });

    let customer;
    if (existing) {
      customer = await prisma.customer.update({
        where: { id: existing.id },
        data: {
          name: data.name,
          email: data.email || null,
          address: data.address || "",
        },
      });
    } else {
      customer = await prisma.customer.create({
        data: {
          storeId,
          name: data.name,
          phone: data.phone,
          email: data.email || null,
          address: data.address || "",
        },
      });
    }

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
    const existing = await prisma.customer.findFirst({
      where: { id, storeId },
      select: { id: true },
    });

    if (!existing) throw new Error("Customer not found.");
    if (!data.name || !data.phone) {
      throw new Error("Name and phone are required.");
    }

    const customer = await prisma.customer.update({
      where: { id },
      data: {
        name: data.name,
        phone: data.phone,
        email: data.email || null,
        address: data.address || "",
      },
    });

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
    const existing = await prisma.customer.findFirst({
      where: { id, storeId },
      select: { id: true },
    });

    if (!existing) throw new Error("Customer not found.");

    await prisma.customer.delete({ where: { id } });

    revalidatePath("/dashboard/order/customers");
    return { success: true };
  } catch (error) {
    console.error("deleteCustomer", error);
    throw new Error(errorMessage(error, "Failed to delete customer."));
  }
}