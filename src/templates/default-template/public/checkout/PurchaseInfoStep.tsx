"use client";

import React from "react";
import FloatingLabelInput from "@/src/components/FloatingLabelInput";
import FloatingLabelSelect from "@/src/components/FloatingLabelSelect";
import { CustomerForm, DeliveryForm, DeliveryOption } from "./types";

interface PurchaseInfoStepProps {
  customer: CustomerForm;
  delivery: DeliveryForm;
  deliveryAreas: DeliveryOption[];
  deliveryLoading: boolean;
  onChangeCustomer: (patch: Partial<CustomerForm>) => void;
  onChangeDelivery: (patch: Partial<DeliveryForm>) => void;
  onNext: () => void;
  onBack: () => void;
}

const PurchaseInfoStep: React.FC<PurchaseInfoStepProps> = ({
  customer,
  delivery,
  deliveryAreas,
  deliveryLoading,
  onChangeCustomer,
  onChangeDelivery,
  onNext,
  onBack,
}) => {
  const valid =
    customer.name.trim() &&
    customer.phone.trim() &&
    customer.address.trim() &&
    (delivery.recipientType !== "home" || delivery.deliveryAreaId);

  return (
    <div className="space-y-4">
      <div className="grid sm:grid-cols-2 gap-3">
        <FloatingLabelInput
          name="name"
          placeholder="Full name"
          value={customer.name}
          onChange={(e) => onChangeCustomer({ name: e.target.value })}
        />
        <FloatingLabelInput
          name="phone"
          placeholder="Phone number"
          value={customer.phone}
          onChange={(e) => onChangeCustomer({ phone: e.target.value })}
        />
      </div>
      <FloatingLabelInput
        type="email"
        name="email"
        placeholder="Email (optional)"
        value={customer.email}
        onChange={(e) => onChangeCustomer({ email: e.target.value })}
      />
      <FloatingLabelInput
        name="address"
        placeholder="Delivery address"
        value={customer.address}
        onChange={(e) => onChangeCustomer({ address: e.target.value })}
      />

      <div className="pt-1">
        <p className="text-xs font-semibold uppercase tracking-wide mb-2 text-[var(--color-text-secondary)]">
          Delivery method
        </p>
        <FloatingLabelSelect
          name="recipientType"
          placeholder="Delivery method"
          value={delivery.recipientType}
          onChange={(v) => onChangeDelivery({ recipientType: String(v) as DeliveryForm["recipientType"] })}
          options={[
            { value: "home", label: "Home delivery" },
            { value: "work", label: "Pickup / Work location" },
          ]}
        />
      </div>

      {delivery.recipientType === "home" && (
        <FloatingLabelSelect
          name="deliveryArea"
          placeholder="Select delivery area"
          value={delivery.deliveryAreaId}
          onChange={(v) => onChangeDelivery({ deliveryAreaId: String(v) })}
          options={
            deliveryLoading
              ? [{ value: "", label: "Loading..." }]
              : deliveryAreas.map((a) => ({
                  value: a.id,
                  label: `${a.label} (₦ ${a.fee.toLocaleString()})`,
                }))
          }
        />
      )}

      <div className="flex gap-3 pt-1">
        <button
          onClick={onBack}
          className="px-5 py-3 rounded-xl text-sm font-medium border border-[var(--color-border-strong)]"
        >
          Back
        </button>
        <button
          onClick={onNext}
          disabled={!valid}
          className="flex-1 py-3 rounded-xl font-semibold text-white bg-[var(--color-brand-primary)] hover:opacity-90 disabled:opacity-50 transition-opacity"
        >
          Continue
        </button>
      </div>
    </div>
  );
};

export default PurchaseInfoStep;