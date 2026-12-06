"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2Icon,
  ClockIcon,
  FileTextIcon,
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
  wasCancelled: boolean;
  initialOrder: CheckoutOrderStatusSnapshot;
}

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

export default function CheckoutStatusClient({
  storeSlug,
  orderId,
  token,
  wasCancelled,
  initialOrder,
}: CheckoutStatusClientProps) {
  const { clearCart } = useCart();
  const [order, setOrder] = useState<CheckoutOrderStatusSnapshot>(initialOrder);
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState<string | null>(null);
  const [pollCount, setPollCount] = useState(0);

  const isPaid = order.paymentStatus === "paid";
  const isFailed =
    order.paymentStatus === "failed" ||
    order.status === "cancelled" ||
    order.status === "abandoned";
  const isPending = !isPaid && !isFailed;

  // Clear the shopper's cart and fire Purchase pixel once webhook confirms payment.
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

  // Poll webhook-updated database status while pending (max ~90s).
  useEffect(() => {
    if (!isPending || wasCancelled || pollCount >= 36) return;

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
  }, [isPending, wasCancelled, pollCount, storeSlug, orderId, token]);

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

  return (
    <main className="mx-auto w-full max-w-lg px-4 py-12 sm:py-16">
      <div className="rounded-[20px] bg-white border border-[#ebebeb] shadow-[0_4px_6px_-1px_rgba(0,0,0,0.06),0_2px_4px_-2px_rgba(0,0,0,0.05)] p-6 sm:p-8 text-center">
        {isPaid ? (
          <>
            <div className="w-12 h-12 rounded-full bg-[#eef8f3] text-[#16794f] flex items-center justify-center mx-auto">
              <CheckCircle2Icon className="w-6 h-6" />
            </div>
            <h1 className="mt-4 text-xl font-semibold tracking-[-0.03em] text-[#0f0e0d]">
              Payment confirmed
            </h1>
            <p className="mt-1.5 text-sm text-[#6e6a68] text-pretty">
              Your order from {order.storeName} has been paid and is now being
              prepared.
            </p>
          </>
        ) : isFailed || wasCancelled ? (
          <>
            <div className="w-12 h-12 rounded-full bg-[#fef2f2] text-[#c83232] flex items-center justify-center mx-auto">
              <XCircleIcon className="w-6 h-6" />
            </div>
            <h1 className="mt-4 text-xl font-semibold tracking-[-0.03em] text-[#0f0e0d]">
              {wasCancelled && order.paymentStatus === "pending"
                ? "Checkout cancelled"
                : "Payment not completed"}
            </h1>
            <p className="mt-1.5 text-sm text-[#6e6a68] text-pretty">
              No charge has been confirmed for this order yet. You can try
              completing your payment again below.
            </p>
          </>
        ) : (
          <>
            <div className="w-12 h-12 rounded-full bg-[#fef9ec] text-[#a16207] flex items-center justify-center mx-auto">
              <ClockIcon className="w-6 h-6" />
            </div>
            <h1 className="mt-4 text-xl font-semibold tracking-[-0.03em] text-[#0f0e0d]">
              Confirming your payment
            </h1>
            <p className="mt-1.5 text-sm text-[#6e6a68] text-pretty">
              We&apos;re waiting for final payment confirmation from Bachs. This
              page updates automatically.
            </p>
          </>
        )}

        <dl className="mt-6 rounded-[14px] bg-[#f8f9fa] border border-black/[0.06] p-4 space-y-2.5 text-sm text-left">
          <div className="flex items-center justify-between gap-3">
            <dt className="text-[#6e6a68]">Order reference</dt>
            <dd className="font-medium text-[#0f0e0d] tabular-nums">
              #{order.reference || order.orderId.slice(0, 8)}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-[#6e6a68]">Amount</dt>
            <dd className="font-semibold text-[#0f0e0d] tabular-nums">
              {formatMoney(order.total, order.currency)}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-[#6e6a68]">Payment status</dt>
            <dd className="font-medium capitalize text-[#0f0e0d]">
              {order.paymentStatus}
            </dd>
          </div>
        </dl>

        {retryError && (
          <p className="mt-4 text-xs text-[#c83232]">{retryError}</p>
        )}

        <div className="mt-6 flex flex-col gap-2.5">
          {isPaid && order.invoiceUrl && (
            <a
              href={order.invoiceUrl}
              className="w-full h-11 rounded-full bg-[#BC5633] hover:bg-[#A34828] text-white text-sm font-medium inline-flex items-center justify-center gap-2 active:scale-[0.96] transition-[background-color,transform]"
            >
              <FileTextIcon className="w-4 h-4" />
              <span>View Invoice</span>
            </a>
          )}

          {!isPaid &&
            order.status !== "cancelled" &&
            order.status !== "abandoned" && (
              <button
                type="button"
                onClick={handleRetryPayment}
                disabled={retrying}
                className="w-full h-11 rounded-full bg-[#BC5633] hover:bg-[#A34828] text-white text-sm font-medium inline-flex items-center justify-center gap-2 active:scale-[0.96] transition-[background-color,transform] disabled:opacity-60"
              >
                <RefreshCwIcon className="w-4 h-4" />
                <span>{retrying ? "Opening Bachs Checkout..." : "Complete Payment"}</span>
              </button>
            )}

          <Link
            href="/"
            className="w-full h-11 rounded-full border border-black/15 bg-white hover:bg-[#f8f9fa] text-[#0f0e0d] text-sm font-medium inline-flex items-center justify-center active:scale-[0.96] transition-[background-color,transform]"
          >
            Back to {order.storeName}
          </Link>
        </div>
      </div>
    </main>
  );
}
