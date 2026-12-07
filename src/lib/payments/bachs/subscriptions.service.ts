// src/lib/payments/bachs/subscriptions.service.ts
//
// Bachs SaaS Subscriptions & Customer Portal domain service.
// Zero top-level Next.js imports so Node `--experimental-strip-types` unit tests
// can exercise every transition and webhook idempotency guard directly.

import { randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";
import type {
  CheckoutSessionCreated,
  CustomerInput,
  JsonValue,
  PortalSessionResponse,
  WebhookEvent,
} from "@bachs/sdk";
import type {
  StorePlanStatusValue,
  StorePlanValue,
} from "@/src/lib/admin/subscriptions-shared";
import {
  getBachsConfig,
  getBachsPlanProductIds,
  PaymentConfigError,
  resolveBachsPlanProductId,
  resolvePlanFromBachsProductId,
  validatePublicAppUrl,
  type BillingInterval,
  type PaidPlanTier,
} from "../config";
import { isBillingInterval } from "../plans";
import { buildBachsWebhookDedupeKey } from "./webhook-verify";

export type StoreSubscriptionStatusValue =
  | "TRIALING"
  | "ACTIVE"
  | "PAST_DUE"
  | "UNPAID"
  | "CANCELED";

export type SubscriptionPlanKey =
  | "GROW"
  | "PRO"
  | "GROW_QUARTERLY"
  | "PRO_QUARTERLY"
  | "GROW_BIANNUAL"
  | "PRO_BIANNUAL"
  | "GROW_YEARLY"
  | "PRO_YEARLY";

export type BachsSubscriptionErrorCode =
  | "STORE_NOT_FOUND"
  | "INVALID_PLAN_KEY"
  | "INVALID_RETURN_PATH"
  | "PLAN_NOT_CONFIGURED"
  | "NO_BILLING_CUSTOMER"
  | "MISSING_CUSTOMER_EMAIL"
  | "BACHS_API_ERROR"
  | "PAYMENT_CONFIG_ERROR";

export class BachsSubscriptionServiceError extends Error {
  readonly code: BachsSubscriptionErrorCode;

  constructor(message: string, code: BachsSubscriptionErrorCode) {
    super(message);
    this.name = "BachsSubscriptionServiceError";
    this.code = code;
  }
}

export interface CreateSubscriptionCheckoutInput {
  storeId: string;
  planKey: SubscriptionPlanKey;
  interval?: BillingInterval;
  returnPath?: string;
}

export interface CreateSubscriptionCheckoutResult {
  checkoutId: string;
  checkoutUrl: string;
  reference: string;
  planTier: PaidPlanTier;
  interval: BillingInterval;
  productId: string;
}

export interface CreateBillingPortalResult {
  sessionId: string;
  portalUrl: string;
  customerId: string;
}

export interface StoreBillingSummary {
  storeId: string;
  planTier: StorePlanValue;
  planStatus: StorePlanStatusValue;
  subscriptionStatus: StoreSubscriptionStatusValue | null;
  billingInterval: BillingInterval | null;
  paymentActionRequired: boolean;
  graceAccess: boolean;
  cancelAtPeriodEnd: boolean;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  hasBillingPortal: boolean;
  bachsSubscriptionId: string | null;
  lastInvoiceId: string | null;
}

export interface BachsSubscriptionWebhookOutcome {
  status: "processed" | "duplicate" | "ignored" | "failed";
  eventId: string;
  dedupeKey: string;
  eventType: string;
  storeId?: string | null;
  planTier?: StorePlanValue;
  subscriptionStatus?: StoreSubscriptionStatusValue;
  paymentActionRequired?: boolean;
  graceAccess?: boolean;
  reason?: string;
}

export interface BachsSubStoreRecord {
  id: string;
  store_name: string;
  slug: string;
  contactEmail: string | null;
  phone: string | null;
  plan: StorePlanValue;
  planStatus: StorePlanStatusValue;
  planExpiresAt: Date | null;
  owner: {
    name: string;
    email: string;
    phone: string | null;
  };
  subscription: {
    id: string;
    bachsCustomerId: string | null;
    bachsSubscriptionId: string | null;
    bachsProductId: string | null;
    planTier: StorePlanValue;
    status: StoreSubscriptionStatusValue;
    currentPeriodStart: Date | null;
    currentPeriodEnd: Date | null;
    cancelAtPeriodEnd: boolean;
    lastInvoiceId: string | null;
  } | null;
}

export interface BachsSubscriptionRecord {
  id: string;
  storeId: string;
  bachsCustomerId: string | null;
  bachsSubscriptionId: string | null;
  bachsProductId: string | null;
  planTier: StorePlanValue;
  status: StoreSubscriptionStatusValue;
  currentPeriodStart: Date | null;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
  lastInvoiceId: string | null;
  store?: {
    id: string;
    slug: string;
    plan: StorePlanValue;
    planStatus: StorePlanStatusValue;
    planExpiresAt: Date | null;
  };
}

export interface BachsWebhookEventRecord {
  id: string;
  provider: "BACHS" | "PAYSTACK";
  dedupeKey: string;
  eventType: string;
  status: "PROCESSING" | "PROCESSED" | "IGNORED" | "FAILED";
  errorMessage: string | null;
  processedAt: Date | null;
}

export interface BachsSubscriptionsDbTx {
  store: {
    findUnique(args: {
      where: { id: string };
      select: Record<string, unknown>;
    }): Promise<{
      id: string;
      slug: string;
      plan: StorePlanValue;
      planStatus: StorePlanStatusValue;
      planExpiresAt: Date | null;
    } | null>;
    update(args: {
      where: { id: string };
      data: Record<string, unknown>;
    }): Promise<unknown>;
  };
  storeSubscription: {
    findUnique(args: {
      where: { storeId?: string; bachsSubscriptionId?: string };
    }): Promise<BachsSubscriptionRecord | null>;
    findFirst(args: {
      where: Record<string, unknown>;
    }): Promise<BachsSubscriptionRecord | null>;
    upsert(args: {
      where: { storeId: string };
      create: Record<string, unknown>;
      update: Record<string, unknown>;
    }): Promise<BachsSubscriptionRecord>;
  };
}

export interface BachsSubscriptionsDbClient
  extends Omit<BachsSubscriptionsDbTx, "store"> {
  store: {
    findUnique(args: {
      where: { id: string };
      select: Record<string, unknown>;
    }): Promise<BachsSubStoreRecord | null>;
    update(args: {
      where: { id: string };
      data: Record<string, unknown>;
    }): Promise<unknown>;
  };
  paymentWebhookEvent: {
    create(args: {
      data: {
        provider: "BACHS";
        dedupeKey: string;
        eventType: string;
        payload: Prisma.InputJsonValue;
        status: "PROCESSING";
      };
    }): Promise<BachsWebhookEventRecord>;
    update(args: {
      where: { id: string };
      data: {
        status: "PROCESSED" | "IGNORED" | "FAILED";
        errorMessage?: string | null;
        processedAt?: Date | null;
      };
    }): Promise<BachsWebhookEventRecord>;
  };
  $transaction<T>(fn: (tx: BachsSubscriptionsDbTx) => Promise<T>): Promise<T>;
}

export interface BachsSubscriptionsDeps {
  db?: BachsSubscriptionsDbClient;
  env?: Record<string, string | undefined>;
  now?: () => Date;
  createCheckout?: (input: {
    productId: string;
    customer: CustomerInput;
    successUrl: string;
    cancelUrl: string;
    reference: string;
    metadata: Record<string, JsonValue>;
    idempotencyKey: string;
  }) => Promise<CheckoutSessionCreated>;
  createPortalSession?: (
    customerId: string,
    options?: { idempotencyKey?: string },
  ) => Promise<PortalSessionResponse>;
  invalidateCaches?: (
    storeId: string,
    slug: string,
    source: "action" | "route",
  ) => Promise<void> | void;
}

const DEFAULT_RETURN_PATH = "/dashboard/subscription";

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : null;
}

function parseDateOrNull(value: unknown): Date | null {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value === "string" && value.trim()) {
    const parsed = new Date(value.trim());
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    const ms = value > 10_000_000_000 ? value : value * 1000;
    const parsed = new Date(ms);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  return null;
}

function parsePlanTierHint(raw: unknown): PaidPlanTier | null {
  if (typeof raw !== "string") return null;
  const upper = raw.trim().toUpperCase();
  if (upper === "GROW" || upper.startsWith("GROW_")) return "GROW";
  if (upper === "PRO" || upper.startsWith("PRO_")) return "PRO";
  return null;
}

export function normalizeSubscriptionPlanKey(
  planKey: string,
  interval?: BillingInterval,
  env?: Record<string, string | undefined>,
): { planTier: PaidPlanTier; interval: BillingInterval } {
  const normalized = (planKey ?? "").trim().toUpperCase();
  if (normalized === "GROW_QUARTERLY") {
    return { planTier: "GROW", interval: "quarterly" };
  }
  if (normalized === "PRO_QUARTERLY") {
    return { planTier: "PRO", interval: "quarterly" };
  }
  if (normalized === "GROW_BIANNUAL") {
    return { planTier: "GROW", interval: "biannual" };
  }
  if (normalized === "PRO_BIANNUAL") {
    return { planTier: "PRO", interval: "biannual" };
  }
  if (normalized === "GROW_YEARLY") {
    return { planTier: "GROW", interval: "yearly" };
  }
  if (normalized === "PRO_YEARLY") {
    return { planTier: "PRO", interval: "yearly" };
  }

  if (normalized !== "GROW" && normalized !== "PRO") {
    throw new BachsSubscriptionServiceError(
      `Unsupported subscription plan key "${planKey}". Expected GROW or PRO.`,
      "INVALID_PLAN_KEY",
    );
  }

  const planTier = normalized as PaidPlanTier;
  if (isBillingInterval(interval)) {
    return { planTier, interval };
  }

  const ids = getBachsPlanProductIds(env);
  if (planTier === "GROW") {
    if (ids.growQuarterly) return { planTier: "GROW", interval: "quarterly" };
    if (ids.growBiannual) return { planTier: "GROW", interval: "biannual" };
    if (ids.growYearly) return { planTier: "GROW", interval: "yearly" };
  } else {
    if (ids.proQuarterly) return { planTier: "PRO", interval: "quarterly" };
    if (ids.proBiannual) return { planTier: "PRO", interval: "biannual" };
    if (ids.proYearly) return { planTier: "PRO", interval: "yearly" };
  }

  throw new BachsSubscriptionServiceError(
    `No Bachs product ID is configured for the ${planTier} plan.`,
    "PLAN_NOT_CONFIGURED",
  );
}

export function buildValidatedSubscriptionReturnUrls(
  publicAppUrl: string,
  returnPath?: string,
): { successUrl: string; cancelUrl: string } {
  let cleanBase: string;
  try {
    cleanBase = validatePublicAppUrl(publicAppUrl);
  } catch (err) {
    throw new BachsSubscriptionServiceError(
      err instanceof Error ? err.message : "Invalid BACHS_PUBLIC_APP_URL.",
      "PAYMENT_CONFIG_ERROR",
    );
  }

  const trimmedPath = (returnPath ?? DEFAULT_RETURN_PATH).trim();
  const path = trimmedPath || DEFAULT_RETURN_PATH;

  if (
    !path.startsWith("/") ||
    path.startsWith("//") ||
    path.includes("://") ||
    path.includes("\\")
  ) {
    throw new BachsSubscriptionServiceError(
      "Return path must be a relative in-app path starting with '/'.",
      "INVALID_RETURN_PATH",
    );
  }

  const successUrlObj = new URL(`${cleanBase}${path}`);
  successUrlObj.searchParams.set("checkout", "success");

  const cancelUrlObj = new URL(`${cleanBase}${path}`);
  cancelUrlObj.searchParams.set("checkout", "cancelled");

  return {
    successUrl: successUrlObj.toString(),
    cancelUrl: cancelUrlObj.toString(),
  };
}

export function buildSubscriptionCheckoutReference(
  storeId: string,
  planTier: PaidPlanTier,
): string {
  const safeStore = storeId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 24) || "store";
  const entropy = randomBytes(4).toString("hex");
  return `se_sub_${safeStore}_${planTier.toLowerCase()}_${entropy}`;
}

export function deriveBillingFlags(input: {
  planTier: StorePlanValue;
  planStatus: StorePlanStatusValue;
  subscriptionStatus: StoreSubscriptionStatusValue | null;
}): { paymentActionRequired: boolean; graceAccess: boolean } {
  const isPastDue =
    input.subscriptionStatus === "PAST_DUE" || input.planStatus === "PAST_DUE";
  const isUnpaid = input.subscriptionStatus === "UNPAID";
  return {
    paymentActionRequired: isPastDue || isUnpaid,
    graceAccess: isPastDue && input.planTier !== "FREE",
  };
}

async function getDefaultDb(): Promise<BachsSubscriptionsDbClient> {
  const { prisma } = await import("@/src/lib/prisma");
  return prisma as unknown as BachsSubscriptionsDbClient;
}

async function defaultInvalidateCaches(
  storeId: string,
  slug: string,
  source: "action" | "route",
): Promise<void> {
  const {
    invalidateAdminAnalytics,
    invalidateStoreShell,
    invalidateVendorAnalytics,
    invalidateWholesaleStore,
  } = await import("@/src/lib/cache/invalidate");

  invalidateStoreShell(storeId, slug, { affectsExplore: true, source });
  invalidateVendorAnalytics(storeId, { source });
  invalidateWholesaleStore(storeId, { source });
  invalidateAdminAnalytics({ source });
}

export async function createSubscriptionCheckoutForStore(
  input: CreateSubscriptionCheckoutInput,
  deps?: BachsSubscriptionsDeps,
): Promise<CreateSubscriptionCheckoutResult> {
  const db = deps?.db ?? (await getDefaultDb());
  const { planTier, interval } = normalizeSubscriptionPlanKey(
    input.planKey,
    input.interval,
    deps?.env,
  );

  let productId: string;
  let publicAppUrl: string;
  try {
    const cfg = getBachsConfig(deps?.env);
    publicAppUrl = cfg.publicAppUrl;
    productId = resolveBachsPlanProductId(planTier, interval, deps?.env);
  } catch (err) {
    if (err instanceof PaymentConfigError) {
      throw new BachsSubscriptionServiceError(
        err.message,
        err.code === "MISSING_BACHS_PLAN_PRODUCT_ID"
          ? "PLAN_NOT_CONFIGURED"
          : "PAYMENT_CONFIG_ERROR",
      );
    }
    throw err;
  }

  const { successUrl, cancelUrl } = buildValidatedSubscriptionReturnUrls(
    publicAppUrl,
    input.returnPath,
  );

  const store = await db.store.findUnique({
    where: { id: input.storeId },
    select: {
      id: true,
      store_name: true,
      slug: true,
      contactEmail: true,
      phone: true,
      plan: true,
      planStatus: true,
      planExpiresAt: true,
      owner: { select: { name: true, email: true, phone: true } },
      subscription: {
        select: {
          id: true,
          bachsCustomerId: true,
          bachsSubscriptionId: true,
          bachsProductId: true,
          planTier: true,
          status: true,
          currentPeriodStart: true,
          currentPeriodEnd: true,
          cancelAtPeriodEnd: true,
          lastInvoiceId: true,
        },
      },
    },
  });

  if (!store) {
    throw new BachsSubscriptionServiceError(
      "Store not found.",
      "STORE_NOT_FOUND",
    );
  }

  const customerEmail =
    store.owner.email?.trim() || store.contactEmail?.trim() || "";
  if (!store.subscription?.bachsCustomerId && !customerEmail) {
    throw new BachsSubscriptionServiceError(
      "A valid owner or store email is required to start billing.",
      "MISSING_CUSTOMER_EMAIL",
    );
  }

  const customer: CustomerInput = store.subscription?.bachsCustomerId
    ? { customer_id: store.subscription.bachsCustomerId }
    : {
        email: customerEmail,
        name: store.owner.name?.trim() || store.store_name,
        phone_number: store.phone?.trim() || store.owner.phone?.trim() || null,
      };

  const reference = buildSubscriptionCheckoutReference(store.id, planTier);

  const createCheckout =
    deps?.createCheckout ??
    (async (payload) => {
      const { createBachsSubscriptionCheckout } = await import("./client");
      return createBachsSubscriptionCheckout(payload);
    });

  let session: CheckoutSessionCreated;
  try {
    session = await createCheckout({
      productId,
      customer,
      successUrl,
      cancelUrl,
      reference,
      metadata: {
        kind: "subscription",
        storeId: store.id,
        planKey: planTier,
        interval,
      },
      idempotencyKey: reference,
    });
  } catch (err) {
    throw new BachsSubscriptionServiceError(
      err instanceof Error
        ? err.message
        : "Could not start Bachs subscription checkout.",
      "BACHS_API_ERROR",
    );
  }

  return {
    checkoutId: session.checkout_id,
    checkoutUrl: session.checkout_url,
    reference: session.reference ?? reference,
    planTier,
    interval,
    productId,
  };
}

export async function createBillingPortalForStore(
  storeId: string,
  deps?: BachsSubscriptionsDeps,
): Promise<CreateBillingPortalResult> {
  const db = deps?.db ?? (await getDefaultDb());
  const sub = await db.storeSubscription.findUnique({
    where: { storeId },
  });

  if (!sub?.bachsCustomerId) {
    throw new BachsSubscriptionServiceError(
      "No active Bachs billing customer found for this store yet.",
      "NO_BILLING_CUSTOMER",
    );
  }

  const createPortal =
    deps?.createPortalSession ??
    (async (customerId, options) => {
      const { createBachsCustomerPortalSession } = await import("./client");
      return createBachsCustomerPortalSession(customerId, options);
    });

  try {
    const portal = await createPortal(sub.bachsCustomerId, {
      idempotencyKey: `portal_${storeId}_${Math.floor(Date.now() / 60_000)}`,
    });
    return {
      sessionId: portal.id,
      portalUrl: portal.url,
      customerId: sub.bachsCustomerId,
    };
  } catch (err) {
    throw new BachsSubscriptionServiceError(
      err instanceof Error
        ? err.message
        : "Could not open Bachs billing portal.",
      "BACHS_API_ERROR",
    );
  }
}

export async function getStoreBillingSummary(
  storeId: string,
  deps?: BachsSubscriptionsDeps,
): Promise<StoreBillingSummary> {
  const db = deps?.db ?? (await getDefaultDb());
  const store = await db.store.findUnique({
    where: { id: storeId },
    select: {
      id: true,
      store_name: true,
      slug: true,
      contactEmail: true,
      phone: true,
      plan: true,
      planStatus: true,
      planExpiresAt: true,
      owner: { select: { name: true, email: true, phone: true } },
      subscription: {
        select: {
          id: true,
          bachsCustomerId: true,
          bachsSubscriptionId: true,
          bachsProductId: true,
          planTier: true,
          status: true,
          currentPeriodStart: true,
          currentPeriodEnd: true,
          cancelAtPeriodEnd: true,
          lastInvoiceId: true,
        },
      },
    },
  });

  if (!store) {
    throw new BachsSubscriptionServiceError(
      "Store not found.",
      "STORE_NOT_FOUND",
    );
  }

  const sub = store.subscription;
  const resolvedProduct = sub?.bachsProductId
    ? resolvePlanFromBachsProductId(sub.bachsProductId, deps?.env)
    : null;
  const flags = deriveBillingFlags({
    planTier: store.plan,
    planStatus: store.planStatus,
    subscriptionStatus: sub?.status ?? null,
  });

  return {
    storeId: store.id,
    planTier: store.plan,
    planStatus: store.planStatus,
    subscriptionStatus: sub?.status ?? null,
    billingInterval: resolvedProduct?.interval ?? null,
    paymentActionRequired: flags.paymentActionRequired,
    graceAccess: flags.graceAccess,
    cancelAtPeriodEnd: sub?.cancelAtPeriodEnd ?? false,
    currentPeriodStart: sub?.currentPeriodStart
      ? sub.currentPeriodStart.toISOString()
      : null,
    currentPeriodEnd: sub?.currentPeriodEnd
      ? sub.currentPeriodEnd.toISOString()
      : store.planExpiresAt
        ? store.planExpiresAt.toISOString()
        : null,
    hasBillingPortal: Boolean(sub?.bachsCustomerId),
    bachsSubscriptionId: sub?.bachsSubscriptionId ?? null,
    lastInvoiceId: sub?.lastInvoiceId ?? null,
  };
}

function isSupportedSubscriptionEventType(eventType: string): boolean {
  switch (eventType) {
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
    case "subscription.created":
    case "subscription.activated":
    case "subscription.updated":
    case "subscription.past_due":
    case "subscription.deleted":
    case "subscription.canceled":
    case "subscription.cancelled":
    case "invoice.paid":
    case "invoice.payment_succeeded":
    case "invoice.payment_failed":
    case "invoice.failed":
      return true;
    default:
      return false;
  }
}

function extractSubscriptionFields(event: WebhookEvent) {
  const data = asRecord(event.data);
  const nestedSub = asRecord(data.subscription);
  const metadata = {
    ...asRecord(nestedSub.metadata),
    ...asRecord(data.metadata),
  };

  const customerObj = asRecord(data.customer);
  const subCustomerObj = asRecord(nestedSub.customer);

  const storeId =
    asString(metadata.storeId) ??
    asString(metadata.store_id) ??
    asString(data.storeId) ??
    asString(data.store_id);

  const bachsSubscriptionId = event.type.startsWith("invoice.")
    ? (asString(data.subscription_id) ??
      asString(nestedSub.id) ??
      asString(data.subscription))
    : (asString(data.subscription_id) ??
      asString(nestedSub.id) ??
      asString(data.id));

  const bachsCustomerId =
    asString(data.customer_id) ??
    asString(customerObj.customer_id) ??
    asString(customerObj.id) ??
    asString(nestedSub.customer_id) ??
    asString(subCustomerObj.customer_id) ??
    asString(subCustomerObj.id);

  const items = Array.isArray(data.items)
    ? data.items
    : Array.isArray(nestedSub.items)
      ? nestedSub.items
      : [];
  const firstItem = asRecord(items[0]);

  const productId =
    asString(data.product_id) ??
    asString(nestedSub.product_id) ??
    asString(firstItem.product_id) ??
    asString(firstItem.id);

  const invoiceId = event.type.startsWith("invoice.")
    ? (asString(data.invoice_id) ?? asString(data.id))
    : (asString(data.last_invoice_id) ?? asString(data.invoice_id));

  const rawStatus = (
    asString(data.status) ??
    asString(nestedSub.status) ??
    ""
  ).toLowerCase();

  const currentPeriodStart =
    parseDateOrNull(data.current_period_start) ??
    parseDateOrNull(nestedSub.current_period_start);
  const currentPeriodEnd =
    parseDateOrNull(data.current_period_end) ??
    parseDateOrNull(nestedSub.current_period_end) ??
    parseDateOrNull(data.next_billed_at);

  const cancelAtPeriodEnd =
    typeof data.cancel_at_period_end === "boolean"
      ? data.cancel_at_period_end
      : typeof nestedSub.cancel_at_period_end === "boolean"
        ? nestedSub.cancel_at_period_end
        : false;

  const planHint =
    parsePlanTierHint(metadata.planKey) ??
    parsePlanTierHint(metadata.plan_key) ??
    parsePlanTierHint(metadata.planTier) ??
    parsePlanTierHint(metadata.plan);

  return {
    storeId,
    bachsSubscriptionId,
    bachsCustomerId,
    productId,
    invoiceId,
    rawStatus,
    currentPeriodStart,
    currentPeriodEnd,
    cancelAtPeriodEnd,
    planHint,
  };
}

function hasActiveManualOverride(
  store: { planStatus: StorePlanStatusValue; planExpiresAt: Date | null },
  now: Date,
): boolean {
  if (store.planStatus !== "MANUAL_OVERRIDE") return false;
  if (!store.planExpiresAt) return true;
  return store.planExpiresAt.getTime() > now.getTime();
}

export async function processBachsSubscriptionEvent(
  event: WebhookEvent,
  deps?: BachsSubscriptionsDeps,
): Promise<BachsSubscriptionWebhookOutcome> {
  const dedupeKey = buildBachsWebhookDedupeKey(event.id);
  if (!isSupportedSubscriptionEventType(event.type)) {
    return {
      status: "ignored",
      eventId: event.id,
      dedupeKey,
      eventType: event.type,
      reason: "unsupported_event_type",
    };
  }

  const db = deps?.db ?? (await getDefaultDb());
  const now = (deps?.now ?? (() => new Date()))();
  const extracted = extractSubscriptionFields(event);

  const result = await db.$transaction(async (tx) => {
    let existingSub: BachsSubscriptionRecord | null = null;
    if (extracted.storeId) {
      existingSub = await tx.storeSubscription.findUnique({
        where: { storeId: extracted.storeId },
      });
    }
    if (!existingSub && extracted.bachsSubscriptionId) {
      existingSub = await tx.storeSubscription.findUnique({
        where: { bachsSubscriptionId: extracted.bachsSubscriptionId },
      });
    }
    if (!existingSub && extracted.bachsCustomerId) {
      existingSub = await tx.storeSubscription.findFirst({
        where: { bachsCustomerId: extracted.bachsCustomerId },
      });
    }

    const resolvedStoreId = extracted.storeId ?? existingSub?.storeId ?? null;
    if (!resolvedStoreId) {
      return {
        status: "ignored" as const,
        reason: "store_not_resolved",
      };
    }

    const store = await tx.store.findUnique({
      where: { id: resolvedStoreId },
      select: {
        id: true,
        slug: true,
        plan: true,
        planStatus: true,
        planExpiresAt: true,
      },
    });
    if (!store) {
      return {
        status: "ignored" as const,
        reason: "store_not_found",
      };
    }

    const resolvedFromProduct = extracted.productId
      ? resolvePlanFromBachsProductId(extracted.productId, deps?.env)
      : null;

    const existingPaidTier: PaidPlanTier | null =
      existingSub?.planTier === "GROW" || existingSub?.planTier === "PRO"
        ? existingSub.planTier
        : store.plan === "GROW" || store.plan === "PRO"
          ? store.plan
          : null;

    const paidPlanTier: PaidPlanTier | null =
      resolvedFromProduct?.planTier ?? extracted.planHint ?? existingPaidTier;

    let nextSubStatus: StoreSubscriptionStatusValue =
      existingSub?.status ?? "ACTIVE";
    let nextStorePlan: StorePlanValue = paidPlanTier ?? store.plan;
    let nextStorePlanStatus: StorePlanStatusValue = "ACTIVE";
    let nextStoreExpiresAt: Date | null =
      extracted.currentPeriodEnd ??
      existingSub?.currentPeriodEnd ??
      store.planExpiresAt ??
      null;
    let nextSubPlanTier: StorePlanValue = paidPlanTier ?? "FREE";
    let nextCancelAtPeriodEnd =
      extracted.cancelAtPeriodEnd || existingSub?.cancelAtPeriodEnd || false;

    if (
      event.type === "customer.subscription.deleted" ||
      event.type === "subscription.deleted" ||
      event.type === "subscription.canceled" ||
      event.type === "subscription.cancelled" ||
      extracted.rawStatus === "canceled" ||
      extracted.rawStatus === "cancelled" ||
      extracted.rawStatus === "unpaid"
    ) {
      nextSubStatus = extracted.rawStatus === "unpaid" ? "UNPAID" : "CANCELED";
      nextSubPlanTier = "FREE";
      nextStorePlan = "FREE";
      nextStorePlanStatus = "CANCELED";
      nextStoreExpiresAt = null;
      nextCancelAtPeriodEnd = false;
    } else if (
      event.type === "invoice.payment_failed" ||
      event.type === "invoice.failed" ||
      event.type === "subscription.past_due" ||
      extracted.rawStatus === "past_due"
    ) {
      nextSubStatus = "PAST_DUE";
      nextSubPlanTier = paidPlanTier ?? "GROW";
      // Grace access: keep current paid tier active while flagging paymentActionRequired
      nextStorePlan = paidPlanTier ?? (store.plan === "FREE" ? "GROW" : store.plan);
      nextStorePlanStatus = "PAST_DUE";
    } else if (
      event.type === "invoice.paid" ||
      event.type === "invoice.payment_succeeded" ||
      event.type === "subscription.activated" ||
      event.type === "customer.subscription.created" ||
      event.type === "subscription.created" ||
      event.type === "customer.subscription.updated" ||
      event.type === "subscription.updated"
    ) {
      nextSubStatus = extracted.rawStatus === "trialing" ? "TRIALING" : "ACTIVE";
      if (!paidPlanTier) {
        return {
          status: "ignored" as const,
          reason: "plan_tier_not_resolved",
        };
      }
      nextSubPlanTier = paidPlanTier;
      nextStorePlan = paidPlanTier;
      nextStorePlanStatus = "ACTIVE";
      if (typeof extracted.cancelAtPeriodEnd === "boolean") {
        nextCancelAtPeriodEnd = extracted.cancelAtPeriodEnd;
      }
    }

    const subscriptionData = {
      bachsCustomerId:
        extracted.bachsCustomerId ?? existingSub?.bachsCustomerId ?? null,
      bachsSubscriptionId:
        extracted.bachsSubscriptionId ?? existingSub?.bachsSubscriptionId ?? null,
      bachsProductId:
        extracted.productId ?? existingSub?.bachsProductId ?? null,
      planTier: nextSubPlanTier,
      status: nextSubStatus,
      currentPeriodStart:
        extracted.currentPeriodStart ?? existingSub?.currentPeriodStart ?? null,
      currentPeriodEnd:
        extracted.currentPeriodEnd ?? existingSub?.currentPeriodEnd ?? null,
      cancelAtPeriodEnd: nextCancelAtPeriodEnd,
      lastInvoiceId: extracted.invoiceId ?? existingSub?.lastInvoiceId ?? null,
    };

    await tx.storeSubscription.upsert({
      where: { storeId: store.id },
      create: {
        storeId: store.id,
        ...subscriptionData,
      },
      update: subscriptionData,
    });

    const preserveManualOverride = hasActiveManualOverride(store, now);
    if (!preserveManualOverride) {
      await tx.store.update({
        where: { id: store.id },
        data: {
          plan: nextStorePlan,
          planStatus: nextStorePlanStatus,
          planExpiresAt: nextStoreExpiresAt,
          planUpdatedAt: now,
        },
      });
    }

    const effectivePlan = preserveManualOverride ? store.plan : nextStorePlan;
    const effectivePlanStatus = preserveManualOverride
      ? store.planStatus
      : nextStorePlanStatus;
    const flags = deriveBillingFlags({
      planTier: effectivePlan,
      planStatus: effectivePlanStatus,
      subscriptionStatus: nextSubStatus,
    });

    return {
      status: "processed" as const,
      storeId: store.id,
      slug: store.slug,
      planTier: effectivePlan,
      subscriptionStatus: nextSubStatus,
      paymentActionRequired: flags.paymentActionRequired,
      graceAccess: flags.graceAccess,
    };
  });

  if (result.status !== "processed") {
    return {
      status: "ignored",
      eventId: event.id,
      dedupeKey,
      eventType: event.type,
      reason: result.reason,
    };
  }

  const invalidate = deps?.invalidateCaches ?? defaultInvalidateCaches;
  await invalidate(result.storeId, result.slug, "route");

  return {
    status: "processed",
    eventId: event.id,
    dedupeKey,
    eventType: event.type,
    storeId: result.storeId,
    planTier: result.planTier,
    subscriptionStatus: result.subscriptionStatus,
    paymentActionRequired: result.paymentActionRequired,
    graceAccess: result.graceAccess,
  };
}

export async function handleBachsWebhookDelivery(
  event: WebhookEvent,
  deps?: BachsSubscriptionsDeps,
): Promise<BachsSubscriptionWebhookOutcome> {
  const db = deps?.db ?? (await getDefaultDb());
  const dedupeKey = buildBachsWebhookDedupeKey(event.id);
  const now = (deps?.now ?? (() => new Date()))();

  let webhookRow: BachsWebhookEventRecord;
  try {
    webhookRow = await db.paymentWebhookEvent.create({
      data: {
        provider: "BACHS",
        dedupeKey,
        eventType: event.type,
        payload: event as unknown as Prisma.InputJsonValue,
        status: "PROCESSING",
      },
    });
  } catch (err) {
    const code = (err as { code?: string } | null)?.code;
    if (code === "P2002") {
      return {
        status: "duplicate",
        eventId: event.id,
        dedupeKey,
        eventType: event.type,
      };
    }
    throw err;
  }

  try {
    const outcome = await processBachsSubscriptionEvent(event, deps);
    await db.paymentWebhookEvent.update({
      where: { id: webhookRow.id },
      data: {
        status: outcome.status === "ignored" ? "IGNORED" : "PROCESSED",
        errorMessage: null,
        processedAt: now,
      },
    });
    return outcome;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await db.paymentWebhookEvent
      .update({
        where: { id: webhookRow.id },
        data: {
          status: "FAILED",
          errorMessage: message.slice(0, 1000),
        },
      })
      .catch(() => {});

    return {
      status: "failed",
      eventId: event.id,
      dedupeKey,
      eventType: event.type,
      reason: message,
    };
  }
}
