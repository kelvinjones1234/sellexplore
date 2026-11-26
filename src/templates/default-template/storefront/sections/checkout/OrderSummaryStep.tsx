"use client";

import React from "react";
import PaystackButton from "./PaystackButton";
import { CustomerForm, PaymentMethodOption } from "./types";
import { formatNaira } from "../../../shared/product";

interface OrderSummaryStepProps {
  subtotal: number;
  deliveryFee: number;
  discount: number;
  total: number;
  customer: CustomerForm;
  orderNotes: string;
  paymentMethod: PaymentMethodOption;
  onPaymentMethodChange: (method: PaymentMethodOption) => void;
  onBack: () => void;
  onPaymentSuccess: (reference: string) => void;
  onPaymentClose: () => void;
  onPaymentError: (message: string) => void;
  onPlacePodOrder: () => void;
  onInitializePayment?: () => Promise<string>;
}

const OrderSummaryStep: React.FC<OrderSummaryStepProps> = ({
  subtotal,
  deliveryFee,
  discount,
  total,
  customer,
  orderNotes,
  paymentMethod,
  onPaymentMethodChange,
  onBack,
  onPaymentSuccess,
  onPaymentClose,
  onPaymentError,
  onPlacePodOrder,
  onInitializePayment,
}) => {
  const metadata = {
    custom_fields: [
      { display_name: "Name", variable_name: "name", value: customer.name },
      { display_name: "Phone", variable_name: "phone", value: customer.phone },
      {
        display_name: "Address",
        variable_name: "address",
        value: customer.address,
      },
      {
        display_name: "Order Notes",
        variable_name: "orderNotes",
        value: orderNotes,
      },
    ],
  };

  return (
    <div className="space-y-4">
      <dl className="space-y-1.5 text-sm border border-[var(--color-border-default)] rounded-xl p-4">
        <div className="flex justify-between">
          <dt className="text-[var(--color-text-secondary)]">Subtotal</dt>
          <dd>{formatNaira(subtotal)}</dd>
        </div>
        {discount > 0 && (
          <div className="flex justify-between text-green-600">
            <dt>Discount</dt>
            <dd>-{formatNaira(discount)}</dd>
          </div>
        )}
        <div className="flex justify-between">
          <dt className="text-[var(--color-text-secondary)]">Delivery fee</dt>
          <dd>{deliveryFee > 0 ? formatNaira(deliveryFee) : "Free"}</dd>
        </div>
        <div className="flex justify-between font-semibold text-base pt-1 border-t border-[var(--color-border-default)]">
          <dt>Total</dt>
          <dd>{formatNaira(total)}</dd>
        </div>
      </dl>

      {/* ─── Payment method ─────────────────────────────────────── */}
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
          Payment method
        </p>
        <label className="flex items-center gap-3 p-3 border border-[var(--color-border-default)] rounded-xl cursor-pointer hover:border-[var(--color-brand-primary)]/50 transition-colors">
          <input
            type="radio"
            name="paymentMethod"
            checked={paymentMethod === "online"}
            onChange={() => onPaymentMethodChange("online")}
            className="w-4 h-4 text-[var(--color-brand-primary)] border-[var(--color-border-strong)] focus:ring-[var(--color-brand-primary)]"
          />
          <div>
            <p className="text-sm font-medium text-[var(--color-text-primary)]">
              Pay online now
            </p>
            <p className="text-xs text-[var(--color-text-secondary)]">
              Secure card / bank / transfer via Paystack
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
          <div>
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
          onClick={onBack}
          className="px-5 py-3 rounded-xl text-sm font-medium border border-[var(--color-border-strong)]"
        >
          Back
        </button>
        {paymentMethod === "online" ? (
          <PaystackButton
            email={customer.email || "customer@example.com"}
            amount={Math.round(total * 100)}
            className="flex-1 py-3 rounded-xl font-semibold text-white bg-[var(--color-brand-primary)] hover:opacity-90 transition-opacity disabled:opacity-50"
            metadata={metadata}
            initializeTransaction={onInitializePayment}
            onSuccess={(resp) => onPaymentSuccess(resp.reference)}
            onClose={onPaymentClose}
            onError={onPaymentError}
          >
            Pay & Place Order
          </PaystackButton>
        ) : (
          <button
            type="button"
            onClick={onPlacePodOrder}
            className="flex-1 py-3 rounded-xl font-semibold text-white bg-[var(--color-brand-primary)] hover:opacity-90 transition-opacity disabled:opacity-50"
          >
            Place Order — Pay on Delivery
          </button>
        )}
      </div>
    </div>
  );
};

export default OrderSummaryStep;