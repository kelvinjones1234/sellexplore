"use client";

import React from "react";
import {
  CalculatedCartItem,
  CustomerForm,
  DeliveryForm,
  PaymentMethodOption,
} from "./checkout.types";
import { formatNaira } from "../product";
import {
  Loader2Icon,
  LockIcon,
  MessageCircleIcon,
} from "@/src/components/icons";
import { trackStoreEvent } from "@/src/storefront-core/analytics/track";

interface OrderSummaryStepProps {
  subtotal: number;
  deliveryFee: number;
  discount: number;
  total: number;
  customer: CustomerForm;
  orderNotes: string;
  items?: CalculatedCartItem[];
  delivery?: DeliveryForm;
  deliveryAreaLabel?: string | null;
  storeName?: string | null;
  whatsappPhone?: string | null;
  configLoading?: boolean;
  paymentMethod: PaymentMethodOption;
  onlinePaymentsEnabled: boolean;
  submitting?: boolean;
  onPaymentMethodChange: (method: PaymentMethodOption) => void;
  onBack: () => void;
  onPayOnline: () => void;
  onPlacePodOrder: () => void;
}

function buildWhatsAppCheckoutUrl(params: {
  whatsappPhone: string;
  storeName: string | null;
  customer: CustomerForm;
  items: CalculatedCartItem[];
  delivery?: DeliveryForm;
  deliveryAreaLabel?: string | null;
  deliveryFee: number;
  discount: number;
  total: number;
  orderNotes: string;
}): string {
  const lines: string[] = [
    `Hello${params.storeName ? ` ${params.storeName}` : ""}, I would like to place an order:`,
    "",
  ];

  for (const item of params.items) {
    const opt =
      item.selectedOption && item.selectedOption !== "default"
        ? ` (${item.selectedOption})`
        : "";
    lines.push(
      `• ${item.quantity}x ${item.name}${opt} — ${formatNaira(item.lineTotal)}`,
    );
  }

  lines.push("");
  if (params.discount > 0) {
    lines.push(`Discount: -${formatNaira(params.discount)}`);
  }
  lines.push(
    `Delivery: ${params.deliveryFee > 0 ? formatNaira(params.deliveryFee) : "Free"}${params.deliveryAreaLabel ? ` (${params.deliveryAreaLabel})` : ""}`,
  );
  lines.push(`Total: ${formatNaira(params.total)}`);
  lines.push("");
  lines.push(`Name: ${params.customer.name}`);
  lines.push(`Phone: ${params.customer.phone}`);
  lines.push(`Address: ${params.customer.address}`);
  if (params.delivery?.recipientType === "work") {
    lines.push("Delivery Method: Pickup / Work location");
  }
  if (params.orderNotes.trim()) {
    lines.push(`Notes: ${params.orderNotes.trim()}`);
  }

  return `https://wa.me/${params.whatsappPhone}?text=${encodeURIComponent(
    lines.join("\n"),
  )}`;
}

const OrderSummaryStep: React.FC<OrderSummaryStepProps> = ({
  subtotal,
  deliveryFee,
  discount,
  total,
  customer,
  orderNotes,
  items = [],
  delivery,
  deliveryAreaLabel = null,
  storeName = null,
  whatsappPhone = null,
  configLoading = false,
  paymentMethod,
  onlinePaymentsEnabled,
  submitting = false,
  onPaymentMethodChange,
  onBack,
  onPayOnline,
  onPlacePodOrder,
}) => {
  const effectiveMethod: PaymentMethodOption =
    onlinePaymentsEnabled && paymentMethod === "online"
      ? "online"
      : "cash_on_delivery";

  const handleWhatsAppCheckout = () => {
    if (!whatsappPhone) return;
    trackStoreEvent("WHATSAPP_CLICK", {
      metadata: {
        source: "checkout_summary",
        total,
        items: items.length,
      },
    });
    const url = buildWhatsAppCheckoutUrl({
      whatsappPhone,
      storeName,
      customer,
      items,
      delivery,
      deliveryAreaLabel,
      deliveryFee,
      discount,
      total,
      orderNotes,
    });
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="space-y-4 min-w-0">
      <dl className="space-y-2 text-sm bg-[#f8f9fa] border border-[#ebebeb] rounded-[14px] p-3.5 sm:p-4">
        <div className="flex items-center justify-between gap-3">
          <dt className="text-[#787574]">Subtotal</dt>
          <dd className="text-[#0f0e0d] tabular-nums">
            {formatNaira(subtotal)}
          </dd>
        </div>
        {discount > 0 && (
          <div className="flex items-center justify-between gap-3 text-[#116341]">
            <dt>Discount</dt>
            <dd className="tabular-nums">-{formatNaira(discount)}</dd>
          </div>
        )}
        <div className="flex items-center justify-between gap-3">
          <dt className="text-[#787574]">Delivery fee</dt>
          <dd className="text-[#0f0e0d] tabular-nums">
            {deliveryFee > 0 ? formatNaira(deliveryFee) : "Free"}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-3 font-semibold text-base pt-2.5 border-t border-[#ebebeb] text-[#0f0e0d]">
          <dt>Total</dt>
          <dd className="tabular-nums">{formatNaira(total)}</dd>
        </div>
      </dl>

      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-medium uppercase tracking-[0.05em] text-[#787574]">
            Payment method
          </p>
          {configLoading && (
            <span className="text-[11px] text-[#787574]">
              Checking options...
            </span>
          )}
        </div>

        {onlinePaymentsEnabled && (
          <label
            className={`flex items-start gap-3 p-3.5 min-h-[44px] border rounded-[14px] cursor-pointer transition-colors duration-150 ${
              effectiveMethod === "online"
                ? "border-[#BC5633] bg-[#ffffff]"
                : "border-[#ebebeb] bg-[#ffffff] hover:border-[#d9d9d9]"
            }`}
          >
            <input
              type="radio"
              name="paymentMethod"
              checked={effectiveMethod === "online"}
              onChange={() => onPaymentMethodChange("online")}
              className="mt-0.5 w-4 h-4 shrink-0 accent-[#BC5633]"
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-[#0f0e0d]">
                Pay Online (Card / Transfer)
              </p>
              <p className="text-xs text-[#787574] mt-0.5">
                Card, bank transfer, or USSD via Paystack
              </p>
            </div>
          </label>
        )}

        <label
          className={`flex items-start gap-3 p-3.5 min-h-[44px] border rounded-[14px] cursor-pointer transition-colors duration-150 ${
            effectiveMethod === "cash_on_delivery"
              ? "border-[#BC5633] bg-[#ffffff]"
              : "border-[#ebebeb] bg-[#ffffff] hover:border-[#d9d9d9]"
          }`}
        >
          <input
            type="radio"
            name="paymentMethod"
            checked={effectiveMethod === "cash_on_delivery"}
            onChange={() => onPaymentMethodChange("cash_on_delivery")}
            className="mt-0.5 w-4 h-4 shrink-0 accent-[#BC5633]"
          />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-[#0f0e0d]">
              Pay on Delivery
            </p>
            <p className="text-xs text-[#787574] mt-0.5">
              Pay cash or transfer when your order is delivered
            </p>
          </div>
        </label>
      </div>

      <div className="space-y-2.5 pt-1">
        <div className="flex flex-col-reverse sm:flex-row gap-2.5">
          <button
            type="button"
            onClick={onBack}
            disabled={submitting}
            className="h-11 min-h-[44px] px-5 rounded-full text-sm font-medium bg-[#ffffff] text-[#0f0e0d] border border-[#d9d9d9] hover:bg-[#f2f4f5] active:scale-[0.96] transition-[background-color,transform] duration-150 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BC5633] focus-visible:ring-offset-2"
          >
            Back
          </button>

          {effectiveMethod === "online" ? (
            <button
              type="button"
              onClick={onPayOnline}
              disabled={submitting}
              className="flex-1 h-11 min-h-[44px] px-4 rounded-full text-sm font-medium text-white bg-[#BC5633] hover:bg-[#A34828] active:scale-[0.96] transition-[background-color,transform] duration-150 disabled:opacity-50 inline-flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BC5633] focus-visible:ring-offset-2"
            >
              {submitting ? (
                <Loader2Icon
                  className="w-4 h-4 animate-spin shrink-0"
                  strokeWidth={1.75}
                />
              ) : (
                <LockIcon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              )}
              <span className="truncate">
                {submitting
                  ? "Opening Paystack..."
                  : "Pay Online (Card / Transfer)"}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onPlacePodOrder}
              disabled={submitting}
              className="flex-1 h-11 min-h-[44px] px-4 rounded-full text-sm font-medium text-white bg-[#BC5633] hover:bg-[#A34828] active:scale-[0.96] transition-[background-color,transform] duration-150 disabled:opacity-50 inline-flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BC5633] focus-visible:ring-offset-2"
            >
              {submitting && (
                <Loader2Icon
                  className="w-4 h-4 animate-spin shrink-0"
                  strokeWidth={1.75}
                />
              )}
              <span className="truncate">
                {submitting
                  ? "Placing order..."
                  : "Place Order — Pay on Delivery"}
              </span>
            </button>
          )}
        </div>

        {whatsappPhone && (
          <button
            type="button"
            onClick={handleWhatsAppCheckout}
            disabled={submitting}
            className="w-full h-11 min-h-[44px] px-4 rounded-full text-sm font-medium bg-[#ffffff] text-[#0f0e0d] border border-[#d9d9d9] hover:bg-[#f2f4f5] active:scale-[0.96] transition-[background-color,transform] duration-150 disabled:opacity-50 inline-flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BC5633] focus-visible:ring-offset-2"
          >
            <MessageCircleIcon
              className="w-4 h-4 text-[#116341] shrink-0"
              strokeWidth={1.75}
            />
            <span className="truncate">Order via WhatsApp</span>
          </button>
        )}
      </div>
    </div>
  );
};

export default OrderSummaryStep;
