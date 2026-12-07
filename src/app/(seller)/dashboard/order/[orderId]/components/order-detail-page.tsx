"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircleIcon,
  CalendarIcon,
  CheckCircle2Icon,
  CheckIcon,
  CopyIcon,
  CreditCardIcon,
  DownloadIcon,
  FileTextIcon,
  ImageIcon,
  InfoIcon,
  LinkIcon,
  MailIcon,
  MapPinIcon,
  MessageCircleIcon,
  PackageIcon,
  PhoneIcon,
  RefreshCwIcon,
  TagIcon,
  TruckIcon,
  UserIcon,
  XCircleIcon,
} from "@/src/components/icons";
import DashboardPageHeader from "@/src/app/(seller)/components/dashboard-page-header";
import ConfirmationModal from "@/src/components/confirmation-modal";
import PageLoader from "@/src/components/page-loader";
import {
  getOrderByIdAction,
  refundOrderAction,
  updateOrderStatusAction,
} from "@/src/actions/order.actions";
import { useToast } from "@/src/context/toast-context";
import type { OrderDetail } from "@/src/app/(seller)/dashboard/order/order.types";
import { buildWhatsAppShareUrl, buildWhatsAppOrderPaymentMessage } from "@/src/lib/whatsapp";
import WholesaleFulfillmentCard from "./wholesale-fulfillment-card";

interface OrderDetailPageProps {
  orderId: string;
  initialOrder?: OrderDetail | null;
  initialError?: string | null;
}

type CopyKey =
  | "link"
  | "phone"
  | "email"
  | "address"
  | "reference"
  | "paymentLink";

const ORDER_STATUS_META: Record<
  string,
  { label: string; dot: string; badge: string }
> = {
  processing: {
    label: "Processing",
    dot: "bg-[#BC5633]",
    badge: "bg-[#faf0ec] text-[#BC5633] border border-[#e8c2b3]",
  },
  pending: {
    label: "Pending",
    dot: "bg-[#d97706]",
    badge: "bg-[#fdf6e7] text-[#854d0e] border border-[#ebd5a7]",
  },
  fulfilled: {
    label: "Fulfilled",
    dot: "bg-[#16794f]",
    badge: "bg-[#ecf7f1] text-[#116341] border border-[#b7dfc9]",
  },
  cancelled: {
    label: "Cancelled",
    dot: "bg-[#c83232]",
    badge: "bg-[#fdeeee] text-[#b42318] border border-[#f3c2be]",
  },
  abandoned: {
    label: "Abandoned",
    dot: "bg-[#787574]",
    badge: "bg-[#f2f4f5] text-[#6e6a68] border border-[#d9d9d9]",
  },
};

const PAYMENT_STATUS_META: Record<
  string,
  { label: string; dot: string; badge: string }
> = {
  paid: {
    label: "Paid",
    dot: "bg-[#16794f]",
    badge: "bg-[#ecf7f1] text-[#116341] border border-[#b7dfc9]",
  },
  refunded: {
    label: "Refunded",
    dot: "bg-[#787574]",
    badge: "bg-[#f2f4f5] text-[#6e6a68] border border-[#d9d9d9]",
  },
  disputed: {
    label: "Disputed",
    dot: "bg-[#c83232]",
    badge: "bg-[#fdeeee] text-[#b42318] border border-[#f3c2be]",
  },
  failed: {
    label: "Payment Failed",
    dot: "bg-[#c83232]",
    badge: "bg-[#fdeeee] text-[#b42318] border border-[#f3c2be]",
  },
  pending: {
    label: "Unpaid",
    dot: "bg-[#c83232]",
    badge: "bg-[#fdeeee] text-[#b42318] border border-[#f3c2be]",
  },
};

function formatCurrency(value: string | number, currency = "NGN"): string {
  const numeric = typeof value === "string" ? Number(value) : value;
  const code = (currency || "NGN").trim().toUpperCase() || "NGN";
  if (!Number.isFinite(numeric)) {
    return code === "NGN" ? "₦0" : `${code} 0`;
  }

  const fractionDigits = Number.isInteger(numeric) ? 0 : 2;
  if (code === "NGN") {
    return `₦${numeric.toLocaleString("en-NG", {
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: 2,
    })}`;
  }

  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: code,
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: 2,
  }).format(numeric);
}

function formatLagosDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-NG", {
    timeZone: "Africa/Lagos",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

function formatPaymentProviderLabel(
  provider: string | null | undefined,
  isPod: boolean,
): string {
  if (isPod) return "Pay on Delivery";
  const normalized = (provider ?? "").trim().toLowerCase();
  if (!normalized || normalized === "online") return "Online Payment";
  if (normalized === "paystack") return "Paystack";
  if (normalized === "bachs") return "Bachs";
  if (normalized === "cash_on_delivery" || normalized === "pod") {
    return "Pay on Delivery";
  }
  return normalized.charAt(0).toUpperCase() + normalized.slice(1).replace(/_/g, " ");
}

function formatRecipientType(value: string | null | undefined): string {
  const clean = (value ?? "").trim().replace(/_/g, " ");
  if (!clean) return "Home";
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

function getInitials(name: string | null | undefined): string {
  const clean = (name ?? "").trim();
  if (!clean) return "GU";
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

interface DetailRowProps {
  icon: React.ComponentType<
    React.SVGProps<SVGSVGElement> & { strokeWidth?: number | string }
  >;
  label: string;
  value: React.ReactNode;
  tabular?: boolean;
  action?: React.ReactNode;
}

function DetailRow({
  icon: Icon,
  label,
  value,
  tabular = false,
  action,
}: DetailRowProps) {
  return (
    <div className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0 min-w-0">
      <div className="flex items-start gap-2.5 min-w-0 flex-1">
        <Icon
          className="w-4 h-4 text-[#787574] mt-0.5 shrink-0"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          <p className="text-[11.5px] font-medium text-[#6e6a68]">{label}</p>
          <div
            className={`text-[13.5px] font-medium text-[#0f0e0d] mt-0.5 break-words ${
              tabular ? "tabular-nums" : ""
            }`}
          >
            {value}
          </div>
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

const OrderDetailPage: React.FC<OrderDetailPageProps> = ({
  orderId,
  initialOrder,
  initialError,
}) => {
  const router = useRouter();
  const { showToast } = useToast();
  const hasServerPayload =
    initialOrder !== undefined || initialError !== undefined;

  const [order, setOrder] = useState<OrderDetail | null>(initialOrder ?? null);
  const [loading, setLoading] = useState(!hasServerPayload);
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [actionLoading, setActionLoading] = useState<
    "cancel" | "fulfill" | "refund" | null
  >(null);
  const [copiedKey, setCopiedKey] = useState<CopyKey | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [cancelModalError, setCancelModalError] = useState<string | null>(null);
  const [isRefundModalOpen, setIsRefundModalOpen] = useState(false);
  const [refundModalError, setRefundModalError] = useState<string | null>(null);

  const loadOrder = useCallback(async () => {
    if (!orderId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await getOrderByIdAction(orderId);
      setOrder(data);
    } catch (err: unknown) {
      setError(
        (err instanceof Error ? err.message : null) ||
          "Failed to fetch order details",
      );
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    if (hasServerPayload || !orderId) return;
    let active = true;
    (async () => {
      try {
        const data = await getOrderByIdAction(orderId);
        if (!active) return;
        setOrder(data);
        setError(null);
      } catch (err: unknown) {
        if (!active) return;
        setError(
          (err instanceof Error ? err.message : null) ||
            "Failed to fetch order details",
        );
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [hasServerPayload, orderId]);

  const copyToClipboard = useCallback(
    async (text: string, label: string, key: CopyKey) => {
      try {
        await navigator.clipboard.writeText(text);
        setCopiedKey(key);
        showToast(`${label} copied`, text, "success");
        window.setTimeout(() => {
          setCopiedKey((prev) => (prev === key ? null : prev));
        }, 2000);
      } catch {
        showToast("Copy failed", `Could not copy ${label.toLowerCase()}`, "error");
      }
    },
    [showToast],
  );

  const handleMarkFulfilled = useCallback(async () => {
    if (!order) return;
    try {
      setActionLoading("fulfill");
      await updateOrderStatusAction(order.id, "fulfilled");
      setOrder((prev) => (prev ? { ...prev, status: "fulfilled" } : null));
      showToast("Order fulfilled", "Status updated to fulfilled", "success");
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
  }, [order, router, showToast]);

  const handleConfirmCancel = useCallback(async () => {
    if (!order) return;
    try {
      setCancelModalError(null);
      setActionLoading("cancel");
      await updateOrderStatusAction(order.id, "cancelled");
      setOrder((prev) => (prev ? { ...prev, status: "cancelled" } : null));
      setIsCancelModalOpen(false);
      showToast("Order cancelled", "Status updated to cancelled", "success");
      router.refresh();
    } catch (err: unknown) {
      const msg =
        (err instanceof Error ? err.message : null) || "Please try again";
      setCancelModalError(msg);
      showToast("Couldn't cancel order", msg, "error");
    } finally {
      setActionLoading(null);
    }
  }, [order, router, showToast]);

  const handleConfirmRefund = useCallback(async () => {
    if (!order) return;
    try {
      setRefundModalError(null);
      setActionLoading("refund");
      await refundOrderAction(order.id);
      setOrder((prev) =>
        prev ? { ...prev, paymentStatus: "refunded" } : null,
      );
      setIsRefundModalOpen(false);
      showToast(
        "Order refunded",
        "Payment status changed to refunded",
        "success",
      );
      router.refresh();
    } catch (err: unknown) {
      const msg =
        (err instanceof Error ? err.message : null) || "Please try again";
      setRefundModalError(msg);
      showToast("Couldn't refund order", msg, "error");
    } finally {
      setActionLoading(null);
    }
  }, [order, router, showToast]);

  if (loading) {
    return <PageLoader message="Loading order..." />;
  }

  if (!order || error) {
    return (
      <div className="max-w-[1200px] mx-auto px-3 sm:px-6 py-8 md:py-14">
        <div className="rounded-[20px] bg-[#ffffff] border border-[#ebebeb] p-6 sm:p-8 max-w-md mx-auto text-center space-y-4">
          <div className="w-11 h-11 rounded-full bg-[#fdeeee] border border-[#f3c2be] text-[#b42318] flex items-center justify-center mx-auto">
            <AlertCircleIcon className="w-5 h-5" strokeWidth={1.75} />
          </div>
          <div className="space-y-1">
            <h1 className="dash-section-title">Order not found</h1>
            <p className="dash-body-sm">
              {error || "This order doesn't exist or may have been removed."}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => void loadOrder()}
              className="dash-btn-secondary w-full sm:w-auto min-h-[44px] sm:min-h-[38px] px-4 inline-flex items-center justify-center gap-1.5"
            >
              <RefreshCwIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Try again</span>
            </button>
            <Link
              href="/dashboard/order"
              className="dash-btn-primary shadow-none w-full sm:w-auto min-h-[44px] sm:min-h-[38px] px-5 inline-flex items-center justify-center"
            >
              Back to orders
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const currency = order.currency || "NGN";
  const orderRef = order.reference || order.id.slice(0, 8);
  const isPaid = order.paymentStatus === "paid";
  const isRefunded = order.paymentStatus === "refunded";
  const isPod = order.paymentMethod === "cash_on_delivery";
  const needsAction = order.status === "processing";

  const orderStatus = ORDER_STATUS_META[order.status] ?? ORDER_STATUS_META.pending;
  const paymentStatus =
    PAYMENT_STATUS_META[order.paymentStatus] ?? PAYMENT_STATUS_META.pending;

  const hasDiscount = Number(order.discount) > 0;
  const deliveryFeeNum = Number(order.deliveryFee) || 0;
  const totalUnits = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const providerLabel = formatPaymentProviderLabel(order.paymentProvider, isPod);

  const orderLink =
    typeof window !== "undefined"
      ? `${window.location.origin}/dashboard/order/${order.id}`
      : `/dashboard/order/${order.id}`;

  const customerWhatsAppHref = order.customer?.phone
    ? buildWhatsAppShareUrl(
        order.customer.phone,
        `Hello ${order.customer.name || "there"}, regarding your order #${orderRef} from ${order.storeName}.`,
      )
    : null;

  const whatsappPaymentHref =
    order.paymentLink && order.customer?.phone
      ? buildWhatsAppShareUrl(
          order.customer.phone,
          buildWhatsAppOrderPaymentMessage({
            storeName: order.storeName,
            orderRef,
            totalFormatted: formatCurrency(order.total, currency),
            paymentUrl: order.paymentLink,
            customerName: order.customer.name,
          }),
        )
      : null;

  const actionContextCopy = isPod
    ? "Pay on Delivery order. Confirm item availability with the customer and mark fulfilled once dispatched or delivered."
    : isPaid
      ? "Payment is confirmed. Pack the items and mark this order fulfilled once handed over for delivery."
      : "Awaiting online payment. You can share the payment link below or confirm fulfillment once settled.";

  return (
    <div
      className={`max-w-[1200px] mx-auto px-3 sm:px-6 py-4 md:py-7 space-y-4 md:space-y-5 min-w-0 ${
        needsAction
          ? "pb-[calc(6.5rem+env(safe-area-inset-bottom))] md:pb-8"
          : "pb-[calc(2rem+env(safe-area-inset-bottom))]"
      }`}
    >
      {/* Header */}
      <DashboardPageHeader
        title={`Order #${orderRef}`}
        backHref="/dashboard/order"
        backLabel="Back to orders"
        stackActionsOnMobile
        meta={
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-medium ${orderStatus.badge}`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${orderStatus.dot}`}
                aria-hidden="true"
              />
              {orderStatus.label}
            </span>

            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-medium ${paymentStatus.badge}`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${paymentStatus.dot}`}
                aria-hidden="true"
              />
              {paymentStatus.label}
            </span>

            <span
              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11.5px] font-medium ${
                isPod
                  ? "bg-[#fdf6e7] text-[#854d0e] border border-[#ebd5a7]"
                  : "bg-[#f8f9fa] text-[#332f2d] border border-[#ebebeb]"
              }`}
            >
              {providerLabel}
            </span>

            <span className="inline-flex items-center gap-1 text-[12px] text-[#6e6a68] tabular-nums">
              <CalendarIcon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
              <span>{formatLagosDateTime(order.createdAt)}</span>
            </span>
          </div>
        }
        actions={
          <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
            <button
              type="button"
              onClick={() => void copyToClipboard(orderLink, "Order link", "link")}
              className="dash-btn-secondary min-h-[44px] sm:min-h-[38px] px-3.5 inline-flex items-center justify-center gap-1.5"
            >
              {copiedKey === "link" ? (
                <CheckIcon
                  className="w-3.5 h-3.5 text-[#116341]"
                  strokeWidth={2}
                />
              ) : (
                <CopyIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
              )}
              <span>{copiedKey === "link" ? "Copied" : "Copy link"}</span>
            </button>

            <a
              href={`/api/orders/${encodeURIComponent(order.id)}/invoice/pdf`}
              className="dash-btn-secondary min-h-[44px] sm:min-h-[38px] px-3.5 inline-flex items-center justify-center gap-1.5"
            >
              <DownloadIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Invoice PDF</span>
            </a>

            {isPaid && !isRefunded && (
              <button
                type="button"
                onClick={() => {
                  setRefundModalError(null);
                  setIsRefundModalOpen(true);
                }}
                disabled={actionLoading !== null}
                className="min-h-[44px] sm:min-h-[38px] px-3.5 rounded-full bg-[#ffffff] border border-[#f3c2be] text-[#b42318] hover:bg-[#fdeeee] text-[13px] font-medium inline-flex items-center justify-center gap-1.5 active:scale-[0.96] transition-[background-color,transform] duration-150 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c83232]"
              >
                <XCircleIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Refund</span>
              </button>
            )}
          </div>
        }
      />

      {/* Fulfillment Action Banner (when Processing) */}
      {needsAction && (
        <section
          aria-label="Order fulfillment actions"
          className="rounded-[20px] bg-[#ffffff] border border-[#e8c2b3] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 min-w-0"
        >
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-[12px] bg-[#faf0ec] border border-[#e8c2b3] text-[#BC5633] flex items-center justify-center shrink-0">
              <PackageIcon className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <div className="min-w-0 space-y-0.5">
              <p className="text-[14.5px] font-semibold tracking-[-0.02em] text-[#0f0e0d]">
                Ready to fulfill this order?
              </p>
              <p className="text-[12.5px] text-[#6e6a68] leading-[1.45]">
                {actionContextCopy}
              </p>
            </div>
          </div>

          <div className="hidden md:flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setCancelModalError(null);
                setIsCancelModalOpen(true);
              }}
              disabled={actionLoading !== null}
              className="min-h-[40px] px-4 rounded-full bg-[#ffffff] border border-[#f3c2be] text-[#b42318] hover:bg-[#fdeeee] text-[13px] font-medium inline-flex items-center justify-center gap-1.5 active:scale-[0.96] transition-[background-color,transform] duration-150 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c83232]"
            >
              <XCircleIcon className="w-4 h-4" strokeWidth={1.75} />
              <span>Cancel order</span>
            </button>

            <button
              type="button"
              onClick={() => void handleMarkFulfilled()}
              disabled={actionLoading !== null}
              className="dash-btn-primary shadow-none min-h-[40px] px-5 inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <CheckCircle2Icon className="w-4 h-4" strokeWidth={1.75} />
              <span>
                {actionLoading === "fulfill" ? "Updating..." : "Mark fulfilled"}
              </span>
            </button>
          </div>
        </section>
      )}

      {/* Main Asymmetric Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start min-w-0">
        {/* Left Primary Column */}
        <div className="lg:col-span-8 space-y-4 md:space-y-5 min-w-0">
          {/* Order Items & Receipt Card */}
          <section
            aria-label="Order items and totals"
            className="rounded-[20px] bg-[#ffffff] border border-[#ebebeb] overflow-hidden min-w-0"
          >
            <div className="px-4 sm:px-5 py-4 border-b border-[#ebebeb] flex items-center justify-between gap-2">
              <h2 className="dash-section-title">Order Items</h2>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#f8f9fa] border border-[#ebebeb] text-[11.5px] font-medium text-[#6e6a68] tabular-nums">
                {totalUnits} {totalUnits === 1 ? "unit" : "units"} ·{" "}
                {order.items.length}{" "}
                {order.items.length === 1 ? "item" : "items"}
              </span>
            </div>

            <div className="divide-y divide-[#ebebeb]">
              {order.items.map((item) => {
                const basePrice = Number(item.price) || 0;
                const discountPrice = item.discountPrice
                  ? Number(item.discountPrice)
                  : null;
                const unitPrice =
                  discountPrice !== null && discountPrice > 0
                    ? discountPrice
                    : basePrice;
                const lineTotal = unitPrice * item.quantity;
                const imageUrl = item.product.images[0] || "";
                const showImage = Boolean(imageUrl && !failedImages[item.id]);

                return (
                  <div
                    key={item.id}
                    className="px-4 sm:px-5 py-3.5 flex items-start gap-3.5 min-w-0"
                  >
                    <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-[12px] bg-[#f8f9fa] border border-[#ebebeb] overflow-hidden flex items-center justify-center shrink-0">
                      {showImage ? (
                        <img
                          src={imageUrl}
                          alt={item.product.name}
                          className="w-full h-full object-cover"
                          onError={() =>
                            setFailedImages((prev) => ({
                              ...prev,
                              [item.id]: true,
                            }))
                          }
                        />
                      ) : (
                        <ImageIcon
                          className="w-5 h-5 text-[#9a9694]"
                          strokeWidth={1.6}
                          aria-hidden="true"
                        />
                      )}
                    </div>

                    <div className="flex-1 min-w-0 pt-0.5 space-y-1">
                      <div className="flex items-start justify-between gap-3 min-w-0">
                        <p className="text-[14px] font-medium text-[#0f0e0d] leading-[1.35] break-words">
                          {item.product.name}
                        </p>
                        <p className="text-[14px] font-semibold text-[#0f0e0d] tabular-nums shrink-0">
                          {formatCurrency(lineTotal, currency)}
                        </p>
                      </div>

                      {item.option && item.option !== "default" && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#f8f9fa] border border-[#ebebeb] text-[11px] font-medium text-[#332f2d]">
                          {item.option}
                        </span>
                      )}

                      <p className="text-[12px] text-[#6e6a68] tabular-nums">
                        {formatCurrency(unitPrice, currency)} × {item.quantity}
                        {discountPrice !== null && discountPrice < basePrice && (
                          <span className="line-through text-[#9a9694] ml-2">
                            {formatCurrency(basePrice, currency)}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Integrated Financial Summary */}
            <div className="bg-[#f8f9fa] border-t border-[#ebebeb] px-4 sm:px-5 py-4 space-y-2">
              <div className="flex items-center justify-between gap-3 text-[13px] text-[#332f2d]">
                <span>Subtotal</span>
                <span className="tabular-nums font-medium">
                  {formatCurrency(order.subtotal, currency)}
                </span>
              </div>

              {hasDiscount && (
                <div className="flex items-center justify-between gap-3 text-[13px] text-[#116341]">
                  <span>
                    Discount{order.coupon ? ` (${order.coupon.code})` : ""}
                  </span>
                  <span className="tabular-nums font-medium">
                    -{formatCurrency(order.discount, currency)}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between gap-3 text-[13px] text-[#332f2d]">
                <span className="truncate">
                  Delivery
                  {order.deliveryArea?.location
                    ? ` · ${order.deliveryArea.location}`
                    : ""}
                </span>
                <span className="tabular-nums font-medium shrink-0">
                  {deliveryFeeNum > 0
                    ? formatCurrency(order.deliveryFee, currency)
                    : "Free"}
                </span>
              </div>

              <div className="pt-2.5 mt-1 border-t border-[#ebebeb] flex items-center justify-between gap-3">
                <div>
                  <p className="text-[14px] font-semibold text-[#0f0e0d]">
                    Total
                  </p>
                  {order.paidAt && (
                    <p className="text-[11.5px] text-[#6e6a68] tabular-nums mt-0.5">
                      Paid {formatLagosDateTime(order.paidAt)}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <span
                    className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium ${paymentStatus.badge}`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${paymentStatus.dot}`}
                      aria-hidden="true"
                    />
                    {paymentStatus.label}
                  </span>
                  <span className="text-[17px] sm:text-[19px] font-semibold tracking-[-0.025em] text-[#0f0e0d] tabular-nums">
                    {formatCurrency(order.total, currency)}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* Wholesale Fulfillment (only renders when order has imported items) */}
          <WholesaleFulfillmentCard
            groups={order.wholesaleGroups ?? []}
            resellerStoreName={order.storeName}
            orderReference={orderRef}
            currency={currency}
          />

          {/* Customer Notes */}
          {order.orderNotes && order.orderNotes.trim().length > 0 && (
            <section
              aria-label="Customer notes"
              className="rounded-[20px] bg-[#ffffff] border border-[#ebebeb] p-4 sm:p-5 space-y-2.5 min-w-0"
            >
              <div className="flex items-center gap-2">
                <InfoIcon
                  className="w-4 h-4 text-[#BC5633] shrink-0"
                  strokeWidth={1.75}
                />
                <h2 className="dash-section-title">Customer Notes</h2>
              </div>
              <p className="rounded-[14px] bg-[#f8f9fa] border border-[#ebebeb] p-3.5 text-[13.5px] text-[#332f2d] leading-[1.5] whitespace-pre-wrap break-words">
                {order.orderNotes}
              </p>
            </section>
          )}
        </div>

        {/* Right Dossier Column */}
        <aside className="lg:col-span-4 space-y-4 md:space-y-5 min-w-0 lg:sticky lg:top-6">
          {/* Customer Card */}
          <section
            aria-label="Customer details"
            className="rounded-[20px] bg-[#ffffff] border border-[#ebebeb] p-4 sm:p-5 space-y-4 min-w-0"
          >
            <p className="dash-overline">Customer</p>

            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-10 h-10 rounded-full bg-[#faf0ec] border border-[#e8c2b3] text-[#BC5633] text-[13px] font-semibold flex items-center justify-center shrink-0"
                aria-hidden="true"
              >
                {getInitials(order.customer?.name)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[14.5px] font-semibold text-[#0f0e0d] truncate">
                  {order.customer?.name || "Guest Customer"}
                </p>
                <p className="text-[12.5px] text-[#6e6a68] tabular-nums truncate">
                  {order.customer?.phone || "No phone provided"}
                </p>
              </div>
            </div>

            {order.customer?.email && (
              <div className="pt-1 border-t border-[#ebebeb]">
                <DetailRow
                  icon={MailIcon}
                  label="Email"
                  value={
                    <span className="truncate block">{order.customer.email}</span>
                  }
                  action={
                    <button
                      type="button"
                      onClick={() =>
                        void copyToClipboard(
                          order.customer!.email!,
                          "Customer email",
                          "email",
                        )
                      }
                      aria-label="Copy customer email"
                      className="w-8 h-8 rounded-full inline-flex items-center justify-center text-[#6e6a68] hover:text-[#0f0e0d] hover:bg-[#f2f4f5] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
                    >
                      {copiedKey === "email" ? (
                        <CheckIcon
                          className="w-3.5 h-3.5 text-[#116341]"
                          strokeWidth={2}
                        />
                      ) : (
                        <CopyIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                      )}
                    </button>
                  }
                />
              </div>
            )}

            {order.customer?.phone && (
              <div className="flex items-center gap-2 pt-0.5">
                {customerWhatsAppHref && (
                  <a
                    href={customerWhatsAppHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 min-h-[44px] sm:min-h-[38px] px-3 rounded-full bg-[#ffffff] border border-[#d9d9d9] hover:bg-[#f2f4f5] text-[13px] font-medium text-[#0f0e0d] inline-flex items-center justify-center gap-1.5 active:scale-[0.96] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BC5633]"
                  >
                    <MessageCircleIcon
                      className="w-4 h-4 text-[#116341] shrink-0"
                      strokeWidth={1.75}
                    />
                    <span>WhatsApp</span>
                  </a>
                )}

                <a
                  href={`tel:${order.customer.phone}`}
                  className="min-h-[44px] sm:min-h-[38px] px-3.5 rounded-full bg-[#ffffff] border border-[#d9d9d9] hover:bg-[#f2f4f5] text-[13px] font-medium text-[#0f0e0d] inline-flex items-center justify-center gap-1.5 active:scale-[0.96] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BC5633]"
                >
                  <PhoneIcon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                  <span>Call</span>
                </a>

                <button
                  type="button"
                  onClick={() =>
                    void copyToClipboard(
                      order.customer!.phone,
                      "Phone number",
                      "phone",
                    )
                  }
                  aria-label="Copy phone number"
                  title="Copy phone number"
                  className="min-w-[44px] min-h-[44px] sm:min-w-[38px] sm:min-h-[38px] rounded-full bg-[#ffffff] border border-[#d9d9d9] hover:bg-[#f2f4f5] text-[#332f2d] inline-flex items-center justify-center active:scale-[0.96] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BC5633]"
                >
                  {copiedKey === "phone" ? (
                    <CheckIcon
                      className="w-4 h-4 text-[#116341]"
                      strokeWidth={2}
                    />
                  ) : (
                    <CopyIcon className="w-4 h-4" strokeWidth={1.75} />
                  )}
                </button>
              </div>
            )}
          </section>

          {/* Delivery Card */}
          <section
            aria-label="Delivery details"
            className="rounded-[20px] bg-[#ffffff] border border-[#ebebeb] p-4 sm:p-5 space-y-3 min-w-0"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="dash-overline">Delivery</p>
              {order.customer?.address && (
                <button
                  type="button"
                  onClick={() =>
                    void copyToClipboard(
                      order.customer!.address!,
                      "Delivery address",
                      "address",
                    )
                  }
                  className="inline-flex items-center gap-1 text-[12px] font-medium text-[#BC5633] hover:text-[#A34828] transition-colors"
                >
                  {copiedKey === "address" ? (
                    <>
                      <CheckIcon
                        className="w-3.5 h-3.5 text-[#116341]"
                        strokeWidth={2}
                      />
                      <span className="text-[#116341]">Copied</span>
                    </>
                  ) : (
                    <>
                      <CopyIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>Copy address</span>
                    </>
                  )}
                </button>
              )}
            </div>

            <div className="divide-y divide-[#ebebeb]">
              <DetailRow
                icon={MapPinIcon}
                label="Delivery Area"
                value={order.deliveryArea?.location || "Not specified"}
              />
              <DetailRow
                icon={TruckIcon}
                label="Address"
                value={order.customer?.address || "Not specified"}
              />
              <DetailRow
                icon={UserIcon}
                label="Delivery Type"
                value={formatRecipientType(order.recipientType)}
              />
            </div>
          </section>

          {/* Payment & Invoice Card */}
          <section
            aria-label="Payment and invoice details"
            className="rounded-[20px] bg-[#ffffff] border border-[#ebebeb] p-4 sm:p-5 space-y-3.5 min-w-0"
          >
            <p className="dash-overline">Payment &amp; Invoice</p>

            <div className="divide-y divide-[#ebebeb]">
              <DetailRow
                icon={CreditCardIcon}
                label="Method"
                value={providerLabel}
              />

              {order.reference && (
                <DetailRow
                  icon={TagIcon}
                  label="Reference"
                  value={order.reference}
                  tabular
                  action={
                    <button
                      type="button"
                      onClick={() =>
                        void copyToClipboard(
                          order.reference!,
                          "Reference",
                          "reference",
                        )
                      }
                      aria-label="Copy order reference"
                      className="w-8 h-8 rounded-full inline-flex items-center justify-center text-[#6e6a68] hover:text-[#0f0e0d] hover:bg-[#f2f4f5] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
                    >
                      {copiedKey === "reference" ? (
                        <CheckIcon
                          className="w-3.5 h-3.5 text-[#116341]"
                          strokeWidth={2}
                        />
                      ) : (
                        <CopyIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                      )}
                    </button>
                  }
                />
              )}

              {order.coupon && (
                <DetailRow
                  icon={TagIcon}
                  label="Coupon"
                  value={
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#faf0ec] border border-[#e8c2b3] text-[12px] font-medium text-[#BC5633]">
                      {order.coupon.code}
                    </span>
                  }
                />
              )}

              {order.invoice && (
                <DetailRow
                  icon={FileTextIcon}
                  label="Invoice"
                  value={
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <Link
                        href={`/dashboard/order/invoices/${encodeURIComponent(order.invoice.id)}`}
                        className="text-[13.5px] font-medium text-[#BC5633] hover:text-[#A34828] hover:underline tabular-nums"
                      >
                        #{order.invoice.number}
                      </Link>
                      <span className="text-[11.5px] font-medium text-[#6e6a68] capitalize">
                        {order.invoice.status}
                      </span>
                    </div>
                  }
                />
              )}
            </div>

            {order.paymentLink && (
              <div className="rounded-[14px] bg-[#f8f9fa] border border-[#ebebeb] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-medium text-[#332f2d]">
                    Customer payment link
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      void copyToClipboard(
                        order.paymentLink!,
                        "Payment link",
                        "paymentLink",
                      )
                    }
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-[#BC5633] hover:text-[#A34828]"
                  >
                    {copiedKey === "paymentLink" ? (
                      <>
                        <CheckIcon
                          className="w-3.5 h-3.5 text-[#116341]"
                          strokeWidth={2}
                        />
                        <span className="text-[#116341]">Copied</span>
                      </>
                    ) : (
                      <>
                        <LinkIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                        <span>Copy link</span>
                      </>
                    )}
                  </button>
                </div>

                {whatsappPaymentHref && (
                  <a
                    href={whatsappPaymentHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full min-h-[44px] sm:min-h-[38px] px-3.5 rounded-full bg-[#ffffff] border border-[#d9d9d9] hover:bg-[#f2f4f5] text-[13px] font-medium text-[#0f0e0d] inline-flex items-center justify-center gap-1.5 active:scale-[0.96] transition-[background-color,transform] duration-150"
                  >
                    <MessageCircleIcon
                      className="w-4 h-4 text-[#116341] shrink-0"
                      strokeWidth={1.75}
                    />
                    <span>Send payment link on WhatsApp</span>
                  </a>
                )}
              </div>
            )}
          </section>
        </aside>
      </div>

      {/* Mobile-Only Sticky Action Bar */}
      {needsAction && (
        <div
          className="fixed bottom-0 inset-x-0 z-30 md:hidden bg-[#ffffff] border-t border-[#ebebeb] px-3 pt-2.5"
          style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
        >
          <div className="flex items-center gap-2.5 max-w-[1200px] mx-auto">
            <button
              type="button"
              onClick={() => {
                setCancelModalError(null);
                setIsCancelModalOpen(true);
              }}
              disabled={actionLoading !== null}
              className="flex-1 min-h-[44px] px-3.5 rounded-full bg-[#ffffff] border border-[#f3c2be] text-[#b42318] hover:bg-[#fdeeee] text-[13.5px] font-medium inline-flex items-center justify-center gap-1.5 active:scale-[0.96] transition-[background-color,transform] duration-150 disabled:opacity-50"
            >
              <XCircleIcon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              <span>Cancel</span>
            </button>

            <button
              type="button"
              onClick={() => void handleMarkFulfilled()}
              disabled={actionLoading !== null}
              className="dash-btn-primary shadow-none flex-1 min-h-[44px] px-4 inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <CheckCircle2Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              <span>
                {actionLoading === "fulfill" ? "Updating..." : "Mark fulfilled"}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Cancel Order Confirmation Modal */}
      <ConfirmationModal
        isOpen={isCancelModalOpen}
        onClose={() => {
          if (actionLoading !== "cancel") setIsCancelModalOpen(false);
        }}
        onConfirm={handleConfirmCancel}
        title="Cancel this order?"
        description={`Order #${orderRef} will be marked as cancelled. This action cannot be undone.`}
        confirmText="Cancel order"
        cancelText="Keep order"
        confirmVariant="danger"
        isLoading={actionLoading === "cancel"}
        error={cancelModalError}
        icon={<XCircleIcon className="w-4 h-4" strokeWidth={1.75} />}
      />

      {/* Refund Order Confirmation Modal */}
      <ConfirmationModal
        isOpen={isRefundModalOpen}
        onClose={() => {
          if (actionLoading !== "refund") setIsRefundModalOpen(false);
        }}
        onConfirm={handleConfirmRefund}
        title="Refund this order?"
        description={`Order #${orderRef} will be marked as refunded and reserved stock will be returned to your catalog.`}
        confirmText="Refund order"
        cancelText="Keep paid"
        confirmVariant="danger"
        isLoading={actionLoading === "refund"}
        error={refundModalError}
        icon={<AlertCircleIcon className="w-4 h-4" strokeWidth={1.75} />}
      />
    </div>
  );
};

export default OrderDetailPage;
