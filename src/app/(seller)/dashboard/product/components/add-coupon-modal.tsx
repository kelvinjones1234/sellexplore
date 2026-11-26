"use client";

import React, { useState } from "react";
import { useToast } from "@/src/context/toast-context";
import { createCouponAction } from "@/src/actions/coupon.actions";
import ProductCouponModal from "./product-coupon-modal";
import FloatingLabelInput from "@/src/components/floating-label-input";
import { CatalogModal, DashSwitch } from "./catalog-primitives";

interface CouponFormData {
  code: string;
  discount_amount: string;
  discount_percentage: string;
  valid_from: string;
  valid_until: string;
  is_active: boolean;
  products: string[];
  usage_limit: string;
}

interface AddCouponModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: CouponFormData) => Promise<void>;
}

const AddCouponModal: React.FC<AddCouponModalProps> = ({
  isOpen,
  onClose,
  onSave,
}) => {
  const { showToast } = useToast();

  const [discountType, setDiscountType] = useState<"percentage" | "amount">(
    "percentage",
  );
  const [formData, setFormData] = useState<CouponFormData>(() => {
    const defaultValidFrom = new Date().toISOString().slice(0, 16);
    const defaultValidUntil = new Date(Date.now() + 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 16);

    return {
      code: "",
      discount_amount: "",
      discount_percentage: "",
      valid_from: defaultValidFrom,
      valid_until: defaultValidUntil,
      is_active: true,
      products: [],
      usage_limit: "",
    };
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [productModalSession, setProductModalSession] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setError(null);
  };

  const switchDiscountType = (nextType: "percentage" | "amount") => {
    setDiscountType(nextType);
    setFormData((prev) => ({
      ...prev,
      discount_amount: nextType === "amount" ? prev.discount_amount : "",
      discount_percentage:
        nextType === "percentage" ? prev.discount_percentage : "",
    }));
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.code.trim()) {
      setError("Coupon code is required");
      return;
    }
    if (!formData.discount_amount && !formData.discount_percentage) {
      setError("Enter a discount value");
      return;
    }
    if (formData.discount_amount && formData.discount_percentage) {
      setError("Please provide only one discount type");
      return;
    }
    if (!formData.valid_from) {
      setError("Valid from date is required");
      return;
    }
    if (!formData.valid_until) {
      setError("Valid until date is required");
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        code: formData.code.trim(),
        discount_amount: formData.discount_amount
          ? parseFloat(formData.discount_amount)
          : null,
        discount_percentage: formData.discount_percentage
          ? parseFloat(formData.discount_percentage)
          : null,
        valid_from: new Date(formData.valid_from).toISOString(),
        valid_until: new Date(formData.valid_until).toISOString(),
        is_active: formData.is_active,
        products: formData.products,
        usage_limit: formData.usage_limit
          ? parseInt(formData.usage_limit, 10)
          : null,
      };

      await createCouponAction(payload);
      showToast("Success", "Coupon created successfully", "success");

      await onSave(formData);
      setError(null);
      onClose();
    } catch (err: unknown) {
      showToast(
        "Error",
        err instanceof Error ? err.message : "Failed to create coupon",
        "error",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <CatalogModal
        isOpen={isOpen}
        onClose={onClose}
        title="Create coupon"
        subtitle="Set up a promo code with percentage or fixed-amount savings."
        maxWidth="md"
        disableClose={isSubmitting}
        footer={
          <>
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="dash-btn-secondary h-9 px-4 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="add-coupon-form"
              disabled={isSubmitting}
              className="dash-btn-primary shadow-none h-9 px-4 disabled:opacity-60"
            >
              {isSubmitting ? "Creating..." : "Create coupon"}
            </button>
          </>
        }
      >
        <form
          id="add-coupon-form"
          onSubmit={handleSubmit}
          className="space-y-4"
        >
          {error && (
            <div className="p-3 rounded-[10px] bg-[var(--dash-danger-soft)] border border-[var(--dash-danger)]/20 text-[12.5px] text-[var(--dash-danger)]">
              {error}
            </div>
          )}

          <FloatingLabelInput
            id="add-coupon-code"
            type="text"
            name="code"
            value={formData.code}
            onChange={handleChange}
            placeholder="Coupon code"
            aria-required="true"
            className="font-mono uppercase"
          />

          {/* Discount Type & Value */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12.5px] font-medium tracking-[-0.01em] text-[var(--dash-ink-secondary)]">
                Discount value
              </span>
              <div className="inline-flex p-0.5 rounded-[9px] bg-[var(--dash-surface-inset)] border border-[var(--dash-border)]">
                <button
                  type="button"
                  onClick={() => switchDiscountType("percentage")}
                  className={`px-2.5 py-1 rounded-[7px] text-[12px] font-medium transition-colors ${
                    discountType === "percentage"
                      ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] border border-[var(--dash-border)]"
                      : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                  }`}
                >
                  Percentage (%)
                </button>
                <button
                  type="button"
                  onClick={() => switchDiscountType("amount")}
                  className={`px-2.5 py-1 rounded-[7px] text-[12px] font-medium transition-colors ${
                    discountType === "amount"
                      ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] border border-[var(--dash-border)]"
                      : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                  }`}
                >
                  Fixed (NGN)
                </button>
              </div>
            </div>

            {discountType === "percentage" ? (
              <FloatingLabelInput
                type="number"
                name="discount_percentage"
                min="0"
                max="100"
                step="0.01"
                value={formData.discount_percentage}
                onChange={handleChange}
                placeholder="Percentage (%)"
                className="tabular-nums"
              />
            ) : (
              <FloatingLabelInput
                type="number"
                name="discount_amount"
                min="0"
                step="0.01"
                value={formData.discount_amount}
                onChange={handleChange}
                placeholder="Amount (NGN)"
                className="tabular-nums"
              />
            )}
          </div>

          {/* Validity Period */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FloatingLabelInput
              id="add-valid-from"
              type="datetime-local"
              name="valid_from"
              placeholder="Valid from"
              aria-required="true"
              value={formData.valid_from}
              onChange={handleChange}
              className="tabular-nums"
            />
            <FloatingLabelInput
              id="add-valid-until"
              type="datetime-local"
              name="valid_until"
              placeholder="Valid until"
              aria-required="true"
              value={formData.valid_until}
              onChange={handleChange}
              className="tabular-nums"
            />
          </div>

          {/* Settings Card */}
          <div className="rounded-[12px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] p-3.5 space-y-3.5">
            <div>
              <FloatingLabelInput
                id="add-usage-limit"
                type="number"
                name="usage_limit"
                min="1"
                placeholder="Usage limit"
                value={formData.usage_limit}
                onChange={handleChange}
                className="tabular-nums"
              />
              <p className="dash-caption mt-1.5">
                Leave blank for unlimited redemptions.
              </p>
            </div>

            <div className="flex items-center justify-between gap-3 pt-1 border-t border-[var(--dash-border)]">
              <div>
                <p className="text-[13px] font-medium text-[var(--dash-ink)]">
                  Active status
                </p>
                <p className="text-[12px] text-[var(--dash-ink-tertiary)]">
                  Allow customers to apply this code at checkout
                </p>
              </div>
              <DashSwitch
                checked={formData.is_active}
                onChange={() =>
                  setFormData((prev) => ({
                    ...prev,
                    is_active: !prev.is_active,
                  }))
                }
                ariaLabel="Toggle coupon active status"
              />
            </div>

            <div className="flex items-center justify-between gap-3 pt-2 border-t border-[var(--dash-border)]">
              <div>
                <p className="text-[13px] font-medium text-[var(--dash-ink)]">
                  Applicable products
                </p>
                <p className="text-[12px] tabular-nums text-[var(--dash-ink-tertiary)]">
                  {formData.products.length > 0
                    ? `${formData.products.length} ${
                        formData.products.length === 1 ? "product" : "products"
                      } selected`
                    : "Applies to all store products"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setProductModalSession((s) => s + 1);
                  setProductModalOpen(true);
                }}
                className="dash-btn-secondary h-8 px-3 text-[12.5px] shrink-0"
              >
                Select products
              </button>
            </div>
          </div>
        </form>
      </CatalogModal>

      <ProductCouponModal
        key={productModalSession}
        isOpen={productModalOpen}
        onClose={() => setProductModalOpen(false)}
        onSave={async (selectedProducts) => {
          setFormData((prev) => ({ ...prev, products: selectedProducts }));
        }}
        initialSelected={formData.products}
      />
    </>
  );
};

export default AddCouponModal;
