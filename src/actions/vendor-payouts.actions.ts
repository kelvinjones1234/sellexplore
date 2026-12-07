"use server";

// src/actions/vendor-payouts.actions.ts
// Authenticated seller actions for Paystack Nigerian bank resolution and
// subaccount onboarding/sync.

import { requireAuthStore } from "@/src/lib/auth/session";
import { checkRateLimit } from "@/src/lib/auth/rate-limit";
import { errorMessage } from "@/src/lib/error-message";
import {
  getVendorPaystackSubaccount,
  listCachedNigerianBanks,
  PaystackSubaccountServiceError,
  resolveVendorBankAccount,
  syncSubaccountVerificationStatus,
  upsertVendorPaystackSubaccount,
  type PaystackBankOption,
  type VendorPaystackSubaccountDTO,
} from "@/src/lib/payments/paystack/subaccounts.service";
import {
  getVendorSettlementSummary,
  type VendorSettlementSummaryDTO,
} from "@/src/lib/payments/paystack/settlements.query";

export type ListNigerianBanksActionResult =
  | { success: true; banks: PaystackBankOption[] }
  | { success: false; error: string; code: string };

export type ResolveVendorBankAccountActionResult =
  | {
      success: true;
      bankCode: string;
      accountNumber: string;
      accountName: string;
      isSandboxFallback?: boolean;
    }
  | { success: false; error: string; code: string };

export type UpsertVendorPaystackSubaccountActionResult =
  | {
      success: true;
      mode: "created" | "updated";
      subaccount: VendorPaystackSubaccountDTO;
    }
  | { success: false; error: string; code: string };

export type SyncVendorSubaccountStatusActionResult =
  | { success: true; subaccount: VendorPaystackSubaccountDTO }
  | { success: false; error: string; code: string };

export type GetVendorPayoutSubaccountActionResult =
  | { success: true; subaccount: VendorPaystackSubaccountDTO | null }
  | { success: false; error: string; code: string };

export type GetVendorSettlementsDashboardActionResult =
  | {
      success: true;
      subaccount: VendorPaystackSubaccountDTO | null;
      settlements: VendorSettlementSummaryDTO;
    }
  | { success: false; error: string; code: string };

function mapPayoutActionError(
  error: unknown,
  fallback: string,
): { success: false; error: string; code: string } {
  if (error instanceof PaystackSubaccountServiceError) {
    return {
      success: false,
      error: error.message,
      code: error.code,
    };
  }
  return {
    success: false,
    error: errorMessage(error, fallback),
    code: "PAYOUT_ACTION_ERROR",
  };
}

export async function listNigerianBanksAction(): Promise<ListNigerianBanksActionResult> {
  const auth = await requireAuthStore();
  if (!auth.success) {
    return { success: false, error: auth.error, code: auth.code };
  }

  const rl = checkRateLimit("paystack-list-banks", auth.store.id, 30, 60_000);
  if (!rl.allowed) {
    return {
      success: false,
      error: `Too many bank list requests. Please retry in ${rl.retryAfterSeconds}s.`,
      code: "RATE_LIMITED",
    };
  }

  try {
    const banks = await listCachedNigerianBanks();
    return { success: true, banks };
  } catch (error) {
    return mapPayoutActionError(error, "Could not load Nigerian banks.");
  }
}

export async function resolveVendorBankAccountAction(input: {
  bankCode: string;
  accountNumber: string;
}): Promise<ResolveVendorBankAccountActionResult> {
  const auth = await requireAuthStore();
  if (!auth.success) {
    return { success: false, error: auth.error, code: auth.code };
  }

  const rl = checkRateLimit("paystack-resolve-nuban", auth.store.id, 15, 60_000);
  if (!rl.allowed) {
    return {
      success: false,
      error: `Too many bank verification attempts. Please retry in ${rl.retryAfterSeconds}s.`,
      code: "RATE_LIMITED",
    };
  }

  try {
    const resolved = await resolveVendorBankAccount({
      bankCode: input.bankCode,
      accountNumber: input.accountNumber,
    });
    return { success: true, ...resolved };
  } catch (error) {
    return mapPayoutActionError(error, "Could not verify bank account.");
  }
}

export async function upsertVendorPaystackSubaccountAction(input: {
  bankCode: string;
  bankName: string;
  accountNumber: string;
}): Promise<UpsertVendorPaystackSubaccountActionResult> {
  const auth = await requireAuthStore();
  if (!auth.success) {
    return { success: false, error: auth.error, code: auth.code };
  }

  const rl = checkRateLimit("paystack-upsert-subaccount", auth.store.id, 8, 60_000);
  if (!rl.allowed) {
    return {
      success: false,
      error: `Too many payout update attempts. Please retry in ${rl.retryAfterSeconds}s.`,
      code: "RATE_LIMITED",
    };
  }

  try {
    const result = await upsertVendorPaystackSubaccount({
      storeId: auth.store.id,
      bankCode: input.bankCode,
      bankName: input.bankName,
      accountNumber: input.accountNumber,
    });
    return { success: true, ...result };
  } catch (error) {
    return mapPayoutActionError(
      error,
      "Could not save payout bank account.",
    );
  }
}

export async function syncVendorSubaccountStatusAction(): Promise<SyncVendorSubaccountStatusActionResult> {
  const auth = await requireAuthStore();
  if (!auth.success) {
    return { success: false, error: auth.error, code: auth.code };
  }

  const rl = checkRateLimit("paystack-sync-subaccount", auth.store.id, 12, 60_000);
  if (!rl.allowed) {
    return {
      success: false,
      error: `Too many sync requests. Please retry in ${rl.retryAfterSeconds}s.`,
      code: "RATE_LIMITED",
    };
  }

  try {
    const subaccount = await syncSubaccountVerificationStatus(auth.store.id);
    return { success: true, subaccount };
  } catch (error) {
    return mapPayoutActionError(
      error,
      "Could not sync Paystack verification status.",
    );
  }
}

export async function getVendorPayoutSubaccountAction(): Promise<GetVendorPayoutSubaccountActionResult> {
  const auth = await requireAuthStore();
  if (!auth.success) {
    return { success: false, error: auth.error, code: auth.code };
  }

  try {
    const subaccount = await getVendorPaystackSubaccount(auth.store.id);
    return { success: true, subaccount };
  } catch (error) {
    return mapPayoutActionError(
      error,
      "Could not load payout bank configuration.",
    );
  }
}

export async function getVendorSettlementsDashboardAction(): Promise<GetVendorSettlementsDashboardActionResult> {
  const auth = await requireAuthStore();
  if (!auth.success) {
    return { success: false, error: auth.error, code: auth.code };
  }

  const rl = checkRateLimit("paystack-settlements", auth.store.id, 30, 60_000);
  if (!rl.allowed) {
    return {
      success: false,
      error: `Too many refresh requests. Please retry in ${rl.retryAfterSeconds}s.`,
      code: "RATE_LIMITED",
    };
  }

  try {
    const [subaccount, settlements] = await Promise.all([
      getVendorPaystackSubaccount(auth.store.id),
      getVendorSettlementSummary(auth.store.id),
    ]);
    return { success: true, subaccount, settlements };
  } catch (error) {
    return mapPayoutActionError(
      error,
      "Could not load settlement summary.",
    );
  }
}
