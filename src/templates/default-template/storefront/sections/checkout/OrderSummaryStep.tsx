"use client";

import React from "react";
import PaystackButton from "./PaystackButton";
import { CustomerForm } from "./types";
import { formatNaira } from "../../../shared/product";

interface OrderSummaryStepProps {
  subtotal: number;
  deliveryFee: number;
  discount: number;
  total: number;
  customer: CustomerForm;
  orderNotes: string;
  onBack: () => void;
  onPaymentSuccess: (reference: string) => void;
  onPaymentClose: () => void;
  onPaymentError: (message: string) => void;
  onInitializePayment?: () => Promise<string>;
}

const OrderSummaryStep: React.FC<OrderSummaryStepProps> = ({
  subtotal,
  deliveryFee,
  discount,
  total,
  customer,
  orderNotes,
  onBack,
  onPaymentSuccess,
  onPaymentClose,
  onPaymentError,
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

      <div className="flex gap-3">
        <button
          onClick={onBack}
          className="px-5 py-3 rounded-xl text-sm font-medium border border-[var(--color-border-strong)]"
        >
          Back
        </button>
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
      </div>
    </div>
  );
};

export default OrderSummaryStep;