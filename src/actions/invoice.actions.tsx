// src/actions/invoice.actions.tsx
//
// Server actions for the seller invoice dashboard. Every action resolves the
// authenticated seller's store and scopes all queries by store ownership — an
// invoice belonging to another tenant is indistinguishable from one that does
// not exist.

"use server";

import { getAuthStoreId } from "@/src/lib/auth";
import { errorMessage } from "@/src/lib/error-message";
import {
  listInvoicesForStore,
  loadInvoiceForSeller,
  deliverInvoiceEmail,
} from "@/src/lib/invoices/invoice.service";
import { revalidatePath } from "next/cache";
import type { InvoiceListFilter } from "@/src/lib/invoices/invoice.service";

export interface InvoiceListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  filter?: InvoiceListFilter;
}

export async function getInvoicesAction(params: InvoiceListParams = {}) {
  try {
    const storeId = await getAuthStoreId();
    const { results, count } = await listInvoicesForStore(storeId, params);
    return { success: true as const, results, count };
  } catch (error) {
    return {
      success: false as const,
      message: errorMessage(error, "Failed to load invoices."),
    };
  }
}

export async function getInvoiceDetailAction(invoiceId: string) {
  try {
    const storeId = await getAuthStoreId();
    const invoice = await loadInvoiceForSeller(invoiceId, storeId);
    if (!invoice) {
      return { success: false as const, message: "Invoice not found." };
    }
    return { success: true as const, invoice };
  } catch (error) {
    return {
      success: false as const,
      message: errorMessage(error, "Failed to load invoice."),
    };
  }
}

export async function resendInvoiceEmailAction(invoiceId: string) {
  try {
    const storeId = await getAuthStoreId();
    const invoice = await loadInvoiceForSeller(invoiceId, storeId);
    if (!invoice) {
      return { success: false as const, message: "Invoice not found." };
    }

    const result = await deliverInvoiceEmail(invoiceId);
    revalidatePath(`/dashboard/order/invoices/${invoiceId}`);
    return {
      success: true as const,
      delivered: result.delivered,
      message: result.delivered
        ? "Invoice email sent."
        : result.error || "Invoice email could not be delivered.",
    };
  } catch (error) {
    return {
      success: false as const,
      message: errorMessage(error, "Failed to send invoice email."),
    };
  }
}
