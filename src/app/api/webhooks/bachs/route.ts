// src/app/api/webhooks/bachs/route.ts
//
// Single source of truth for Bachs Connect (Direct Charges) payment,
// capability, refund, dispute, and payout lifecycle events.

import { after, NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/src/lib/prisma";
import {
  invalidateProduct,
  invalidateVendorAnalytics,
} from "@/src/lib/cache/invalidate";
import { deriveBachsAccountState } from "@/src/lib/bachs/client";
import {
  amountsMatchExact,
  normalizeDecimalAmount,
} from "@/src/lib/bachs/money";
import type {
  BachsAccount,
  BachsCapabilitiesMap,
  BachsWebhookEvent,
} from "@/src/lib/bachs/bachs.types";
import { verifyBachsWebhookSignature } from "@/src/lib/bachs/webhooks";
import {
  syncInvoiceAfterPayment,
  syncInvoiceForOrderStatus,
} from "@/src/lib/invoices/invoice.service";
import { dispatchWhatsAppOrderAlertByOrderId } from "@/src/lib/orders/notifications";
import {
  confirmPaymentFailureInTx,
  confirmPaymentSuccessInTx,
  markOrderRefundedInTx,
  updateOrderDisputeInTx,
} from "@/src/lib/orders/order.service";
import { scheduleWholesaleOrderStockSync } from "@/src/lib/wholesale/sync-scheduler";

export const dynamic = "force-dynamic";

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object"
    ? (value as Record<string, unknown>)
    : {};
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : null;
}

function extractOrderLookup(data: Record<string, unknown>) {
  const metadata = asRecord(data.metadata);
  const orderId =
    asString(metadata.order_id) ??
    asString(metadata.orderId) ??
    asString(data.order_id);
  const tenantId =
    asString(metadata.tenant_id) ??
    asString(metadata.tenantId) ??
    asString(data.tenant_id);
  const checkoutSessionId =
    asString(data.checkout_session_id) ??
    asString(data.checkout_session) ??
    asString(data.session_id);
  const paymentId =
    asString(data.payment_id) ??
    asString(data.collection_id) ??
    asString(data.id);

  return { orderId, tenantId, checkoutSessionId, paymentId };
}

async function resolveOrderForEvent(
  tx: Prisma.TransactionClient,
  data: Record<string, unknown>,
  storeId: string | null,
) {
  const { orderId, tenantId, checkoutSessionId, paymentId } =
    extractOrderLookup(data);
  const scopedStoreId = storeId ?? tenantId;

  if (orderId) {
    const order = await tx.order.findFirst({
      where: {
        id: orderId,
        ...(scopedStoreId ? { storeId: scopedStoreId } : {}),
      },
      select: {
        id: true,
        storeId: true,
        total: true,
        currency: true,
        paymentStatus: true,
        bachsCheckoutSessionId: true,
      },
    });
    if (order) return order;
  }

  if (checkoutSessionId) {
    const order = await tx.order.findFirst({
      where: {
        bachsCheckoutSessionId: checkoutSessionId,
        ...(scopedStoreId ? { storeId: scopedStoreId } : {}),
      },
      select: {
        id: true,
        storeId: true,
        total: true,
        currency: true,
        paymentStatus: true,
        bachsCheckoutSessionId: true,
      },
    });
    if (order) return order;
  }

  if (paymentId) {
    return tx.order.findFirst({
      where: {
        bachsPaymentId: paymentId,
        ...(scopedStoreId ? { storeId: scopedStoreId } : {}),
      },
      select: {
        id: true,
        storeId: true,
        total: true,
        currency: true,
        paymentStatus: true,
        bachsCheckoutSessionId: true,
      },
    });
  }

  return null;
}

function normalizePayoutStatus(rawType: string, rawStatus: string | null): string {
  const s = (rawStatus ?? "").toLowerCase();
  if (s === "paid" || s === "succeeded" || rawType === "payout.paid" || rawType === "payout.succeeded") {
    return "paid";
  }
  if (s === "failed" || rawType === "payout.failed") {
    return "failed";
  }
  if (s === "cancelled" || s === "canceled" || rawType === "payout.cancelled") {
    return "cancelled";
  }
  if (s === "processing" || rawType === "payout.processing") {
    return "processing";
  }
  return "pending";
}

export async function POST(req: NextRequest) {
  const rawBody = await req.text();

  const sigCheck = verifyBachsWebhookSignature(rawBody, req.headers);
  if (!sigCheck.valid) {
    return NextResponse.json(
      { error: "Invalid webhook signature", reason: sigCheck.reason },
      { status: 401 },
    );
  }

  let event: BachsWebhookEvent;
  try {
    const parsed = JSON.parse(rawBody) as Partial<BachsWebhookEvent>;
    if (!parsed || typeof parsed.id !== "string" || typeof parsed.type !== "string") {
      return NextResponse.json(
        { error: "Invalid webhook event payload" },
        { status: 400 },
      );
    }
    event = {
      id: parsed.id,
      type: parsed.type,
      account: asString(parsed.account),
      created_at: parsed.created_at,
      data: asRecord(parsed.data),
    };
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const data = event.data;
  const accountId =
    event.account ??
    asString(data.account_id) ??
    asString(data.account) ??
    (event.type.startsWith("account.") ? asString(data.id) : null);

  let paidOrderIdToNotify: string | null = null;
  let statusSyncOrderId: string | null = null;
  type StockInvalidation = {
    storeId: string;
    productSlugs: string[];
    productIds: string[];
  } | null;
  let committedStockInvalidation: StockInvalidation = null;
  let committedAnalyticsStoreId: string | null = null;

  try {
    const txResult = await prisma.$transaction(async (tx) => {
      let stockInvalidation: StockInvalidation = null;
      let txPaidOrderIdToNotify: string | null = null;
      // 1. Strict idempotency guard inside the same transaction.
      try {
        await tx.webhookEvent.create({
          data: {
            eventId: event.id,
            provider: "bachs",
            eventType: event.type,
            accountId,
            payload: event as unknown as Prisma.InputJsonValue,
          },
        });
      } catch (err) {
        const prismaErr = err as { code?: string };
        if (prismaErr?.code === "P2002") {
          return { duplicate: true as const };
        }
        throw err;
      }

      // 2. Resolve owning vendor/tenant by top-level Connect account ID.
      const store = accountId
        ? await tx.store.findUnique({
            where: { bachsAccountId: accountId },
            select: {
              id: true,
              bachsCapabilities: true,
            },
          })
        : null;

      // 3. Dispatch lifecycle event.
      switch (event.type) {
        case "collection.succeeded":
        case "payment.succeeded": {
          const order = await resolveOrderForEvent(tx, data, store?.id ?? null);
          if (!order) {
            console.warn("Bachs collection.succeeded: matching order not found", {
              eventId: event.id,
              accountId,
            });
            break;
          }

          const { checkoutSessionId, paymentId } = extractOrderLookup(data);
          const rawAmount =
            (data.amount as string | number | undefined) ??
            (data.amount_paid as string | number | undefined);
          const rawCurrency = asString(data.currency)?.toUpperCase() ?? "NGN";
          const expectedTotal = order.total.toFixed(2);
          const expectedCurrency = (order.currency || "NGN").toUpperCase();

          const amountMatches =
            amountsMatchExact(expectedTotal, rawAmount, false) ||
            amountsMatchExact(expectedTotal, rawAmount, true);
          const currencyMatches = rawCurrency === expectedCurrency;

          if (!amountMatches || !currencyMatches) {
            console.warn("Bachs webhook amount/currency mismatch", {
              eventId: event.id,
              orderId: order.id,
              expectedTotal,
              expectedCurrency,
              rawAmount,
              rawCurrency,
            });
            const failRes = await confirmPaymentFailureInTx(tx, {
              orderId: order.id,
              bachsPaymentId: paymentId,
              bachsCheckoutSessionId: checkoutSessionId,
            });
            if (failRes.stockChanged) {
              stockInvalidation = {
                storeId: failRes.storeId,
                productSlugs: failRes.productSlugs,
                productIds: failRes.productIds,
              };
            }
            statusSyncOrderId = order.id;
            break;
          }

          const paidAtRaw = asString(data.paid_at) ?? asString(data.completed_at);
          const paidAt = paidAtRaw ? new Date(paidAtRaw) : new Date();

          const confirmed = await confirmPaymentSuccessInTx(tx, {
            orderId: order.id,
            bachsPaymentId: paymentId,
            bachsCheckoutSessionId:
              checkoutSessionId ?? order.bachsCheckoutSessionId,
            amountDecimal: expectedTotal,
            currency: expectedCurrency,
            paidAt: Number.isNaN(paidAt.getTime()) ? new Date() : paidAt,
          });

          if (confirmed.stockChanged) {
            stockInvalidation = {
              storeId: confirmed.storeId,
              productSlugs: confirmed.productSlugs,
              productIds: confirmed.productIds,
            };
          }
          if (confirmed.success && !confirmed.alreadyPaid) {
            txPaidOrderIdToNotify = order.id;
          }
          break;
        }

        case "collection.failed":
        case "payment.failed":
        case "checkout.expired": {
          const order = await resolveOrderForEvent(tx, data, store?.id ?? null);
          if (!order) break;
          const { checkoutSessionId, paymentId } = extractOrderLookup(data);
          const failRes = await confirmPaymentFailureInTx(tx, {
            orderId: order.id,
            bachsPaymentId: paymentId,
            bachsCheckoutSessionId: checkoutSessionId,
          });
          if (failRes.stockChanged) {
            stockInvalidation = {
              storeId: failRes.storeId,
              productSlugs: failRes.productSlugs,
              productIds: failRes.productIds,
            };
          }
          statusSyncOrderId = order.id;
          break;
        }

        case "capability.updated":
        case "account.updated": {
          if (!store) {
            console.warn("Bachs account/capability update for unknown account", {
              eventId: event.id,
              accountId,
            });
            break;
          }

          const existingCaps =
            store.bachsCapabilities &&
            typeof store.bachsCapabilities === "object" &&
            !Array.isArray(store.bachsCapabilities)
              ? (store.bachsCapabilities as BachsCapabilitiesMap)
              : undefined;

          const derived = deriveBachsAccountState(
            data as Partial<BachsAccount> & { capability?: string; status?: string },
            existingCaps,
          );

          await tx.store.update({
            where: { id: store.id },
            data: {
              bachsCapabilities:
                derived.capabilities as Prisma.InputJsonValue,
              bachsChargesEnabled: derived.chargesEnabled,
              bachsPayoutsEnabled: derived.payoutsEnabled,
              bachsOnboardingStatus: derived.onboardingStatus,
            },
          });
          break;
        }

        case "refund.succeeded":
        case "refund.paid": {
          const order = await resolveOrderForEvent(tx, data, store?.id ?? null);
          if (!order) break;
          const refundRes = await markOrderRefundedInTx(tx, order.id);
          if (refundRes.stockChanged) {
            stockInvalidation = {
              storeId: refundRes.storeId,
              productSlugs: refundRes.productSlugs,
              productIds: refundRes.productIds,
            };
          }
          statusSyncOrderId = order.id;
          break;
        }

        case "dispute.created":
        case "dispute.updated":
        case "dispute.won":
        case "dispute.lost": {
          const order = await resolveOrderForEvent(tx, data, store?.id ?? null);
          if (!order) break;
          const disputeStatus = (asString(data.status) ?? "").toLowerCase();
          const disputeRes =
            event.type === "dispute.won" || disputeStatus === "won"
              ? await updateOrderDisputeInTx(tx, order.id, "won")
              : event.type === "dispute.lost" || disputeStatus === "lost"
                ? await updateOrderDisputeInTx(tx, order.id, "lost")
                : await updateOrderDisputeInTx(tx, order.id, "opened");
          if (disputeRes.stockChanged) {
            stockInvalidation = {
              storeId: disputeRes.storeId,
              productSlugs: disputeRes.productSlugs,
              productIds: disputeRes.productIds,
            };
          }
          statusSyncOrderId = order.id;
          break;
        }

        case "payout.created":
        case "payout.processing":
        case "payout.paid":
        case "payout.succeeded":
        case "payout.failed":
        case "payout.cancelled": {
          if (!store || !accountId) break;
          const payoutId = asString(data.payout_id) ?? asString(data.id);
          if (!payoutId) break;

          const destinationObj = asRecord(data.destination);
          const destinationId =
            asString(data.destination) ??
            asString(data.destination_id) ??
            asString(destinationObj.id);
          const destinationLabel =
            asString(data.destination_label) ??
            asString(destinationObj.name) ??
            asString(destinationObj.bank_name) ??
            null;

          const amountDecimal = normalizeDecimalAmount(
            (data.amount as string | number | undefined) ?? "0.00",
          );
          const currency = asString(data.currency)?.toUpperCase() ?? "NGN";
          const status = normalizePayoutStatus(
            event.type,
            asString(data.status),
          );

          await tx.payoutLog.upsert({
            where: { bachsPayoutId: payoutId },
            update: {
              status,
              destinationId,
              destinationLabel,
              failureReason:
                asString(data.failure_reason) ??
                asString(data.error_message) ??
                null,
            },
            create: {
              storeId: store.id,
              bachsPayoutId: payoutId,
              bachsAccountId: accountId,
              destinationId,
              destinationLabel,
              amount: amountDecimal,
              currency,
              status,
              reference: asString(data.reference),
              failureReason:
                asString(data.failure_reason) ??
                asString(data.error_message) ??
                null,
            },
          });
          break;
        }

        default:
          // Acknowledge unhandled event types cleanly.
          break;
      }

      // Any order lifecycle change makes the seller analytics read model stale.
      // `store` can be null when the event carries no account id; fall back to
      // the touched order's own store so refunds/disputes never leave a stale cache.
      const touchedOrderId = statusSyncOrderId || txPaidOrderIdToNotify;
      let analyticsStoreId: string | null = null;
      if (touchedOrderId) {
        analyticsStoreId =
          store?.id ??
          (
            await tx.order.findUnique({
              where: { id: touchedOrderId },
              select: { storeId: true },
            })
          )?.storeId ??
          null;
      }

      return {
        duplicate: false as const,
        stockInvalidation,
        analyticsStoreId,
        paidOrderIdToNotify: txPaidOrderIdToNotify,
      };
    });

    if (txResult.duplicate) {
      return NextResponse.json({ received: true, duplicate: true });
    }
    committedStockInvalidation = txResult.stockInvalidation;
    committedAnalyticsStoreId = txResult.analyticsStoreId;
    paidOrderIdToNotify = txResult.paidOrderIdToNotify;
  } catch (error) {
    console.error("Bachs webhook processing error:", error);
    return NextResponse.json(
      { error: "Webhook processing failed" },
      { status: 500 },
    );
  }

  // Post-commit cache invalidation for product stock/quantity changes.
  if (committedStockInvalidation) {
    invalidateProduct(committedStockInvalidation.storeId, {
      productSlugs: committedStockInvalidation.productSlugs,
      source: "route",
    });
    if (committedStockInvalidation.productIds.length > 0) {
      scheduleWholesaleOrderStockSync(
        committedStockInvalidation.storeId,
        committedStockInvalidation.productIds,
      );
    }
  }
  if (committedAnalyticsStoreId) {
    invalidateVendorAnalytics(committedAnalyticsStoreId, { source: "route" });
  }

  // Post-commit best-effort notifications & invoice email delivery.
  if (paidOrderIdToNotify) {
    const notifyOrderId = paidOrderIdToNotify;
    await syncInvoiceAfterPayment(notifyOrderId).catch((error) => {
      console.error("invoice sync after Bachs payment failed", {
        orderId: notifyOrderId,
        error,
      });
    });

    after(async () => {
      await dispatchWhatsAppOrderAlertByOrderId(notifyOrderId);
    });
  } else if (statusSyncOrderId) {
    await syncInvoiceForOrderStatus(statusSyncOrderId).catch((error) => {
      console.error("invoice status sync failed", {
        orderId: statusSyncOrderId,
        error,
      });
    });
  }

  return NextResponse.json({ received: true });
}
