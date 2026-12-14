// src/lib/payments/paystack/orders.service.ts
//
// Paystack Split Order Checkout, Refunds, Disputes, and Webhook Engine:
//   - Authoritative DB Order total + active StorePaystackSubaccount enforcement
//   - Safe fee-bearer split calculation via `computePaystackSplit`
//   - Verify-before-credit (`GET /transaction/verify/{reference}`) on `charge.success`
//   - Atomic `PaymentWebhookEvent` deduplication & transactional order confirmation
//   - Non-blocking `after()` side effects ONLY on first unpaid -> paid transition
//   - Refund & 16-hour high-priority Nigerian dispute lifecycle tracking
//
// Zero top-level Next.js imports so Node `--experimental-strip-types` unit tests
// can run cleanly with injected fakes.

import type { Prisma } from "@prisma/client";
import type { PaymentConfirmationInput } from "@/src/lib/orders/order.service";
import { getPaystackPlatformPercentageCharge } from "../config";
import type {
  PaystackCreateRefundInput,
  PaystackInitializeTransactionInput,
  PaystackInitializeTransactionResult,
  PaystackRefund,
  PaystackVerifiedTransaction,
} from "./client";
import {
  buildOrderPaymentReference,
  computePaystackSplit,
  fromKobo,
  PaystackSplitError,
  toKobo,
  type PaystackFeeBearer,
} from "./split-math";
import { buildPaystackWebhookDedupeKey } from "./webhook-verify";

export const PAYSTACK_DISPUTE_RESPONSE_WINDOW_HOURS = 16;

export type OrderPaymentAttemptStatusValue =
  | "PENDING"
  | "SUCCEEDED"
  | "FAILED"
  | "ABANDONED"
  | "REFUND_PENDING"
  | "REFUNDED"
  | "DISPUTED";

export type PaystackOrderErrorCode =
  | "ORDER_NOT_FOUND"
  | "ORDER_ALREADY_PAID"
  | "ORDER_NOT_ACTIVE"
  | "STORE_SUSPENDED"
  | "STORE_ONLINE_PAYMENTS_NOT_CONFIGURED"
  | "INVALID_ORDER_AMOUNT"
  | "BELOW_MINIMUM_AMOUNT"
  | "PAYSTACK_INIT_FAILED"
  | "PAYSTACK_REFUND_FAILED"
  | "REFUND_NOT_ELIGIBLE";

export class PaystackOrderError extends Error {
  readonly code: PaystackOrderErrorCode;

  constructor(message: string, code: PaystackOrderErrorCode) {
    super(message);
    this.name = "PaystackOrderError";
    this.code = code;
  }
}

export interface CreatePaystackOrderCheckoutInput {
  orderId: string;
  callbackUrl?: string;
  channels?: PaystackInitializeTransactionInput["channels"];
  platformFeeBps?: number;
  platformFeeCapKobo?: number;
}

export interface CreatePaystackOrderCheckoutResult {
  orderId: string;
  storeId: string;
  attemptId: string;
  reference: string;
  accessCode: string;
  authorizationUrl: string;
  callbackUrl: string | null;
  subaccountCode: string;
  bearer: PaystackFeeBearer;
  grossAmount: string;
  platformFeeAmount: string;
}

export interface InitiatePaystackOrderRefundInput {
  orderId: string;
  reason: string;
  amountKobo?: number;
}

export interface InitiatePaystackOrderRefundResult {
  orderId: string;
  storeId: string;
  attemptId: string;
  refundId: string;
  refundStatus: string;
  amount: string;
}

export interface PaystackDisputeMetadata {
  disputeId: string | null;
  orderId: string;
  storeId: string;
  attemptId: string;
  reference: string;
  reason: string | null;
  status: string;
  amountKobo: number | null;
  flaggedAt: string;
  responseDeadlineAt: string;
  priority: "HIGH_16H";
}

export interface PaystackWebhookDeliveryOutcome {
  status: "processed" | "duplicate" | "ignored" | "failed";
  event: string;
  dedupeKey: string;
  orderId?: string | null;
  storeId?: string | null;
  attemptId?: string | null;
  rejected?: boolean;
  reason?: string;
  disputeMeta?: PaystackDisputeMetadata;
}

export interface PaystackOrderAttemptRecord {
  id: string;
  orderId: string;
  storeId: string;
  provider: string;
  reference: string;
  accessCode: string | null;
  authorizationUrl: string | null;
  subaccountCode: string | null;
  grossAmount: string | number | { toString(): string };
  platformFeeAmount: string | number | { toString(): string };
  gatewayFeeAmount: (string | number | { toString(): string }) | null;
  vendorNetAmount: (string | number | { toString(): string }) | null;
  feeBearer: string;
  currency: string;
  status: OrderPaymentAttemptStatusValue;
  paystackTransactionId: string | null;
  channel: string | null;
  paidAt: Date | null;
  order: {
    id: string;
    storeId: string;
    total: string | number | { toString(): string };
    currency: string;
    status: string;
    paymentStatus: string;
  };
}

export interface PaystackOrderRecord {
  id: string;
  storeId: string;
  reference: string | null;
  status: string;
  paymentStatus: string;
  currency: string;
  total: string | number | { toString(): string };
  customer: {
    email: string | null;
    name: string;
  };
  store: {
    id: string;
    slug: string;
    store_name: string;
    contactEmail: string | null;
    suspendedAt: Date | null;
    paystackSubaccount: {
      subaccountCode: string;
      percentageCharge: string | number | { toString(): string };
      isActive: boolean;
      isVerified: boolean;
    } | null;
  };
  _count: {
    paymentAttempts: number;
  };
}

export interface PaystackOrdersDbTx {
  order: {
    update(args: {
      where: { id: string };
      data: Record<string, unknown>;
    }): Promise<unknown>;
  };
  payment: {
    upsert(args: {
      where: { orderId: string };
      create: Record<string, unknown>;
      update: Record<string, unknown>;
    }): Promise<unknown>;
  };
  orderPaymentAttempt: {
    update(args: {
      where: { id: string };
      data: Record<string, unknown>;
    }): Promise<unknown>;
    updateMany(args: {
      where: Record<string, unknown>;
      data: Record<string, unknown>;
    }): Promise<{ count: number }>;
  };
}

export interface PaystackOrdersDbClient {
  order: {
    findUnique(args: {
      where: { id: string };
      select?: Record<string, unknown>;
      include?: Record<string, unknown>;
    }): Promise<PaystackOrderRecord | null>;
    update(args: {
      where: { id: string };
      data: Record<string, unknown>;
    }): Promise<unknown>;
  };
  payment: {
    upsert(args: {
      where: { orderId: string };
      create: Record<string, unknown>;
      update: Record<string, unknown>;
    }): Promise<unknown>;
  };
  orderPaymentAttempt: {
    create(args: {
      data: Record<string, unknown>;
    }): Promise<PaystackOrderAttemptRecord>;
    findUnique(args: {
      where: { reference?: string; id?: string };
      include?: Record<string, unknown>;
    }): Promise<PaystackOrderAttemptRecord | null>;
    findFirst(args: {
      where: Record<string, unknown>;
      orderBy?: Record<string, unknown>;
      include?: Record<string, unknown>;
    }): Promise<PaystackOrderAttemptRecord | null>;
    update(args: {
      where: { id: string };
      data: Record<string, unknown>;
    }): Promise<PaystackOrderAttemptRecord>;
    updateMany(args: {
      where: Record<string, unknown>;
      data: Record<string, unknown>;
    }): Promise<{ count: number }>;
  };
  paymentWebhookEvent: {
    create(args: {
      data: {
        provider: "PAYSTACK";
        dedupeKey: string;
        eventType: string;
        payload: Prisma.InputJsonValue;
        status: "PROCESSING";
      };
    }): Promise<{ id: string }>;
    update(args: {
      where: { id: string };
      data: {
        status?: "PROCESSED" | "IGNORED" | "FAILED";
        errorMessage?: string | null;
        processedAt?: Date | null;
        payload?: Prisma.InputJsonValue;
      };
    }): Promise<unknown>;
  };
  $transaction<T>(fn: (tx: PaystackOrdersDbTx) => Promise<T>): Promise<T>;
}

export interface PaystackOrdersDeps {
  db?: PaystackOrdersDbClient;
  env?: Record<string, string | undefined>;
  now?: () => Date;
  initializeTransaction?: (
    input: PaystackInitializeTransactionInput,
  ) => Promise<PaystackInitializeTransactionResult>;
  verifyTransaction?: (
    reference: string,
  ) => Promise<PaystackVerifiedTransaction>;
  createRefund?: (
    input: PaystackCreateRefundInput,
  ) => Promise<PaystackRefund>;
  confirmPaymentSuccessInTx?: (
    tx: PaystackOrdersDbTx,
    input: PaymentConfirmationInput,
  ) => Promise<{
    success: boolean;
    alreadyPaid: boolean;
    stockChanged: boolean;
    storeId: string;
    productSlugs: string[];
    productIds: string[];
  }>;
  markOrderRefundedInTx?: (
    tx: PaystackOrdersDbTx,
    orderId: string,
    options?: { storeId?: string },
  ) => Promise<{
    stockChanged: boolean;
    storeId: string;
    productSlugs: string[];
    productIds: string[];
  }>;
  updateOrderDisputeInTx?: (
    tx: PaystackOrdersDbTx,
    orderId: string,
    outcome: "opened" | "won" | "lost",
  ) => Promise<{
    stockChanged: boolean;
    storeId: string;
    productSlugs: string[];
    productIds: string[];
  }>;
  invalidateProduct?: (
    storeId: string,
    options: { productSlugs: string[]; source: "action" | "route" },
  ) => Promise<void> | void;
  invalidateVendorAnalytics?: (
    storeId: string,
    options: { source: "action" | "route" },
  ) => Promise<void> | void;
  syncInvoiceAfterPayment?: (orderId: string) => Promise<unknown>;
  syncInvoiceForOrderStatus?: (orderId: string) => Promise<unknown>;
  dispatchWhatsAppAlert?: (orderId: string) => Promise<void>;
  syncWholesaleStock?: (
    storeId: string,
    productIds: readonly string[],
  ) => Promise<unknown>;
  scheduleAfter?: (task: () => Promise<void>) => void;
}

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

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const n = Number(value.trim());
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

async function getDefaultDb(): Promise<PaystackOrdersDbClient> {
  const { prisma } = await import("@/src/lib/prisma");
  return prisma as unknown as PaystackOrdersDbClient;
}

async function getOrderServiceHelpers(deps?: PaystackOrdersDeps) {
  if (
    deps?.confirmPaymentSuccessInTx &&
    deps?.markOrderRefundedInTx &&
    deps?.updateOrderDisputeInTx
  ) {
    return {
      confirmPaymentSuccessInTx: deps.confirmPaymentSuccessInTx,
      markOrderRefundedInTx: deps.markOrderRefundedInTx,
      updateOrderDisputeInTx: deps.updateOrderDisputeInTx,
    };
  }
  const mod = await import("@/src/lib/orders/order.service");
  return {
    confirmPaymentSuccessInTx:
      deps?.confirmPaymentSuccessInTx ??
      (mod.confirmPaymentSuccessInTx as unknown as NonNullable<
        PaystackOrdersDeps["confirmPaymentSuccessInTx"]
      >),
    markOrderRefundedInTx:
      deps?.markOrderRefundedInTx ??
      (mod.markOrderRefundedInTx as unknown as NonNullable<
        PaystackOrdersDeps["markOrderRefundedInTx"]
      >),
    updateOrderDisputeInTx:
      deps?.updateOrderDisputeInTx ??
      (mod.updateOrderDisputeInTx as unknown as NonNullable<
        PaystackOrdersDeps["updateOrderDisputeInTx"]
      >),
  };
}

async function defaultInvalidateProduct(
  storeId: string,
  options: { productSlugs: string[]; source: "action" | "route" },
): Promise<void> {
  const { invalidateProduct } = await import("@/src/lib/cache/invalidate");
  invalidateProduct(storeId, options);
}

async function defaultInvalidateVendorAnalytics(
  storeId: string,
  options: { source: "action" | "route" },
): Promise<void> {
  const { invalidateVendorAnalytics } = await import(
    "@/src/lib/cache/invalidate"
  );
  invalidateVendorAnalytics(storeId, options);
}

async function defaultSyncInvoiceAfterPayment(orderId: string): Promise<void> {
  const { syncInvoiceAfterPayment } = await import(
    "@/src/lib/invoices/invoice.service"
  );
  await syncInvoiceAfterPayment(orderId);
}

async function defaultSyncInvoiceForOrderStatus(
  orderId: string,
): Promise<void> {
  const { syncInvoiceForOrderStatus } = await import(
    "@/src/lib/invoices/invoice.service"
  );
  await syncInvoiceForOrderStatus(orderId);
}

async function defaultDispatchWhatsAppAlert(orderId: string): Promise<void> {
  const { dispatchWhatsAppOrderAlertByOrderId } = await import(
    "@/src/lib/orders/notifications"
  );
  await dispatchWhatsAppOrderAlertByOrderId(orderId);
}

async function defaultSyncWholesaleStock(
  storeId: string,
  productIds: readonly string[],
): Promise<void> {
  const { syncWholesaleOrderStockChange } = await import(
    "@/src/lib/wholesale/sync.service"
  );
  await syncWholesaleOrderStockChange(storeId, productIds, {
    invalidationSource: "route",
  });
}

function schedulePostCommitTask(
  task: () => Promise<void>,
  deps?: PaystackOrdersDeps,
): void {
  const safeTask = async () => {
    try {
      await task();
    } catch (error) {
      console.error("Paystack post-commit background task failed:", error);
    }
  };

  if (deps?.scheduleAfter) {
    deps.scheduleAfter(safeTask);
    return;
  }

  void safeTask();
}

export function extractPaystackDedupeKey(payload: unknown): string {
  const root = asRecord(payload);
  const event = (asString(root.event) ?? "unknown").toLowerCase();
  const data = asRecord(root.data);
  const txObj = asRecord(data.transaction);
  const referenceOrId =
    asString(data.reference) ??
    asString(data.transaction_reference) ??
    asString(txObj.reference) ??
    asString(data.id) ??
    (asNumber(data.id) !== null ? String(asNumber(data.id)) : null) ??
    asString(txObj.id) ??
    (asNumber(txObj.id) !== null ? String(asNumber(txObj.id)) : null) ??
    "unknown";

  return buildPaystackWebhookDedupeKey(event, referenceOrId);
}

export async function createPaystackOrderCheckout(
  input: CreatePaystackOrderCheckoutInput,
  deps?: PaystackOrdersDeps,
): Promise<CreatePaystackOrderCheckoutResult> {
  const db = deps?.db ?? (await getDefaultDb());

  const order = await db.order.findUnique({
    where: { id: input.orderId },
    select: {
      id: true,
      storeId: true,
      reference: true,
      status: true,
      paymentStatus: true,
      currency: true,
      total: true,
      customer: {
        select: {
          email: true,
          name: true,
        },
      },
      store: {
        select: {
          id: true,
          slug: true,
          store_name: true,
          contactEmail: true,
          suspendedAt: true,
          paystackSubaccount: {
            select: {
              subaccountCode: true,
              percentageCharge: true,
              isActive: true,
              isVerified: true,
            },
          },
        },
      },
      _count: {
        select: {
          paymentAttempts: true,
        },
      },
    },
  });

  if (!order) {
    throw new PaystackOrderError("Order not found.", "ORDER_NOT_FOUND");
  }

  if (order.store.suspendedAt) {
    throw new PaystackOrderError(
      "This store is currently unavailable.",
      "STORE_SUSPENDED",
    );
  }

  if (order.paymentStatus === "paid") {
    throw new PaystackOrderError(
      "This order has already been paid.",
      "ORDER_ALREADY_PAID",
    );
  }

  if (
    order.paymentStatus === "refunded" ||
    order.status === "cancelled" ||
    order.status === "abandoned"
  ) {
    throw new PaystackOrderError(
      "This order is no longer active.",
      "ORDER_NOT_ACTIVE",
    );
  }

  const subaccount = order.store.paystackSubaccount;
  if (!subaccount?.isActive || !subaccount.subaccountCode?.trim()) {
    throw new PaystackOrderError(
      "Online payments are not configured for this store yet. Please choose Pay on delivery or WhatsApp checkout.",
      "STORE_ONLINE_PAYMENTS_NOT_CONFIGURED",
    );
  }

  let grossKobo: number;
  try {
    grossKobo = toKobo(order.total.toString());
  } catch {
    throw new PaystackOrderError(
      "Invalid order amount for online checkout.",
      "INVALID_ORDER_AMOUNT",
    );
  }

  if (grossKobo <= 0) {
    throw new PaystackOrderError(
      "Order total must be greater than zero for online payment.",
      "INVALID_ORDER_AMOUNT",
    );
  }

  const configuredPct =
    typeof input.platformFeeBps === "number" && Number.isFinite(input.platformFeeBps)
      ? input.platformFeeBps / 100
      : subaccount.percentageCharge !== null &&
          subaccount.percentageCharge !== undefined
        ? Number(subaccount.percentageCharge)
        : getPaystackPlatformPercentageCharge(deps?.env);

  let split: ReturnType<typeof computePaystackSplit>;
  try {
    split = computePaystackSplit({
      grossKobo,
      platformPercentageCharge: Number.isFinite(configuredPct)
        ? configuredPct
        : getPaystackPlatformPercentageCharge(deps?.env),
      platformFeeCapKobo: input.platformFeeCapKobo,
    });
  } catch (err) {
    if (
      err instanceof PaystackSplitError &&
      err.code === "BELOW_MINIMUM_AMOUNT"
    ) {
      throw new PaystackOrderError(err.message, "BELOW_MINIMUM_AMOUNT");
    }
    throw new PaystackOrderError(
      err instanceof Error ? err.message : "Invalid split configuration.",
      "INVALID_ORDER_AMOUNT",
    );
  }

  const attemptNumber = (order._count?.paymentAttempts ?? 0) + 1;
  const reference = buildOrderPaymentReference(order.id, attemptNumber);
  const grossDecimal = fromKobo(grossKobo);
  const platformFeeDecimal = fromKobo(split.platformShareKobo);

  const attempt = await db.orderPaymentAttempt.create({
    data: {
      orderId: order.id,
      storeId: order.storeId,
      provider: "PAYSTACK",
      reference,
      subaccountCode: subaccount.subaccountCode,
      grossAmount: grossDecimal,
      platformFeeAmount: platformFeeDecimal,
      feeBearer: split.bearer,
      currency: "NGN",
      status: "PENDING",
    },
  });

  const buyerEmail =
    order.customer.email?.trim() ||
    order.store.contactEmail?.trim() ||
    `buyer+${order.id}@sellexplore.shop`;

  const initializeTx =
    deps?.initializeTransaction ??
    (async (payload) => {
      const { initializeTransaction } = await import("./client");
      return initializeTransaction(payload);
    });

  let initialized: PaystackInitializeTransactionResult;
  try {
    initialized = await initializeTx({
      email: buyerEmail,
      amountKobo: grossKobo,
      reference,
      currency: "NGN",
      ...(input.callbackUrl ? { callbackUrl: input.callbackUrl } : {}),
      subaccount: subaccount.subaccountCode,
      bearer: split.bearer,
      ...(input.channels?.length ? { channels: input.channels } : {}),
      metadata: {
        orderId: order.id,
        storeId: order.storeId,
        attemptId: attempt.id,
      },
    });
  } catch (err) {
    await db.orderPaymentAttempt
      .update({
        where: { id: attempt.id },
        data: { status: "FAILED" },
      })
      .catch(() => {});

    throw new PaystackOrderError(
      err instanceof Error
        ? err.message
        : "Could not initialize Paystack payment.",
      "PAYSTACK_INIT_FAILED",
    );
  }

  await db.$transaction(async (tx) => {
    await tx.orderPaymentAttempt.update({
      where: { id: attempt.id },
      data: {
        accessCode: initialized.access_code,
        authorizationUrl: initialized.authorization_url,
      },
    });

    await tx.order.update({
      where: { id: order.id },
      data: {
        paymentProvider: "paystack",
        paymentStatus: "pending",
      },
    });

    await tx.payment.upsert({
      where: { orderId: order.id },
      update: {
        paymentStatus: "pending",
        amount: grossDecimal,
        platformFeeAmount: platformFeeDecimal,
        currency: "NGN",
      },
      create: {
        orderId: order.id,
        storeId: order.storeId,
        paymentStatus: "pending",
        currency: "NGN",
        amount: grossDecimal,
        platformFeeAmount: platformFeeDecimal,
      },
    });
  });

  return {
    orderId: order.id,
    storeId: order.storeId,
    attemptId: attempt.id,
    reference: initialized.reference || reference,
    accessCode: initialized.access_code,
    authorizationUrl: initialized.authorization_url,
    callbackUrl: input.callbackUrl ?? null,
    subaccountCode: subaccount.subaccountCode,
    bearer: split.bearer,
    grossAmount: grossDecimal,
    platformFeeAmount: platformFeeDecimal,
  };
}

async function resolveAttemptFromWebhookData(
  db: PaystackOrdersDbClient,
  data: Record<string, unknown>,
): Promise<PaystackOrderAttemptRecord | null> {
  const metadata = asRecord(data.metadata);
  const txObj = asRecord(data.transaction);

  const reference =
    asString(data.reference) ??
    asString(data.transaction_reference) ??
    asString(txObj.reference);

  if (reference) {
    const byRef = await db.orderPaymentAttempt.findUnique({
      where: { reference },
      include: {
        order: {
          select: {
            id: true,
            storeId: true,
            total: true,
            currency: true,
            status: true,
            paymentStatus: true,
          },
        },
      },
    });
    if (byRef) return byRef;
  }

  const attemptId = asString(metadata.attemptId);
  if (attemptId) {
    const byId = await db.orderPaymentAttempt.findUnique({
      where: { id: attemptId },
      include: {
        order: {
          select: {
            id: true,
            storeId: true,
            total: true,
            currency: true,
            status: true,
            paymentStatus: true,
          },
        },
      },
    });
    if (byId) return byId;
  }

  const txIdRaw =
    asString(data.transaction) ??
    (asNumber(data.transaction) !== null
      ? String(asNumber(data.transaction))
      : null) ??
    asString(txObj.id) ??
    (asNumber(txObj.id) !== null ? String(asNumber(txObj.id)) : null) ??
    asString(data.id) ??
    (asNumber(data.id) !== null ? String(asNumber(data.id)) : null);

  if (txIdRaw) {
    const byTx = await db.orderPaymentAttempt.findFirst({
      where: { paystackTransactionId: txIdRaw },
      orderBy: { createdAt: "desc" },
      include: {
        order: {
          select: {
            id: true,
            storeId: true,
            total: true,
            currency: true,
            status: true,
            paymentStatus: true,
          },
        },
      },
    });
    if (byTx) return byTx;
  }

  const orderId = asString(metadata.orderId);
  if (orderId) {
    return db.orderPaymentAttempt.findFirst({
      where: { orderId },
      orderBy: { createdAt: "desc" },
      include: {
        order: {
          select: {
            id: true,
            storeId: true,
            total: true,
            currency: true,
            status: true,
            paymentStatus: true,
          },
        },
      },
    });
  }

  return null;
}

function buildDisputeMetadata(
  data: Record<string, unknown>,
  attempt: PaystackOrderAttemptRecord,
  now: Date,
): PaystackDisputeMetadata {
  const dueAtRaw = asString(data.dueAt) ?? asString(data.due_at);
  const parsedDue = dueAtRaw ? new Date(dueAtRaw) : null;
  const fallbackDeadline = new Date(
    now.getTime() + PAYSTACK_DISPUTE_RESPONSE_WINDOW_HOURS * 3_600_000,
  );
  const responseDeadlineAt =
    parsedDue && !Number.isNaN(parsedDue.getTime())
      ? parsedDue
      : fallbackDeadline;

  const disputeIdRaw =
    asString(data.id) ??
    (asNumber(data.id) !== null ? String(asNumber(data.id)) : null);

  return {
    disputeId: disputeIdRaw,
    orderId: attempt.orderId,
    storeId: attempt.storeId,
    attemptId: attempt.id,
    reference: attempt.reference,
    reason: asString(data.reason) ?? asString(data.category),
    status: asString(data.status) ?? "awaiting-merchant-feedback",
    amountKobo: asNumber(data.amount),
    flaggedAt: now.toISOString(),
    responseDeadlineAt: responseDeadlineAt.toISOString(),
    priority: "HIGH_16H",
  };
}

export async function processPaystackWebhookEvent(
  payload: unknown,
  deps?: PaystackOrdersDeps,
  options?: { webhookEventId?: string },
): Promise<PaystackWebhookDeliveryOutcome> {
  const root = asRecord(payload);
  const event = (asString(root.event) ?? "").toLowerCase();
  const data = asRecord(root.data);
  const dedupeKey = extractPaystackDedupeKey(payload);
  const db = deps?.db ?? (await getDefaultDb());
  const now = (deps?.now ?? (() => new Date()))();
  const helpers = await getOrderServiceHelpers(deps);

  const invalidateProd = deps?.invalidateProduct ?? defaultInvalidateProduct;
  const invalidateAnalytics =
    deps?.invalidateVendorAnalytics ?? defaultInvalidateVendorAnalytics;
  const syncInvoicePaid =
    deps?.syncInvoiceAfterPayment ?? defaultSyncInvoiceAfterPayment;
  const syncInvoiceStatus =
    deps?.syncInvoiceForOrderStatus ?? defaultSyncInvoiceForOrderStatus;
  const dispatchWhatsApp =
    deps?.dispatchWhatsAppAlert ?? defaultDispatchWhatsAppAlert;
  const syncWholesale = deps?.syncWholesaleStock ?? defaultSyncWholesaleStock;

  if (event === "charge.success") {
    const attempt = await resolveAttemptFromWebhookData(db, data);
    if (!attempt) {
      return {
        status: "ignored",
        event,
        dedupeKey,
        reason: "attempt_not_found",
      };
    }

    const verifyTx =
      deps?.verifyTransaction ??
      (async (ref) => {
        const { verifyTransaction } = await import("./client");
        return verifyTransaction(ref);
      });

    const verified = await verifyTx(attempt.reference);
    const expectedKobo = toKobo(attempt.order.total.toString());
    const expectedCurrency = (attempt.order.currency || "NGN").toUpperCase();
    const verifiedCurrency = (verified.currency || "NGN").toUpperCase();

    if (
      verified.status.toLowerCase() !== "success" ||
      verified.amount !== expectedKobo ||
      verifiedCurrency !== expectedCurrency
    ) {
      await db.orderPaymentAttempt.updateMany({
        where: { id: attempt.id, status: "PENDING" },
        data: { status: "FAILED" },
      });

      return {
        status: "processed",
        event,
        dedupeKey,
        orderId: attempt.orderId,
        storeId: attempt.storeId,
        attemptId: attempt.id,
        rejected: true,
        reason:
          verified.status.toLowerCase() !== "success"
            ? "verification_not_success"
            : "amount_or_currency_mismatch",
      };
    }

    const gatewayFeeKobo =
      typeof verified.fees === "number" &&
      Number.isFinite(verified.fees) &&
      verified.fees >= 0
        ? Math.round(verified.fees)
        : 0;
    const platformFeeKobo = toKobo(attempt.platformFeeAmount.toString());
    const subaccountShareKobo = Math.max(0, expectedKobo - platformFeeKobo);
    const vendorNetKobo =
      attempt.feeBearer === "subaccount"
        ? Math.max(0, subaccountShareKobo - gatewayFeeKobo)
        : subaccountShareKobo;

    const paidAtParsed = verified.paid_at ? new Date(verified.paid_at) : now;
    const paidAt = Number.isNaN(paidAtParsed.getTime()) ? now : paidAtParsed;

    const txResult = await db.$transaction(async (tx) => {
      await tx.orderPaymentAttempt.updateMany({
        where: {
          id: attempt.id,
          status: { in: ["PENDING", "FAILED"] },
        },
        data: {
          status: "SUCCEEDED",
          paystackTransactionId: String(verified.id),
          channel: verified.channel ?? null,
          gatewayFeeAmount: fromKobo(gatewayFeeKobo),
          vendorNetAmount: fromKobo(vendorNetKobo),
          paidAt,
        },
      });

      return helpers.confirmPaymentSuccessInTx(tx, {
        orderId: attempt.orderId,
        paymentProvider: "paystack",
        platformFeeDecimal: fromKobo(platformFeeKobo),
        amountDecimal: fromKobo(expectedKobo),
        currency: expectedCurrency,
        paidAt,
      });
    });

    // Trigger post-payment side effects ONLY on the unpaid -> paid transition
    if (txResult.success && !txResult.alreadyPaid) {
      if (txResult.stockChanged) {
        await invalidateProd(txResult.storeId, {
          productSlugs: txResult.productSlugs,
          source: "route",
        });
      }
      await invalidateAnalytics(txResult.storeId, { source: "route" });
      await syncInvoicePaid(attempt.orderId).catch((error) => {
        console.error("invoice sync after Paystack payment failed:", error);
      });

      schedulePostCommitTask(async () => {
        await dispatchWhatsApp(attempt.orderId);
        if (txResult.productIds.length > 0) {
          await syncWholesale(txResult.storeId, txResult.productIds);
        }
        await invalidateAnalytics(txResult.storeId, { source: "route" });
      }, deps);
    }

    return {
      status: "processed",
      event,
      dedupeKey,
      orderId: attempt.orderId,
      storeId: attempt.storeId,
      attemptId: attempt.id,
      rejected: false,
    };
  }

  if (
    event === "refund.pending" ||
    event === "refund.processing" ||
    event === "refund.processed" ||
    event === "refund.failed"
  ) {
    const attempt = await resolveAttemptFromWebhookData(db, data);
    if (!attempt) {
      return {
        status: "ignored",
        event,
        dedupeKey,
        reason: "attempt_not_found",
      };
    }

    if (event === "refund.pending" || event === "refund.processing") {
      await db.orderPaymentAttempt.updateMany({
        where: {
          id: attempt.id,
          status: { in: ["SUCCEEDED", "DISPUTED", "REFUND_PENDING"] },
        },
        data: { status: "REFUND_PENDING" },
      });
      await invalidateAnalytics(attempt.storeId, { source: "route" });
      return {
        status: "processed",
        event,
        dedupeKey,
        orderId: attempt.orderId,
        storeId: attempt.storeId,
        attemptId: attempt.id,
      };
    }

    if (event === "refund.failed") {
      await db.orderPaymentAttempt.updateMany({
        where: { id: attempt.id, status: "REFUND_PENDING" },
        data: { status: "SUCCEEDED" },
      });
      await invalidateAnalytics(attempt.storeId, { source: "route" });
      return {
        status: "processed",
        event,
        dedupeKey,
        orderId: attempt.orderId,
        storeId: attempt.storeId,
        attemptId: attempt.id,
      };
    }

    // refund.processed
    const stockInfo = await db.$transaction(async (tx) => {
      await tx.orderPaymentAttempt.update({
        where: { id: attempt.id },
        data: { status: "REFUNDED" },
      });
      return helpers.markOrderRefundedInTx(tx, attempt.orderId, {
        storeId: attempt.storeId,
      });
    });

    if (stockInfo.stockChanged) {
      await invalidateProd(stockInfo.storeId, {
        productSlugs: stockInfo.productSlugs,
        source: "route",
      });
      if (stockInfo.productIds.length > 0) {
        schedulePostCommitTask(async () => {
          await syncWholesale(stockInfo.storeId, stockInfo.productIds);
        }, deps);
      }
    }
    await invalidateAnalytics(attempt.storeId, { source: "route" });
    await syncInvoiceStatus(attempt.orderId).catch((error) => {
      console.error("invoice status sync after refund failed:", error);
    });

    return {
      status: "processed",
      event,
      dedupeKey,
      orderId: attempt.orderId,
      storeId: attempt.storeId,
      attemptId: attempt.id,
    };
  }

  if (
    event === "charge.dispute.create" ||
    event === "charge.dispute.remind" ||
    event === "charge.dispute.resolve"
  ) {
    const attempt = await resolveAttemptFromWebhookData(db, data);
    if (!attempt) {
      return {
        status: "ignored",
        event,
        dedupeKey,
        reason: "attempt_not_found",
      };
    }

    if (event === "charge.dispute.create" || event === "charge.dispute.remind") {
      const disputeMeta = buildDisputeMetadata(data, attempt, now);

      await db.$transaction(async (tx) => {
        await tx.orderPaymentAttempt.update({
          where: { id: attempt.id },
          data: { status: "DISPUTED" },
        });
        await helpers.updateOrderDisputeInTx(tx, attempt.orderId, "opened");
      });

      if (options?.webhookEventId) {
        const enrichedPayload: Record<string, unknown> = {
          ...root,
          _disputeMeta: disputeMeta,
        };
        await db.paymentWebhookEvent
          .update({
            where: { id: options.webhookEventId },
            data: { payload: enrichedPayload as unknown as Prisma.InputJsonValue },
          })
          .catch(() => {});
      }

      await invalidateAnalytics(attempt.storeId, { source: "route" });
      await syncInvoiceStatus(attempt.orderId).catch((error) => {
        console.error("invoice status sync after dispute failed:", error);
      });

      return {
        status: "processed",
        event,
        dedupeKey,
        orderId: attempt.orderId,
        storeId: attempt.storeId,
        attemptId: attempt.id,
        disputeMeta,
      };
    }

    // charge.dispute.resolve
    const resolution = (asString(data.resolution) ?? "").toLowerCase();
    const disputeStatus = (asString(data.status) ?? "").toLowerCase();
    const isLost =
      resolution === "merchant-accepted" ||
      disputeStatus === "lost" ||
      disputeStatus === "declined" ||
      disputeStatus === "accepted";

    const stockInfo = await db.$transaction(async (tx) => {
      await tx.orderPaymentAttempt.update({
        where: { id: attempt.id },
        data: { status: isLost ? "REFUNDED" : "SUCCEEDED" },
      });
      return helpers.updateOrderDisputeInTx(
        tx,
        attempt.orderId,
        isLost ? "lost" : "won",
      );
    });

    if (stockInfo.stockChanged) {
      await invalidateProd(stockInfo.storeId, {
        productSlugs: stockInfo.productSlugs,
        source: "route",
      });
      if (stockInfo.productIds.length > 0) {
        schedulePostCommitTask(async () => {
          await syncWholesale(stockInfo.storeId, stockInfo.productIds);
        }, deps);
      }
    }
    await invalidateAnalytics(attempt.storeId, { source: "route" });
    await syncInvoiceStatus(attempt.orderId).catch((error) => {
      console.error("invoice status sync after dispute resolve failed:", error);
    });

    return {
      status: "processed",
      event,
      dedupeKey,
      orderId: attempt.orderId,
      storeId: attempt.storeId,
      attemptId: attempt.id,
    };
  }

  return {
    status: "ignored",
    event,
    dedupeKey,
    reason: "unsupported_event_type",
  };
}

export async function handlePaystackWebhookDelivery(
  payload: unknown,
  deps?: PaystackOrdersDeps,
): Promise<PaystackWebhookDeliveryOutcome> {
  const db = deps?.db ?? (await getDefaultDb());
  const root = asRecord(payload);
  const event = (asString(root.event) ?? "unknown").toLowerCase();
  const dedupeKey = extractPaystackDedupeKey(payload);
  const now = (deps?.now ?? (() => new Date()))();

  let webhookRow: { id: string };
  try {
    webhookRow = await db.paymentWebhookEvent.create({
      data: {
        provider: "PAYSTACK",
        dedupeKey,
        eventType: event,
        payload: root as unknown as Prisma.InputJsonValue,
        status: "PROCESSING",
      },
    });
  } catch (err) {
    const code = (err as { code?: string } | null)?.code;
    if (code === "P2002") {
      return {
        status: "duplicate",
        event,
        dedupeKey,
      };
    }
    throw err;
  }

  try {
    const outcome = await processPaystackWebhookEvent(payload, deps, {
      webhookEventId: webhookRow.id,
    });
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
      event,
      dedupeKey,
      reason: message,
    };
  }
}

export async function initiatePaystackOrderRefund(
  input: InitiatePaystackOrderRefundInput,
  deps?: PaystackOrdersDeps,
): Promise<InitiatePaystackOrderRefundResult> {
  const db = deps?.db ?? (await getDefaultDb());
  const helpers = await getOrderServiceHelpers(deps);
  const invalidateAnalytics =
    deps?.invalidateVendorAnalytics ?? defaultInvalidateVendorAnalytics;
  const invalidateProd = deps?.invalidateProduct ?? defaultInvalidateProduct;
  const syncInvoiceStatus =
    deps?.syncInvoiceForOrderStatus ?? defaultSyncInvoiceForOrderStatus;
  const syncWholesale = deps?.syncWholesaleStock ?? defaultSyncWholesaleStock;

  const attempt = await db.orderPaymentAttempt.findFirst({
    where: {
      orderId: input.orderId,
      provider: "PAYSTACK",
      status: { in: ["SUCCEEDED", "DISPUTED"] },
    },
    orderBy: { createdAt: "desc" },
    include: {
      order: {
        select: {
          id: true,
          storeId: true,
          total: true,
          currency: true,
          status: true,
          paymentStatus: true,
        },
      },
    },
  });

  if (!attempt) {
    throw new PaystackOrderError(
      "No settled Paystack payment attempt was found for this order.",
      "REFUND_NOT_ELIGIBLE",
    );
  }

  if (attempt.order.paymentStatus === "refunded") {
    throw new PaystackOrderError(
      "This order has already been refunded.",
      "REFUND_NOT_ELIGIBLE",
    );
  }

  const createRefundFn =
    deps?.createRefund ??
    (async (payload) => {
      const { createRefund } = await import("./client");
      return createRefund(payload);
    });

  let refund: PaystackRefund;
  try {
    refund = await createRefundFn({
      transaction: attempt.paystackTransactionId || attempt.reference,
      ...(input.amountKobo !== undefined
        ? { amountKobo: input.amountKobo }
        : {}),
      currency: "NGN",
      merchantNote: input.reason,
      customerNote: input.reason,
    });
  } catch (err) {
    throw new PaystackOrderError(
      err instanceof Error ? err.message : "Paystack refund request failed.",
      "PAYSTACK_REFUND_FAILED",
    );
  }

  const normalizedRefundStatus = (refund.status || "pending").toLowerCase();
  const isImmediateProcessed = normalizedRefundStatus === "processed";

  if (isImmediateProcessed) {
    const stockInfo = await db.$transaction(async (tx) => {
      await tx.orderPaymentAttempt.update({
        where: { id: attempt.id },
        data: { status: "REFUNDED" },
      });
      return helpers.markOrderRefundedInTx(tx, attempt.orderId, {
        storeId: attempt.storeId,
      });
    });

    if (stockInfo.stockChanged) {
      await invalidateProd(stockInfo.storeId, {
        productSlugs: stockInfo.productSlugs,
        source: "action",
      });
      if (stockInfo.productIds.length > 0) {
        schedulePostCommitTask(async () => {
          await syncWholesale(stockInfo.storeId, stockInfo.productIds);
        }, deps);
      }
    }
    await syncInvoiceStatus(attempt.orderId).catch(() => {});
  } else {
    await db.orderPaymentAttempt.update({
      where: { id: attempt.id },
      data: { status: "REFUND_PENDING" },
    });
  }

  await invalidateAnalytics(attempt.storeId, { source: "action" });

  return {
    orderId: attempt.orderId,
    storeId: attempt.storeId,
    attemptId: attempt.id,
    refundId: String(refund.id),
    refundStatus: normalizedRefundStatus,
    amount: fromKobo(
      typeof refund.amount === "number"
        ? refund.amount
        : toKobo(attempt.grossAmount.toString()),
    ),
  };
}
