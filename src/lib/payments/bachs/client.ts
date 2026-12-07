// src/lib/payments/bachs/client.ts
//
// Singleton @bachs/sdk server client for SellExplore SaaS Subscriptions & Customer Portal.

import {
  Bachs,
  BachsAbortError,
  BachsApiError,
  BachsConfigError,
  BachsError,
  BachsNetworkError,
  BachsResponseError,
  BachsTimeoutError,
  BachsWebhookError,
  type CancelSubscriptionRequest,
  type CheckoutSessionCreated,
  type CheckoutSessionResponse,
  type CustomerInput,
  type JsonValue,
  type PortalSessionResponse,
  type SubscriptionResponse,
} from "@bachs/sdk";
import { getBachsConfig, type BachsEnvironment } from "../config";

const DEFAULT_BACHS_TIMEOUT_MS = 15_000;

interface CachedBachsClient {
  cacheKey: string;
  client: Bachs;
}

const globalForBachs = globalThis as typeof globalThis & {
  __sellexploreBachsSdkClient?: CachedBachsClient;
};

export function getBachsClient(overrides?: {
  apiKey?: string;
  environment?: BachsEnvironment;
  baseURL?: string;
  timeoutMs?: number;
}): Bachs {
  const cfg =
    overrides?.apiKey && overrides?.environment
      ? {
          apiKey: overrides.apiKey,
          env: overrides.environment,
        }
      : getBachsConfig();

  const environment = overrides?.environment ?? cfg.env;
  const apiKey = overrides?.apiKey ?? cfg.apiKey;
  const timeoutMs = overrides?.timeoutMs ?? DEFAULT_BACHS_TIMEOUT_MS;
  const baseURL = overrides?.baseURL;
  const cacheKey = `${environment}:${apiKey}:${baseURL ?? ""}:${timeoutMs}`;

  if (globalForBachs.__sellexploreBachsSdkClient?.cacheKey === cacheKey) {
    return globalForBachs.__sellexploreBachsSdkClient.client;
  }

  const client = new Bachs({
    apiKey,
    environment,
    ...(baseURL ? { baseURL } : {}),
    timeoutMs,
    maxRetries: 2,
  });

  globalForBachs.__sellexploreBachsSdkClient = { cacheKey, client };
  return client;
}

export function resetBachsClientForTests(): void {
  globalForBachs.__sellexploreBachsSdkClient = undefined;
}

export interface CreateBachsSubscriptionCheckoutInput {
  productId: string;
  customer: CustomerInput;
  successUrl?: string;
  cancelUrl?: string;
  reference?: string;
  metadata?: Record<string, JsonValue>;
  idempotencyKey?: string;
}

export async function createBachsSubscriptionCheckout(
  input: CreateBachsSubscriptionCheckoutInput,
): Promise<CheckoutSessionCreated> {
  const client = getBachsClient();
  const cfg = getBachsConfig();
  const successUrl =
    input.successUrl ?? `${cfg.publicAppUrl}/dashboard/subscription?checkout=success`;
  const cancelUrl =
    input.cancelUrl ?? `${cfg.publicAppUrl}/dashboard/subscription?checkout=cancelled`;

  return client.checkoutSessions.create(
    {
      product_cart: [{ product_id: input.productId, quantity: 1 }],
      customer: input.customer,
      customer_creation: "always",
      success_url: successUrl,
      cancel_url: cancelUrl,
      ...(input.reference ? { reference: input.reference } : {}),
      ...(input.metadata ? { metadata: input.metadata } : {}),
    },
    input.idempotencyKey ? { idempotencyKey: input.idempotencyKey } : undefined,
  );
}

export async function createBachsCustomerPortalSession(
  customerId: string,
  options?: { idempotencyKey?: string },
): Promise<PortalSessionResponse> {
  const client = getBachsClient();
  return client.customerPortal.createSession(
    customerId,
    options?.idempotencyKey
      ? { idempotencyKey: options.idempotencyKey }
      : undefined,
  );
}

export async function getBachsCheckoutSession(
  checkoutId: string,
): Promise<CheckoutSessionResponse> {
  const client = getBachsClient();
  return client.checkoutSessions.get(checkoutId);
}

export async function getBachsSubscription(
  subscriptionId: string,
): Promise<SubscriptionResponse> {
  const client = getBachsClient();
  return client.subscriptions.get(subscriptionId);
}

export async function cancelBachsSubscription(
  subscriptionId: string,
  input?: CancelSubscriptionRequest,
  options?: { idempotencyKey?: string },
): Promise<SubscriptionResponse> {
  const client = getBachsClient();
  return client.subscriptions.cancel(
    subscriptionId,
    input,
    options?.idempotencyKey
      ? { idempotencyKey: options.idempotencyKey }
      : undefined,
  );
}

export {
  Bachs,
  BachsError,
  BachsApiError,
  BachsConfigError,
  BachsNetworkError,
  BachsTimeoutError,
  BachsAbortError,
  BachsResponseError,
  BachsWebhookError,
};
export type {
  CancelSubscriptionRequest,
  CheckoutSessionCreated,
  CheckoutSessionResponse,
  CustomerInput,
  JsonValue,
  PortalSessionResponse,
  SubscriptionResponse,
};
