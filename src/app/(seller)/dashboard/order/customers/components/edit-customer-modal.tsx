"use client";

import React, { useState } from "react";
import FloatingLabelInput from "@/src/components/floating-label-input";
import { CatalogModal } from "@/src/app/(seller)/dashboard/product/components/catalog-primitives";

interface CustomerFormValues {
  name: string;
  phone: string;
  email: string;
  address: string;
}

interface EditCustomerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: CustomerFormValues) => Promise<void> | void;
  initialData?: {
    name?: string;
    phone?: string;
    email?: string | null;
    address?: string | null;
  } | null;
  mode?: "create" | "edit";
  isSubmitting?: boolean;
}

const EditCustomerModal: React.FC<EditCustomerModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialData,
  mode = "edit",
  isSubmitting = false,
}) => {
  const [editData, setEditData] = useState<CustomerFormValues>(() => ({
    name: initialData?.name || "",
    phone: initialData?.phone || "",
    email: initialData?.email || "",
    address: initialData?.address || "",
  }));
  const [fieldErrors, setFieldErrors] = useState<{
    name?: string;
    phone?: string;
  }>({});

  const handleInputChange = (
    field: keyof CustomerFormValues,
    value: string,
  ) => {
    setEditData((prev) => ({ ...prev, [field]: value }));
    if (field === "name" || field === "phone") {
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: { name?: string; phone?: string } = {};
    if (!editData.name.trim()) {
      errors.name = "Customer name is required";
    }
    if (!editData.phone.trim()) {
      errors.phone = "Phone number is required";
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    await onSave({
      name: editData.name.trim(),
      phone: editData.phone.trim(),
      email: editData.email.trim(),
      address: editData.address.trim(),
    });
  };

  const isCreate = mode === "create";

  return (
    <CatalogModal
      isOpen={isOpen}
      onClose={onClose}
      title={isCreate ? "Add customer" : "Edit customer"}
      subtitle={
        isCreate
          ? "Create a customer record for your store directory."
          : editData.name || "Update customer details"
      }
      maxWidth="sm"
      disableClose={isSubmitting}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="dash-btn-secondary shadow-none h-9 px-4 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="customer-editor-form"
            disabled={isSubmitting}
            className="dash-btn-primary shadow-none h-9 px-4 disabled:opacity-60"
          >
            {isSubmitting
              ? "Saving..."
              : isCreate
                ? "Add customer"
                : "Save changes"}
          </button>
        </>
      }
    >
      <form
        id="customer-editor-form"
        onSubmit={handleSubmit}
        className="space-y-4"
      >
        <FloatingLabelInput
          id="customer-name"
          name="name"
          placeholder="Customer name"
          aria-required="true"
          value={editData.name}
          onChange={(e) => handleInputChange("name", e.target.value)}
          error={fieldErrors.name}
          autoFocus
        />

        <FloatingLabelInput
          id="customer-phone"
          name="phone"
          type="tel"
          placeholder="Phone number"
          aria-required="true"
          value={editData.phone}
          onChange={(e) => handleInputChange("phone", e.target.value)}
          error={fieldErrors.phone}
        />

        <FloatingLabelInput
          id="customer-email"
          type="email"
          name="email"
          placeholder="Email (optional)"
          value={editData.email}
          onChange={(e) => handleInputChange("email", e.target.value)}
        />

        <FloatingLabelInput
          id="customer-address"
          name="address"
          placeholder="Delivery address (optional)"
          value={editData.address}
          onChange={(e) => handleInputChange("address", e.target.value)}
        />
      </form>
    </CatalogModal>
  );
};

export default EditCustomerModal;
