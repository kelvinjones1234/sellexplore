// src/lib/paystack/paystack.ts
//
// Server-side Paystack API client for the seller Payments flow.
// Never import this module from a client component — the secret key must
// stay on the server. All callers are server actions / route handlers.

export const PAYSTACK_BASE_URL = "https://api.paystack.co";

const SECRET = process.env.PAYSTACK_SECRET_KEY ?? "";

function header(): Record<string, string> {
  return {
    Authorization: `Bearer ${SECRET}`,
    "Content-Type": "application/json",
  };
}

async function request<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const res = await fetch(`${PAYSTACK_BASE_URL}${path}`, {
    ...init,
    headers: header(),
    cache: "no-store",
  });

  const payload = (await res.json().catch(() => ({}))) as {
    status?: boolean;
    message?: string;
    data?: T;
  };

  if (!res.ok || payload.status === false) {
    const message =
      payload.message || `Paystack request failed (${res.status})`;
    console.error("Paystack API error", path, message);
    throw new Error(message);
  }

  return payload.data as T;
}

// ----------------------------------------------------------------------
// Types
// ----------------------------------------------------------------------
export interface PaystackBank {
  name: string;
  slug: string;
  code: string;
  longcode: string;
  gateway: string | null;
  active: boolean;
  is_deleted: boolean;
}

export interface ResolvedAccount {
  account_name: string;
  account_number: string;
  bank_id: number;
}

export interface Subaccount {
  integration: number;
  domain: string;
  subaccount_code: string;
  business_name: string;
  description: string | null;
  primary_contact_name: string | null;
  primary_contact_email: string | null;
  primary_contact_phone: string | null;
  metadata: null | Record<string, unknown>;
  percentage_charge: number;
  is_verified: boolean;
  settlement_bank: string;
  account_number: string;
  account_name: string;
  active: boolean;
  created_at: string;
  updated_at: string;
}

export interface InitializeResult {
  authorization_url: string;
  access_code: string;
  reference: string;
}

// ----------------------------------------------------------------------
// Banks & account resolution
// ----------------------------------------------------------------------

export async function listBanks(
  country: "NGN" = "NGN",
): Promise<PaystackBank[]> {
  const data = await request<{ data: PaystackBank[] }>(
    `/bank?country=${country}&perPage=200`,
  );
  return (Array.isArray(data) ? data : data.data).filter((b) => b.code);
}

export async function resolveAccountNumber(input: {
  bankCode: string;
  accountNumber: string;
}): Promise<ResolvedAccount> {
  return request<ResolvedAccount>(
    `/bank/resolve?bank_code=${input.bankCode}&account_number=${input.accountNumber}`,
  );
}

// ----------------------------------------------------------------------
// Subaccounts
// ----------------------------------------------------------------------

export async function createSubaccount(input: {
  businessName: string;
  settlementBank: string; // bank code
  accountNumber: string;
  percentageCharge?: number;
  primaryContactEmail?: string;
}): Promise<Subaccount> {
  return request<Subaccount>("/subaccount", {
    method: "POST",
    body: JSON.stringify({
      business_name: input.businessName,
      settlement_bank: input.settlementBank,
      account_number: input.accountNumber,
      primary_contact_email: input.primaryContactEmail,
      percentage_charge: input.percentageCharge ?? 0,
    }),
  });
}

export async function deactivateSubaccount(
  subaccountCode: string,
): Promise<Subaccount> {
  return request<Subaccount>(`/subaccount/${subaccountCode}/deactivate`, {
    method: "POST",
  });
}

// ----------------------------------------------------------------------
// Transactions
// ----------------------------------------------------------------------

export async function initializeTransaction(input: {
  email: string;
  amount: number; // in kobo
  reference?: string;
  subaccount?: string;
  bearer?: string;
  metadata?: Record<string, unknown>;
  callbackUrl?: string;
}): Promise<InitializeResult> {
  return request<InitializeResult>("/transaction/initialize", {
    method: "POST",
    body: JSON.stringify({
      email: input.email,
      amount: Math.round(input.amount),
      reference: input.reference,
      subaccount: input.subaccount,
      bearer: input.bearer,
      metadata: input.metadata,
      callback_url: input.callbackUrl,
    }),
  });
}

// ----------------------------------------------------------------------
// Transfers (wallet withdrawals)
// ----------------------------------------------------------------------
export interface TransferRecipient {
  recipient_code: string;
  active: boolean;
  name: string;
  account_number: string;
  bank_code: string;
  currency: string;
}

export interface Transfer {
  reference: string;
  status: string; // "success" | "pending" | "failed" | "reversed" | ...
  amount: number; // kobo
  currency: string;
  recipient: { recipient_code: string; name?: string };
  reason: string | null;
}

export async function createTransferRecipient(input: {
  name: string;
  bankCode: string;
  accountNumber: string;
}): Promise<TransferRecipient> {
  return request<TransferRecipient>("/transferrecipient", {
    method: "POST",
    body: JSON.stringify({
      type: "nuban",
      name: input.name,
      bank_code: input.bankCode,
      account_number: input.accountNumber,
      currency: "NGN",
    }),
  });
}

export async function initiateTransfer(input: {
  amount: number; // kobo
  recipientCode: string;
  reason?: string;
  reference?: string;
}): Promise<Transfer> {
  return request<Transfer>("/transfer", {
    method: "POST",
    body: JSON.stringify({
      source: "balance",
      amount: Math.round(input.amount),
      recipient: input.recipientCode,
      reason: input.reason,
      reference: input.reference,
    }),
  });
}

// ----------------------------------------------------------------------
// Webhook signature
// ----------------------------------------------------------------------

import crypto from "crypto";

export function verifyWebhookSignature(
  body: string,
  xPaystackSignature: string | null,
): boolean {
  const signature = xPaystackSignature ?? "";
  const webhookSecret = process.env.PAYSTACK_WEBHOOK_SECRET;
  if (!webhookSecret) {
    console.warn(
      "PAYSTACK_WEBHOOK_SECRET is not configured; webhook signature skipped.",
    );
    return true;
  }

  const hash = crypto
    .createHmac("sha512", webhookSecret)
    .update(body)
    .digest("hex");
  return hash === signature;
}