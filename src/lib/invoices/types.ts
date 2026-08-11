// src/lib/invoices/types.ts
//
// Serialized invoice DTO shared by server actions, the buyer/seller pages, the
// PDF renderer and the email template. Amounts are delivered as numbers ready
// for display; all storage-level Decimal precision is normalized by the
// serializer (toFixed(2) style, two minor units) so no float drift leaks into
// what users see.

import type {
  InvoicePaymentStatus,
  InvoiceStatus,
} from "./status";

export interface InvoiceLineItem {
  id: string;
  productId: string;
  name: string;
  option: string | null;
  quantity: number;
  /** Effective unit price actually charged (discountPrice ?? price). */
  unitPrice: number;
  /** Original list price at order time (for strikethrough display). */
  listPrice: number;
  /** Per-line amount saved by a product-level discount. */
  lineDiscount: number;
  lineTotal: number;
}

export interface InvoiceData {
  id: string;
  number: string;
  status: InvoiceStatus;
  paymentStatus: InvoicePaymentStatus;
  currency: string;

  subtotal: number;
  discount: number;
  tax: number;
  shippingFee: number;
  total: number;
  amountPaid: number;
  amountDue: number;

  notes: string | null;
  issueDate: string;
  dueDate: string | null;
  emailSentAt: string | null;

  order: {
    id: string;
    reference: string | null;
    status: string;
    createdAt: string;
  };

  store: {
    name: string;
    slug: string;
    logo: string | null;
    address: string | null;
    location: string | null;
    phone: string | null;
    email: string | null;
    website: string | null;
  };

  customer: {
    name: string;
    phone: string;
    email: string | null;
    address: string;
  };

  delivery: {
    location: string | null;
    fee: number;
  } | null;

  payment: {
    provider: string | null;
    reference: string | null;
    paidAt: string | null;
  };

  items: InvoiceLineItem[];
}

/** Compact row used by the seller invoice list. */
export interface InvoiceListItem {
  id: string;
  number: string;
  status: InvoiceStatus;
  paymentStatus: InvoicePaymentStatus;
  currency: string;
  total: number;
  amountDue: number;
  issueDate: string;
  order: {
    id: string;
    reference: string | null;
    status: string;
  };
  customer: {
    name: string;
    phone: string;
    email: string | null;
  };
}
