// src/lib/invoices/invoice.service.ts
//
// Invoice business logic. Every mutation path is idempotent: an order maps to
// exactly one canonical invoice (unique orderId), the number is allocated
// atomically in the same transaction as the insert, and payment-status sync
// runs on webhook/payment retries without ever creating duplicates.
//
// Tenant isolation is enforced here: seller/buyer loaders scope every query by
// store ownership so an invoice can never leak across stores.

import { prisma } from "@/src/lib/prisma";
import type { Prisma, Invoice } from "@prisma/client";
import { nextInvoiceNumber } from "./invoice-number";
import { resolveInvoiceStatusFromOrder } from "./status";
import {
  serializeInvoice,
  serializeInvoiceListItem,
  type InvoiceWithRelations,
} from "./serialize";
import type { InvoiceData, InvoiceListItem } from "./invoice.types";
import { sendInvoiceEmail } from "./email";

const INVOICE_WITH_RELATIONS = {
  include: {
    store: {
      select: {
        store_name: true,
        slug: true,
        logo: true,
        address: true,
        location: true,
        phone: true,
        contactEmail: true,
      },
    },
    customer: {
      select: {
        name: true,
        phone: true,
        email: true,
        address: true,
      },
    },
    order: {
      select: {
        id: true,
        reference: true,
        status: true,
        paymentStatus: true,
        paymentProvider: true,
        paidAt: true,
        createdAt: true,
        items: {
          select: {
            id: true,
            productId: true,
            price: true,
            discountPrice: true,
            quantity: true,
            option: true,
            product: { select: { id: true, name: true } },
          },
        },
        deliveryArea: {
          select: {
            location: true,
            deliveryFee: true,
          },
        },
        payment: {
          select: {
            paymentStatus: true,
            amount: true,
            paidAt: true,
          },
        },
      },
    },
  },
} as const satisfies Prisma.InvoiceFindManyArgs;

export interface CreateInvoiceInput {
  orderId: string;
  storeId: string;
  customerId: string;
  subtotal: string | number;
  discount: string | number;
  deliveryFee: string | number;
  total: string | number;
  currency?: string;
  notes?: string | null;
}

// ----------------------------------------------------------------------
// CREATE (must run inside the order's own transaction)
// ----------------------------------------------------------------------

export async function createInvoiceForOrder(
  tx: Prisma.TransactionClient,
  input: CreateInvoiceInput,
): Promise<Invoice> {
  const number = await nextInvoiceNumber(tx);
  return tx.invoice.create({
    data: {
      number,
      orderId: input.orderId,
      storeId: input.storeId,
      customerId: input.customerId,
      currency: input.currency || "NGN",
      status: "issued",
      subtotal: Number(input.subtotal).toFixed(2),
      discount: Number(input.discount).toFixed(2),
      tax: "0.00",
      shippingFee: Number(input.deliveryFee).toFixed(2),
      total: Number(input.total).toFixed(2),
      notes: input.notes ?? null,
    },
  });
}

/**
 * Ensures an invoice exists for the given order, creating one on first call.
 * Idempotent under concurrency: a duplicate insert (P2002) is swallowed and
 * the winning row returned. Used by payment-sync paths so a webhook that races
 * the order creation never produces a second invoice.
 */
export async function ensureInvoiceForOrder(
  orderId: string,
): Promise<Invoice> {
  const existing = await prisma.invoice.findUnique({ where: { orderId } });
  if (existing) return existing;

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      storeId: true,
      customerId: true,
      subtotal: true,
      discount: true,
      deliveryFee: true,
      total: true,
      status: true,
      orderNotes: true,
    },
  });
  if (!order) throw new Error("Order not found.");

  try {
    return await prisma.$transaction(async (tx) => {
      const invoice = await createInvoiceForOrder(tx, {
        orderId: order.id,
        storeId: order.storeId,
        customerId: order.customerId,
        subtotal: order.subtotal.toString(),
        discount: order.discount.toString(),
        deliveryFee: order.deliveryFee.toString(),
        total: order.total.toString(),
        notes: order.orderNotes,
      });
      const status = resolveInvoiceStatusFromOrder(order.status);
      if (status !== "issued") {
        await tx.invoice.update({ where: { id: invoice.id }, data: { status } });
      }
      return invoice;
    });
  } catch (error) {
    const known = error as Prisma.PrismaClientKnownRequestError;
    if (known?.code === "P2002") {
      const winner = await prisma.invoice.findUnique({ where: { orderId } });
      if (winner) return winner;
    }
    throw error;
  }
}

// ----------------------------------------------------------------------
// SYNC (payment / order-status transitions)
// ----------------------------------------------------------------------

/**
 * Called after an order's payment/status changes. Ensures the invoice exists,
 * keeps the lifecycle status in sync, and delivers the invoice email exactly
 * once — only when the order is confirmed paid and no email has been sent yet.
 */
export async function syncInvoiceAfterPayment(orderId: string): Promise<Invoice> {
  const invoice = await ensureInvoiceForOrder(orderId);

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { status: true, paymentStatus: true },
  });
  if (!order) throw new Error("Order not found.");

  const desired = resolveInvoiceStatusFromOrder(order.status);
  if (invoice.status !== desired) {
    await prisma.invoice.update({
      where: { id: invoice.id },
      data: { status: desired },
    });
  }

  if (order.paymentStatus === "paid") {
    // Atomic claim prevents concurrent webhook/verify paths from dispatching
    // duplicate invoice emails for the same invoice.
    const claimed = await prisma.invoice.updateMany({
      where: { id: invoice.id, emailSentAt: null },
      data: { emailSentAt: new Date(), emailError: null },
    });

    if (claimed.count === 1) {
      try {
        const result = await deliverInvoiceEmail(invoice.id, { claimed: true });
        if (!result.delivered) {
          await prisma.invoice.update({
            where: { id: invoice.id },
            data: {
              emailSentAt: null,
              emailError: (result.error ?? "Email delivery failed").slice(0, 500),
            },
          });
        }
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Email delivery failed";
        await prisma.invoice
          .update({
            where: { id: invoice.id },
            data: {
              emailSentAt: null,
              emailError: message.slice(0, 500),
            },
          })
          .catch(() => {});
        console.error("invoice email delivery failed", {
          invoiceId: invoice.id,
          error: message,
        });
      }
    }
  }

  return invoice;
}

/** Keeps the invoice lifecycle status in line with an order status change. */
export async function syncInvoiceForOrderStatus(orderId: string): Promise<void> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { status: true },
  });
  if (!order) return;

  const status = resolveInvoiceStatusFromOrder(order.status);
  await prisma.invoice.updateMany({
    where: { orderId },
    data: { status },
  });
}

// ----------------------------------------------------------------------
// READ
// ----------------------------------------------------------------------

async function loadInvoiceDataByWhere(
  where: Prisma.InvoiceWhereInput,
): Promise<InvoiceData | null> {
  const invoice = (await prisma.invoice.findFirst({
    where,
    ...INVOICE_WITH_RELATIONS,
  })) as InvoiceWithRelations | null;

  return invoice ? serializeInvoice(invoice) : null;
}

/**
 * Loads a full invoice for a seller's dashboard. Scoped by storeId — a store
 * that does not own the invoice gets null (never an "exists elsewhere" signal).
 */
export async function loadInvoiceForSeller(
  invoiceId: string,
  storeId: string,
): Promise<InvoiceData | null> {
  return loadInvoiceDataByWhere({ id: invoiceId, storeId });
}

/**
 * Loads a full invoice for the buyer-facing storefront. Scoped by store slug.
 */
export async function loadInvoiceForBuyer(
  invoiceId: string,
  storeSlug: string,
): Promise<InvoiceData | null> {
  return loadInvoiceDataByWhere({ id: invoiceId, store: { slug: storeSlug } });
}

/** Internal full load used by email/PDF after authorization has passed. */
export async function loadInvoiceData(invoiceId: string): Promise<InvoiceData> {
  const data = await loadInvoiceDataByWhere({ id: invoiceId });
  if (!data) throw new Error("Invoice not found.");
  return data;
}

// ----------------------------------------------------------------------
// LIST (seller, paginated + search + filter)
// ----------------------------------------------------------------------

export type InvoiceListFilter =
  | "all"
  | "paid"
  | "unpaid"
  | "cancelled"
  | "void";

export async function listInvoicesForStore(
  storeId: string,
  params: {
    page?: number;
    pageSize?: number;
    search?: string;
    filter?: InvoiceListFilter;
  },
): Promise<{ results: InvoiceListItem[]; count: number }> {
  const page = Math.max(1, params.page || 1);
  const pageSize = Math.min(50, Math.max(1, params.pageSize || 10));
  const search = (params.search || "").trim();
  const filter = params.filter || "all";

  const where: Prisma.InvoiceWhereInput = { storeId };

  if (filter === "paid") {
    where.order = { paymentStatus: "paid" };
  } else if (filter === "unpaid") {
    where.order = { paymentStatus: { not: "paid" } };
  } else if (filter === "cancelled") {
    where.status = "cancelled";
  } else if (filter === "void") {
    where.status = "void";
  }

  if (search) {
    where.OR = [
      { number: { contains: search, mode: "insensitive" } },
      { order: { reference: { contains: search, mode: "insensitive" } } },
      {
        customer: {
          name: { contains: search, mode: "insensitive" },
        },
      },
    ];
  }

  const [invoices, count] = await Promise.all([
    prisma.invoice.findMany({
      where,
      include: {
        customer: { select: { name: true, phone: true, email: true } },
        order: {
          select: { id: true, reference: true, status: true, paymentStatus: true },
        },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.invoice.count({ where }),
  ]);

  return {
    results: invoices.map((invoice) =>
      serializeInvoiceListItem(invoice),
    ),
    count,
  };
}

// ----------------------------------------------------------------------
// EMAIL DELIVERY
// ----------------------------------------------------------------------

/**
 * Sends the invoice email and records the outcome on the invoice row so
 * delivery is idempotent (never re-sent on webhook/payment retries) and email
 * failures never remove or damage the invoice itself.
 */
export async function deliverInvoiceEmail(
  invoiceId: string,
  options?: { claimed?: boolean },
): Promise<{ delivered: boolean; error?: string }> {
  const data = await loadInvoiceData(invoiceId);
  const result = await sendInvoiceEmail(data);

  if (options?.claimed) {
    if (result.delivered) {
      await prisma.invoice.update({
        where: { id: invoiceId },
        data: { emailError: null },
      });
    }
    return result;
  }

  await prisma.invoice.update({
    where: { id: invoiceId },
    data: {
      emailSentAt: result.delivered ? new Date() : undefined,
      emailError: result.delivered ? null : result.error ?? null,
    },
  });

  return result;
}
