// src/lib/payments/admin-payments.service.ts
//
// Strict RBAC-guarded Admin Hybrid Payments Operations service:
//   - Platform overview (Starter Business ₦8M cap, Bachs subscriptions,
//     Paystack subaccounts, 16-hour priority disputes, failed webhooks)
//   - Subaccount status sync
//   - Paystack order refund initiation
//   - Failed webhook replay
//
// Zero top-level Next.js imports for clean Node `--experimental-strip-types` tests.

import type { WebhookEvent } from "@bachs/sdk";
import type { Prisma } from "@prisma/client";
import type { StorePlanValue } from "@/src/lib/admin/subscriptions-shared";
import {
  ADMIN_ROLES,
  hasAllowedAdminRole,
  type AdminRole,
} from "@/src/lib/auth/roles";
import { getPaystackStarterCapNgn } from "./config";
import type {
  BachsSubscriptionWebhookOutcome,
  StoreSubscriptionStatusValue,
} from "./bachs/subscriptions.service";
import type {
  InitiatePaystackOrderRefundResult,
  OrderPaymentAttemptStatusValue,
  PaystackDisputeMetadata,
  PaystackWebhookDeliveryOutcome,
} from "./paystack/orders.service";
import {
  computeStarterCapProgress,
  type StarterCapProgress,
} from "./paystack/split-math";
import type { VendorPaystackSubaccountDTO } from "./paystack/subaccounts.service";

export type AdminPaymentsErrorCode =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "INVALID_STATE"
  | "VALIDATION_ERROR"
  | "INTERNAL_ERROR";

export class AdminPaymentsError extends Error {
  readonly code: AdminPaymentsErrorCode;
  readonly status: 400 | 401 | 403 | 404 | 409 | 500;

  constructor(
    code: AdminPaymentsErrorCode,
    message: string,
    status?: 400 | 401 | 403 | 404 | 409 | 500,
  ) {
    super(message);
    this.name = "AdminPaymentsError";
    this.code = code;
    this.status =
      status ??
      (code === "UNAUTHENTICATED"
        ? 401
        : code === "FORBIDDEN"
          ? 403
          : code === "NOT_FOUND"
            ? 404
            : code === "INVALID_STATE"
              ? 409
              : code === "VALIDATION_ERROR"
                ? 400
                : 500);
  }
}

export interface AdminPaymentsActor {
  id: string;
  name?: string;
  email?: string;
  role: string;
}

export interface AdminHybridPaymentsOverviewDTO {
  generatedAt: string;
  starterCap: {
    processedNgn: number;
    capNgn: number;
    progress: StarterCapProgress;
  };
  subscriptions: {
    total: number;
    active: number;
    growActive: number;
    proActive: number;
    pastDue: number;
    canceledOrUnpaid: number;
    items: Array<{
      id: string;
      storeId: string;
      storeName: string;
      storeSlug: string;
      ownerName: string | null;
      whatsappPhone: string | null;
      planTier: StorePlanValue;
      status: StoreSubscriptionStatusValue;
      bachsCustomerId: string | null;
      bachsSubscriptionId: string | null;
      currentPeriodEnd: string | null;
      cancelAtPeriodEnd: boolean;
      lastInvoiceId: string | null;
    }>;
  };
  subaccounts: {
    total: number;
    active: number;
    verified: number;
    unverified: number;
    items: Array<{
      id: string;
      storeId: string;
      storeName: string;
      storeSlug: string;
      ownerName: string | null;
      whatsappPhone: string | null;
      subaccountCode: string;
      bankName: string;
      accountNumber: string;
      accountName: string;
      percentageCharge: number;
      isActive: boolean;
      isVerified: boolean;
      lastSyncedAt: string | null;
    }>;
  };
  disputes: {
    openCount: number;
    items: Array<{
      attemptId: string;
      orderId: string;
      orderReference: string | null;
      orderPaymentStatus: string | null;
      storeId: string;
      storeName: string;
      reference: string;
      grossAmount: number;
      paystackTransactionId: string | null;
      responseDeadlineAt: string | null;
      flaggedAt: string | null;
      reason: string | null;
      priority: "HIGH_16H";
    }>;
  };
  failedWebhooks: {
    count: number;
    items: Array<{
      id: string;
      provider: "BACHS" | "PAYSTACK";
      dedupeKey: string;
      eventType: string;
      errorMessage: string | null;
      createdAt: string;
    }>;
  };
  recentWebhooks: Array<{
    id: string;
    provider: "BACHS" | "PAYSTACK";
    dedupeKey: string;
    eventType: string;
    status: "PROCESSING" | "PROCESSED" | "IGNORED" | "FAILED";
    errorMessage: string | null;
    processedAt: string | null;
    createdAt: string;
  }>;
  recentAttempts: Array<{
    id: string;
    orderId: string;
    orderReference: string | null;
    orderPaymentStatus: string | null;
    storeId: string;
    storeName: string;
    reference: string;
    grossAmount: number;
    platformFeeAmount: number;
    gatewayFeeAmount: number | null;
    vendorNetAmount: number | null;
    status: OrderPaymentAttemptStatusValue;
    channel: string | null;
    paidAt: string | null;
    createdAt: string;
  }>;
}

export interface AdminRetryWebhookResult {
  eventId: string;
  provider: "BACHS" | "PAYSTACK";
  eventType: string;
  status: "processed" | "ignored" | "failed";
  reason?: string;
}

export interface AdminPaymentsDbClient {
  storeSubscription: {
    findMany(args: Record<string, unknown>): Promise<
      Array<{
        id: string;
        storeId: string;
        bachsCustomerId: string | null;
        bachsSubscriptionId: string | null;
        planTier: StorePlanValue;
        status: StoreSubscriptionStatusValue;
        currentPeriodEnd: Date | null;
        cancelAtPeriodEnd: boolean;
        lastInvoiceId: string | null;
        store: {
          store_name: string;
          slug: string;
          phone?: string | null;
          owner?: { name?: string | null; phone?: string | null } | null;
        };
      }>
    >;
  };
  storePaystackSubaccount: {
    findMany(args: Record<string, unknown>): Promise<
      Array<{
        id: string;
        storeId: string;
        subaccountCode: string;
        bankName: string;
        accountNumber: string;
        accountName: string;
        percentageCharge: string | number | { toString(): string };
        isActive: boolean;
        isVerified: boolean;
        lastSyncedAt: Date | null;
        store: {
          store_name: string;
          slug: string;
          phone?: string | null;
          owner?: { name?: string | null; phone?: string | null } | null;
        };
      }>
    >;
  };
  orderPaymentAttempt: {
    aggregate(args: Record<string, unknown>): Promise<{
      _sum: { grossAmount: (string | number | { toString(): string }) | null };
    }>;
    findMany(args: Record<string, unknown>): Promise<
      Array<{
        id: string;
        orderId: string;
        storeId: string;
        reference: string;
        grossAmount: string | number | { toString(): string };
        platformFeeAmount: string | number | { toString(): string };
        gatewayFeeAmount: (string | number | { toString(): string }) | null;
        vendorNetAmount: (string | number | { toString(): string }) | null;
        status: OrderPaymentAttemptStatusValue;
        paystackTransactionId: string | null;
        channel: string | null;
        paidAt: Date | null;
        createdAt: Date;
        updatedAt: Date;
        store: { store_name: string };
        order?: { reference?: string | null; paymentStatus?: string | null } | null;
      }>
    >;
  };
  paymentWebhookEvent: {
    findUnique(args: { where: { id: string } }): Promise<{
      id: string;
      provider: "BACHS" | "PAYSTACK";
      dedupeKey: string;
      eventType: string;
      payload: unknown;
      status: "PROCESSING" | "PROCESSED" | "IGNORED" | "FAILED";
      errorMessage: string | null;
      processedAt: Date | null;
      createdAt: Date;
    } | null>;
    findMany(args: Record<string, unknown>): Promise<
      Array<{
        id: string;
        provider: "BACHS" | "PAYSTACK";
        dedupeKey: string;
        eventType: string;
        payload: unknown;
        status: "PROCESSING" | "PROCESSED" | "IGNORED" | "FAILED";
        errorMessage: string | null;
        processedAt?: Date | null;
        createdAt: Date;
      }>
    >;
    updateMany(args: {
      where: { id: string; status: "FAILED" };
      data: { status: "PROCESSING"; errorMessage: null };
    }): Promise<{ count: number }>;
    update(args: {
      where: { id: string };
      data: {
        status: "PROCESSED" | "IGNORED" | "FAILED";
        errorMessage?: string | null;
        processedAt?: Date | null;
      };
    }): Promise<unknown>;
  };
}

export interface AdminPaymentsDeps {
  requireAdmin: (
    allowedRoles?: readonly AdminRole[],
  ) => Promise<AdminPaymentsActor | null | undefined>;
  db?: AdminPaymentsDbClient;
  env?: Record<string, string | undefined>;
  now?: () => Date;
  syncSubaccount?: (storeId: string) => Promise<VendorPaystackSubaccountDTO>;
  refundOrder?: (input: {
    orderId: string;
    reason: string;
  }) => Promise<InitiatePaystackOrderRefundResult>;
  processBachsEvent?: (
    event: WebhookEvent,
  ) => Promise<BachsSubscriptionWebhookOutcome>;
  processPaystackEvent?: (
    payload: unknown,
    options?: { webhookEventId?: string },
  ) => Promise<PaystackWebhookDeliveryOutcome>;
  logAdminAction?: (input: {
    actorId: string;
    action: string;
    targetType: string;
    targetId?: string | null;
    metadata?: Record<string, unknown> | null;
  }) => Promise<unknown>;
}

function assertAdminActor(
  actor: AdminPaymentsActor | null | undefined,
  allowedRoles: readonly AdminRole[],
): AdminPaymentsActor {
  if (!actor || !actor.id?.trim()) {
    throw new AdminPaymentsError(
      "UNAUTHENTICATED",
      "Unauthorized: Please sign in.",
    );
  }
  if (!hasAllowedAdminRole(actor.role, allowedRoles)) {
    throw new AdminPaymentsError(
      "FORBIDDEN",
      "Forbidden: Admin permissions are required.",
    );
  }
  return actor;
}

async function getDefaultDb(): Promise<AdminPaymentsDbClient> {
  const { prisma } = await import("@/src/lib/prisma");
  return prisma as unknown as AdminPaymentsDbClient;
}

async function defaultLogAdminAction(input: {
  actorId: string;
  action: string;
  targetType: string;
  targetId?: string | null;
  metadata?: Record<string, unknown> | null;
}): Promise<unknown> {
  const { logAdminAction } = await import("@/src/lib/admin/audit");
  return logAdminAction(input);
}

function readDisputeMetaMap(
  disputeEvents: Array<{ payload: unknown }>,
): Map<string, PaystackDisputeMetadata> {
  const map = new Map<string, PaystackDisputeMetadata>();
  for (const evt of disputeEvents) {
    if (!evt.payload || typeof evt.payload !== "object") continue;
    const root = evt.payload as Record<string, unknown>;
    const meta = root._disputeMeta as Partial<PaystackDisputeMetadata> | undefined;
    if (meta && typeof meta.attemptId === "string" && !map.has(meta.attemptId)) {
      map.set(meta.attemptId, meta as PaystackDisputeMetadata);
    }
  }
  return map;
}

function resolveStoreWhatsAppPhone(store: {
  phone?: string | null;
  owner?: { phone?: string | null } | null;
}): string | null {
  const storePhone = store.phone?.trim();
  if (storePhone) return storePhone;
  const ownerPhone = store.owner?.phone?.trim();
  return ownerPhone || null;
}

export async function executeGetAdminHybridPaymentsOverview(
  deps: AdminPaymentsDeps,
): Promise<AdminHybridPaymentsOverviewDTO> {
  assertAdminActor(await deps.requireAdmin(ADMIN_ROLES), ADMIN_ROLES);
  const db = deps.db ?? (await getDefaultDb());
  const now = (deps.now ?? (() => new Date()))();

  const [
    subscriptions,
    subaccounts,
    succeededSum,
    disputedAttempts,
    disputeEvents,
    failedWebhooks,
    recentWebhooks,
    recentAttempts,
  ] = await Promise.all([
    db.storeSubscription.findMany({
      orderBy: { updatedAt: "desc" },
      take: 100,
      include: {
        store: {
          select: {
            store_name: true,
            slug: true,
            phone: true,
            owner: { select: { name: true, phone: true } },
          },
        },
      },
    }),
    db.storePaystackSubaccount.findMany({
      orderBy: [{ isVerified: "asc" }, { updatedAt: "desc" }],
      take: 100,
      include: {
        store: {
          select: {
            store_name: true,
            slug: true,
            phone: true,
            owner: { select: { name: true, phone: true } },
          },
        },
      },
    }),
    db.orderPaymentAttempt.aggregate({
      where: { provider: "PAYSTACK", status: "SUCCEEDED" },
      _sum: { grossAmount: true },
    }),
    db.orderPaymentAttempt.findMany({
      where: { provider: "PAYSTACK", status: "DISPUTED" },
      orderBy: { updatedAt: "desc" },
      take: 50,
      include: {
        store: { select: { store_name: true } },
        order: { select: { reference: true, paymentStatus: true } },
      },
    }),
    db.paymentWebhookEvent.findMany({
      where: {
        provider: "PAYSTACK",
        eventType: { in: ["charge.dispute.create", "charge.dispute.remind"] },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    db.paymentWebhookEvent.findMany({
      where: { status: "FAILED" },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    db.paymentWebhookEvent.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    db.orderPaymentAttempt.findMany({
      where: { provider: "PAYSTACK" },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        store: { select: { store_name: true } },
        order: { select: { reference: true, paymentStatus: true } },
      },
    }),
  ]);

  const processedNgn = Number(succeededSum._sum.grossAmount ?? 0);
  const capNgn = getPaystackStarterCapNgn(deps.env);
  const progress = computeStarterCapProgress(processedNgn, capNgn);
  const disputeMetaMap = readDisputeMetaMap(disputeEvents);

  let activeSubs = 0;
  let growActive = 0;
  let proActive = 0;
  let pastDueSubs = 0;
  let canceledSubs = 0;
  for (const s of subscriptions) {
    if (s.status === "ACTIVE" || s.status === "TRIALING") {
      activeSubs++;
      if (s.planTier === "GROW") growActive++;
      else if (s.planTier === "PRO") proActive++;
    } else if (s.status === "PAST_DUE") {
      pastDueSubs++;
    } else {
      canceledSubs++;
    }
  }

  let activeSubaccounts = 0;
  let verifiedSubaccounts = 0;
  let unverifiedSubaccounts = 0;
  for (const sub of subaccounts) {
    if (sub.isActive) activeSubaccounts++;
    if (sub.isVerified) verifiedSubaccounts++;
    else unverifiedSubaccounts++;
  }

  const sortedSubscriptions = [...subscriptions].sort((a, b) => {
    const rank = (status: StoreSubscriptionStatusValue) =>
      status === "PAST_DUE" ? 0 : status === "ACTIVE" || status === "TRIALING" ? 1 : 2;
    return rank(a.status) - rank(b.status);
  });

  const sortedSubaccounts = [...subaccounts].sort(
    (a, b) => Number(a.isVerified) - Number(b.isVerified),
  );

  const mappedDisputes = disputedAttempts
    .map((a) => {
      const meta = disputeMetaMap.get(a.id);
      return {
        attemptId: a.id,
        orderId: a.orderId,
        orderReference: a.order?.reference ?? null,
        orderPaymentStatus: a.order?.paymentStatus ?? null,
        storeId: a.storeId,
        storeName: a.store.store_name,
        reference: a.reference,
        grossAmount: Number(a.grossAmount),
        paystackTransactionId: a.paystackTransactionId,
        responseDeadlineAt: meta?.responseDeadlineAt ?? null,
        flaggedAt: meta?.flaggedAt ?? a.updatedAt.toISOString(),
        reason: meta?.reason ?? null,
        priority: "HIGH_16H" as const,
      };
    })
    .sort((a, b) => {
      const da = a.responseDeadlineAt ? new Date(a.responseDeadlineAt).getTime() : Number.MAX_SAFE_INTEGER;
      const dbTime = b.responseDeadlineAt ? new Date(b.responseDeadlineAt).getTime() : Number.MAX_SAFE_INTEGER;
      return da - dbTime;
    });

  return {
    generatedAt: now.toISOString(),
    starterCap: {
      processedNgn,
      capNgn,
      progress,
    },
    subscriptions: {
      total: subscriptions.length,
      active: activeSubs,
      growActive,
      proActive,
      pastDue: pastDueSubs,
      canceledOrUnpaid: canceledSubs,
      items: sortedSubscriptions.map((s) => ({
        id: s.id,
        storeId: s.storeId,
        storeName: s.store.store_name,
        storeSlug: s.store.slug,
        ownerName: s.store.owner?.name?.trim() || null,
        whatsappPhone: resolveStoreWhatsAppPhone(s.store),
        planTier: s.planTier,
        status: s.status,
        bachsCustomerId: s.bachsCustomerId,
        bachsSubscriptionId: s.bachsSubscriptionId,
        currentPeriodEnd: s.currentPeriodEnd
          ? s.currentPeriodEnd.toISOString()
          : null,
        cancelAtPeriodEnd: s.cancelAtPeriodEnd,
        lastInvoiceId: s.lastInvoiceId,
      })),
    },
    subaccounts: {
      total: subaccounts.length,
      active: activeSubaccounts,
      verified: verifiedSubaccounts,
      unverified: unverifiedSubaccounts,
      items: sortedSubaccounts.map((sub) => ({
        id: sub.id,
        storeId: sub.storeId,
        storeName: sub.store.store_name,
        storeSlug: sub.store.slug,
        ownerName: sub.store.owner?.name?.trim() || null,
        whatsappPhone: resolveStoreWhatsAppPhone(sub.store),
        subaccountCode: sub.subaccountCode,
        bankName: sub.bankName,
        accountNumber: sub.accountNumber,
        accountName: sub.accountName,
        percentageCharge: Number(sub.percentageCharge),
        isActive: sub.isActive,
        isVerified: sub.isVerified,
        lastSyncedAt: sub.lastSyncedAt ? sub.lastSyncedAt.toISOString() : null,
      })),
    },
    disputes: {
      openCount: mappedDisputes.length,
      items: mappedDisputes,
    },
    failedWebhooks: {
      count: failedWebhooks.length,
      items: failedWebhooks.map((w) => ({
        id: w.id,
        provider: w.provider,
        dedupeKey: w.dedupeKey,
        eventType: w.eventType,
        errorMessage: w.errorMessage,
        createdAt: w.createdAt.toISOString(),
      })),
    },
    recentWebhooks: recentWebhooks.map((w) => ({
      id: w.id,
      provider: w.provider,
      dedupeKey: w.dedupeKey,
      eventType: w.eventType,
      status: w.status,
      errorMessage: w.errorMessage,
      processedAt: w.processedAt ? w.processedAt.toISOString() : null,
      createdAt: w.createdAt.toISOString(),
    })),
    recentAttempts: recentAttempts.map((a) => ({
      id: a.id,
      orderId: a.orderId,
      orderReference: a.order?.reference ?? null,
      orderPaymentStatus: a.order?.paymentStatus ?? null,
      storeId: a.storeId,
      storeName: a.store.store_name,
      reference: a.reference,
      grossAmount: Number(a.grossAmount),
      platformFeeAmount: Number(a.platformFeeAmount),
      gatewayFeeAmount:
        a.gatewayFeeAmount !== null ? Number(a.gatewayFeeAmount) : null,
      vendorNetAmount:
        a.vendorNetAmount !== null ? Number(a.vendorNetAmount) : null,
      status: a.status,
      channel: a.channel,
      paidAt: a.paidAt ? a.paidAt.toISOString() : null,
      createdAt: a.createdAt.toISOString(),
    })),
  };
}

export async function executeAdminSyncSubaccountStatus(
  storeId: string,
  deps: AdminPaymentsDeps,
): Promise<VendorPaystackSubaccountDTO> {
  const actor = assertAdminActor(
    await deps.requireAdmin(ADMIN_ROLES),
    ADMIN_ROLES,
  );
  const cleanStoreId = (storeId ?? "").trim();
  if (!cleanStoreId) {
    throw new AdminPaymentsError("VALIDATION_ERROR", "storeId is required.");
  }

  const syncSub =
    deps.syncSubaccount ??
    (async (id) => {
      const { syncSubaccountVerificationStatus } = await import(
        "./paystack/subaccounts.service"
      );
      return syncSubaccountVerificationStatus(id);
    });

  const subaccount = await syncSub(cleanStoreId);

  const logAction = deps.logAdminAction ?? defaultLogAdminAction;
  await logAction({
    actorId: actor.id,
    action: "PAYSTACK_SUBACCOUNT_SYNCED",
    targetType: "PAYSTACK_SUBACCOUNT",
    targetId: subaccount.id,
    metadata: {
      storeId: cleanStoreId,
      subaccountCode: subaccount.subaccountCode,
      isActive: subaccount.isActive,
      isVerified: subaccount.isVerified,
    },
  });

  return subaccount;
}

export async function executeAdminRefundPaystackOrder(
  orderId: string,
  reason: string,
  deps: AdminPaymentsDeps,
): Promise<InitiatePaystackOrderRefundResult> {
  const actor = assertAdminActor(
    await deps.requireAdmin(["SUPER_ADMIN"]),
    ["SUPER_ADMIN"],
  );
  const cleanOrderId = (orderId ?? "").trim();
  const cleanReason = (reason ?? "").trim();
  if (!cleanOrderId) {
    throw new AdminPaymentsError("VALIDATION_ERROR", "orderId is required.");
  }
  if (cleanReason.length < 3 || cleanReason.length > 500) {
    throw new AdminPaymentsError(
      "VALIDATION_ERROR",
      "Refund reason must be between 3 and 500 characters.",
    );
  }

  const refundOrder =
    deps.refundOrder ??
    (async (input) => {
      const { initiatePaystackOrderRefund } = await import(
        "./paystack/orders.service"
      );
      return initiatePaystackOrderRefund(input);
    });

  const result = await refundOrder({
    orderId: cleanOrderId,
    reason: cleanReason,
  });

  const logAction = deps.logAdminAction ?? defaultLogAdminAction;
  await logAction({
    actorId: actor.id,
    action: "PAYSTACK_ORDER_REFUNDED",
    targetType: "ORDER",
    targetId: cleanOrderId,
    metadata: {
      storeId: result.storeId,
      attemptId: result.attemptId,
      refundId: result.refundId,
      refundStatus: result.refundStatus,
      amount: result.amount,
      reason: cleanReason,
    },
  });

  return result;
}

export async function executeAdminRetryFailedWebhook(
  eventId: string,
  deps: AdminPaymentsDeps,
): Promise<AdminRetryWebhookResult> {
  const actor = assertAdminActor(
    await deps.requireAdmin(["SUPER_ADMIN"]),
    ["SUPER_ADMIN"],
  );
  const cleanEventId = (eventId ?? "").trim();
  if (!cleanEventId) {
    throw new AdminPaymentsError("VALIDATION_ERROR", "eventId is required.");
  }

  const db = deps.db ?? (await getDefaultDb());
  const now = (deps.now ?? (() => new Date()))();
  const existing = await db.paymentWebhookEvent.findUnique({
    where: { id: cleanEventId },
  });

  if (!existing) {
    throw new AdminPaymentsError("NOT_FOUND", "Webhook event not found.");
  }
  if (existing.status !== "FAILED") {
    throw new AdminPaymentsError(
      "INVALID_STATE",
      `Webhook event "${existing.id}" has status "${existing.status}" and cannot be retried.`,
    );
  }

  const claimed = await db.paymentWebhookEvent.updateMany({
    where: { id: existing.id, status: "FAILED" },
    data: { status: "PROCESSING", errorMessage: null },
  });
  if (claimed.count === 0) {
    throw new AdminPaymentsError(
      "INVALID_STATE",
      "Webhook event is already being processed or retried.",
    );
  }

  let status: "processed" | "ignored" | "failed" = "processed";
  let reason: string | undefined;

  try {
    if (existing.provider === "BACHS") {
      const processBachs =
        deps.processBachsEvent ??
        (async (evt) => {
          const { processBachsSubscriptionEvent } = await import(
            "./bachs/subscriptions.service"
          );
          return processBachsSubscriptionEvent(evt);
        });

      const outcome = await processBachs(existing.payload as WebhookEvent);
      status = outcome.status === "ignored" ? "ignored" : "processed";
      reason = outcome.reason;
    } else {
      const processPaystack =
        deps.processPaystackEvent ??
        (async (payload, options) => {
          const { processPaystackWebhookEvent } = await import(
            "./paystack/orders.service"
          );
          return processPaystackWebhookEvent(payload, undefined, options);
        });

      const outcome = await processPaystack(existing.payload, {
        webhookEventId: existing.id,
      });
      status = outcome.status === "ignored" ? "ignored" : "processed";
      reason = outcome.reason;
    }

    await db.paymentWebhookEvent.update({
      where: { id: existing.id },
      data: {
        status: status === "ignored" ? "IGNORED" : "PROCESSED",
        errorMessage: null,
        processedAt: now,
      },
    });
  } catch (err) {
    status = "failed";
    reason = err instanceof Error ? err.message : String(err);
    await db.paymentWebhookEvent.update({
      where: { id: existing.id },
      data: {
        status: "FAILED",
        errorMessage: reason.slice(0, 1000),
      },
    });
  }

  const logAction = deps.logAdminAction ?? defaultLogAdminAction;
  await logAction({
    actorId: actor.id,
    action: "PAYMENT_WEBHOOK_RETRIED",
    targetType: "PAYMENT_WEBHOOK",
    targetId: existing.id,
    metadata: {
      provider: existing.provider,
      eventType: existing.eventType,
      dedupeKey: existing.dedupeKey,
      outcome: status,
      reason: reason ?? null,
    },
  });

  return {
    eventId: existing.id,
    provider: existing.provider,
    eventType: existing.eventType,
    status,
    ...(reason ? { reason } : {}),
  };
}

export type _EnsurePrismaJsonUsed = Prisma.InputJsonValue;
