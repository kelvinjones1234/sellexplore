"use server";

// src/actions/admin-payments.actions.ts
// Strict RBAC-guarded admin Server Actions for Hybrid Payments Ops:
//   - Platform payments overview (Starter cap, Bachs subscriptions, Paystack
//     subaccounts, 16-hour priority disputes, failed webhooks)
//   - Syncing vendor subaccount verification status
//   - Issuing Paystack order refunds (SUPER_ADMIN only)
//   - Retrying failed webhook deliveries (SUPER_ADMIN only)

import { requireAdmin } from "@/src/lib/admin/auth";
import { isAuthError } from "@/src/lib/auth/session";
import { errorMessage } from "@/src/lib/error-message";
import {
  AdminPaymentsError,
  executeAdminRefundPaystackOrder,
  executeAdminRetryFailedWebhook,
  executeAdminSyncSubaccountStatus,
  executeGetAdminHybridPaymentsOverview,
  type AdminHybridPaymentsOverviewDTO,
  type AdminRetryWebhookResult,
} from "@/src/lib/payments/admin-payments.service";
import {
  PaystackOrderError,
  type InitiatePaystackOrderRefundResult,
} from "@/src/lib/payments/paystack/orders.service";
import {
  PaystackSubaccountServiceError,
  type VendorPaystackSubaccountDTO,
} from "@/src/lib/payments/paystack/subaccounts.service";

export type AdminPaymentsActionError = {
  success: false;
  error: string;
  code: string;
  status: number;
};

export type GetAdminHybridPaymentsOverviewResult =
  | { success: true; overview: AdminHybridPaymentsOverviewDTO }
  | AdminPaymentsActionError;

export type AdminSyncSubaccountStatusResult =
  | { success: true; subaccount: VendorPaystackSubaccountDTO }
  | AdminPaymentsActionError;

export type AdminRefundPaystackOrderResult =
  | { success: true; refund: InitiatePaystackOrderRefundResult }
  | AdminPaymentsActionError;

export type AdminRetryFailedWebhookResult =
  | { success: true; result: AdminRetryWebhookResult }
  | AdminPaymentsActionError;

function mapAdminPaymentsError(
  error: unknown,
  fallback: string,
): AdminPaymentsActionError {
  if (isAuthError(error)) {
    return {
      success: false,
      error: error.message,
      code: error.code,
      status: error.status,
    };
  }
  if (error instanceof AdminPaymentsError) {
    return {
      success: false,
      error: error.message,
      code: error.code,
      status: error.status,
    };
  }
  if (error instanceof PaystackOrderError) {
    return {
      success: false,
      error: error.message,
      code: error.code,
      status: 400,
    };
  }
  if (error instanceof PaystackSubaccountServiceError) {
    return {
      success: false,
      error: error.message,
      code: error.code,
      status: 400,
    };
  }
  return {
    success: false,
    error: errorMessage(error, fallback),
    code: "INTERNAL_ERROR",
    status: 500,
  };
}

export async function getAdminHybridPaymentsOverview(): Promise<GetAdminHybridPaymentsOverviewResult> {
  try {
    const overview = await executeGetAdminHybridPaymentsOverview({
      requireAdmin: (roles) => requireAdmin(roles),
    });
    return { success: true, overview };
  } catch (error) {
    return mapAdminPaymentsError(
      error,
      "Could not load hybrid payments overview.",
    );
  }
}

export async function adminSyncSubaccountStatusAction(
  storeId: string,
): Promise<AdminSyncSubaccountStatusResult> {
  try {
    const subaccount = await executeAdminSyncSubaccountStatus(storeId, {
      requireAdmin: (roles) => requireAdmin(roles),
    });
    return { success: true, subaccount };
  } catch (error) {
    return mapAdminPaymentsError(
      error,
      "Could not sync Paystack subaccount verification status.",
    );
  }
}

export async function adminRefundPaystackOrderAction(
  orderId: string,
  reason: string,
): Promise<AdminRefundPaystackOrderResult> {
  try {
    const refund = await executeAdminRefundPaystackOrder(orderId, reason, {
      requireAdmin: (roles) => requireAdmin(roles),
    });
    return { success: true, refund };
  } catch (error) {
    return mapAdminPaymentsError(
      error,
      "Could not process Paystack order refund.",
    );
  }
}

export async function adminRetryFailedWebhookAction(
  eventId: string,
): Promise<AdminRetryFailedWebhookResult> {
  try {
    const result = await executeAdminRetryFailedWebhook(eventId, {
      requireAdmin: (roles) => requireAdmin(roles),
    });
    return { success: true, result };
  } catch (error) {
    return mapAdminPaymentsError(
      error,
      "Could not retry failed webhook event.",
    );
  }
}
