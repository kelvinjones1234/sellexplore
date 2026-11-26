// src/lib/bachs/types.ts
//
// Typed contracts for Bachs Connect (Direct Charges) API & webhooks.

export type BachsOnboardingStatus =
  | "not_started"
  | "pending"
  | "active"
  | "restricted";

export type BachsCapabilityStatus =
  | "active"
  | "pending"
  | "inactive"
  | "restricted"
  | "unrequested"
  | string;

export interface BachsCapabilitiesMap {
  bank_transfer?: BachsCapabilityStatus;
  card_collection?: BachsCapabilityStatus;
  mobile_money?: BachsCapabilityStatus;
  payouts?: BachsCapabilityStatus;
  [key: string]: BachsCapabilityStatus | undefined;
}

export interface BachsCapabilityDetail {
  requested?: boolean;
  status?: BachsCapabilityStatus;
}

export interface BachsAccount {
  id: string;
  display_name?: string;
  contact_email?: string;
  country?: string;
  entity_type?: "individual" | "company" | string;
  status?: string;
  charges_enabled?: boolean;
  payouts_enabled?: boolean;
  balance_currencies?: Record<string, boolean>;
  capabilities?: Record<string, BachsCapabilityStatus | BachsCapabilityDetail>;
  configuration?: {
    merchant?: {
      capabilities?: Record<string, BachsCapabilityDetail>;
    };
    recipient?: {
      capabilities?: Record<string, BachsCapabilityDetail>;
    };
  };
  requirements?: {
    currently_due?: string[];
    past_due?: string[];
    disabled_reason?: string | null;
  };
  created_at?: string;
}

export interface BachsAccountLink {
  url: string;
  expires_at?: string;
  type?: string;
}

export interface BachsCheckoutSession {
  id: string;
  checkout_url?: string;
  url?: string;
  status?: string;
  currency?: string;
  amount?: string | number;
  metadata?: Record<string, unknown>;
}

export interface BachsCurrencyBalance {
  currency: string;
  available: string;
  pending: string;
}

export interface BachsBalanceSnapshot {
  currency: string;
  available: string;
  pending: string;
  balances: BachsCurrencyBalance[];
}

export interface BachsBank {
  name: string;
  code: string;
  country?: string;
  currency?: string;
}

export interface BachsPayoutDestination {
  id: string;
  type: string;
  currency: string;
  name?: string | null;
  account_name?: string | null;
  account_number?: string | null;
  bank_code?: string | null;
  bank_name?: string | null;
  is_usable?: boolean;
  status?: string;
  created_at?: string;
}

export interface BachsPayout {
  id: string;
  amount: string | number;
  currency: string;
  status: string;
  destination?: string | { id?: string; name?: string; account_number?: string; bank_name?: string } | null;
  reference?: string | null;
  failure_reason?: string | null;
  created_at?: string;
}

export interface BachsWebhookEvent<T = Record<string, unknown>> {
  id: string;
  type: string;
  account?: string | null;
  created_at?: string;
  data: T;
}

export class BachsApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly details?: unknown;

  constructor(
    message: string,
    options: { status: number; code?: string; details?: unknown },
  ) {
    super(message);
    this.name = "BachsApiError";
    this.status = options.status;
    this.code = options.code;
    this.details = options.details;
  }
}
