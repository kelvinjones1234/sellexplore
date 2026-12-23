"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { RiffLogo } from "@/src/components/riff-logo";
import {
  AlertCircleIcon,
  ArrowLeftIcon,
  CheckCircle2Icon,
  CheckIcon,
  ClockIcon,
  CopyIcon,
  FileTextIcon,
  Loader2Icon,
  LockIcon,
  MapPinIcon,
  MessageCircleIcon,
  RefreshCwIcon,
  ShieldCheckIcon,
  ShoppingBagIcon,
} from "@/src/components/icons";
import { useOptionalStorefrontCheckout } from "@/src/components/checkout/StorefrontCheckoutProvider";
import {
  CHECKOUT_FONT_FAMILY,
  formatCheckoutNaira,
} from "@/src/components/checkout/checkout-ui-utils";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import {
  buildWhatsAppOrderFollowUpMessage,
  deriveOrderConfirmationState,
  ORDER_POLL_INTERVAL_MS,
  ORDER_POLL_MAX_ATTEMPTS,
} from "@/src/lib/checkout/order-confirmation-helpers";
import { buildWhatsAppShareUrl } from "@/src/lib/whatsapp";
import {
  trackPurchaseEvent,
  trackStoreEvent,
} from "@/src/storefront-core/analytics/track";
import {
  getCheckoutOrderStatusAction,
  retryOrderCheckoutAction,
  type CheckoutOrderStatusSnapshot,
} from "@/src/actions/checkout.actions";

import {
  DEFAULT_STOREFRONT_SURFACE_COPY,
  type StorefrontSurfaceCopy,
} from "@/src/templates/storefront-surface-settings";

export interface UnifiedOrderConfirmationProps {
  storeSlug: string;
  storeName: string;
  storeLogo: string | null;
  orderId: string;
  token: string;
  paystackReference: string | null;
  wasCancelled?: boolean;
  initialOrder: CheckoutOrderStatusSnapshot;
  surfaceCopy?: Partial<StorefrontSurfaceCopy>;
}

function formatSnapshotMoney(amount: string, currency: string): string {
  const numeric = Number(amount);
  if (!Number.isFinite(numeric)) return `${currency} 0`;
  if ((currency || "NGN").toUpperCase() === "NGN") {
    return formatCheckoutNaira(numeric);
  }
  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency,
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

export function UnifiedOrderConfirmation({
  storeSlug,
  storeName,
  storeLogo,
  orderId,
  token,
  paystackReference,
  wasCancelled = false,
  initialOrder,
  surfaceCopy: surfaceCopyProp,
}: UnifiedOrderConfirmationProps) {
  const resolveHref = useStorefrontHref(storeSlug);
  const storeHomeHref = resolveHref("/");
  const surfaceCopy = {
    ...DEFAULT_STOREFRONT_SURFACE_COPY,
    ...surfaceCopyProp,
  };

  const storefrontCheckout = useOptionalStorefrontCheckout();

  const [order, setOrder] = useState<CheckoutOrderStatusSnapshot>(initialOrder);
  const [pollCount, setPollCount] = useState(0);
  const [checking, setChecking] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState<string | null>(null);
  const [copiedRef, setCopiedRef] = useState(false);
  const confirmedSideEffectsRef = useRef(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const confirmationState = useMemo(
    () =>
      deriveOrderConfirmationState({
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        status: order.status,
        attemptStatus: order.attemptStatus,
        wasCancelled,
        pollCount,
        maxPollAttempts: ORDER_POLL_MAX_ATTEMPTS,
      }),
    [
      order.paymentMethod,
      order.paymentStatus,
      order.status,
      order.attemptStatus,
      wasCancelled,
      pollCount,
    ],
  );

  // Clear store cart and fire Purchase pixel strictly once when server state is confirmed.
  useEffect(() => {
    if (confirmationState !== "confirmed") return;
    if (confirmedSideEffectsRef.current) return;
    confirmedSideEffectsRef.current = true;

    storefrontCheckout?.clearCart();

    trackPurchaseEvent({
      orderId: order.orderId,
      value: Number(order.total) || 0,
      currency: order.currency || "NGN",
      numItems: order.items.reduce((sum, i) => sum + i.quantity, 0),
    });
  }, [
    confirmationState,
    storefrontCheckout,
    order.orderId,
    order.total,
    order.currency,
    order.items,
  ]);

  const checkStatusOnce = useCallback(async () => {
    setChecking(true);
    try {
      const res = await getCheckoutOrderStatusAction(storeSlug, orderId, token);
      if (res.success) {
        setOrder(res.order);
      }
    } catch {
      // Ignore transient errors; user can tap Refresh Status again.
    } finally {
      setChecking(false);
    }
  }, [storeSlug, orderId, token]);

  // Bounded client polling (every 2.5s up to 20s) while Paystack webhook settles.
  useEffect(() => {
    if (confirmationState !== "confirming") return;

    const timer = window.setTimeout(async () => {
      try {
        const res = await getCheckoutOrderStatusAction(
          storeSlug,
          orderId,
          token,
        );
        if (res.success) {
          setOrder(res.order);
        }
      } catch {
        // Ignore transient poll errors; next tick retries.
      } finally {
        setPollCount((c) => c + 1);
      }
    }, ORDER_POLL_INTERVAL_MS);

    return () => window.clearTimeout(timer);
  }, [confirmationState, pollCount, storeSlug, orderId, token]);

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
        setRetrying(false);
        return;
      }
      window.location.assign(res.checkoutUrl);
    } catch (err) {
      setRetryError(
        err instanceof Error ? err.message : "Could not restart payment.",
      );
      setRetrying(false);
    }
  };

  const displayOrderRef = order.reference || order.orderId.slice(0, 8);
  const displayPaymentRef = paystackReference || order.paymentReference || null;
  const formattedTotal = formatSnapshotMoney(order.total, order.currency);
  const formattedSubtotal = formatSnapshotMoney(order.subtotal, order.currency);
  const formattedDiscount = formatSnapshotMoney(order.discount, order.currency);
  const formattedDeliveryFee =
    Number(order.deliveryFee) > 0
      ? formatSnapshotMoney(order.deliveryFee, order.currency)
      : "Free";
  const formattedPaidAt = formatLagosDateTime(order.paidAt);
  const channelLabel = formatChannelLabel(order.channel);
  const isPayOnDelivery = order.paymentMethod === "cash_on_delivery";
  const isNaira = (order.currency || "NGN").toUpperCase() === "NGN";
  const totalItemCount = order.items.reduce((sum, i) => sum + i.quantity, 0);
  const canRetryOnline =
    order.status !== "cancelled" &&
    order.status !== "abandoned" &&
    order.paymentStatus !== "paid";

  const handleCopyOrderRef = async () => {
    try {
      await navigator.clipboard.writeText(displayOrderRef);
      setCopiedRef(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedRef(false);
      }, 1800);
    } catch {
      // Clipboard unavailable; ignore silently.
    }
  };

  const whatsappHref = useMemo(() => {
    if (!order.whatsappPhone) return null;
    const message = buildWhatsAppOrderFollowUpMessage({
      storeName,
      orderRef: displayOrderRef,
      totalFormatted: formattedTotal,
      mode:
        confirmationState === "confirmed" ? "confirmed" : "retry_fallback",
    });
    return buildWhatsAppShareUrl(order.whatsappPhone, message);
  }, [
    order.whatsappPhone,
    storeName,
    displayOrderRef,
    formattedTotal,
    confirmationState,
  ]);

  const statusMeta =
    confirmationState === "confirmed"
      ? isPayOnDelivery
        ? {
            badgeLabel: "Pay on Delivery",
            dotClass: "bg-[#047857]",
            iconColor: "text-[#047857]",
          }
        : {
            badgeLabel: "Paid",
            dotClass: "bg-[#047857]",
            iconColor: "text-[#047857]",
          }
      : confirmationState === "confirming"
        ? {
            badgeLabel: "Confirming",
            dotClass: "bg-[#D97706]",
            iconColor: "text-[#B45309]",
          }
        : {
            badgeLabel: "Payment Incomplete",
            dotClass: "bg-[#DC2626]",
            iconColor: "text-[#DC2626]",
          };

  return (
    <div
      style={{ fontFamily: CHECKOUT_FONT_FAMILY }}
      className="min-h-dvh overflow-x-clip bg-[var(--co-canvas,#F5F6F8)] text-[#111827] flex flex-col antialiased"
    >
      {/* Branded Minimal Header */}
      <header className="bg-[#FFFFFF] border-b border-[#E5E7EB]">
        <div className="mx-auto w-full max-w-[1040px] px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3">
          <Link
            href={storeHomeHref}
            className="h-9 -ml-2 px-2.5 inline-flex items-center gap-1.5 rounded-lg text-[13px] font-medium text-[#52525B] hover:text-[#111827] hover:bg-[#F4F5F7] active:scale-[0.96] motion-reduce:active:scale-100 transition-[background-color,color,transform] duration-150 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--co-brand-border)]"
          >
            <ArrowLeftIcon className="w-4 h-4 shrink-0" />
            <span>Back to Store</span>
          </Link>

          <div className="flex items-center gap-2 min-w-0">
            {storeLogo ? (
              <img
                src={storeLogo}
                alt={storeName}
                className="h-7 sm:h-8 w-auto max-w-[140px] sm:max-w-[180px] object-contain shrink-0"
              />
            ) : (
              <span className="text-[15px] font-semibold tracking-[-0.02em] text-[#111827] truncate">
                {storeName}
              </span>
            )}
          </div>

          <div className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F4F5F7] text-[11px] font-medium text-[#52525B] shrink-0">
            <LockIcon className="w-3 h-3 shrink-0" />
            <span>Secure</span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 mx-auto w-full max-w-[1040px] px-4 sm:px-6 pt-5 sm:pt-8 pb-[max(2.5rem,env(safe-area-inset-bottom))]">
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_390px] gap-4 lg:gap-6 items-start">
          {/* Left Column: Status Card & Delivery/Payment Details */}
          <div className="space-y-4 min-w-0">
            {/* Hero Status & Actions Card */}
            <section className="rounded-2xl bg-[#FFFFFF] p-4 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <span
                    aria-hidden="true"
                    className={`w-10 h-10 rounded-xl bg-[#F4F5F7] flex items-center justify-center shrink-0 ${statusMeta.iconColor}`}
                  >
                    {confirmationState === "confirmed" ? (
                      <CheckCircle2Icon className="w-5 h-5" />
                    ) : confirmationState === "confirming" ? (
                      <ClockIcon className="w-5 h-5" />
                    ) : (
                      <AlertCircleIcon className="w-5 h-5" />
                    )}
                  </span>

                  <div className="min-w-0">
                    <h1 className="text-[18px] sm:text-[20px] font-semibold tracking-[-0.025em] text-[#111827] leading-tight">
                      {confirmationState === "confirmed"
                        ? "Order Confirmed"
                        : confirmationState === "confirming"
                          ? "Confirming Payment..."
                          : "Payment Incomplete"}
                    </h1>
                    <p className="mt-1 text-[12.5px] sm:text-[13px] leading-relaxed text-[#52525B] text-pretty">
                      {confirmationState === "confirmed"
                        ? isPayOnDelivery
                          ? `Your order with ${storeName} has been saved and is ready for confirmation.`
                          : `Your payment to ${storeName} has been confirmed.`
                        : confirmationState === "confirming"
                          ? "We're verifying your payment with Paystack. This page updates automatically once confirmation arrives."
                          : wasCancelled
                            ? "Your order was saved, and checkout was closed before payment finished. No confirmed charge has been recorded."
                            : "Your order was saved, but we haven't received a completed payment yet. You can retry payment or finish on WhatsApp."}
                    </p>
                  </div>
                </div>

                <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F4F5F7] text-[11px] font-semibold text-[#111827] shrink-0">
                  <span
                    aria-hidden="true"
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${statusMeta.dotClass}`}
                  />
                  <span>{statusMeta.badgeLabel}</span>
                </span>
              </div>

              {/* Order Reference & Status Strip */}
              <div className="mt-4 pt-4 border-t border-[#EBEBEB] grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 min-w-0">
                  <span className="block text-[10.5px] font-medium uppercase tracking-[0.05em] text-[#71717A] leading-none">
                    Order Reference
                  </span>
                  <div className="mt-1.5 flex items-center gap-2 min-w-0">
                    <span className="text-[13px] font-semibold text-[#111827] tabular-nums break-all">
                      #{displayOrderRef}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyOrderRef}
                      aria-label="Copy order reference"
                      className="h-7 px-2 shrink-0 inline-flex items-center gap-1 rounded-lg bg-[#F4F5F7] hover:bg-[#E5E7EB] text-[11px] font-medium text-[#52525B] hover:text-[#111827] active:scale-[0.96] motion-reduce:active:scale-100 touch-manipulation transition-[background-color,color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--co-brand-border)]"
                    >
                      {copiedRef ? (
                        <CheckIcon className="w-3 h-3 text-[#047857] shrink-0" />
                      ) : (
                        <CopyIcon className="w-3 h-3 shrink-0" />
                      )}
                      <span>{copiedRef ? "Copied" : "Copy"}</span>
                    </button>
                  </div>
                </div>

                <div>
                  <span className="block text-[10.5px] font-medium uppercase tracking-[0.05em] text-[#71717A] leading-none">
                    Status
                  </span>
                  <div className="mt-1.5">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F4F5F7] text-[11px] font-semibold text-[#111827] shrink-0">
                      <span
                        aria-hidden="true"
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${statusMeta.dotClass}`}
                      />
                      <span>{statusMeta.badgeLabel}</span>
                    </span>
                  </div>
                </div>
              </div>

              {/* State-Specific Feedback & Action Controls */}
              <div className="mt-4 pt-4 border-t border-[#EBEBEB]">
                {confirmationState === "confirming" ? (
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="inline-flex items-center gap-2 text-[12px] font-medium text-[#52525B] tabular-nums">
                      <Loader2Icon className="w-3.5 h-3.5 animate-spin text-[#111827] shrink-0" />
                      <span>
                        Checking status (
                        {Math.min(pollCount + 1, ORDER_POLL_MAX_ATTEMPTS)}/
                        {ORDER_POLL_MAX_ATTEMPTS})
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={handleManualRefresh}
                      disabled={checking}
                      className="w-full sm:w-auto h-11 px-5 inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--co-brand)] text-[var(--co-brand-fg)] border border-[var(--co-brand-border)] hover:bg-[var(--co-brand-hover)] disabled:opacity-60 text-[13px] font-semibold active:scale-[0.96] motion-reduce:active:scale-100 touch-manipulation transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--co-brand-border)]"
                    >
                      <RefreshCwIcon
                        className={`w-4 h-4 shrink-0 ${checking ? "animate-spin" : ""}`}
                      />
                      <span>{checking ? "Refreshing..." : "Refresh Status"}</span>
                    </button>
                  </div>
                ) : confirmationState === "confirmed" ? (
                  <div className="space-y-2.5">
                    {surfaceCopy.orderThankYouNote ? (
                      <div className="rounded-xl border border-[#EBEBEB] bg-[#F9FAFB] px-4 py-3 text-[12.5px] leading-relaxed text-[#52525B]">
                        {surfaceCopy.orderThankYouNote}
                      </div>
                    ) : null}
                    {whatsappHref && (
                      <a
                        href={whatsappHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() =>
                          trackStoreEvent("WHATSAPP_CLICK", {
                            metadata: {
                              source: "order_confirmed",
                              orderId: order.orderId,
                            },
                          })
                        }
                        className="w-full h-11 px-4 inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--co-brand)] text-[var(--co-brand-fg)] border border-[var(--co-brand-border)] hover:bg-[var(--co-brand-hover)] text-[13px] font-semibold active:scale-[0.96] motion-reduce:active:scale-100 touch-manipulation transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--co-brand-border)]"
                      >
                        <MessageCircleIcon className="w-4 h-4 shrink-0" />
                        <span>
                          {surfaceCopy.orderSupportLabel ||
                            "Message Store on WhatsApp"}
                        </span>
                      </a>
                    )}

                    <div
                      className={`grid gap-2.5 ${
                        order.invoiceUrl
                          ? "grid-cols-1 xs:grid-cols-2"
                          : "grid-cols-1"
                      }`}
                    >
                      {order.invoiceUrl && (
                        <a
                          href={order.invoiceUrl}
                          className="h-10 sm:h-11 px-3 sm:px-4 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#F4F5F7] hover:bg-[#E5E7EB] text-[#111827] text-[12.5px] sm:text-[13px] font-semibold whitespace-nowrap active:scale-[0.96] motion-reduce:active:scale-100 touch-manipulation transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--co-brand-border)]"
                        >
                          <FileTextIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                          <span>View Invoice</span>
                        </a>
                      )}

                      <Link
                        href={storeHomeHref}
                        className="h-10 sm:h-11 px-3 sm:px-4 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#FFFFFF] border border-[#D4D4D8] hover:bg-[#F4F5F7] text-[#111827] text-[12.5px] sm:text-[13px] font-medium whitespace-nowrap active:scale-[0.96] motion-reduce:active:scale-100 touch-manipulation transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--co-brand-border)]"
                      >
                        <span>Continue Shopping</span>
                      </Link>
                    </div>
                  </div>
                ) : (
                  <div>
                    {retryError && (
                      <div
                        role="alert"
                        className="mb-3 rounded-xl bg-[#F4F5F7] px-3.5 py-2.5 text-[12px] font-medium text-[#DC2626]"
                      >
                        {retryError}
                      </div>
                    )}

                    <div className="space-y-2.5">
                      {canRetryOnline && (
                        <button
                          type="button"
                          onClick={handleRetryPayment}
                          disabled={retrying}
                          className="w-full h-11 sm:h-12 px-5 inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--co-brand)] text-[var(--co-brand-fg)] border border-[var(--co-brand-border)] hover:bg-[var(--co-brand-hover)] disabled:opacity-60 text-[13px] sm:text-[14px] font-semibold active:scale-[0.96] motion-reduce:active:scale-100 touch-manipulation transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--co-brand-border)]"
                        >
                          {retrying ? (
                            <Loader2Icon className="w-4 h-4 animate-spin shrink-0" />
                          ) : (
                            <RefreshCwIcon className="w-4 h-4 shrink-0" />
                          )}
                          <span>
                            {retrying ? "Opening Paystack..." : "Retry Payment"}
                          </span>
                        </button>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {whatsappHref ? (
                          <a
                            href={whatsappHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() =>
                              trackStoreEvent("WHATSAPP_CLICK", {
                                metadata: {
                                  source: "order_incomplete_fallback",
                                  orderId: order.orderId,
                                },
                              })
                            }
                            className="h-11 px-4 inline-flex items-center justify-center gap-2 rounded-xl bg-[#F4F5F7] hover:bg-[#E5E7EB] text-[#111827] text-[13px] font-semibold active:scale-[0.96] motion-reduce:active:scale-100 touch-manipulation transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--co-brand-border)]"
                          >
                            <MessageCircleIcon className="w-4 h-4 text-[#047857] shrink-0" />
                            <span>Complete via WhatsApp</span>
                          </a>
                        ) : (
                          <Link
                            href={storeHomeHref}
                            className="h-11 px-4 inline-flex items-center justify-center rounded-xl bg-[#FFFFFF] text-[#111827] border border-[#D4D4D8] hover:bg-[#F4F5F7] text-[13px] font-medium active:scale-[0.96] motion-reduce:active:scale-100 touch-manipulation transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--co-brand-border)]"
                          >
                            Back to Store
                          </Link>
                        )}

                        <button
                          type="button"
                          onClick={handleManualRefresh}
                          disabled={checking || retrying}
                          className="h-11 px-4 inline-flex items-center justify-center gap-2 rounded-xl bg-[#FFFFFF] text-[#111827] border border-[#D4D4D8] hover:bg-[#F4F5F7] disabled:opacity-60 text-[13px] font-medium active:scale-[0.96] motion-reduce:active:scale-100 touch-manipulation transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--co-brand-border)]"
                        >
                          <RefreshCwIcon
                            className={`w-3.5 h-3.5 shrink-0 ${checking ? "animate-spin" : ""}`}
                          />
                          <span>
                            {checking ? "Checking..." : "Refresh Status"}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* Delivery & Payment Details Card */}
            <section className="rounded-2xl bg-[#FFFFFF] p-4 sm:p-6 space-y-4">
              {order.delivery && (
                <div>
                  <h2 className="text-[10.5px] font-medium uppercase tracking-[0.05em] text-[#71717A] leading-none">
                    Delivery Details
                  </h2>

                  <div className="mt-3 flex items-start gap-3 min-w-0">
                    <span
                      aria-hidden="true"
                      className="w-9 h-9 rounded-xl bg-[#F4F5F7] text-[#52525B] flex items-center justify-center shrink-0"
                    >
                      <MapPinIcon className="w-4 h-4" />
                    </span>

                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-semibold text-[#111827] leading-snug break-words">
                        {order.delivery.customerName}
                        <span className="font-normal text-[#71717A]"> · </span>
                        <span className="tabular-nums font-medium text-[#52525B]">
                          {order.delivery.customerPhone}
                        </span>
                      </p>
                      <p className="mt-0.5 text-[12px] leading-snug text-[#52525B] break-words">
                        {order.delivery.address}
                      </p>
                      {order.delivery.deliveryAreaLabel && (
                        <span className="mt-1.5 inline-block px-1.5 py-0.5 rounded bg-[#F4F5F7] text-[#52525B] text-[10.5px] leading-none font-medium">
                          {order.delivery.deliveryAreaLabel}
                        </span>
                      )}
                      {order.delivery.orderNotes && (
                        <p className="mt-1.5 text-[11.5px] leading-snug text-[#71717A] break-words">
                          Note: {order.delivery.orderNotes}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              <div className={order.delivery ? "pt-4 border-t border-[#EBEBEB]" : ""}>
                <h2 className="text-[10.5px] font-medium uppercase tracking-[0.05em] text-[#71717A] leading-none">
                  Payment Details
                </h2>

                <dl className="mt-3 space-y-2 text-[12px]">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-[#71717A] shrink-0">Payment Status</dt>
                    <dd>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F4F5F7] text-[11px] font-semibold text-[#111827] shrink-0">
                        <span
                          aria-hidden="true"
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${statusMeta.dotClass}`}
                        />
                        <span>{statusMeta.badgeLabel}</span>
                      </span>
                    </dd>
                  </div>

                  {displayPaymentRef && (
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-[#71717A] shrink-0">
                        Payment Reference
                      </dt>
                      <dd className="text-[#111827] font-medium tabular-nums truncate min-w-0 text-right">
                        {displayPaymentRef}
                      </dd>
                    </div>
                  )}

                  {channelLabel && (
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-[#71717A] shrink-0">Channel</dt>
                      <dd className="text-[#111827] font-medium">
                        {channelLabel}
                      </dd>
                    </div>
                  )}

                  {formattedPaidAt && (
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-[#71717A] shrink-0">Paid At</dt>
                      <dd className="text-[#111827] font-medium tabular-nums text-right">
                        {formattedPaidAt}
                      </dd>
                    </div>
                  )}
                </dl>
              </div>
            </section>
          </div>

          {/* Right Column: Sticky Order Summary */}
          <aside className="lg:sticky lg:top-6 rounded-2xl bg-[#FFFFFF] p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EBEBEB]">
              <h2 className="text-[14px] sm:text-[15px] font-semibold tracking-[-0.02em] text-[#111827]">
                Order Summary
              </h2>
              <span className="px-2 py-0.5 rounded-full bg-[#F4F5F7] text-[#52525B] text-[11px] font-semibold tabular-nums shrink-0">
                {totalItemCount} {totalItemCount === 1 ? "item" : "items"}
              </span>
            </div>

            {order.items.length > 0 && (
              <ul className="divide-y divide-[#EBEBEB]">
                {order.items.map((item) => (
                  <li
                    key={item.id}
                    className="py-3 first:pt-0 last:pb-0 flex items-start gap-3 min-w-0"
                  >
                    <div className="relative w-12 h-12 shrink-0">
                      <div className="w-12 h-12 rounded-xl overflow-hidden bg-[#F4F5F7] flex items-center justify-center">
                        {item.image ? (
                          <img
                            src={item.image}
                            alt={item.productName}
                            className="w-full h-full object-cover outline outline-1 -outline-offset-1 outline-black/10"
                          />
                        ) : (
                          <ShoppingBagIcon className="w-4 h-4 text-[#71717A]" />
                        )}
                      </div>
                      <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-[#111827] text-[#FFFFFF] text-[10px] font-semibold tabular-nums flex items-center justify-center border-2 border-[#FFFFFF]">
                        {item.quantity}
                      </span>
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-medium text-[#111827] leading-snug line-clamp-2 break-words">
                        {item.productName}
                      </p>
                      <div className="mt-1 flex items-center gap-1.5 text-[11px] text-[#71717A] min-w-0 flex-wrap">
                        {item.option && (
                          <span className="px-1.5 py-0.5 rounded bg-[#F4F5F7] text-[#52525B] text-[10.5px] leading-none font-medium truncate">
                            {item.option}
                          </span>
                        )}
                        <span className="tabular-nums shrink-0">
                          {formatSnapshotMoney(item.unitPrice, order.currency)}{" "}
                          each
                        </span>
                      </div>
                    </div>

                    <span className="text-[13px] font-semibold text-[#111827] tabular-nums shrink-0">
                      {formatSnapshotMoney(item.lineTotal, order.currency)}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            <dl className="pt-3.5 border-t border-[#EBEBEB] space-y-2 text-[13px]">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[#52525B]">Subtotal</dt>
                <dd className="text-[#111827] font-medium tabular-nums">
                  {formattedSubtotal}
                </dd>
              </div>

              {Number(order.discount) > 0 && (
                <div className="flex items-center justify-between gap-3 text-[#047857]">
                  <dt>Discount</dt>
                  <dd className="font-medium tabular-nums">
                    -{formattedDiscount}
                  </dd>
                </div>
              )}

              <div className="flex items-center justify-between gap-3">
                <dt className="text-[#52525B]">Delivery</dt>
                <dd className="text-[#111827] font-medium tabular-nums">
                  {formattedDeliveryFee}
                </dd>
              </div>

              <div className="pt-3 border-t border-[#EBEBEB] flex items-baseline justify-between gap-3">
                <dt className="text-[14px] font-semibold text-[#111827]">
                  Total
                </dt>
                <dd className="flex items-baseline gap-1.5">
                  {isNaira && (
                    <span className="text-[11px] font-medium text-[#71717A] uppercase">
                      NGN
                    </span>
                  )}
                  <span className="text-[18px] sm:text-[20px] font-semibold tracking-[-0.025em] text-[#111827] tabular-nums">
                    {formattedTotal}
                  </span>
                </dd>
              </div>
            </dl>
          </aside>
        </div>

        {/* Subtle Trust Footer */}
        <footer className="mt-8 pt-4 flex items-center justify-center gap-1.5 text-[12px] text-[#71717A]">
          <ShieldCheckIcon className="w-3.5 h-3.5 shrink-0" />
          <span>Storefront by</span>
          <RiffLogo variant="orange" className="h-[18px] w-auto" alt="Riff" />
        </footer>
      </main>
    </div>
  );
}
