"use client";

import React from "react";
import { CustomerForm, PaymentMethodOption } from "./types";
import { formatNaira } from "../../../shared/product";
import { LockIcon } from "@/src/components/icons";

interface OrderSummaryStepProps {
  subtotal: number;
  deliveryFee: number;
  discount: number;
  total: number;
  customer: CustomerForm;
  orderNotes: string;
  paymentMethod: PaymentMethodOption;
  onlinePaymentsEnabled: boolean;
  submitting?: boolean;
  onPaymentMethodChange: (method: PaymentMethodOption) => void;
  onBack: () => void;
  onPayOnline: () => void;
  onPlacePodOrder: () => void;
}

const OrderSummaryStep: React.FC<OrderSummaryStepProps> = ({
  subtotal,
  deliveryFee,
  discount,
  total,
  paymentMethod,
  onlinePaymentsEnabled,
  submitting = false,
  onPaymentMethodChange,
  onBack,
  onPayOnline,
  onPlacePodOrder,
}) => {
  return (
    <div className="space-y-4">
      <dl className="space-y-1.5 text-sm border border-[var(--color-border-default)] rounded-xl p-4">
        <div className="flex justify-between">
          <dt className="text-[var(--color-text-secondary)]">Subtotal</dt>
          <dd className="tabular-nums">{formatNaira(subtotal)}</dd>
        </div>
        {discount > 0 && (
          <div className="flex justify-between text-emerald-700">
            <dt>Discount</dt>
            <dd className="tabular-nums">-{formatNaira(discount)}</dd>
          </div>
        )}
        <div className="flex justify-between">
          <dt className="text-[var(--color-text-secondary)]">Delivery fee</dt>
          <dd className="tabular-nums">
            {deliveryFee > 0 ? formatNaira(deliveryFee) : "Free"}
          </dd>
        </div>
        <div className="flex justify-between font-semibold text-base pt-2 border-t border-[var(--color-border-default)]">
          <dt>Total</dt>
          <dd className="tabular-nums">{formatNaira(total)}</dd>
        </div>
      </dl>

      {/* ─── Payment method ─────────────────────────────────────── */}
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
          Payment method
        </p>
        <label
          className={`flex items-center gap-3 p-3 border rounded-xl transition-colors ${
            onlinePaymentsEnabled
              ? "border-[var(--color-border-default)] cursor-pointer hover:border-[var(--color-brand-primary)]/50"
              : "border-[var(--color-border-default)] opacity-60 cursor-not-allowed bg-[var(--color-bg-secondary)]"
          }`}
        >
          <input
            type="radio"
            name="paymentMethod"
            disabled={!onlinePaymentsEnabled}
            checked={paymentMethod === "online"}
            onChange={() => onPaymentMethodChange("online")}
            className="w-4 h-4 text-[var(--color-brand-primary)] border-[var(--color-border-strong)] focus:ring-[var(--color-brand-primary)]"
          />
          <div className="min-w-0">
            <p className="text-sm font-medium text-[var(--color-text-primary)]">
              Pay online now
            </p>
            <p className="text-xs text-[var(--color-text-secondary)]">
              {onlinePaymentsEnabled
                ? "Secure card, bank transfer, or mobile money via Bachs"
                : "Online checkout is not active for this store yet"}
            </p>
          </div>
        </label>
        <label className="flex items-center gap-3 p-3 border border-[var(--color-border-default)] rounded-xl cursor-pointer hover:border-[var(--color-brand-primary)]/50 transition-colors">
          <input
            type="radio"
            name="paymentMethod"
            checked={paymentMethod === "cash_on_delivery"}
            onChange={() => onPaymentMethodChange("cash_on_delivery")}
            className="w-4 h-4 text-[var(--color-brand-primary)] border-[var(--color-border-strong)] focus:ring-[var(--color-brand-primary)]"
          />
          <div className="min-w-0">
            <p className="text-sm font-medium text-[var(--color-text-primary)]">
              Pay on delivery
            </p>
            <p className="text-xs text-[var(--color-text-secondary)]">
              Pay cash when your order is delivered
            </p>
          </div>
        </label>
      </div>

      <div className="flex gap-3">
        <button
          type="button"
          onClick={onBack}
          disabled={submitting}
          className="px-5 py-3 rounded-xl text-sm font-medium border border-[var(--color-border-strong)] active:scale-[0.96] transition-transform disabled:opacity-50"
        >
          Back
        </button>
        {paymentMethod === "online" ? (
          <button
            type="button"
            onClick={onPayOnline}
            disabled={submitting || !onlinePaymentsEnabled}
            className="flex-1 py-3 px-4 rounded-xl font-semibold text-white bg-[var(--color-brand-primary)] hover:opacity-90 active:scale-[0.96] transition-[opacity,transform] disabled:opacity-50 inline-flex items-center justify-center gap-2"
          >
            <LockIcon className="w-4 h-4" />
            <span>{submitting ? "Redirecting to Bachs..." : "Continue to Payment"}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onPlacePodOrder}
            disabled={submitting}
            className="flex-1 py-3 px-4 rounded-xl font-semibold text-white bg-[var(--color-brand-primary)] hover:opacity-90 active:scale-[0.96] transition-[opacity,transform] disabled:opacity-50"
          >
            {submitting ? "Placing order..." : "Place Order — Pay on Delivery"}
          </button>
        )}
      </div>
    </div>
  );
};

export default OrderSummaryStep;
