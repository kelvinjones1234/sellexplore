// src/lib/invoices/serialize.ts
//
// Converts a Prisma Invoice query result (with the nested relations the UI/PDF
// need) into the plain, number-based InvoiceData DTO. All money is rounded to
// two minor units so display values never carry float drift.

import type { Prisma } from "@prisma/client";
import { getStoreUrl } from "@/src/lib/site";
import {
  resolveInvoicePaymentStatus,
  resolveInvoiceStatusFromOrder,
} from "./status";
import type { InvoiceData, InvoiceListItem } from "./invoice.types";

export type InvoiceWithRelations = Prisma.InvoiceGetPayload<{
  include: {
    store: {
      select: {
        store_name: true;
        slug: true;
        logo: true;
        address: true;
        location: true;
        phone: true;
        contactEmail: true;
      };
    };
    customer: {
      select: {
        name: true;
        phone: true;
        email: true;
        address: true;
      };
    };
    order: {
      select: {
        id: true;
        reference: true;
        status: true;
        paymentStatus: true;
        paymentProvider: true;
        paidAt: true;
        createdAt: true;
        items: {
          select: {
            id: true;
            productId: true;
            price: true;
            discountPrice: true;
            quantity: true;
            option: true;
            product: { select: { id: true; name: true } };
          };
        };
        deliveryArea: {
          select: {
            location: true;
            deliveryFee: true;
          };
        };
        payment: {
          select: {
            paymentStatus: true;
            amount: true;
            paidAt: true;
          };
        };
      };
    };
  };
}>;

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function toNumber(value: Prisma.Decimal | number): number {
  return typeof value === "number" ? value : Number(value.toString());
}

export function serializeInvoice(invoice: InvoiceWithRelations): InvoiceData {
  const order = invoice.order;
  const total = round2(toNumber(invoice.total));

  const charged =
    order.payment && order.payment.paymentStatus === "paid"
      ? round2(toNumber(order.payment.amount))
      : 0;
  const amountPaid =
    order.paymentStatus === "paid"
      ? total
      : Math.min(total, charged);
  const amountDue = Math.max(0, round2(total - amountPaid));

  const paidAtDate = order.payment?.paidAt ?? order.paidAt ?? null;

  const items = order.items.map((item) => {
    const listPrice = round2(toNumber(item.price));
    const unitPrice =
      item.discountPrice != null
        ? round2(toNumber(item.discountPrice))
        : listPrice;
    const lineTotal = round2(unitPrice * item.quantity);
    return {
      id: item.id,
      productId: item.productId,
      name: item.product.name,
      option: item.option,
      quantity: item.quantity,
      unitPrice,
      listPrice,
      lineDiscount: round2((listPrice - unitPrice) * item.quantity),
      lineTotal,
    };
  });

  return {
    id: invoice.id,
    number: invoice.number,
    status: resolveInvoiceStatusFromOrder(order.status),
    paymentStatus: resolveInvoicePaymentStatus(order),
    currency: invoice.currency,
    subtotal: round2(toNumber(invoice.subtotal)),
    discount: round2(toNumber(invoice.discount)),
    tax: round2(toNumber(invoice.tax)),
    shippingFee: round2(toNumber(invoice.shippingFee)),
    total,
    amountPaid,
    amountDue,
    notes: invoice.notes,
    issueDate: invoice.issueDate.toISOString(),
    dueDate: invoice.dueDate ? invoice.dueDate.toISOString() : null,
    emailSentAt: invoice.emailSentAt ? invoice.emailSentAt.toISOString() : null,
    order: {
      id: order.id,
      reference: order.reference,
      status: order.status,
      createdAt: order.createdAt.toISOString(),
    },
    store: {
      name: invoice.store.store_name,
      slug: invoice.store.slug,
      logo: invoice.store.logo,
      address: invoice.store.address,
      location: invoice.store.location,
      phone: invoice.store.phone,
      email: invoice.store.contactEmail,
      website: getStoreUrl(invoice.store.slug),
    },
    customer: {
      name: invoice.customer.name,
      phone: invoice.customer.phone,
      email: invoice.customer.email,
      address: invoice.customer.address,
    },
    delivery: order.deliveryArea
      ? {
          location: order.deliveryArea.location,
          fee: round2(toNumber(order.deliveryArea.deliveryFee)),
        }
      : null,
    payment: {
      provider: order.paymentProvider,
      reference: order.reference,
      paidAt: paidAtDate ? paidAtDate.toISOString() : null,
    },
    items,
  };
}

export type InvoiceListItemPayload = Prisma.InvoiceGetPayload<{
  include: {
    customer: { select: { name: true; phone: true; email: true } };
    order: { select: { id: true; reference: true; status: true; paymentStatus: true } };
  };
}>;

export function serializeInvoiceListItem(
  invoice: InvoiceListItemPayload,
): InvoiceListItem {
  const total = round2(toNumber(invoice.total));
  const amountPaid =
    invoice.order.paymentStatus === "paid" ? total : 0;
  return {
    id: invoice.id,
    number: invoice.number,
    status: resolveInvoiceStatusFromOrder(invoice.order.status),
    paymentStatus: resolveInvoicePaymentStatus(invoice.order),
    currency: invoice.currency,
    total,
    amountDue: round2(total - amountPaid),
    issueDate: invoice.issueDate.toISOString(),
    order: {
      id: invoice.order.id,
      reference: invoice.order.reference,
      status: invoice.order.status,
    },
    customer: {
      name: invoice.customer.name,
      phone: invoice.customer.phone,
      email: invoice.customer.email,
    },
  };
}
