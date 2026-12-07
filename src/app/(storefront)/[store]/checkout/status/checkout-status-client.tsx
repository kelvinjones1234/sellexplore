"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2Icon,
  ClockIcon,
  FileTextIcon,
  Loader2Icon,
  RefreshCwIcon,
  XCircleIcon,
} from "@/src/components/icons";
import { useCart } from "@/src/context/cart-context";
import { trackPurchaseEvent } from "@/src/storefront-core/analytics/track";
import {
  getCheckoutOrderStatusAction,
  retryOrderCheckoutAction,
  type CheckoutOrderStatusSnapshot,
} from "@/src/actions/checkout.actions";

interface CheckoutStatusClientProps {
  storeSlug: string;
  orderId: string;
  token: string;
  paystackReference: string | null;
  wasCancelled: boolean;
  initialOrder: CheckoutOrderStatusSnapshot;
}

const MAX_POLL_ATTEMPTS = 36;

function formatMoney(amount: string, currency: string): string {
  const numeric = Number(amount);
  if (!Number.isFinite(numeric)) return `${currency} 0.00`;
  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency: currency || "NGN",
    }).format(numeric);
  } catch {
    return `${currency} ${numeric.toFixed(2)}`;
  }
}

function formatLagosDateTime(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-NG", {
    timeZone: "Africa/Lagos",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function formatChannelLabel(channel: string | null | undefined): string | null {
  if (!channel) return null;
  const normalized = channel.trim().toLowerCase();
  if (!normalized) return null;
  if (normalized === "bank_transfer") return "Bank Transfer";
  return normalized.charAt(0).toUpperCase() + normalized.slice(1);
}

export default function CheckoutStatusClient({
  storeSlug,
  orderId,
  token,
  paystackReference,
  wasCancelled,
  initialOrder,
}: CheckoutStatusClientProps) {
  const { clearCart } = useCart();
  const [order, setOrder] = useState<CheckoutOrderStatusSnapshot>(initialOrder);
  const [retrying, setRetrying] = useState(false);
  const [checking, setChecking] = useState(false);
  const [retryError, setRetryError] = useState<string | null>(null);
  const [pollCount, setPollCount] = useState(0);

  const isPaid = order.paymentStatus === "paid";
  const isTerminalFailure =
    order.paymentStatus === "failed" ||
    order.attemptStatus === "FAILED" ||
    order.attemptStatus === "ABANDONED" ||
    order.status === "cancelled" ||
    order.status === "abandoned";
  const pollTimedOut = !isPaid && !isTerminalFailure && pollCount >= MAX_POLL_ATTEMPTS;
  const isIncomplete = !isPaid && (isTerminalFailure || wasCancelled || pollTimedOut);
  const isConfirming = !isPaid && !isIncomplete;

  // Clear the shopper's cart and fire Purchase pixel once DB confirms payment.
  useEffect(() => {
    if (isPaid) {
      clearCart();
      trackPurchaseEvent({
        orderId: order.orderId,
        value: Number(order.total) || 0,
        currency: order.currency || "NGN",
      });
    }
  }, [isPaid, clearCart, order.orderId, order.total, order.currency]);

  const checkStatusOnce = useCallback(async () => {
    setChecking(true);
    try {
      const res = await getCheckoutOrderStatusAction(storeSlug, orderId, token);
      if (res.success) {
        setOrder(res.order);
      }
    } catch {
      // Ignore transient errors; user or next poll tick can retry.
    } finally {
      setChecking(false);
    }
  }, [storeSlug, orderId, token]);

  // Poll authoritative webhook-updated database status while confirming (max ~90s).
  useEffect(() => {
    if (!isConfirming) return;

    const timer = window.setTimeout(async () => {
      try {
        const res = await getCheckoutOrderStatusAction(storeSlug, orderId, token);
        if (res.success) {
          setOrder(res.order);
        }
      } catch {
        // Ignore transient poll errors; next tick retries.
      } finally {
        setPollCount((c) => c + 1);
      }
    }, 2500);

    return () => window.clearTimeout(timer);
  }, [isConfirming, pollCount, storeSlug, orderId, token]);

  const handleManualRefresh = async () => {
    setRetryError(null);
    setPollCount(0);
    await checkStatusOnce();
  };

  const handleRetryPayment = async () => {
    setRetrying(true);
    setRetryError(null);
    try {
      const res = await retryOrderCheckoutAction(storeSlug, orderId, token);
      if (!res.success) {
        setRetryError(res.error);
        return;
      }
      window.location.assign(res.checkoutUrl);
    } catch (err) {
      setRetryError(
        err instanceof Error ? err.message : "Could not restart payment.",
      );
    } finally {
      setRetrying(false);
    }
  };

  const displayPaymentRef =
    paystackReference || order.paymentReference || null;
  const formattedPaidAt = formatLagosDateTime(order.paidAt);
  const channelLabel = formatChannelLabel(order.channel);

  const statusBadge = isPaid
    ? {
        label: "Confirmed",
        classes: "bg-[#ecf7f1] text-[#116341] border border-[#b7dfc9]",
      }
    : isConfirming
      ? {
          label: "Confirming",
          classes: "bg-[#fdf6e7] text-[#854d0e] border border-[#ebd5a7]",
        }
      : {
          label: "Incomplete",
          classes: "bg-[#fdeeee] text-[#b42318] border border-[#f3c2be]",
        };

  return (
    <main className="min-h-[70dvh] bg-[#f2f4f5] px-3 sm:px-4 py-6 sm:py-12 pb-[calc(2rem+env(safe-area-inset-bottom))]">
      <div className="mx-auto w-full max-w-lg rounded-[20px] bg-[#ffffff] border border-[#ebebeb] p-5 sm:p-8 text-center">
        {isPaid ? (
          <>
            <div className="w-12 h-12 rounded-full bg-[#ecf7f1] border border-[#b7dfc9] text-[#116341] flex items-center justify-center mx-auto">
              <CheckCircle2Icon className="w-6 h-6" strokeWidth={1.75} />
            </div>
            <h1 className="mt-4 text-xl font-semibold tracking-[-0.03em] text-[#0f0e0d]">
              Payment Confirmed
            </h1>
            <p className="mt-1.5 text-sm text-[#787574] text-pretty">
              Your payment to {order.storeName} has been verified and your order
              is now being prepared.
            </p>
          </>
        ) : isConfirming ? (
          <>
            <div className="w-12 h-12 rounded-full bg-[#fdf6e7] border border-[#ebd5a7] text-[#854d0e] flex items-center justify-center mx-auto">
              <ClockIcon className="w-6 h-6" strokeWidth={1.75} />
            </div>
            <h1 className="mt-4 text-xl font-semibold tracking-[-0.03em] text-[#0f0e0d]">
              Confirming Payment...
            </h1>
            <p className="mt-1.5 text-sm text-[#787574] text-pretty">
              We&apos;re verifying your Paystack payment against your order.
              This screen updates automatically as soon as confirmation arrives.
            </p>
          </>
        ) : (
          <>
            <div className="w-12 h-12 rounded-full bg-[#fdeeee] border border-[#f3c2be] text-[#b42318] flex items-center justify-center mx-auto">
              <XCircleIcon className="w-6 h-6" strokeWidth={1.75} />
            </div>
            <h1 className="mt-4 text-xl font-semibold tracking-[-0.03em] text-[#0f0e0d]">
              Payment Incomplete — Retry Now
            </h1>
            <p className="mt-1.5 text-sm text-[#787574] text-pretty">
              {wasCancelled
                ? "Checkout was closed before payment was confirmed. No charge has been verified for this order yet."
                : pollTimedOut
                  ? "We have not received payment confirmation yet. If you already transferred or paid, check status again or retry payment below."
                  : "This payment was not completed. Retry securely with Paystack below."}
            </p>
          </>
        )}

        <dl className="mt-6 rounded-[14px] bg-[#f8f9fa] border border-[#ebebeb] p-4 space-y-2.5 text-sm text-left">
          <div className="flex items-center justify-between gap-3">
            <dt className="text-[#787574] shrink-0">Order ref</dt>
            <dd className="font-medium text-[#0f0e0d] tabular-nums truncate min-w-0">
              #{order.reference || order.orderId.slice(0, 8)}
            </dd>
          </div>
          {displayPaymentRef && (
            <div className="flex items-center justify-between gap-3">
              <dt className="text-[#787574] shrink-0">Payment ref</dt>
              <dd className="font-medium text-[#0f0e0d] tabular-nums truncate min-w-0">
                {displayPaymentRef}
              </dd>
            </div>
          )}
          <div className="flex items-center justify-between gap-3">
            <dt className="text-[#787574] shrink-0">Amount</dt>
            <dd className="font-semibold text-[#0f0e0d] tabular-nums">
              {formatMoney(order.total, order.currency)}
            </dd>
          </div>
          {channelLabel && (
            <div className="flex items-center justify-between gap-3">
              <dt className="text-[#787574] shrink-0">Channel</dt>
              <dd className="font-medium text-[#0f0e0d]">{channelLabel}</dd>
            </div>
          )}
          {formattedPaidAt && (
            <div className="flex items-center justify-between gap-3">
              <dt className="text-[#787574] shrink-0">Paid at</dt>
              <dd className="font-medium text-[#0f0e0d] tabular-nums text-right">
                {formattedPaidAt}
              </dd>
            </div>
          )}
          <div className="flex items-center justify-between gap-3 pt-1 border-t border-[#ebebeb]">
            <dt className="text-[#787574] shrink-0">Status</dt>
            <dd>
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${statusBadge.classes}`}
              >
                {statusBadge.label}
              </span>
            </dd>
          </div>
        </dl>

        {retryError && (
          <p
            role="alert"
            className="mt-4 rounded-[10px] bg-[#fdeeee] border border-[#f3c2be] px-3 py-2 text-xs text-[#b42318]"
          >
            {retryError}
          </p>
        )}

        <div className="mt-6 flex flex-col gap-2.5">
          {isPaid && order.invoiceUrl && (
            <a
              href={order.invoiceUrl}
              className="w-full h-11 min-h-[44px] rounded-full bg-[#BC5633] hover:bg-[#A34828] text-white text-sm font-medium inline-flex items-center justify-center gap-2 active:scale-[0.96] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BC5633] focus-visible:ring-offset-2"
            >
              <FileTextIcon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              <span>View Invoice</span>
            </a>
          )}

          {isConfirming && (
            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={checking}
              className="w-full h-11 min-h-[44px] rounded-full bg-[#BC5633] hover:bg-[#A34828] text-white text-sm font-medium inline-flex items-center justify-center gap-2 active:scale-[0.96] transition-[background-color,transform] duration-150 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BC5633] focus-visible:ring-offset-2"
            >
              {checking ? (
                <Loader2Icon
                  className="w-4 h-4 animate-spin shrink-0"
                  strokeWidth={1.75}
                />
              ) : (
                <RefreshCwIcon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              )}
              <span>{checking ? "Checking status..." : "Check Status Now"}</span>
            </button>
          )}

          {isIncomplete &&
            order.status !== "cancelled" &&
            order.status !== "abandoned" && (
              <>
                <button
                  type="button"
                  onClick={handleRetryPayment}
                  disabled={retrying}
                  className="w-full h-11 min-h-[44px] rounded-full bg-[#BC5633] hover:bg-[#A34828] text-white text-sm font-medium inline-flex items-center justify-center gap-2 active:scale-[0.96] transition-[background-color,transform] duration-150 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BC5633] focus-visible:ring-offset-2"
                >
                  {retrying ? (
                    <Loader2Icon
                      className="w-4 h-4 animate-spin shrink-0"
                      strokeWidth={1.75}
                    />
                  ) : (
                    <RefreshCwIcon
                      className="w-4 h-4 shrink-0"
                      strokeWidth={1.75}
                    />
                  )}
                  <span>
                    {retrying ? "Opening Paystack..." : "Retry Payment Now"}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleManualRefresh}
                  disabled={checking || retrying}
                  className="w-full h-11 min-h-[44px] rounded-full border border-[#d9d9d9] bg-[#ffffff] hover:bg-[#f2f4f5] text-[#0f0e0d] text-sm font-medium inline-flex items-center justify-center gap-2 active:scale-[0.96] transition-[background-color,transform] duration-150 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BC5633] focus-visible:ring-offset-2"
                >
                  <span>
                    {checking ? "Checking status..." : "Check Status Again"}
                  </span>
                </button>
              </>
            )}

          <Link
            href="/"
            className="w-full h-11 min-h-[44px] rounded-full border border-[#d9d9d9] bg-[#ffffff] hover:bg-[#f2f4f5] text-[#0f0e0d] text-sm font-medium inline-flex items-center justify-center px-4 truncate active:scale-[0.96] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BC5633] focus-visible:ring-offset-2"
          >
            Back to {order.storeName}
          </Link>
        </div>
      </div>
    </main>
  );
}
