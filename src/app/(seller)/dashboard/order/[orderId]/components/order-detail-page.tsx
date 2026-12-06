"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertCircleIcon, CalendarIcon, CheckCircle2Icon, ChevronDownIcon, CopyIcon, CreditCardIcon, ExternalLinkIcon, FileTextIcon, InfoIcon, LinkIcon, MapPinIcon, MessageCircleIcon, PhoneIcon, TagIcon, TruckIcon, UserIcon, XCircleIcon } from "@/src/components/icons";
import { useRouter } from "next/navigation";
import {
  getOrderByIdAction,
  refundOrderAction,
  updateOrderStatusAction,
} from "@/src/actions/order.actions";
import { useToast } from "@/src/context/toast-context";
import PageLoader from "@/src/components/page-loader";
import { OrderDetail } from "@/src/app/(seller)/dashboard/order/order.types";
import Link from "next/link";
import {
  buildWhatsAppOrderPaymentMessage,
  buildWhatsAppShareUrl,
} from "@/src/lib/whatsapp";
import WholesaleFulfillmentCard from "./wholesale-fulfillment-card";

// --- Helpers ---

const statusMeta: Record<string, { label: string; dot: string; text: string }> =
  {
    processing: {
      label: "Processing",
      dot: "bg-orange-500",
      text: "text-orange-700",
    },
    pending: {
      label: "Pending",
      dot: "bg-yellow-500",
      text: "text-yellow-700",
    },
    fulfilled: {
      label: "Fulfilled",
      dot: "bg-emerald-500",
      text: "text-emerald-700",
    },
    cancelled: { label: "Cancelled", dot: "bg-red-500", text: "text-red-700" },
    abandoned: {
      label: "Abandoned",
      dot: "bg-gray-400",
      text: "text-gray-600",
    },
  };

function formatCurrency(value: string | number) {
  const numeric = typeof value === "string" ? parseFloat(value) : value;
  if (isNaN(numeric)) return "NGN 0.00";
  return `NGN ${numeric.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(date: string) {
  return new Date(date).toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    hour12: true,
  });
}

// --- Shared row primitive for the details panel ---

const DetailRow = ({
  icon: Icon,
  label,
  value,
  copyable,
  onCopy,
  mono,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: React.ReactNode;
  copyable?: boolean;
  onCopy?: () => void;
  mono?: boolean;
}) => (
  <div className="flex items-start justify-between gap-4 py-3">
    <div className="flex items-start gap-2.5 min-w-0">
      <Icon className="w-4 h-4 text-[var(--color-text-muted)] mt-0.5 shrink-0" />
      <div className="min-w-0">
        <p className="text-xs text-[var(--color-text-muted)]">{label}</p>
        <p
          className={`text-sm font-medium text-[var(--color-text-primary)] mt-0.5 break-words ${
            mono ? "tabular-nums" : ""
          }`}
        >
          {value}
        </p>
      </div>
    </div>
    {copyable && (
      <button
        onClick={onCopy}
        aria-label={`Copy ${label.toLowerCase()}`}
        className="shrink-0 p-2 -m-2 text-[var(--color-text-muted)] hover:text-[var(--color-brand-primary)] transition-colors rounded-lg"
      >
        <CopyIcon className="w-3.5 h-3.5" />
      </button>
    )}
  </div>
);

// --- Main Component ---

const OrderDetailPage: React.FC<{ orderId: string }> = ({ orderId }) => {
  const { showToast } = useToast();
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<
    "cancel" | "fulfill" | "refund" | null
  >(null);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    const fetchOrderDetails = async () => {
      if (!orderId) return;
      try {
        setLoading(true);
        const data = await getOrderByIdAction(orderId);
        setOrder(data);
        setError(null);
      } catch (err: unknown) {
        setError(
          (err instanceof Error ? err.message : null) ||
            "Failed to fetch order details",
        );
      } finally {
        setLoading(false);
      }
    };

    fetchOrderDetails();
  }, [orderId]);

  const copyToClipboard = useCallback(
    (text: string, label: string) => {
      navigator.clipboard.writeText(text);
      showToast(`${label} copied`, text, "success");
    },
    [showToast],
  );

  const updateOrderStatus = useCallback(
    async (newStatus: "cancelled" | "fulfilled") => {
      if (!order) return;
      if (
        newStatus === "cancelled" &&
        !window.confirm("Cancel this order? This can't be undone.")
      ) {
        return;
      }
      try {
        setActionLoading(newStatus === "cancelled" ? "cancel" : "fulfill");
        await updateOrderStatusAction(order.id, newStatus);
        setOrder((prev) => (prev ? { ...prev, status: newStatus } : null));
        showToast(
          newStatus === "fulfilled" ? "Order fulfilled" : "Order cancelled",
          `Status changed to ${newStatus}`,
          "success",
        );
        router.refresh();
      } catch (err: unknown) {
        showToast(
          "Couldn't update order",
          (err instanceof Error ? err.message : null) || "Please try again",
          "error",
        );
      } finally {
        setActionLoading(null);
      }
    },
    [order, router, showToast],
  );

  const handleRefund = useCallback(async () => {
    if (!order) return;
    if (
      !window.confirm(
        "Refund this order? The reserved stock will be returned to your catalog.",
      )
    ) {
      return;
    }
    try {
      setActionLoading("refund");
      await refundOrderAction(order.id);
      setOrder((prev) =>
        prev ? { ...prev, paymentStatus: "refunded" } : null,
      );
      showToast("Order refunded", "Payment status changed to refunded", "success");
      router.refresh();
    } catch (err: unknown) {
      showToast(
        "Couldn't refund order",
        (err instanceof Error ? err.message : null) || "Please try again",
        "error",
      );
    } finally {
      setActionLoading(null);
    }
  }, [order, router, showToast]);

  if (loading) {
    return <PageLoader message="Loading order..." />;
  }

  if (!order || error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--color-bg-primary)] px-6">
        <div className="text-center max-w-sm">
          <div className="bg-red-50 text-red-500 w-11 h-11 rounded-full flex items-center justify-center mx-auto mb-4">
            <AlertCircleIcon className="w-5 h-5" />
          </div>
          <h3 className="text-base font-semibold text-[var(--color-heading)]">
            Order not found
          </h3>
          <p className="text-sm text-[var(--color-text-secondary)] mt-1.5">
            {error || "This order doesn't exist or may have been removed."}
          </p>
          <button
            onClick={() => router.push("/dashboard/order")}
            className="mt-5 h-10 px-5 text-sm font-medium text-[var(--color-brand-primary)] border border-[var(--color-border-default)] rounded-lg hover:bg-[var(--color-bg-secondary)] transition-colors"
          >
            Back to orders
          </button>
        </div>
      </div>
    );
  }

  const orderRef = order.reference || order.id.slice(0, 8);
  const isPaid = order.paymentStatus === "paid";
  const isRefunded = order.paymentStatus === "refunded";
  const isDisputed = order.paymentStatus === "disputed";
  const isPod = order.paymentMethod === "cash_on_delivery";
  const status = statusMeta[order.status] ?? statusMeta.pending;
  const hasDiscount = parseFloat(order.discount) > 0;
  const orderLink =
    typeof window !== "undefined"
      ? `${window.location.origin}/dashboard/order/${order.id}`
      : `/dashboard/order/${order.id}`;
  const whatsappPaymentHref =
    order.paymentLink && order.customer?.phone
      ? buildWhatsAppShareUrl(
          order.customer.phone,
          buildWhatsAppOrderPaymentMessage({
            storeName: order.storeName,
            orderRef,
            totalFormatted: formatCurrency(order.total),
            paymentUrl: order.paymentLink,
            customerName: order.customer.name,
          }),
        )
      : null;
  const needsAction = order.status === "processing";

  return (
    <div className="min-h-screen bg-[var(--color-bg-primary)] flex flex-col">
      {/* Header */}

      <header className="store-settings sticky top-0 bg-[var(--color-bg-surface)] border-b border-[var(--color-border-default)] px-2 py-3 z-40">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-[var(--color-text-secondary)]">
            <Link href="/dashboard/order">
            
              <span className="font-medium text-[var(--color-brand-primary)] hover:text-[var(--color-brand-hover)] transition-colors">
                Orders
              </span>
            </Link>
            <span>›</span> 
            <span>#{orderRef}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[var(--color-brand-primary)]">⚡</span>
            {/* <span className="text-sm font-medium">Quick Actions</span> */}
            <ChevronDownIcon className="w-4 h-4" />
          </div>
        </div>
      </header>

      <main
        className={`flex-1 px-4 sm:px-6 py-8 bg-[var(--color-bg-secondary)] ${needsAction ? "pb-28" : "pb-12"}`}
      >
        <div className="mx-auto space-y-8">
          {/* Title block */}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-3 flex-wrap">
                <h1 className="text-xl font-semibold tracking-tight text-[var(--color-heading)]">
                  Order #{orderRef}
                </h1>
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-medium ${status.text}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${status.dot}`} />
                  {status.label}
                </span>
              </div>
              <p className="text-sm text-[var(--color-text-muted)] mt-1.5 flex items-center gap-1.5">
                <CalendarIcon className="w-3.5 h-3.5" />
                {formatDate(order.createdAt)}
              </p>
              {isPod && (
                <span className="mt-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200/60">
                  Cash on delivery
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => copyToClipboard(orderLink, "Order link")}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 text-sm font-medium text-[var(--color-text-secondary)] border border-[var(--color-border-strong)] rounded-lg hover:bg-[var(--color-bg-secondary)] hover:text-[var(--color-text-primary)] transition-colors"
            >
              <ExternalLinkIcon className="w-3.5 h-3.5" />
              Copy link
            </button>
            {isPaid && !isRefunded && (
              <button
                onClick={handleRefund}
                disabled={actionLoading === "refund"}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 text-sm font-medium text-red-600 border border-red-200 rounded-lg hover:bg-red-50 disabled:opacity-60 transition-colors"
              >
                {actionLoading === "refund" ? (
                  "Refunding..."
                ) : (
                  <>
                    <XCircleIcon className="w-3.5 h-3.5" />
                    Refund
                  </>
                )}
              </button>
            )}
            <a
              href={`/api/orders/${encodeURIComponent(order.id)}/invoice/pdf`}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 text-sm font-medium text-[var(--color-brand-primary)] border border-[var(--color-brand-primary)] rounded-lg hover:bg-[var(--color-brand-primary)]/5 transition-colors"
            >
              <FileTextIcon className="w-3.5 h-3.5" />
              Download invoice
            </a>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 lg:gap-8">
            {/* Left: Receipt */}
            <div className="lg:col-span-3 space-y-6">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-sm font-semibold text-[var(--color-heading)]">
                    Items
                  </h2>
                  <span className="text-xs text-[var(--color-text-muted)]">
                    {order.items.length}{" "}
                    {order.items.length === 1 ? "item" : "items"}
                  </span>
                </div>

                <div className="space-y-3">
                  {order.items.map((item) => {
                    const mainPrice = item.discountPrice
                      ? parseFloat(item.discountPrice)
                      : parseFloat(item.price);
                    const itemTotal = mainPrice * item.quantity;
                    return (
                      <div key={item.id} className="flex gap-3.5 items-start">
                        <img
                          src={
                            item.product.images[0] ||
                            "https://via.placeholder.com/100"
                          }
                          alt={item.product.name}
                          className="w-14 h-14 rounded-lg object-cover border border-[var(--color-border-default)] shrink-0"
                        />
                        <div className="flex-1 min-w-0 pt-0.5">
                          <div className="flex justify-between items-start gap-3">
                            <p className="text-sm font-medium text-[var(--color-text-primary)] truncate">
                              {item.product.name}
                            </p>
                            <p className="text-sm font-medium text-[var(--color-text-primary)] tabular-nums shrink-0">
                              {formatCurrency(itemTotal)}
                            </p>
                          </div>
                          {item.option && item.option !== "default" && (
                            <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                              {item.option}
                            </p>
                          )}
                          <p className="text-xs text-[var(--color-text-muted)] mt-1 tabular-nums">
                            {formatCurrency(mainPrice)} × {item.quantity}
                            {item.discountPrice && (
                              <span className="line-through opacity-60 ml-2">
                                {formatCurrency(item.price)}
                              </span>
                            )}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Receipt totals — the signature element */}
              <div className="receipt-card bg-[var(--color-bg)] border border-[var(--color-border-strong)] rounded-xl px-5 pt-5 pb-0 relative">
                <div className="flex items-center justify-between pb-4">
                  <span className="text-xs font-medium text-[var(--color-text-secondary)]">
                    Payment status
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                      isRefunded
                        ? "text-gray-600"
                        : isDisputed
                          ? "text-amber-700"
                          : isPaid
                            ? "text-emerald-700"
                            : "text-red-600"
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isRefunded
                          ? "bg-gray-400"
                          : isDisputed
                            ? "bg-amber-500"
                            : isPaid
                              ? "bg-emerald-500"
                              : "bg-red-500"
                      }`}
                    />
                    {isRefunded
                      ? "Refunded"
                      : isDisputed
                        ? "Disputed"
                        : isPaid
                          ? "Paid"
                          : "Unpaid"}
                  </span>
                </div>

                <div className="tear-line" />

                <div className="py-4 space-y-2.5 font-mono text-[13px]">
                  <div className="flex justify-between text-[var(--color-text-secondary)]">
                    <span>Subtotal</span>
                    <span className="tabular-nums">
                      {formatCurrency(order.subtotal)}
                    </span>
                  </div>
                  {hasDiscount && (
                    <div className="flex justify-between text-emerald-600">
                      <span>Discount</span>
                      <span className="tabular-nums">
                        -{formatCurrency(order.discount)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-[var(--color-text-secondary)]">
                    <span>Delivery</span>
                    <span className="tabular-nums">
                      {formatCurrency(order.deliveryFee)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-2.5 mt-1 border-t border-dashed border-[var(--color-border-default)] text-[var(--color-heading)] font-semibold text-sm">
                    <span>Total</span>
                    <span className="tabular-nums text-[var(--color-brand-primary)]">
                      {formatCurrency(order.total)}
                    </span>
                  </div>
                </div>
              </div>

              <WholesaleFulfillmentCard
                groups={order.wholesaleGroups ?? []}
                resellerStoreName={order.storeName}
                orderReference={orderRef}
                currency={order.currency || "NGN"}
              />

              {order.orderNotes && (
                <div>
                  <h2 className="text-sm font-semibold text-[var(--color-heading)] mb-2 flex items-center gap-1.5">
                    <InfoIcon className="w-3.5 h-3.5 text-[var(--color-text-muted)]" />
                    Notes
                  </h2>
                  <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">
                    {order.orderNotes}
                  </p>
                </div>
              )}
            </div>

            {/* Right: Details panel */}
            <div className="lg:col-span-2">
              <div className="bg-[var(--color-bg)] border border-[var(--color-border-strong)] rounded-xl px-5 divide-y divide-[var(--color-border-default)]">
                <div className="py-1">
                  <p className="text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wide pt-3.5 pb-1">
                    Customer
                  </p>
                  <DetailRow
                    icon={UserIcon}
                    label="Name"
                    value={order.customer?.name || "Unknown"}
                  />
                  <DetailRow
                    icon={PhoneIcon}
                    label="Phone"
                    value={order.customer?.phone || "Not provided"}
                    mono
                    copyable={!!order.customer?.phone}
                    onCopy={() =>
                      copyToClipboard(order.customer!.phone, "Phone number")
                    }
                  />
                  {order.customer?.email && (
                    <DetailRow
                      icon={ExternalLinkIcon}
                      label="Email"
                      value={order.customer.email}
                    />
                  )}
                </div>

                <div className="py-1">
                  <p className="text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wide pt-3.5 pb-1">
                    Delivery
                  </p>
                  <DetailRow
                    icon={MapPinIcon}
                    label="Location"
                    value={order.deliveryArea?.location || "Not specified"}
                  />
                  <DetailRow
                    icon={TruckIcon}
                    label="Address"
                    value={order.customer?.address || "Not specified"}
                  />
                  {order.recipientType && (
                    <DetailRow
                      icon={UserIcon}
                      label="Recipient"
                      value={
                        <span className="capitalize">
                          {order.recipientType.replace("_", " ")}
                        </span>
                      }
                    />
                  )}
                </div>

                <div className="py-1">
                  <p className="text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wide pt-3.5 pb-1">
                    Payment
                  </p>
                  <DetailRow
                    icon={CreditCardIcon}
                    label="Provider"
                    value={
                      isPod ? (
                        <span className="capitalize">Cash on delivery</span>
                      ) : (
                        <span className="capitalize">
                          {order.paymentProvider || "Bachs"}
                        </span>
                      )
                    }
                  />
                  {order.reference && (
                    <DetailRow
                      icon={CopyIcon}
                      label="Reference"
                      value={order.reference}
                      mono
                      copyable
                      onCopy={() =>
                        copyToClipboard(order.reference!, "Reference")
                      }
                    />
                  )}
                  {order.paymentLink && (
                    <div className="py-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs text-[var(--color-text-muted)]">
                          Customer payment link
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            copyToClipboard(order.paymentLink!, "Payment link")
                          }
                          className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-brand-primary)] hover:underline"
                        >
                          <LinkIcon className="w-3.5 h-3.5" />
                          Copy payment link
                        </button>
                      </div>
                      {whatsappPaymentHref && (
                        <a
                          href={whatsappPaymentHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full h-9 px-3 rounded-lg border border-[var(--color-border-strong)] text-xs font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-bg-secondary)] inline-flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <MessageCircleIcon className="w-3.5 h-3.5 text-emerald-600" />
                          Send payment link on WhatsApp
                        </a>
                      )}
                    </div>
                  )}
                  {order.coupon && (
                    <DetailRow
                      icon={TagIcon}
                      label="Coupon"
                      value={
                        <span className="text-[var(--color-brand-primary)]">
                          {order.coupon.code}
                        </span>
                      }
                    />
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Sticky action footer */}
      {needsAction && (
        <div
          className="fixed bottom-0 inset-x-0 z-20 bg-white border-t border-[var(--color-border-default)]"
          style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}
        >
          <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-3.5 flex flex-col sm:flex-row items-center gap-3">
            <p className="text-xs text-[var(--color-text-muted)] flex items-center gap-1.5 sm:mr-auto">
              <AlertCircleIcon className="w-3.5 h-3.5 text-orange-500 shrink-0" />
              This order needs a decision.
            </p>
            <div className="flex gap-2.5 w-full sm:w-auto">
              <button
                onClick={() => updateOrderStatus("cancelled")}
                disabled={actionLoading !== null}
                className="flex-1 sm:flex-none h-11 px-4 inline-flex items-center justify-center gap-1.5 text-sm font-medium text-red-600 border border-red-200 rounded-xl hover:bg-red-50 active:scale-[0.98] transition-[background-color,transform] duration-150 disabled:opacity-60"
              >
                {actionLoading === "cancel" ? (
                  "Cancelling..."
                ) : (
                  <>
                    <XCircleIcon className="w-4 h-4" />
                    Cancel order
                  </>
                )}
              </button>
              <button
                onClick={() => updateOrderStatus("fulfilled")}
                disabled={actionLoading !== null}
                className="flex-1 sm:flex-none h-11 px-5 inline-flex items-center justify-center gap-1.5 text-sm font-medium text-white bg-emerald-600 rounded-xl hover:bg-emerald-700 active:scale-[0.98] transition-[background-color,transform] duration-150 disabled:opacity-60"
              >
                {actionLoading === "fulfill" ? (
                  "Updating..."
                ) : (
                  <>
                    <CheckCircle2Icon className="w-4 h-4" />
                    Mark fulfilled
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      <style jsx>{`
        .tear-line {
          position: relative;
          height: 1px;
          background-image: linear-gradient(
            to right,
            var(--color-border-default) 0,
            var(--color-border-default) 6px,
            transparent 6px,
            transparent 12px
          );
          background-size: 12px 1px;
          background-repeat: repeat-x;
        }
        .receipt-card::before,
        .receipt-card::after {
          content: "";
          position: absolute;
          top: 45px;
          width: 16px;
          height: 16px;
          background: var(--color-bg-primary);
          border-radius: 9999px;
          transform: translateY(-50%);
        }
        .receipt-card::before {
          left: -9px;
        }
        .receipt-card::after {
          right: -9px;
        }
      `}</style>
    </div>
  );
};

export default OrderDetailPage;
