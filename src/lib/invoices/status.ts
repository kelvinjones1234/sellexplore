// src/lib/invoices/status.ts
//
// Invoice lifecycle + payment terminology. The invoice's payment state is
// DERIVED from the linked order's paymentStatus (the platform's single source
// of truth) rather than stored independently, so a paid order can never show
// an "unpaid" invoice and vice-versa.

export const INVOICE_STATUSES = ["draft", "issued", "void", "cancelled"] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

export const INVOICE_PAYMENT_STATUSES = [
  "unpaid",
  "partially_paid",
  "paid",
  "refunded",
  "partially_refunded",
] as const;
export type InvoicePaymentStatus = (typeof INVOICE_PAYMENT_STATUSES)[number];

export const INVOICE_STATUS_LABELS: Record<InvoiceStatus, string> = {
  draft: "Draft",
  issued: "Issued",
  void: "Void",
  cancelled: "Cancelled",
};

export const INVOICE_PAYMENT_LABELS: Record<InvoicePaymentStatus, string> = {
  unpaid: "Unpaid",
  partially_paid: "Partially paid",
  paid: "Paid",
  refunded: "Refunded",
  partially_refunded: "Partially refunded",
};

/**
 * Maps the order's stored paymentStatus onto the invoice payment vocabulary.
 * Order paymentStatus values: "pending" | "paid" | "failed".
 * Refunded states are reserved for a future refund system — there is no refund
 * flow in Sellexplore today, so nothing ever fabricates those states.
 */
export function resolveInvoicePaymentStatus(order: {
  paymentStatus: string;
}): InvoicePaymentStatus {
  return order.paymentStatus === "paid" ? "paid" : "unpaid";
}

/**
 * Keeps the invoice lifecycle status in sync with the order lifecycle.
 * A cancelled order voids nothing — the money moved — so the invoice stays as
 * a historical record but is marked "cancelled"; abandoned (never-paid) orders
 * are marked "void".
 */
export function resolveInvoiceStatusFromOrder(orderStatus: string): InvoiceStatus {
  switch (orderStatus) {
    case "cancelled":
      return "cancelled";
    case "abandoned":
      return "void";
    default:
      return "issued";
  }
}
