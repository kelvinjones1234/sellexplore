"use client";

import React, { useState } from "react";
import { ChevronDownIcon, Loader2Icon, XIcon } from "@/src/components/icons";
import ProductCouponModal from "./ProductCouponModal";
import { useToast } from "@/src/context/ToastContext";
import FloatingLabelInput from "@/src/components/FloatingLabelInput";
import {
  updateCouponAction,
  type CouponDTO,
} from "@/src/actions/coupon.actions";

type Coupon = CouponDTO;

interface CouponFormData {
  code: string;
  discount_amount: string;
  discount_percentage: string;
  valid_from: string;
  valid_until: string;
  is_active: boolean;
  products: string[];
}

interface EditCouponModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: CouponFormData) => Promise<void>;
  coupon: Coupon;
}

const EditCouponModal: React.FC<EditCouponModalProps> = ({
  isOpen,
  onClose,
  onSave,
  coupon,
}) => {
  const { showToast } = useToast();

  const [formData, setFormData] = useState<CouponFormData>(() => ({
    code: coupon.code,
    discount_amount: coupon.discount_amount || "",
    discount_percentage: coupon.discount_percentage || "",
    valid_from:
      coupon.valid_from && !isNaN(new Date(coupon.valid_from).getTime())
        ? new Date(coupon.valid_from).toISOString().slice(0, 16)
        : new Date().toISOString().slice(0, 16),
    valid_until:
      coupon.valid_until && !isNaN(new Date(coupon.valid_until).getTime())
        ? new Date(coupon.valid_until).toISOString().slice(0, 16)
        : new Date(Date.now() + 24 * 60 * 60 * 1000)
            .toISOString()
            .slice(0, 16),
    is_active: coupon.is_active,
    products: coupon.products || [],
  }));

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [isDiscountOpen, setIsDiscountOpen] = useState(true);
  const [isValidityOpen, setIsValidityOpen] = useState(true);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setError(null);
  };

  const handleToggle = () => {
    setFormData((prev) => ({ ...prev, is_active: !prev.is_active }));
  };

  const handleProductsSave = async (selectedProducts: string[]) => {
    setFormData((prev) => ({ ...prev, products: selectedProducts }));
  };

  const handleSubmit = async () => {
    if (!formData.code) {
      setError("Coupon code is required");
      return;
    }
    if (!formData.discount_amount && !formData.discount_percentage) {
      setError("At least one discount type is required");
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
        code: formData.code,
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
      };

      await updateCouponAction(coupon.id, payload);
      showToast("Success", "Coupon updated successfully!", "success");

      await onSave(formData);
      setError(null);
      onClose();
    } catch (err: unknown) {
      showToast(
        "Error",
        err instanceof Error ? err.message : "Failed to update coupon",
        "error",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <>
      <div className="fixed inset-0 bg-black bg-opacity-50 text-[var(--color-text-secondary)] flex items-center justify-center z-50">
        <div className="bg-[var(--color-bg-surface)] rounded-3xl shadow-xl w-11/12 max-w-md max-h-[80vh] flex flex-col animate-in fade-in-0 zoom-in-95">
          <div className="flex-shrink-0 p-6 border-b border-[var(--color-border-strong)]">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-md font-semibold text-[var(--color-text-primary)]">
                Edit Coupon
              </h2>
              <button
                onClick={onClose}
                className="p-1 rounded-full hover:bg-[var(--color-bg-secondary)] border border-[var(--color-border-strong)] transition"
                aria-label="Close modal"
              >
                <XIcon className="w-5 h-5 text-[var(--color-text-secondary)]" />
              </button>
            </div>

            {error && (
              <div className="p-3 bg-red-100 text-red-700 rounded-lg text-sm">
                {error}
              </div>
            )}
          </div>

          <div className="flex-1 overflow-y-auto px-6 py-4">
            <div className="max-w-md mx-auto">
              <div className="mb-3">
                <FloatingLabelInput
                  type="text"
                  name="code"
                  value={formData.code}
                  onChange={handleChange}
                  placeholder="Coupon Code"
                  required
                />
              </div>

              <div>
                <button
                  onClick={() => setIsDiscountOpen(!isDiscountOpen)}
                  className="w-full text-left text-sm py-3 text-[var(--color-text-primary)] flex justify-between items-center"
                  aria-expanded={isDiscountOpen}
                  aria-controls="discount-section"
                >
                  Discount Settings
                  <ChevronDownIcon
                    className={`w-5 h-5 transition-transform ${
                      isDiscountOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {isDiscountOpen && (
                  <div id="discount-section" className="mt-2 mb-3 flex flex-col gap-4">
                    <FloatingLabelInput
                      type="number"
                      name="discount_amount"
                      value={formData.discount_amount}
                      onChange={handleChange}
                      placeholder="Discount Amount"
                    />
                    <FloatingLabelInput
                      type="number"
                      name="discount_percentage"
                      value={formData.discount_percentage}
                      onChange={handleChange}
                      placeholder="Discount Percentage"
                    />
                  </div>
                )}
              </div>

              <div>
                <button
                  onClick={() => setIsValidityOpen(!isValidityOpen)}
                  className="w-full text-left text-sm py-3 text-[var(--color-text-primary)] flex justify-between items-center"
                  aria-expanded={isValidityOpen}
                  aria-controls="validity-section"
                >
                  Validity Period
                  <ChevronDownIcon
                    className={`w-5 h-5 transition-transform ${
                      isValidityOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {isValidityOpen && (
                  <div id="validity-section" className="mt-2 mb-3 flex flex-col gap-4">
                    <FloatingLabelInput
                      type="datetime-local"
                      name="valid_from"
                      value={formData.valid_from}
                      onChange={handleChange}
                      placeholder="Valid From"
                      required
                    />
                    <FloatingLabelInput
                      type="datetime-local"
                      name="valid_until"
                      value={formData.valid_until}
                      onChange={handleChange}
                      placeholder="Valid Until"
                      required
                    />
                  </div>
                )}
              </div>

              <div>
                <button
                  onClick={() => setIsSettingsOpen(!isSettingsOpen)}
                  className="w-full text-left text-sm py-3 text-[var(--color-text-primary)] flex justify-between items-center"
                  aria-expanded={isSettingsOpen}
                  aria-controls="settings-section"
                >
                  Coupon Settings
                  <ChevronDownIcon
                    className={`w-5 h-5 transition-transform ${
                      isSettingsOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {isSettingsOpen && (
                  <div id="settings-section" className="py-2">
                    <div className="flex items-center justify-between">
                      <label className="text-sm font-medium text-[var(--color-text-primary)] px-2">
                        Active
                      </label>
                      <button
                        onClick={handleToggle}
                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                          formData.is_active
                            ? "bg-[var(--color-brand-primary)]"
                            : "bg-[var(--color-border-default)]"
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                            formData.is_active ? "translate-x-6" : "translate-x-1"
                          }`}
                        />
                      </button>
                    </div>
                    <button
                      onClick={() => setProductModalOpen(true)}
                      className="bg-[var(--color-bg-secondary)] px-4 text-[var(--color-brand-primary)] py-2 rounded-lg text-sm font-semibold mt-2 hover:text-[var(--color-brand-hover)]"
                      aria-label="Select products"
                    >
                      Select Products
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="flex-shrink-0 p-6 pt-0">
            <div className="mt-6 flex justify-end gap-4">
              <button
                onClick={onClose}
                className="px-4 py-2 bg-[var(--color-bg-secondary)] hover:bg-[var(--color-bg-primary)] text-[var(--color-primary)] rounded-lg text-sm transition"
                aria-label="Cancel"
              >
                Cancel
              </button>
              <button
                onClick={handleSubmit}
                disabled={isSubmitting}
                className="px-4 py-2 hover:bg-[var(--color-brand-hover)] bg-[var(--color-brand-primary)] text-[var(--color-on-brand)] rounded-lg text-sm transition disabled:opacity-50 flex items-center gap-2"
              >
                {isSubmitting && <Loader2Icon className="w-4 h-4 animate-spin" />}
                {isSubmitting ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        </div>
      </div>
      <ProductCouponModal
        key={productModalOpen ? "open" : "closed"}
        isOpen={productModalOpen}
        onClose={() => setProductModalOpen(false)}
        onSave={handleProductsSave}
        initialSelected={formData.products}
      />
    </>
  );
};

export default EditCouponModal;
