// src/lib/payments/paystack/client.ts
//
// Lean, zero-bloat typed server-side Paystack REST client (https://api.paystack.co)
// with strict AbortController timeouts and normalized PaystackApiError handling.

import { getPaystackConfig } from "../config";
import type { PaystackFeeBearer } from "./split-math";

export const DEFAULT_PAYSTACK_TIMEOUT_MS = 15_000;

export class PaystackApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly type?: string;
  readonly details?: unknown;
  readonly isTimeout: boolean;
  readonly isNetworkError: boolean;

  constructor(
    message: string,
    options: {
      status: number;
      code?: string;
      type?: string;
      details?: unknown;
      isTimeout?: boolean;
      isNetworkError?: boolean;
    },
  ) {
    super(message);
    this.name = "PaystackApiError";
    this.status = options.status;
    this.code = options.code;
    this.type = options.type;
    this.details = options.details;
    this.isTimeout = options.isTimeout ?? false;
    this.isNetworkError = options.isNetworkError ?? false;
  }
}

export interface PaystackRequestOptions {
  timeoutMs?: number;
  secretKey?: string;
  baseUrl?: string;
}

interface PaystackEnvelope<T> {
  status?: boolean;
  message?: string;
  code?: string;
  type?: string;
  data?: T;
}

export interface PaystackBank {
  id: number;
  name: string;
  slug: string;
  code: string;
  longcode?: string;
  country: string;
  currency: string;
  type?: string;
  active: boolean;
  is_deleted?: boolean;
}

export interface PaystackResolvedAccount {
  account_number: string;
  account_name: string;
  bank_id?: number;
}

export interface PaystackCreateSubaccountInput {
  businessName: string;
  settlementBank: string;
  accountNumber: string;
  percentageCharge: number;
  description?: string;
  primaryContactEmail?: string;
  primaryContactName?: string;
  primaryContactPhone?: string;
  metadata?: Record<string, unknown>;
}

export interface PaystackUpdateSubaccountInput {
  businessName?: string;
  settlementBank?: string;
  accountNumber?: string;
  percentageCharge?: number;
  active?: boolean;
  description?: string;
  primaryContactEmail?: string;
  primaryContactName?: string;
  primaryContactPhone?: string;
  metadata?: Record<string, unknown>;
}

export interface PaystackSubaccount {
  id: number;
  subaccount_code: string;
  business_name: string;
  description?: string | null;
  settlement_bank: string;
  bank?: number;
  account_number: string;
  account_name?: string | null;
  percentage_charge: number;
  active: boolean;
  is_verified: boolean;
  currency?: string;
  settlement_schedule?: string;
  metadata?: Record<string, unknown> | null;
}

export interface PaystackInitializeTransactionInput {
  email: string;
  amountKobo: number;
  reference: string;
  currency?: "NGN";
  callbackUrl?: string;
  subaccount?: string;
  bearer?: PaystackFeeBearer;
  transactionChargeKobo?: number;
  channels?: ReadonlyArray<
    "card" | "bank" | "ussd" | "qr" | "mobile_money" | "bank_transfer" | "eft"
  >;
  metadata?: Record<string, unknown>;
}

export interface PaystackInitializeTransactionResult {
  authorization_url: string;
  access_code: string;
  reference: string;
}

export interface PaystackVerifiedTransaction {
  id: number;
  domain: string;
  status: string;
  reference: string;
  amount: number;
  currency: string;
  channel: string | null;
  fees: number | null;
  paid_at: string | null;
  created_at: string;
  gateway_response?: string | null;
  customer?: {
    id?: number;
    email?: string | null;
    customer_code?: string | null;
  };
  subaccount?: {
    id?: number;
    subaccount_code?: string | null;
    business_name?: string | null;
    percentage_charge?: number | null;
  } | null;
  metadata?: Record<string, unknown> | string | null;
}

export interface PaystackCreateRefundInput {
  transaction: string;
  amountKobo?: number;
  currency?: "NGN";
  customerNote?: string;
  merchantNote?: string;
}

export interface PaystackRefund {
  id: number;
  status: string;
  amount: number;
  currency: string;
  transaction?: number | { id?: number; reference?: string };
  customer_note?: string | null;
  merchant_note?: string | null;
  createdAt?: string;
}

async function paystackRequest<T>(
  method: "GET" | "POST" | "PUT",
  path: string,
  body?: unknown,
  options?: PaystackRequestOptions,
): Promise<T> {
  const cfg = options?.secretKey
    ? {
        secretKey: options.secretKey,
        baseUrl: options.baseUrl ?? "https://api.paystack.co",
      }
    : getPaystackConfig();

  const baseUrl = (options?.baseUrl ?? cfg.baseUrl).replace(/\/+$/, "");
  const timeoutMs = options?.timeoutMs ?? DEFAULT_PAYSTACK_TIMEOUT_MS;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const headers: Record<string, string> = {
    Authorization: `Bearer ${cfg.secretKey}`,
    Accept: "application/json",
  };
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  let res: Response;
  try {
    res = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      cache: "no-store",
      signal: controller.signal,
    });
  } catch (error) {
    const isAbort =
      error instanceof Error && error.name === "AbortError";
    throw new PaystackApiError(
      isAbort
        ? `Paystack request timed out after ${timeoutMs}ms (${method} ${path}).`
        : `Paystack network request failed (${method} ${path}): ${error instanceof Error ? error.message : String(error)}`,
      {
        status: isAbort ? 504 : 503,
        code: isAbort ? "timeout" : "network_error",
        details: error,
        isTimeout: isAbort,
        isNetworkError: !isAbort,
      },
    );
  } finally {
    clearTimeout(timer);
  }

  const rawText = await res.text();
  let json: PaystackEnvelope<T> | null = null;
  if (rawText) {
    try {
      json = JSON.parse(rawText) as PaystackEnvelope<T>;
    } catch {
      json = null;
    }
  }

  if (!res.ok || json?.status === false) {
    throw new PaystackApiError(
      json?.message || `Paystack API error (${res.status})`,
      {
        status: res.ok ? 502 : res.status,
        code: json?.code,
        type: json?.type,
        details: json ?? rawText,
      },
    );
  }

  if (!json || json.data === undefined) {
    throw new PaystackApiError(
      `Paystack returned an empty or malformed response (${method} ${path}).`,
      {
        status: 502,
        code: "malformed_response",
        details: rawText,
      },
    );
  }

  return json.data;
}

export async function listNigerianBanks(
  options?: PaystackRequestOptions & { activeOnly?: boolean },
): Promise<PaystackBank[]> {
  const banks = await paystackRequest<PaystackBank[]>(
    "GET",
    "/bank?country=nigeria",
    undefined,
    options,
  );
  if (options?.activeOnly === false) return banks;
  return banks.filter((b) => b.active && !b.is_deleted);
}

export async function resolveBankAccount(
  input: { accountNumber: string; bankCode: string },
  options?: PaystackRequestOptions,
): Promise<PaystackResolvedAccount> {
  const qs = new URLSearchParams({
    account_number: input.accountNumber.trim(),
    bank_code: input.bankCode.trim(),
  });
  return paystackRequest<PaystackResolvedAccount>(
    "GET",
    `/bank/resolve?${qs.toString()}`,
    undefined,
    options,
  );
}

export async function createSubaccount(
  input: PaystackCreateSubaccountInput,
  options?: PaystackRequestOptions,
): Promise<PaystackSubaccount> {
  return paystackRequest<PaystackSubaccount>(
    "POST",
    "/subaccount",
    {
      business_name: input.businessName.trim(),
      settlement_bank: input.settlementBank.trim(),
      account_number: input.accountNumber.trim(),
      percentage_charge: input.percentageCharge,
      ...(input.description ? { description: input.description } : {}),
      ...(input.primaryContactEmail
        ? { primary_contact_email: input.primaryContactEmail }
        : {}),
      ...(input.primaryContactName
        ? { primary_contact_name: input.primaryContactName }
        : {}),
      ...(input.primaryContactPhone
        ? { primary_contact_phone: input.primaryContactPhone }
        : {}),
      ...(input.metadata ? { metadata: input.metadata } : {}),
    },
    options,
  );
}

export async function updateSubaccount(
  subaccountCode: string,
  input: PaystackUpdateSubaccountInput,
  options?: PaystackRequestOptions,
): Promise<PaystackSubaccount> {
  const payload: Record<string, unknown> = {};
  if (input.businessName !== undefined) {
    payload.business_name = input.businessName.trim();
  }
  if (input.settlementBank !== undefined) {
    payload.settlement_bank = input.settlementBank.trim();
  }
  if (input.accountNumber !== undefined) {
    payload.account_number = input.accountNumber.trim();
  }
  if (input.percentageCharge !== undefined) {
    payload.percentage_charge = input.percentageCharge;
  }
  if (input.active !== undefined) {
    payload.active = input.active;
  }
  if (input.description !== undefined) {
    payload.description = input.description;
  }
  if (input.primaryContactEmail !== undefined) {
    payload.primary_contact_email = input.primaryContactEmail;
  }
  if (input.primaryContactName !== undefined) {
    payload.primary_contact_name = input.primaryContactName;
  }
  if (input.primaryContactPhone !== undefined) {
    payload.primary_contact_phone = input.primaryContactPhone;
  }
  if (input.metadata !== undefined) {
    payload.metadata = input.metadata;
  }

  return paystackRequest<PaystackSubaccount>(
    "PUT",
    `/subaccount/${encodeURIComponent(subaccountCode.trim())}`,
    payload,
    options,
  );
}

export async function fetchSubaccount(
  subaccountCode: string,
  options?: PaystackRequestOptions,
): Promise<PaystackSubaccount> {
  return paystackRequest<PaystackSubaccount>(
    "GET",
    `/subaccount/${encodeURIComponent(subaccountCode.trim())}`,
    undefined,
    options,
  );
}

export async function initializeTransaction(
  input: PaystackInitializeTransactionInput,
  options?: PaystackRequestOptions,
): Promise<PaystackInitializeTransactionResult> {
  if (!Number.isSafeInteger(input.amountKobo) || input.amountKobo <= 0) {
    throw new PaystackApiError(
      `amountKobo must be a positive integer (received "${input.amountKobo}").`,
      { status: 400, code: "invalid_amount" },
    );
  }

  return paystackRequest<PaystackInitializeTransactionResult>(
    "POST",
    "/transaction/initialize",
    {
      email: input.email.trim(),
      amount: input.amountKobo,
      reference: input.reference.trim(),
      currency: input.currency ?? "NGN",
      ...(input.callbackUrl ? { callback_url: input.callbackUrl } : {}),
      ...(input.subaccount ? { subaccount: input.subaccount.trim() } : {}),
      ...(input.subaccount && input.bearer ? { bearer: input.bearer } : {}),
      ...(input.transactionChargeKobo !== undefined
        ? { transaction_charge: input.transactionChargeKobo }
        : {}),
      ...(input.channels?.length ? { channels: [...input.channels] } : {}),
      ...(input.metadata ? { metadata: input.metadata } : {}),
    },
    options,
  );
}

export async function verifyTransaction(
  reference: string,
  options?: PaystackRequestOptions,
): Promise<PaystackVerifiedTransaction> {
  return paystackRequest<PaystackVerifiedTransaction>(
    "GET",
    `/transaction/verify/${encodeURIComponent(reference.trim())}`,
    undefined,
    options,
  );
}

export async function createRefund(
  input: PaystackCreateRefundInput,
  options?: PaystackRequestOptions,
): Promise<PaystackRefund> {
  if (
    input.amountKobo !== undefined &&
    (!Number.isSafeInteger(input.amountKobo) || input.amountKobo <= 0)
  ) {
    throw new PaystackApiError(
      `Refund amountKobo must be a positive integer (received "${input.amountKobo}").`,
      { status: 400, code: "invalid_amount" },
    );
  }

  return paystackRequest<PaystackRefund>(
    "POST",
    "/refund",
    {
      transaction: input.transaction.trim(),
      ...(input.amountKobo !== undefined ? { amount: input.amountKobo } : {}),
      ...(input.currency ? { currency: input.currency } : {}),
      ...(input.customerNote ? { customer_note: input.customerNote } : {}),
      ...(input.merchantNote ? { merchant_note: input.merchantNote } : {}),
    },
    options,
  );
}
