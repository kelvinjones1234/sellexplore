// src/lib/bachs/client.ts
//
// Centralized server-side Bachs Connect (Direct Charges) client.
// Never import this module from a client component.

import { normalizeDecimalAmount } from "./money";
import {
  BachsApiError,
  type BachsAccount,
  type BachsAccountLink,
  type BachsBalanceSnapshot,
  type BachsBank,
  type BachsCapabilitiesMap,
  type BachsCapabilityDetail,
  type BachsCapabilityStatus,
  type BachsCheckoutSession,
  type BachsCurrencyBalance,
  type BachsOnboardingStatus,
  type BachsPayout,
  type BachsPayoutDestination,
} from "./bachs.types";

const DEFAULT_BACHS_BASE_URL = "https://sandbox-api.bachs.io";

function getBachsConfig() {
  const secretKey = (process.env.BACHS_SECRET_KEY ?? "").trim();
  const baseUrl = (
    process.env.BACHS_BASE_URL || DEFAULT_BACHS_BASE_URL
  )
    .trim()
    .replace(/\/+$/, "");

  if (!secretKey) {
    throw new BachsApiError("BACHS_SECRET_KEY is not configured.", {
      status: 500,
      code: "missing_api_key",
    });
  }

  return { secretKey, baseUrl };
}

export function isBachsConfigured(): boolean {
  return Boolean((process.env.BACHS_SECRET_KEY ?? "").trim());
}

function unwrapData<T>(payload: unknown): T {
  if (
    payload &&
    typeof payload === "object" &&
    "data" in payload &&
    (payload as { data?: unknown }).data !== undefined
  ) {
    return (payload as { data: T }).data;
  }
  return payload as T;
}

export async function bachsRequest<T>(
  path: string,
  options?: {
    method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
    body?: unknown;
    accountId?: string;
    idempotencyKey?: string;
  },
): Promise<T> {
  const { secretKey, baseUrl } = getBachsConfig();
  const headers: Record<string, string> = {
    Authorization: `Bearer ${secretKey}`,
    Accept: "application/json",
  };

  if (options?.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (options?.accountId) {
    headers["X-Account-Id"] = options.accountId;
  }
  if (options?.idempotencyKey) {
    headers["Idempotency-Key"] = options.idempotencyKey;
  }

  const res = await fetch(`${baseUrl}${path}`, {
    method: options?.method ?? "GET",
    headers,
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
    cache: "no-store",
  });

  const text = await res.text();
  let json: Record<string, unknown> | null = null;
  if (text) {
    try {
      json = JSON.parse(text) as Record<string, unknown>;
    } catch {
      json = null;
    }
  }

  if (!res.ok) {
    const errorObj =
      json && typeof json.error === "object" && json.error !== null
        ? (json.error as Record<string, unknown>)
        : null;
    const message =
      (typeof errorObj?.message === "string" && errorObj.message) ||
      (typeof json?.message === "string" && json.message) ||
      `Bachs API error (${res.status})`;
    const code =
      (typeof errorObj?.code === "string" && errorObj.code) ||
      (typeof json?.code === "string" && json.code) ||
      undefined;

    throw new BachsApiError(message, {
      status: res.status,
      code,
      details: json ?? text,
    });
  }

  return unwrapData<T>(json ?? {});
}

// ----------------------------------------------------------------------
// Connected Accounts & NGN Balance Setup
// ----------------------------------------------------------------------

export async function createConnectedAccount(input: {
  email: string;
  displayName: string;
  entityType?: "individual" | "company";
  metadata?: Record<string, string>;
}): Promise<BachsAccount> {
  const account = await bachsRequest<BachsAccount>("/v1/accounts", {
    method: "POST",
    body: {
      contact_email: input.email,
      display_name: input.displayName,
      country: "NG",
      entity_type: input.entityType ?? "individual",
      configuration: {
        merchant: {
          capabilities: {
            bank_transfer: { requested: true },
            card_collection: { requested: true },
            mobile_money: { requested: true },
          },
        },
        recipient: {
          capabilities: {
            payouts: { requested: true },
          },
        },
      },
      ...(input.metadata ? { metadata: input.metadata } : {}),
    },
  });

  // Immediately enable NGN as a held balance currency so NGN sales settle in
  // NGN instead of auto-converting to USD.
  const updated = await enableAccountNgnBalance(account.id);
  return updated ?? account;
}

export async function enableAccountNgnBalance(
  accountId: string,
): Promise<BachsAccount> {
  return bachsRequest<BachsAccount>(`/v1/accounts/${encodeURIComponent(accountId)}`, {
    method: "POST",
    body: {
      balance_currencies: {
        NGN: true,
      },
    },
  });
}

export async function getConnectedAccount(
  accountId: string,
): Promise<BachsAccount> {
  return bachsRequest<BachsAccount>(
    `/v1/accounts/${encodeURIComponent(accountId)}`,
  );
}

export async function createAccountOnboardingLink(input: {
  accountId: string;
  returnUrl: string;
  refreshUrl: string;
  type?: "onboarding" | "update" | "liveness";
}): Promise<BachsAccountLink> {
  return bachsRequest<BachsAccountLink>(
    `/v1/accounts/${encodeURIComponent(input.accountId)}/account-links`,
    {
      method: "POST",
      body: {
        type: input.type ?? "onboarding",
        return_url: input.returnUrl,
        refresh_url: input.refreshUrl,
      },
    },
  );
}

function readCapStatus(
  entry: BachsCapabilityStatus | BachsCapabilityDetail | undefined,
): BachsCapabilityStatus | undefined {
  if (!entry) return undefined;
  if (typeof entry === "string") return entry;
  return entry.status;
}

/**
 * Normalizes capability statuses, charges/payouts booleans, and onboarding
 * state from a Bachs account object or `capability.updated` webhook payload.
 */
export function deriveBachsAccountState(
  account: Partial<BachsAccount> & {
    capability?: string;
    status?: string;
  },
  existingCapabilities?: BachsCapabilitiesMap,
): {
  capabilities: BachsCapabilitiesMap;
  chargesEnabled: boolean;
  payoutsEnabled: boolean;
  onboardingStatus: BachsOnboardingStatus;
} {
  const merged: BachsCapabilitiesMap = { ...(existingCapabilities ?? {}) };

  const applyMap = (
    map?: Record<string, BachsCapabilityStatus | BachsCapabilityDetail>,
  ) => {
    if (!map) return;
    for (const [key, val] of Object.entries(map)) {
      const status = readCapStatus(val);
      if (status) merged[key] = status;
    }
  };

  applyMap(account.capabilities);
  applyMap(account.configuration?.merchant?.capabilities);
  applyMap(account.configuration?.recipient?.capabilities);

  if (account.capability && account.status) {
    merged[account.capability] = account.status;
  }

  const collectionCaps = [
    merged.bank_transfer,
    merged.card_collection,
    merged.mobile_money,
  ];
  const anyCollectionActive = collectionCaps.some((c) => c === "active");
  const anyRestricted =
    Object.values(merged).some((c) => c === "restricted") ||
    account.status === "restricted" ||
    Boolean(account.requirements?.disabled_reason);

  const chargesEnabled =
    typeof account.charges_enabled === "boolean"
      ? account.charges_enabled
      : anyCollectionActive;

  const payoutsEnabled =
    typeof account.payouts_enabled === "boolean"
      ? account.payouts_enabled
      : merged.payouts === "active";

  let onboardingStatus: BachsOnboardingStatus = "pending";
  if (anyRestricted) {
    onboardingStatus = "restricted";
  } else if (
    chargesEnabled ||
    payoutsEnabled ||
    account.status === "active" ||
    account.status === "live"
  ) {
    onboardingStatus = "active";
  }

  return {
    capabilities: merged,
    chargesEnabled,
    payoutsEnabled,
    onboardingStatus,
  };
}

// ----------------------------------------------------------------------
// Direct Charge Checkout Sessions (X-Account-Id)
// ----------------------------------------------------------------------

export async function createDirectChargeCheckoutSession(input: {
  accountId: string;
  amountDecimal: string;
  currency?: string;
  customerEmail?: string;
  successUrl: string;
  cancelUrl: string;
  metadata: Record<string, string>;
  platformFeeDecimal?: string;
  idempotencyKey?: string;
}): Promise<{ id: string; checkoutUrl: string; status: string }> {
  const feeAmount = input.platformFeeDecimal
    ? normalizeDecimalAmount(input.platformFeeDecimal)
    : "0.00";

  const session = await bachsRequest<BachsCheckoutSession>(
    "/v1/checkout-sessions",
    {
      method: "POST",
      accountId: input.accountId,
      idempotencyKey: input.idempotencyKey,
      body: {
        pricing: {
          amount: normalizeDecimalAmount(input.amountDecimal),
          currency: input.currency ?? "NGN",
        },
        ...(input.customerEmail ? { customer_email: input.customerEmail } : {}),
        success_url: input.successUrl,
        cancel_url: input.cancelUrl,
        metadata: input.metadata,
        ...(feeAmount !== "0.00"
          ? { platform_fee: { amount: feeAmount } }
          : {}),
      },
    },
  );

  const checkoutUrl = session.checkout_url ?? session.url ?? "";
  if (!checkoutUrl) {
    throw new BachsApiError("Bachs did not return a hosted checkout URL.", {
      status: 502,
      code: "missing_checkout_url",
      details: session,
    });
  }

  return {
    id: session.id,
    checkoutUrl,
    status: session.status ?? "open",
  };
}

// ----------------------------------------------------------------------
// Read-Only Balances, Banks, Payout Destinations, & Payouts
// ----------------------------------------------------------------------

export async function getAccountBalances(
  accountId: string,
): Promise<BachsBalanceSnapshot> {
  const raw = await bachsRequest<unknown>("/v1/balances", {
    accountId,
  });

  const normalized: BachsCurrencyBalance[] = [];

  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (!item || typeof item !== "object") continue;
      const entry = item as Record<string, unknown>;
      const currency = String(entry.currency ?? "").toUpperCase();
      if (!currency) continue;
      normalized.push({
        currency,
        available: normalizeDecimalAmount(
          (entry.available ?? entry.spendable ?? "0") as string | number,
        ),
        pending: normalizeDecimalAmount(
          (entry.pending ?? entry.settling ?? "0") as string | number,
        ),
      });
    }
  } else if (raw && typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    if (Array.isArray(obj.balances)) {
      for (const item of obj.balances) {
        if (!item || typeof item !== "object") continue;
        const entry = item as Record<string, unknown>;
        const currency = String(entry.currency ?? "").toUpperCase();
        if (!currency) continue;
        normalized.push({
          currency,
          available: normalizeDecimalAmount(
            (entry.available ?? entry.spendable ?? "0") as string | number,
          ),
          pending: normalizeDecimalAmount(
            (entry.pending ?? entry.settling ?? "0") as string | number,
          ),
        });
      }
    } else if ("NGN" in obj || "USD" in obj) {
      for (const [currencyKey, val] of Object.entries(obj)) {
        if (!val || typeof val !== "object") continue;
        const entry = val as Record<string, unknown>;
        normalized.push({
          currency: currencyKey.toUpperCase(),
          available: normalizeDecimalAmount(
            (entry.available ?? entry.spendable ?? "0") as string | number,
          ),
          pending: normalizeDecimalAmount(
            (entry.pending ?? entry.settling ?? "0") as string | number,
          ),
        });
      }
    } else if ("currency" in obj || "available" in obj) {
      normalized.push({
        currency: String(obj.currency ?? "NGN").toUpperCase(),
        available: normalizeDecimalAmount(
          (obj.available ?? obj.spendable ?? "0") as string | number,
        ),
        pending: normalizeDecimalAmount(
          (obj.pending ?? obj.settling ?? "0") as string | number,
        ),
      });
    }
  }

  const ngn = normalized.find((b) => b.currency === "NGN");
  return {
    currency: "NGN",
    available: ngn?.available ?? "0.00",
    pending: ngn?.pending ?? "0.00",
    balances: normalized,
  };
}

export async function listNigerianBanks(): Promise<BachsBank[]> {
  const raw = await bachsRequest<BachsBank[] | { banks?: BachsBank[] }>(
    "/v1/reference/banks?country=NG",
  );
  const list = Array.isArray(raw) ? raw : raw.banks ?? [];
  return list.filter((b) => Boolean(b?.code && b?.name));
}

export async function listPayoutDestinations(
  accountId: string,
): Promise<BachsPayoutDestination[]> {
  try {
    const raw = await bachsRequest<
      BachsPayoutDestination[] | { destinations?: BachsPayoutDestination[] }
    >("/v1/payout-destinations", { accountId });
    return Array.isArray(raw) ? raw : raw.destinations ?? [];
  } catch (err) {
    if (err instanceof BachsApiError && err.status === 404) {
      const raw = await bachsRequest<
        BachsPayoutDestination[] | { destinations?: BachsPayoutDestination[] }
      >("/v1/payouts/destinations", { accountId });
      return Array.isArray(raw) ? raw : raw.destinations ?? [];
    }
    throw err;
  }
}

export async function createPayoutDestination(
  accountId: string,
  input: {
    bankCode: string;
    accountNumber: string;
    accountName: string;
    name?: string;
  },
): Promise<BachsPayoutDestination> {
  const body = {
    type: "bank_account",
    currency: "NGN",
    bank_code: input.bankCode,
    account_number: input.accountNumber,
    account_name: input.accountName,
    ...(input.name ? { name: input.name } : {}),
  };

  try {
    return await bachsRequest<BachsPayoutDestination>(
      "/v1/payout-destinations",
      {
        method: "POST",
        accountId,
        body,
      },
    );
  } catch (err) {
    if (err instanceof BachsApiError && err.status === 404) {
      return bachsRequest<BachsPayoutDestination>("/v1/payouts/destinations", {
        method: "POST",
        accountId,
        body,
      });
    }
    throw err;
  }
}

export async function createPayout(
  accountId: string,
  input: {
    destinationId: string;
    amountDecimal: string;
    currency?: string;
    reference: string;
    idempotencyKey?: string;
  },
): Promise<BachsPayout> {
  return bachsRequest<BachsPayout>("/v1/payouts", {
    method: "POST",
    accountId,
    idempotencyKey: input.idempotencyKey ?? input.reference,
    body: {
      destination: input.destinationId,
      amount: normalizeDecimalAmount(input.amountDecimal),
      currency: input.currency ?? "NGN",
      reference: input.reference,
    },
  });
}

export async function listPayouts(accountId: string): Promise<BachsPayout[]> {
  const raw = await bachsRequest<BachsPayout[] | { payouts?: BachsPayout[] }>(
    "/v1/payouts",
    { accountId },
  );
  return Array.isArray(raw) ? raw : raw.payouts ?? [];
}
