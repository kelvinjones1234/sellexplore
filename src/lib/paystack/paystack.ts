// src/lib/paystack/paystack.ts
//
// Server-side Paystack API client for the seller Payments flow.
// Never import this module from a client component — the secret key must
// stay on the server. All callers are server actions / route handlers.

export const PAYSTACK_BASE_URL = "https://api.paystack.co";

const SECRET = process.env.PAYSTACK_SECRET_KEY ?? "";

// ----------------------------------------------------------------------
// Demo / live mode
// ----------------------------------------------------------------------
// Paystack is gated behind PAYSTACK_MODE so the app is fully functional
// during local development without real credentials:
//
//   PAYSTACK_MODE=demo   → simulated responses, no network calls. Works with
//                          fake/placeholder keys.
//   PAYSTACK_MODE=live   → real API calls authenticated with PAYSTACK_SECRET_KEY.
//
// When the variable is omitted the mode is inferred from the runtime:
// development → demo, production → live. This means a deploy "just works"
// against real Paystack with no extra config, and a stale demo flag can never
// leak into production by accident (you must explicitly opt in with demo).
export function isPaystackLive(): boolean {
  const mode = process.env.PAYSTACK_MODE;
  if (mode) return mode.toLowerCase() === "live";
  return process.env.NODE_ENV === "production";
}

function demoId(prefix: string, seed: string) {
  const slug = seed.length > 12 ? seed.slice(0, 12) : seed;
  return `${prefix}_demo_${slug}`.toLowerCase();
}

function header(): Record<string, string> {
  return {
    Authorization: `Bearer ${SECRET}`,
    "Content-Type": "application/json",
  };
}

const DEMO_ACCOUNT_NAMES = [
  "Adebowale Olusegun Adeyemi",
  "Aisha Bello Mohammed",
  "Chibueze Chinedu Okonkwo",
  "Chiamaka Ngozi Eze",
  "Damilola Ayodele Adeniran",
  "Emeka Chinedu Nwosu",
  "Fatima Suleiman Abubakar",
  "Funke Adebisi Ogunleye",
  "Ibrahim Musa Abdullahi",
  "John Uche Obi",
  "Ngozi Grace Okeke",
  "Oluwaseun Tunde Bakare",
  "Tobiloba Samuel Adewale",
  "Zainab Halima Yusuf",
];

// Real Nigerian bank metadata used to drive the UI in demo mode. Kept in
// sync with Paystack's /bank list so the same codes work in production.
const DEMO_BANKS: PaystackBank[] = [
  { name: "Access Bank", slug: "access-bank", code: "044", longcode: "044150149", gateway: null, active: true, is_deleted: false },
  { name: "Citibank Nigeria", slug: "citibank", code: "023", longcode: "023150005", gateway: null, active: true, is_deleted: false },
  { name: "Ecobank Nigeria", slug: "ecobank", code: "050", longcode: "050150010", gateway: null, active: true, is_deleted: false },
  { name: "Fidelity Bank", slug: "fidelity-bank", code: "070", longcode: "070150003", gateway: null, active: true, is_deleted: false },
  { name: "First Bank of Nigeria", slug: "first-bank", code: "011", longcode: "011151003", gateway: null, active: true, is_deleted: false },
  { name: "First City Monument Bank", slug: "fcmb", code: "214", longcode: "214150018", gateway: "fcmb", active: true, is_deleted: false },
  { name: "Globus Bank", slug: "globus-bank", code: "00103", longcode: "000003", gateway: null, active: true, is_deleted: false },
  { name: "Guaranty Trust Bank", slug: "gtb", code: "058", longcode: "058152036", gateway: "gtbank", active: true, is_deleted: false },
  { name: "Jaiz Bank", slug: "jaiz-bank", code: "301", longcode: "309406", gateway: null, active: true, is_deleted: false },
  { name: "Keystone Bank", slug: "keystone-bank", code: "082", longcode: "082150017", gateway: null, active: true, is_deleted: false },
  { name: "Kuda Microfinance Bank", slug: "kuda-bank", code: "50211", longcode: "50211", gateway: "kuda", active: true, is_deleted: false },
  { name: "Moniepoint Microfinance Bank", slug: "moniepoint-mfb", code: "50515", longcode: "50515", gateway: null, active: true, is_deleted: false },
  { name: "Opay", slug: "opay", code: "50212", longcode: "50212", gateway: null, active: true, is_deleted: false },
  { name: "PalmPay", slug: "palmpay", code: "999991", longcode: "999991", gateway: null, active: true, is_deleted: false },
  { name: "Polaris Bank", slug: "polaris", code: "076", longcode: "076151006", gateway: null, active: true, is_deleted: false },
  { name: "Providus Bank", slug: "providus-bank", code: "101", longcode: "101196105", gateway: null, active: true, is_deleted: false },
  { name: "Stanbic IBTC Bank", slug: "stanbic-ibtc", code: "221", longcode: "221159522", gateway: null, active: true, is_deleted: false },
  { name: "Standard Chartered Bank", slug: "standard-chartered", code: "068", longcode: "068150015", gateway: null, active: true, is_deleted: false },
  { name: "Sterling Bank", slug: "sterling-bank", code: "232", longcode: "232150016", gateway: null, active: true, is_deleted: false },
  { name: "SunTrust Bank", slug: "suntrust-bank", code: "100", longcode: "100222335", gateway: null, active: true, is_deleted: false },
  { name: "Union Bank of Nigeria", slug: "union-bank", code: "032", longcode: "032080474", gateway: null, active: true, is_deleted: false },
  { name: "United Bank For Africa", slug: "uba", code: "033", longcode: "033159993", gateway: null, active: true, is_deleted: false },
  { name: "Unity Bank", slug: "unity-bank", code: "215", longcode: "215522977", gateway: null, active: true, is_deleted: false },
  { name: "Wema Bank", slug: "wema-bank", code: "035", longcode: "035130358", gateway: null, active: true, is_deleted: false },
  { name: "Zenith Bank", slug: "zenith-bank", code: "057", longcode: "057150013", gateway: "zenith", active: true, is_deleted: false },
];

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
  if (!isPaystackLive()) return DEMO_BANKS;
  const data = await request<{ data: PaystackBank[] }>(
    `/bank?country=${country}&perPage=200`,
  );
  return (Array.isArray(data) ? data : data.data).filter((b) => b.code);
}

export async function resolveAccountNumber(input: {
  bankCode: string;
  accountNumber: string;
}): Promise<ResolvedAccount> {
  if (!isPaystackLive()) {
    const index =
      Array.from(input.accountNumber).reduce(
        (sum, c) => sum + c.charCodeAt(0),
        0,
      ) % DEMO_ACCOUNT_NAMES.length;
    return {
      account_name: DEMO_ACCOUNT_NAMES[index],
      account_number: input.accountNumber,
      bank_id: Number(input.bankCode) || 0,
    };
  }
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
  if (!isPaystackLive()) {
    return {
      integration: 0,
      domain: "test",
      subaccount_code: demoId("SUB", input.accountNumber),
      business_name: input.businessName,
      description: null,
      primary_contact_name: null,
      primary_contact_email: input.primaryContactEmail ?? null,
      primary_contact_phone: null,
      metadata: null,
      percentage_charge: input.percentageCharge ?? 0,
      is_verified: false,
      settlement_bank: input.settlementBank,
      account_number: input.accountNumber,
      account_name: "",
      active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
  }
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
  if (!isPaystackLive()) {
    // Demo: expose a stub so callers (e.g. disconnect flows) behave normally.
    return {
      integration: 0,
      domain: "test",
      subaccount_code: subaccountCode,
      business_name: "",
      description: null,
      primary_contact_name: null,
      primary_contact_email: null,
      primary_contact_phone: null,
      metadata: null,
      percentage_charge: 0,
      is_verified: false,
      settlement_bank: "",
      account_number: "",
      account_name: "",
      active: false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
  }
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
  if (!isPaystackLive()) {
    const reference = input.reference ?? demoId("SEX", String(input.amount));
    return {
      authorization_url: `https://paystack.com/pay/${reference}`,
      access_code: `ax_demo_${reference.slice(0, 20)}`.toLowerCase(),
      reference,
    };
  }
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
  if (!isPaystackLive()) {
    return {
      recipient_code: demoId("RCP", input.accountNumber),
      active: true,
      name: input.name,
      account_number: input.accountNumber,
      bank_code: input.bankCode,
      currency: "NGN",
    };
  }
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
  if (!isPaystackLive()) {
    return {
      reference: input.reference ?? "",
      status: "pending",
      amount: Math.round(input.amount),
      currency: "NGN",
      recipient: { recipient_code: input.recipientCode },
      reason: input.reason ?? null,
    };
  }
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
    // Fail closed: without the shared secret there is no way to authenticate
    // the request, so reject it rather than trusting an unverified payload.
    console.error(
      "PAYSTACK_WEBHOOK_SECRET is not configured; rejecting webhook.",
    );
    return false;
  }

  const hash = crypto
    .createHmac("sha512", webhookSecret)
    .update(body)
    .digest("hex");
  return hash === signature;
}